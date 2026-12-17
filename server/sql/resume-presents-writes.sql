-- Run as the table owner in a transaction, after all resume checks pass.
LOCK TABLE public.presents IN ACCESS EXCLUSIVE MODE;

DROP TRIGGER presents_cutover_write_pause ON public.presents;
DROP FUNCTION public.reject_presents_writes_during_cutover();
