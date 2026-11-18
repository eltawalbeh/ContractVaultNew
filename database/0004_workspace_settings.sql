-- Phase 06: owner-managed branding and domain requests. A domain request does not activate DNS or TLS.
BEGIN;
CREATE TABLE public.cv_workspace_settings (
 owner_id text PRIMARY KEY DEFAULT auth.user_id(),brand_name text NOT NULL DEFAULT 'Contract Vault',
 brand_color text NOT NULL DEFAULT '#6c5ce7' CHECK(brand_color ~ '^#[A-Fa-f0-9]{6}$'),
 logo_url text NOT NULL DEFAULT '',preferred_locale text NOT NULL DEFAULT 'en' CHECK(preferred_locale IN ('en','ar')),
 domain_request text NOT NULL DEFAULT '',
 domain_status text NOT NULL DEFAULT 'not_requested' CHECK(domain_status IN ('not_requested','pending','verified','active','rejected')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cv_workspace_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY cv_workspace_settings_owner ON public.cv_workspace_settings FOR ALL TO authenticated
 USING (owner_id=(SELECT auth.user_id())) WITH CHECK(owner_id=(SELECT auth.user_id()));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.cv_workspace_settings TO authenticated;
-- Client browser requests must never claim domain verification or activation.
CREATE FUNCTION public.cv_domain_status_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF current_user='authenticated' AND NEW.domain_status NOT IN ('pending','not_requested') THEN
  RAISE EXCEPTION 'DNS verification and activation require operator-side validation';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER cv_domain_guard BEFORE INSERT OR UPDATE ON public.cv_workspace_settings FOR EACH ROW EXECUTE FUNCTION public.cv_domain_status_guard();
COMMIT;
