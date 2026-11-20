-- Phase 09: explicit client lifecycle and safe directory deletion.
-- This migration is ADDITIVE. It does not delete existing client records.
-- The function is invoked only by a signed-in owner pressing Delete in the directory.
BEGIN;
CREATE OR REPLACE FUNCTION public.cv_delete_client(p_client_id uuid)
RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE v_owner text:=auth.user_id();
BEGIN
 IF v_owner IS NULL OR v_owner='' THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_client_id IS NULL THEN RAISE EXCEPTION 'Choose a client to delete'; END IF;
 PERFORM 1 FROM public.cv_clients WHERE id=p_client_id AND owner_id=v_owner FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Client not found in your workspace'; END IF;
 -- Never detach an issued, accepted or legally meaningful offer/contract.
 IF EXISTS(SELECT 1 FROM public.cv_contracts WHERE client_id=p_client_id AND owner_id=v_owner)
    OR EXISTS(SELECT 1 FROM public.cv_offers WHERE client_id=p_client_id AND owner_id=v_owner AND status<>'draft')
 THEN RAISE EXCEPTION 'Cannot delete this client: a contract or active offer is linked. Keep the record for history.'; END IF;
 -- Active invitations must be revoked before removal; do not leave distributed access to deleted directory information.
 IF EXISTS(
  SELECT 1 FROM public.cv_portal_links l
  WHERE l.owner_id=v_owner AND l.revoked_at IS NULL AND l.consumed_at IS NULL
    AND l.expires_at>clock_timestamp()
    AND ((l.kind='discovery' AND EXISTS(SELECT 1 FROM public.cv_discoveries d WHERE d.id=l.resource_id AND d.owner_id=v_owner AND d.client_id=p_client_id))
    OR (l.kind='offer' AND EXISTS(SELECT 1 FROM public.cv_offers o WHERE o.id=l.resource_id AND o.owner_id=v_owner AND o.client_id=p_client_id)))
 ) THEN RAISE EXCEPTION 'Revoke open client invitation links before deleting this client.'; END IF;
 -- Preserve drafts and their typed name, but detach the directory record they referenced.
 UPDATE public.cv_offers SET client_id=NULL,updated_at=clock_timestamp()
  WHERE client_id=p_client_id AND owner_id=v_owner AND status='draft';
 UPDATE public.cv_discoveries SET client_id=NULL,updated_at=clock_timestamp()
  WHERE client_id=p_client_id AND owner_id=v_owner;
 DELETE FROM public.cv_clients WHERE id=p_client_id AND owner_id=v_owner;
 IF NOT FOUND THEN RAISE EXCEPTION 'Client deletion was not completed'; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.cv_delete_client(uuid) FROM PUBLIC,anonymous;
GRANT EXECUTE ON FUNCTION public.cv_delete_client(uuid) TO authenticated;
COMMIT;
