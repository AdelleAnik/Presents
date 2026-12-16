-- Run once in Hasura > Data > SQL on the default source.
-- One atomic statement. Existing rows are checked and never rewritten.
ALTER TABLE public.presents
  ADD CONSTRAINT presents_name_valid CHECK (
    name IS NOT NULL AND name ~ U&'[^[:space:][:cntrl:]\00A0\200B\FEFF]'
  ),
  ADD CONSTRAINT presents_category_valid CHECK (
    category IS NOT NULL AND category ~ U&'[^[:space:][:cntrl:]\00A0\200B\FEFF]'
  ),
  ADD CONSTRAINT presents_price_valid CHECK (
    price IS NOT NULL AND btrim(price) ~ '^[0-9]+([.][0-9]{1,2})?$'
  ),
  ADD CONSTRAINT presents_url_valid CHECK (
    url IS NOT NULL AND btrim(url) ~*
      '^https?://([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z]([a-z0-9-]{0,61}[a-z0-9])?([/?#][^[:space:][:cntrl:]\\]*)?$'
  );

SELECT conname, convalidated
FROM pg_constraint
WHERE conrelid = 'public.presents'::regclass
  AND conname IN ('presents_name_valid', 'presents_category_valid',
                  'presents_price_valid', 'presents_url_valid')
ORDER BY conname;
