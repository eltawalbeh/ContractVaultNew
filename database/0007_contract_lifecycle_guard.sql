-- Prevent authenticated browser accounts from reverting a provider-attested contract.
-- Signing is finalized only by verified server-side SECURITY DEFINER workflows.
BEGIN;
CREATE OR REPLACE FUNCTION public.cv_lock_attested_contract() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF current_user='authenticated' AND OLD.status IN ('awaiting_signatures','signed') THEN
  RAISE EXCEPTION 'Attested or signed agreements are immutable; use a new agreement/addendum';
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER cv_lock_attested_contract BEFORE UPDATE ON public.cv_contracts
 FOR EACH ROW EXECUTE FUNCTION public.cv_lock_attested_contract();
COMMIT;
