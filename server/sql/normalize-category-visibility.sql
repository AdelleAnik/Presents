-- Optional repair. Execute only with explicit target-specific approval, in
-- the same transaction immediately before atomic-category-visibility.sql.
LOCK TABLE public.presents IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF current_setting('presents.approve_category_visibility_normalization', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Category normalization is not approved for this transaction';
  END IF;
END;
$$;

WITH mixed AS (
  SELECT owner_id, category FROM public.presents
  GROUP BY owner_id, category HAVING bool_or(category_hidden) AND NOT bool_and(category_hidden)
)
UPDATE public.presents AS p SET category_hidden = true
FROM mixed WHERE p.owner_id = mixed.owner_id
  AND p.category IS NOT DISTINCT FROM mixed.category AND NOT p.category_hidden;
