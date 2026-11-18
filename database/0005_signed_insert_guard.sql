-- Prevent browser users from directly inserting a contract marked as signed.
-- Final signature state must only be recorded by a verified server-side finalization flow.
BEGIN;
CREATE FUNCTION public.cv_reject_client_signed_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF current_user = 'authenticated' AND NEW.status = 'signed' THEN
   RAISE EXCEPTION 'Signed status requires secure server-side finalization';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER cv_contract_signed_insert_guard
BEFORE INSERT ON public.cv_contracts
FOR EACH ROW EXECUTE FUNCTION public.cv_reject_client_signed_insert();
COMMIT;
