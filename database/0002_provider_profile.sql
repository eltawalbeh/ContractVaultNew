-- Apply after 0001_contractvault_core.sql with Neon Auth/Data API enabled.
CREATE TABLE IF NOT EXISTS public.cv_provider_profiles (
  owner_id text PRIMARY KEY DEFAULT auth.user_id(),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cv_provider_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY cv_provider_profiles_owner ON public.cv_provider_profiles
  FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.user_id()))
  WITH CHECK (owner_id = (SELECT auth.user_id()));
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cv_provider_profiles TO authenticated;
