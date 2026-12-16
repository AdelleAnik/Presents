-- Apply after validate-presents.sql. Empty strings represent omitted values
-- in the existing NOT NULL text columns. No rows are rewritten.
ALTER TABLE public.presents
  DROP CONSTRAINT presents_price_valid,
  DROP CONSTRAINT presents_url_valid,
  ADD CONSTRAINT presents_price_valid CHECK (
    price IS NOT NULL AND (price = '' OR btrim(price) ~ '^[0-9]+([.][0-9]{1,2})?$')
  ),
  ADD CONSTRAINT presents_url_valid CHECK (
    url IS NOT NULL AND (url = '' OR btrim(url) ~*
      '^https?://([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z]([a-z0-9-]{0,61}[a-z0-9])?([/?#][^[:space:][:cntrl:]\\]*)?$')
  );

SELECT conname, convalidated, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'public.presents'::regclass
  AND conname IN ('presents_name_valid', 'presents_category_valid',
                  'presents_price_valid', 'presents_url_valid')
ORDER BY conname;
