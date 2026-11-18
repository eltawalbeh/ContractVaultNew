-- Contract Vault development schema: isolated Neon project per customer instance.
-- For live client data, first configure Neon Auth + Data API with JWT claims and test policies.
-- Reapply via a migration runner, never through a public browser or stored DB password.
BEGIN;
CREATE TABLE IF NOT EXISTS cv_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id text NOT NULL DEFAULT auth.user_id(),
  legal_name text NOT NULL, company_name text, email text, phone text, address text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id,owner_id)
);
CREATE TABLE IF NOT EXISTS cv_discoveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),
  client_id uuid, service_type text NOT NULL, source text NOT NULL DEFAULT 'interview'
    CHECK (source IN ('interview','questionnaire')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','ready','archived')),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb, provider_private jsonb NOT NULL DEFAULT '{}'::jsonb,
  schema_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id,owner_id),FOREIGN KEY (client_id,owner_id) REFERENCES cv_clients(id,owner_id)
);
CREATE TABLE IF NOT EXISTS cv_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),
  discovery_id uuid,client_id uuid,title text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','revision_requested','approved','declined','expired')),
  current_version integer NOT NULL DEFAULT 1,manual_approval_note text,
  created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id,owner_id),FOREIGN KEY (discovery_id,owner_id) REFERENCES cv_discoveries(id,owner_id),
  FOREIGN KEY (client_id,owner_id) REFERENCES cv_clients(id,owner_id)
);
CREATE TABLE IF NOT EXISTS cv_offer_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),
  offer_id uuid NOT NULL,version integer NOT NULL CHECK (version>0),
  snapshot jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (offer_id,version),FOREIGN KEY (offer_id,owner_id) REFERENCES cv_offers(id,owner_id)
);
CREATE TABLE IF NOT EXISTS cv_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),
  offer_id uuid,client_id uuid,reference text NOT NULL,title text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','awaiting_signatures','signed','void','archived')),
  current_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id,owner_id),UNIQUE(owner_id,reference),
  FOREIGN KEY (offer_id,owner_id) REFERENCES cv_offers(id,owner_id),
  FOREIGN KEY (client_id,owner_id) REFERENCES cv_clients(id,owner_id)
);
CREATE TABLE IF NOT EXISTS cv_contract_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),
  contract_id uuid NOT NULL,version integer NOT NULL CHECK (version>0),
  snapshot jsonb NOT NULL,sha256_hex text,document_storage_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(contract_id,version),FOREIGN KEY(contract_id,owner_id) REFERENCES cv_contracts(id,owner_id)
);
CREATE TABLE IF NOT EXISTS cv_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),
  name text NOT NULL,category text NOT NULL,service_type text NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version>0),definition jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cv_clauses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),
  title text NOT NULL,lang text NOT NULL CHECK (lang IN ('ar','en')),
  service_type text,body text NOT NULL,active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cv_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),
  entity_type text NOT NULL,entity_id uuid NOT NULL,event_type text NOT NULL,
  event_payload jsonb NOT NULL DEFAULT '{}'::jsonb,created_at timestamptz NOT NULL DEFAULT now()
);
-- Only authenticated workspace members can see their own records.
DO $policy$
DECLARE t text;
BEGIN
 FOR t IN SELECT unnest(ARRAY['cv_clients','cv_discoveries','cv_offers','cv_contracts','cv_templates','cv_clauses']) LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (owner_id = (select auth.user_id())) WITH CHECK (owner_id = (select auth.user_id()))',t||'_owner',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO authenticated',t);
 END LOOP;
 FOR t IN SELECT unnest(ARRAY['cv_offer_versions','cv_contract_versions','cv_audit_events']) LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (owner_id = (select auth.user_id()))',t||'_select',t);
  EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.user_id()))',t||'_insert',t);
  EXECUTE format('GRANT SELECT,INSERT ON public.%I TO authenticated',t);
 END LOOP;
END $policy$;
GRANT USAGE ON SCHEMA public TO authenticated;
COMMIT;
