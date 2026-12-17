-- Legacy visibility bootstrap. For the atomic upgrade and current Hasura
-- permissions, follow atomic-category-visibility.md.
-- Run in Hasura Data > SQL, default source. Leave transactions enabled.
-- Before allowing user updates to this field, change the anonymous SELECT
-- filter on presents to require BOTH is_public = true AND category_hidden = false.
-- Then enable category_hidden on user SELECT and UPDATE only.
ALTER TABLE public.presents
  ADD COLUMN IF NOT EXISTS category_hidden boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.inherit_presents_category_visibility()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  destination_hidden boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.category IS NOT DISTINCT FROM OLD.category
       AND NEW.owner_id IS NOT DISTINCT FROM OLD.owner_id THEN
      RETURN NEW;
    END IF;
  END IF;

  SELECT bool_or(p.category_hidden) INTO destination_hidden
    FROM public.presents p
    WHERE p.owner_id = NEW.owner_id AND p.category = NEW.category;

  -- New gifts inherit the destination. Renaming a hidden category keeps it hidden.
  NEW.category_hidden := coalesce(destination_hidden, NEW.category_hidden, false);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS inherit_presents_category_visibility ON public.presents;
CREATE TRIGGER inherit_presents_category_visibility
BEFORE INSERT OR UPDATE OF category, owner_id ON public.presents
FOR EACH ROW EXECUTE FUNCTION public.inherit_presents_category_visibility();

SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'presents' AND column_name = 'category_hidden';
