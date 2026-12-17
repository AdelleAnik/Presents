-- First apply the rollback Hasura metadata and serve the previous UI.
-- Run in a transaction. Keep the lock and statement guard in place so the
-- previous UI's cached-ID writes either update a whole category or abort.
-- Keep any repaired flags. Restoring historical flags can republish gifts.
DROP FUNCTION public.change_present_category(json, text, text, text);
