-- Run in one transaction. See atomic-category-visibility.md for the cutover.
LOCK TABLE public.presents IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.presents
    GROUP BY owner_id, category
    HAVING bool_or(category_hidden) <> bool_and(category_hidden)
  ) THEN
    RAISE EXCEPTION 'Mixed category flags require a separately approved repair';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.lock_presents_owner(gift_owner integer)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog AS $$
BEGIN
  IF current_setting('transaction_isolation') <> 'read committed' OR gift_owner IS NULL THEN
    RAISE EXCEPTION 'Presents category writes require an owner and READ COMMITTED';
  END IF;
  -- Fail promptly even when the caller already holds a gift row lock.
  IF NOT pg_try_advisory_xact_lock(184763021, gift_owner) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'presents_category_busy';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.inherit_presents_category_visibility()
RETURNS trigger LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog AS $$
DECLARE
  destination_hidden boolean;
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.lock_presents_owner(OLD.owner_id);
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      PERFORM public.lock_presents_owner(least(OLD.owner_id, NEW.owner_id));
      PERFORM public.lock_presents_owner(greatest(OLD.owner_id, NEW.owner_id));
    ELSE
      PERFORM public.lock_presents_owner(NEW.owner_id);
    END IF;
    IF NEW.owner_id IS NOT DISTINCT FROM OLD.owner_id
       AND NEW.category IS NOT DISTINCT FROM OLD.category THEN
      RETURN NEW;
    END IF;
  ELSE
    PERFORM public.lock_presents_owner(NEW.owner_id);
  END IF;

  -- Under READ COMMITTED this query gets a snapshot after acquiring the lock.
  SELECT bool_or(p.category_hidden) INTO destination_hidden
    FROM public.presents AS p
    WHERE p.owner_id = NEW.owner_id AND p.category IS NOT DISTINCT FROM NEW.category;
  IF TG_OP = 'INSERT' THEN
    NEW.category_hidden := coalesce(destination_hidden, false);
  ELSE
    NEW.category_hidden := coalesce(destination_hidden, OLD.category_hidden);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER inherit_presents_category_visibility ON public.presents;
CREATE TRIGGER inherit_presents_category_visibility
BEFORE INSERT OR UPDATE OF category, owner_id, category_hidden, is_public OR DELETE ON public.presents
FOR EACH ROW EXECUTE FUNCTION public.inherit_presents_category_visibility();

-- Keeps the invariant even for a privileged update or an older UI using a
-- cached list of IDs after the rollback metadata restores direct UPDATE.
CREATE OR REPLACE FUNCTION public.check_presents_category_visibility()
RETURNS trigger LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM (SELECT DISTINCT owner_id, category FROM updated_gifts) AS changed
    JOIN public.presents AS p ON p.owner_id = changed.owner_id
      AND p.category IS NOT DISTINCT FROM changed.category
    GROUP BY changed.owner_id, changed.category
    HAVING bool_or(p.category_hidden) <> bool_and(p.category_hidden)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'presents_category_changed';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS check_presents_category_visibility ON public.presents;
CREATE TRIGGER check_presents_category_visibility
AFTER UPDATE ON public.presents REFERENCING NEW TABLE AS updated_gifts
FOR EACH STATEMENT EXECUTE FUNCTION public.check_presents_category_visibility();

CREATE OR REPLACE FUNCTION public.change_present_category(
  hasura_session json, category_name text, action_name text, new_name text DEFAULT NULL
)
RETURNS SETOF public.presents LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = pg_catalog AS $$
DECLARE
  gift_owner integer;
  identity_count bigint;
  clerk_subject text := hasura_session ->> 'x-hasura-user-id';
  destination text;
BEGIN
  IF hasura_session ->> 'x-hasura-role' IS DISTINCT FROM 'user'
     OR clerk_subject IS NULL OR clerk_subject !~ '^user_[A-Za-z0-9]+$' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Invalid category session';
  END IF;
  SELECT count(*), min(u.user_id) INTO identity_count, gift_owner
    FROM public.users AS u WHERE u.clerk_id = clerk_subject;
  IF identity_count <> 1 OR gift_owner IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Expected one linked category owner';
  END IF;
  IF category_name IS NULL OR action_name IS NULL OR action_name NOT IN ('hide', 'show', 'rename')
     OR (action_name <> 'rename' AND new_name IS NOT NULL) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid category action';
  END IF;

  PERFORM public.lock_presents_owner(gift_owner);
  IF NOT EXISTS (
    SELECT 1 FROM public.presents AS p WHERE p.owner_id = gift_owner AND p.category = category_name
  ) THEN
    RETURN;
  END IF;

  IF action_name = 'rename' THEN
    destination := regexp_replace(new_name, '^[[:space:]\uFEFF]+|[[:space:]\uFEFF]+$', '', 'g');
    IF destination IS NULL OR destination !~ '[^[:space:][:cntrl:]\u200B\uFEFF]' OR destination = category_name THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid category name';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.presents AS p
      WHERE p.owner_id = gift_owner AND p.category <> category_name
        AND lower(regexp_replace(p.category, '^[[:space:]\uFEFF]+|[[:space:]\uFEFF]+$', '', 'g')) = lower(destination)
    ) THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'presents_category_exists';
    END IF;

    RETURN QUERY
      WITH changed AS (
        UPDATE public.presents AS p SET category = destination
        WHERE p.owner_id = gift_owner AND p.category = category_name RETURNING p.*
      ) SELECT changed.* FROM changed LIMIT 1;
  ELSE
    RETURN QUERY
      WITH changed AS (
        UPDATE public.presents AS p SET category_hidden = (action_name = 'hide')
        WHERE p.owner_id = gift_owner AND p.category = category_name RETURNING p.*
      ) SELECT changed.* FROM changed LIMIT 1;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.change_present_category(json, text, text, text) FROM PUBLIC;
-- If Hasura connects as a role other than the function owner, grant EXECUTE
-- to that database role explicitly. GraphQL access is configured separately.
