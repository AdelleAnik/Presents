-- Install and commit before the cutover. The lock drains in-flight gift writes.
-- Run as the table owner in a transaction.
LOCK TABLE public.presents IN ACCESS EXCLUSIVE MODE;

CREATE FUNCTION public.reject_presents_writes_during_cutover()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'presents_writes_paused_for_cutover';
END;
$$;

CREATE TRIGGER presents_cutover_write_pause
BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.presents
FOR EACH STATEMENT EXECUTE FUNCTION public.reject_presents_writes_during_cutover();

ALTER TABLE public.presents ENABLE ALWAYS TRIGGER presents_cutover_write_pause;
