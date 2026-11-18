-- Phase 05: signed contract → tracked project. Run once per isolated Neon project.
BEGIN;
CREATE TABLE public.cv_projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),
 contract_id uuid NOT NULL,name text NOT NULL,reference text NOT NULL,client_name text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','on_hold','completed')),
 currency text NOT NULL DEFAULT 'JOD' CHECK(currency IN ('JOD','SAR','USD')),
 budget numeric(14,2) NOT NULL DEFAULT 0 CHECK(budget>=0),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,owner_id),UNIQUE(owner_id,contract_id),
 FOREIGN KEY(contract_id,owner_id) REFERENCES public.cv_contracts(id,owner_id)
);
CREATE TABLE public.cv_project_tasks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),project_id uuid NOT NULL,
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 160),description text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','review','done')),
 priority text NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high')),
 due_date date,position integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(project_id,owner_id) REFERENCES public.cv_projects(id,owner_id) ON DELETE CASCADE
);
CREATE TABLE public.cv_project_milestones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),project_id uuid NOT NULL,
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 160),due_date date,complete boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(project_id,owner_id) REFERENCES public.cv_projects(id,owner_id) ON DELETE CASCADE
);
CREATE TABLE public.cv_project_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),project_id uuid NOT NULL,
 label text NOT NULL CHECK(length(label) BETWEEN 1 AND 160),amount numeric(14,2) NOT NULL CHECK(amount>=0),
 currency text NOT NULL DEFAULT 'JOD' CHECK(currency IN ('JOD','SAR','USD')),
 status text NOT NULL DEFAULT 'due' CHECK(status IN ('due','paid','cancelled')),
 due_date date,paid_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(project_id,owner_id) REFERENCES public.cv_projects(id,owner_id) ON DELETE CASCADE
);
CREATE TABLE public.cv_project_changes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL DEFAULT auth.user_id(),project_id uuid NOT NULL,
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 160),description text NOT NULL DEFAULT '',
 amount numeric(14,2) NOT NULL DEFAULT 0 CHECK(amount>=0),
 status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','declined','implemented')),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(project_id,owner_id) REFERENCES public.cv_projects(id,owner_id) ON DELETE CASCADE
);
CREATE INDEX cv_project_tasks_project_status ON public.cv_project_tasks(project_id,status,position);
CREATE INDEX cv_project_payments_project_status ON public.cv_project_payments(project_id,status);
CREATE INDEX cv_projects_owner_updated ON public.cv_projects(owner_id,updated_at DESC);
DO $pol$ DECLARE t text; BEGIN
 FOR t IN SELECT unnest(ARRAY['cv_projects','cv_project_tasks','cv_project_milestones','cv_project_payments','cv_project_changes']) LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING(owner_id=(select auth.user_id())) WITH CHECK(owner_id=(select auth.user_id()))',t||'_owner',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO authenticated',t);
 END LOOP;
END $pol$;
-- No browser account can manufacture a "signed" state, or alter an already signed status.
CREATE FUNCTION public.cv_protect_signed_status() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF current_user='authenticated' AND (NEW.status='signed' AND OLD.status IS DISTINCT FROM 'signed' OR OLD.status='signed' AND NEW.status IS DISTINCT FROM 'signed') THEN
  RAISE EXCEPTION 'Signed status requires secure server-side finalization';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER cv_contract_signed_guard BEFORE UPDATE ON public.cv_contracts FOR EACH ROW EXECUTE FUNCTION public.cv_protect_signed_status();
-- Only verified signed agreements can become projects. This is an extra check; final signature proof remains a server responsibility.
CREATE FUNCTION public.cv_verify_signed_project() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.cv_contracts c WHERE c.id=NEW.contract_id AND c.owner_id=NEW.owner_id AND c.status='signed') THEN
  RAISE EXCEPTION 'An authenticated signed contract is required to activate a project';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER cv_project_signed_guard BEFORE INSERT OR UPDATE OF contract_id ON public.cv_projects FOR EACH ROW EXECUTE FUNCTION public.cv_verify_signed_project();
COMMIT;
