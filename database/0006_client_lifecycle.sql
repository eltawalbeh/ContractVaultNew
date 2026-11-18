-- Phases 02–05: capability-based client responses and two-party contract attestation.
-- Apply to one isolated Neon instance. Never expose client data tables to anonymous.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;

CREATE TABLE IF NOT EXISTS public.cv_portal_links (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('discovery','offer','contract','project')),
 resource_id uuid NOT NULL,
 resource_version integer NOT NULL DEFAULT 1 CHECK(resource_version>0),
 recipient_email text NOT NULL,
 token_hash text NOT NULL UNIQUE CHECK(length(token_hash)=64),
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 consumed_at timestamptz,
 revoked_at timestamptz,
 CHECK(expires_at>created_at)
);
CREATE INDEX IF NOT EXISTS cv_portal_links_owner ON public.cv_portal_links(owner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS cv_portal_links_resource ON public.cv_portal_links(owner_id,kind,resource_id);

CREATE TABLE IF NOT EXISTS public.cv_portal_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id text NOT NULL,
 link_id uuid NOT NULL REFERENCES public.cv_portal_links(id),
 kind text NOT NULL,
 resource_id uuid NOT NULL,
 decision text NOT NULL,
 detail jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS cv_portal_events_owner ON public.cv_portal_events(owner_id,created_at DESC);

CREATE TABLE IF NOT EXISTS public.cv_contract_signatures (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id text NOT NULL,
 contract_id uuid NOT NULL,
 version integer NOT NULL CHECK(version>0),
 side text NOT NULL CHECK(side IN ('provider','client')),
 signer_name text NOT NULL CHECK(length(trim(signer_name)) BETWEEN 2 AND 160),
 signer_email text NOT NULL,
 consent_statement text NOT NULL,
 document_sha256 text NOT NULL CHECK(length(document_sha256)=64),
 link_id uuid REFERENCES public.cv_portal_links(id),
 signed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(contract_id,version,side),
 FOREIGN KEY(contract_id,owner_id) REFERENCES public.cv_contracts(id,owner_id)
);
CREATE INDEX IF NOT EXISTS cv_contract_signatures_owner ON public.cv_contract_signatures(owner_id,contract_id);

CREATE TABLE IF NOT EXISTS public.cv_milestone_approvals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id text NOT NULL,
 project_id uuid NOT NULL,
 milestone_id uuid NOT NULL,
 link_id uuid NOT NULL REFERENCES public.cv_portal_links(id),
 reviewer_name text NOT NULL,
 decision text NOT NULL CHECK(decision IN ('approved','changes_requested')),
 feedback text NOT NULL DEFAULT '',
 decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(project_id,owner_id) REFERENCES public.cv_projects(id,owner_id)
);
CREATE INDEX IF NOT EXISTS cv_milestone_approvals_owner ON public.cv_milestone_approvals(owner_id,project_id,decided_at DESC);

-- No client-facing table grants. Only the narrowly validated RPCs below are callable anonymously.
DO $rls$ DECLARE t text; BEGIN
 FOR t IN SELECT unnest(ARRAY['cv_portal_links','cv_portal_events','cv_contract_signatures','cv_milestone_approvals']) LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anonymous, authenticated',t);
  EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING(owner_id=(select auth.user_id()))',t||'_read',t);
  EXECUTE format('GRANT SELECT ON TABLE public.%I TO authenticated',t);
 END LOOP;
END $rls$;

CREATE OR REPLACE FUNCTION public.cv_hash_capability(p_token text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT encode(public.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
$$;

-- Never trust caller-originated owner ids. The subject comes only from the verified JWT.
CREATE OR REPLACE FUNCTION public.cv_issue_link(p_kind text,p_resource uuid,p_email text,p_hours integer DEFAULT 168)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_owner text:=auth.user_id();v_email text:=lower(trim(p_email));v_token text;v_version integer:=1;v_now timestamptz:=clock_timestamp();v_snap jsonb;v_existing jsonb;v_state text;v_link uuid;
BEGIN
 IF v_owner IS NULL OR v_owner='' THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_kind NOT IN ('discovery','offer','contract','project') OR p_hours NOT BETWEEN 1 AND 720 THEN RAISE EXCEPTION 'Invalid link configuration'; END IF;
 IF length(v_email)>254 OR v_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Enter a valid client email'; END IF;
 IF p_kind='discovery' THEN
  PERFORM 1 FROM public.cv_discoveries WHERE id=p_resource AND owner_id=v_owner AND status<>'archived' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Discovery unavailable';END IF;
 ELSIF p_kind='offer' THEN
  SELECT status,current_version INTO v_state,v_version FROM public.cv_offers WHERE id=p_resource AND owner_id=v_owner FOR UPDATE;
  IF NOT FOUND OR v_state NOT IN ('draft','sent','revision_requested') THEN RAISE EXCEPTION 'Offer is not available for client review'; END IF;
  SELECT provider_private->'offer' INTO v_snap FROM public.cv_discoveries WHERE id=p_resource AND owner_id=v_owner;
  IF v_snap IS NULL OR jsonb_typeof(v_snap)<>'object' OR (v_snap->>'version')::int IS DISTINCT FROM v_version THEN
   RAISE EXCEPTION 'Save the current offer before sharing';
  END IF;
  SELECT snapshot INTO v_existing FROM public.cv_offer_versions WHERE offer_id=p_resource AND version=v_version;
  IF v_existing IS NOT NULL AND (v_existing - 'status') IS DISTINCT FROM (v_snap - 'status') THEN
    RAISE EXCEPTION 'This offer version is frozen. Create a revision before changing its content';
  END IF;
  IF v_existing IS NULL THEN
    INSERT INTO public.cv_offer_versions(owner_id,offer_id,version,snapshot) VALUES(v_owner,p_resource,v_version,v_snap);
  END IF;
  UPDATE public.cv_offers SET status='sent',updated_at=v_now WHERE id=p_resource AND owner_id=v_owner;
  UPDATE public.cv_discoveries SET provider_private=jsonb_set(provider_private,'{offer,status}','"sent"'::jsonb,true),updated_at=v_now
   WHERE id=p_resource AND owner_id=v_owner;
 ELSIF p_kind='contract' THEN
  SELECT status,current_version INTO v_state,v_version FROM public.cv_contracts WHERE id=p_resource AND owner_id=v_owner FOR UPDATE;
  IF NOT FOUND OR v_state<>'awaiting_signatures' THEN RAISE EXCEPTION 'Sign as provider before sharing this agreement'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.cv_contract_signatures WHERE contract_id=p_resource AND version=v_version AND side='provider' AND owner_id=v_owner) THEN
   RAISE EXCEPTION 'Provider attestation is missing';
  END IF;
  SELECT snapshot INTO v_snap FROM public.cv_contract_versions WHERE contract_id=p_resource AND version=v_version AND owner_id=v_owner;
  IF lower(coalesce(v_snap#>>'{client,email}',''))<>v_email THEN RAISE EXCEPTION 'Recipient must match the contract client email'; END IF;
 ELSE
  PERFORM 1 FROM public.cv_projects p JOIN public.cv_contracts c ON c.id=p.contract_id AND c.owner_id=p.owner_id
   WHERE p.id=p_resource AND p.owner_id=v_owner AND c.status='signed';
  IF NOT FOUND THEN RAISE EXCEPTION 'A signed contract is required for client project access';END IF;
  SELECT v.snapshot INTO v_snap FROM public.cv_projects p JOIN public.cv_contract_versions v ON v.contract_id=p.contract_id
   JOIN public.cv_contracts c ON c.id=p.contract_id AND c.current_version=v.version
   WHERE p.id=p_resource AND p.owner_id=v_owner;
  IF lower(coalesce(v_snap#>>'{client,email}',''))<>v_email THEN RAISE EXCEPTION 'Recipient must match the contracted client email';END IF;
 END IF;
 v_token:=encode(public.gen_random_bytes(32),'hex');
 INSERT INTO public.cv_portal_links(owner_id,kind,resource_id,resource_version,recipient_email,token_hash,expires_at)
 VALUES(v_owner,p_kind,p_resource,v_version,v_email,public.cv_hash_capability(v_token),v_now+make_interval(hours=>p_hours)) RETURNING id INTO v_link;
 RETURN jsonb_build_object('token',v_token,'id',v_link,'kind',p_kind,'expires_at',v_now+make_interval(hours=>p_hours));
END $$;

CREATE OR REPLACE FUNCTION public.cv_revoke_link(p_link_id uuid)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF auth.user_id() IS NULL THEN RAISE EXCEPTION 'Authentication required';END IF;
 UPDATE public.cv_portal_links SET revoked_at=clock_timestamp() WHERE id=p_link_id AND owner_id=auth.user_id() AND revoked_at IS NULL;
 RETURN FOUND;
END $$;

-- Prepare an immutable contract version and record the provider's explicit attestation.
CREATE OR REPLACE FUNCTION public.cv_provider_attest(p_contract uuid,p_name text,p_confirm boolean)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_owner text:=auth.user_id();v_status text;v_ver int;v_document jsonb;v_hash text;v_email text;
BEGIN
 IF v_owner IS NULL OR NOT p_confirm OR length(trim(p_name)) NOT BETWEEN 2 AND 160 THEN RAISE EXCEPTION 'Authenticated explicit consent and legal name required'; END IF;
 SELECT status,current_version INTO v_status,v_ver FROM public.cv_contracts WHERE id=p_contract AND owner_id=v_owner FOR UPDATE;
 IF NOT FOUND OR v_status NOT IN('draft','review') THEN RAISE EXCEPTION 'Only a new draft can be attested';END IF;
 SELECT snapshot INTO v_document FROM public.cv_contract_versions WHERE owner_id=v_owner AND contract_id=p_contract AND version=v_ver;
 IF v_document IS NULL OR coalesce(v_document#>>'{provider,name}','')='' OR coalesce(v_document#>>'{client,name}','')='' OR coalesce(v_document#>>'{client,email}','')='' THEN
  RAISE EXCEPTION 'Save a contract with both parties and the client email first';
 END IF;
 v_hash:=public.cv_hash_capability(v_document::text);
 v_email:=coalesce(v_document#>>'{provider,email}','');
 UPDATE public.cv_contract_versions SET sha256_hex=v_hash WHERE contract_id=p_contract AND version=v_ver;
 INSERT INTO public.cv_contract_signatures(owner_id,contract_id,version,side,signer_name,signer_email,consent_statement,document_sha256)
 VALUES(v_owner,p_contract,v_ver,'provider',trim(p_name),v_email,'I reviewed and electronically attested this exact contract version.',v_hash);
 UPDATE public.cv_contracts SET status='awaiting_signatures',updated_at=clock_timestamp() WHERE id=p_contract;
 RETURN jsonb_build_object('status','awaiting_signatures','version',v_ver,'sha256',v_hash);
END $$;

-- Reject edits to the contract snapshot once either party attests it.
CREATE OR REPLACE FUNCTION public.cv_freeze_attested_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE v_id uuid;
BEGIN
 v_id:=CASE WHEN TG_OP='DELETE' THEN OLD.contract_id ELSE NEW.contract_id END;
 IF EXISTS(SELECT 1 FROM public.cv_contract_signatures WHERE contract_id=v_id) THEN
   RAISE EXCEPTION 'Attested contract versions are immutable. Use a signed addendum.';
 END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER cv_attested_versions_guard BEFORE INSERT OR UPDATE OR DELETE ON public.cv_contract_versions
FOR EACH ROW EXECUTE FUNCTION public.cv_freeze_attested_version();

CREATE OR REPLACE FUNCTION public.cv_portal_view(p_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_link public.cv_portal_links%ROWTYPE;v_payload jsonb;v_status text;v_name text;v_details jsonb;
BEGIN
 IF p_token !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid or expired link';END IF;
 SELECT * INTO v_link FROM public.cv_portal_links WHERE token_hash=public.cv_hash_capability(p_token)
  AND revoked_at IS NULL AND consumed_at IS NULL AND expires_at>clock_timestamp();
 IF NOT FOUND THEN RAISE EXCEPTION 'Invalid or expired link'; END IF;
 IF v_link.kind='discovery' THEN
  SELECT jsonb_build_object('service',service_type,'answers',jsonb_build_object('goal',answers->'goal','audience',answers->'audience','priority',answers->'priority','content',answers->'content','languages',answers->'languages','updates',answers->'updates','selling',answers->'selling','assets',answers->'assets','design',answers->'design','timeline',answers->'timeline')),provider_private->>'clientName',status
   INTO v_payload,v_name,v_status FROM public.cv_discoveries WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
 ELSIF v_link.kind='offer' THEN
  SELECT snapshot INTO v_payload FROM public.cv_offer_versions WHERE offer_id=v_link.resource_id AND version=v_link.resource_version AND owner_id=v_link.owner_id;
  SELECT provider_private->>'clientName' INTO v_name FROM public.cv_discoveries WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
  SELECT status INTO v_status FROM public.cv_offers WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
  v_payload:=v_payload-'status';
 ELSIF v_link.kind='contract' THEN
  SELECT snapshot INTO v_payload FROM public.cv_contract_versions WHERE contract_id=v_link.resource_id AND version=v_link.resource_version AND owner_id=v_link.owner_id;
  SELECT status INTO v_status FROM public.cv_contracts WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
  v_name:=coalesce(v_payload#>>'{client,name}','');
  SELECT jsonb_build_object('provider_attested',bool_or(side='provider'),'document_sha256',max(document_sha256)) INTO v_details
    FROM public.cv_contract_signatures WHERE contract_id=v_link.resource_id AND version=v_link.resource_version;
  v_payload:=jsonb_build_object('contract',v_payload,'evidence',coalesce(v_details,'{}'::jsonb));
 ELSE
  SELECT jsonb_build_object('project',jsonb_build_object('id',p.id,'name',p.name,'reference',p.reference,'client',p.client_name,'status',p.status),
   'milestones',coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'due_date',m.due_date,'complete',m.complete) ORDER BY m.created_at)
    FROM public.cv_project_milestones m WHERE m.project_id=p.id AND m.owner_id=p.owner_id),'[]'::jsonb),
   'tasks',coalesce((SELECT jsonb_agg(jsonb_build_object('title',t.title,'status',t.status,'due_date',t.due_date) ORDER BY t.position)
    FROM public.cv_project_tasks t WHERE t.project_id=p.id AND t.owner_id=p.owner_id),'[]'::jsonb)),p.client_name,p.status
   INTO v_payload,v_name,v_status FROM public.cv_projects p WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
 END IF;
 IF v_payload IS NULL THEN RAISE EXCEPTION 'Resource unavailable';END IF;
 RETURN jsonb_build_object('kind',v_link.kind,'version',v_link.resource_version,'recipient_email',v_link.recipient_email,
  'client_name',coalesce(v_name,''),'status',coalesce(v_status,'draft'),'expires_at',v_link.expires_at,'data',v_payload);
END $$;

-- Validated responses are transactional and the capability is consumed exactly once.
CREATE OR REPLACE FUNCTION public.cv_portal_respond(p_token text,p_body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_link public.cv_portal_links%ROWTYPE;v_decision text;v_name text;v_answers jsonb;v_service text;v_field record;v_option jsonb;v_item jsonb;v_allowed jsonb:=jsonb_build_object(
 'goal',jsonb_build_array('leads','sales','awareness','operations','education'),
 'audience',jsonb_build_array('consumers','businesses','both','internal'),
 'priority',jsonb_build_array('speed','quality','budget','flexibility'),
 'content',jsonb_build_array('client','provider','mixed'),
 'languages',jsonb_build_array('ar','en','both'),
 'updates',jsonb_build_array('rare','monthly','weekly'),
 'selling',jsonb_build_array('catalog','chat','checkout'),
 'assets',jsonb_build_array('logo','images','copy','none'),
 'design',jsonb_build_array('audit','screens','prototype','research'),
 'timeline',jsonb_build_array('now','month','later'));
 v_status text;v_snap jsonb;v_hash text;v_milestone uuid;v_project public.cv_projects%ROWTYPE;
BEGIN
 IF p_token !~ '^[0-9a-f]{64}$' OR p_body IS NULL OR jsonb_typeof(p_body)<>'object' OR pg_column_size(p_body)>16384 THEN
  RAISE EXCEPTION 'Invalid or expired link';END IF;
 SELECT * INTO v_link FROM public.cv_portal_links WHERE token_hash=public.cv_hash_capability(p_token) FOR UPDATE;
 IF NOT FOUND OR v_link.revoked_at IS NOT NULL OR v_link.consumed_at IS NOT NULL OR v_link.expires_at<=clock_timestamp() THEN
  RAISE EXCEPTION 'Invalid or expired link';END IF;
 v_decision:=p_body->>'decision';v_name:=trim(coalesce(p_body->>'name',''));
 IF v_link.kind='discovery' THEN
  v_answers:=p_body->'answers';
  IF jsonb_typeof(v_answers)<>'object' OR pg_column_size(v_answers)>8192 THEN RAISE EXCEPTION 'Invalid questionnaire answers';END IF;
  SELECT service_type INTO v_service FROM public.cv_discoveries WHERE id=v_link.resource_id AND owner_id=v_link.owner_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Discovery no longer available';END IF;
  FOR v_field IN SELECT key,value FROM jsonb_each(v_answers) LOOP
    v_option:=v_allowed->v_field.key;
    IF v_option IS NULL OR jsonb_typeof(v_field.value)<>'array' OR jsonb_array_length(v_field.value)>8 THEN RAISE EXCEPTION 'Invalid questionnaire selection';END IF;
    IF v_field.key<>'assets' AND jsonb_array_length(v_field.value)>1 THEN RAISE EXCEPTION 'Only one answer allowed';END IF;
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_field.value) LOOP
      IF jsonb_typeof(v_item)<>'string' OR NOT v_option @> jsonb_build_array(v_item) THEN RAISE EXCEPTION 'Unrecognized questionnaire choice';END IF;
    END LOOP;
  END LOOP;
  IF NOT (v_answers ?& ARRAY['goal','audience','priority','content']) OR jsonb_array_length(v_answers->'goal')<>1 OR jsonb_array_length(v_answers->'audience')<>1 OR jsonb_array_length(v_answers->'priority')<>1 OR jsonb_array_length(v_answers->'content')<>1 THEN RAISE EXCEPTION 'Complete required questionnaire questions';END IF;
  IF v_service IN ('corporate','landing','portfolio','ecommerce','webapp') AND (NOT (v_answers ? 'languages') OR jsonb_array_length(v_answers->'languages')<>1) THEN RAISE EXCEPTION 'Please choose a language'; END IF;
  UPDATE public.cv_discoveries SET answers=coalesce(answers,'{}'::jsonb)||v_answers,source='questionnaire',updated_at=clock_timestamp()
  WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
  v_decision:='questionnaire_submitted';
 ELSIF v_link.kind='offer' THEN
  IF v_decision NOT IN('approved','revision_requested','declined') OR length(v_name) NOT BETWEEN 2 AND 160 THEN RAISE EXCEPTION 'Choose a decision and enter your name';END IF;
  IF v_decision='approved' AND (p_body->>'consent') IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Explicit agreement is required';END IF;
  SELECT status INTO v_status FROM public.cv_offers WHERE id=v_link.resource_id AND owner_id=v_link.owner_id AND current_version=v_link.resource_version FOR UPDATE;
  IF v_status IS DISTINCT FROM 'sent' THEN RAISE EXCEPTION 'This offer version is no longer open';END IF;
  UPDATE public.cv_offers SET status=v_decision,manual_approval_note=NULL,updated_at=clock_timestamp() WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
  UPDATE public.cv_discoveries SET provider_private=jsonb_set(provider_private,'{offer,status}',to_jsonb(v_decision),true),updated_at=clock_timestamp()
  WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
  IF v_decision='approved' THEN
   UPDATE public.cv_discoveries SET provider_private=jsonb_set(provider_private,'{approvedExternallyAt}',to_jsonb(clock_timestamp()),true) WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
  END IF;
 ELSIF v_link.kind='contract' THEN
  IF v_decision<>'sign' OR length(v_name) NOT BETWEEN 2 AND 160 OR (p_body->>'consent') IS DISTINCT FROM 'true' THEN
   RAISE EXCEPTION 'Explicit signature consent and your full legal name are required';END IF;
  SELECT status INTO v_status FROM public.cv_contracts WHERE id=v_link.resource_id AND owner_id=v_link.owner_id AND current_version=v_link.resource_version FOR UPDATE;
  IF v_status IS DISTINCT FROM 'awaiting_signatures' THEN RAISE EXCEPTION 'This contract version is no longer open for signing';END IF;
  SELECT snapshot,sha256_hex INTO v_snap,v_hash FROM public.cv_contract_versions
    WHERE contract_id=v_link.resource_id AND version=v_link.resource_version AND owner_id=v_link.owner_id;
  IF v_snap IS NULL OR v_hash IS NULL OR v_hash<>public.cv_hash_capability(v_snap::text) THEN RAISE EXCEPTION 'Contract integrity check failed';END IF;
  IF lower(coalesce(v_snap#>>'{client,email}',''))<>v_link.recipient_email THEN RAISE EXCEPTION 'Recipient mismatch';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.cv_contract_signatures WHERE contract_id=v_link.resource_id AND owner_id=v_link.owner_id AND version=v_link.resource_version AND side='provider' AND document_sha256=v_hash) THEN
   RAISE EXCEPTION 'Provider attestation required';END IF;
  INSERT INTO public.cv_contract_signatures(owner_id,contract_id,version,side,signer_name,signer_email,consent_statement,document_sha256,link_id)
   VALUES(v_link.owner_id,v_link.resource_id,v_link.resource_version,'client',v_name,v_link.recipient_email,
    'I agree to electronically sign this exact contract version and accept its terms (one-time invitation link, no independent identity verification).',v_hash,v_link.id);
  UPDATE public.cv_contracts SET status='signed',updated_at=clock_timestamp() WHERE id=v_link.resource_id AND owner_id=v_link.owner_id;
  v_decision:='signed';
 ELSE
  IF v_decision NOT IN ('approved','changes_requested') OR length(v_name) NOT BETWEEN 2 AND 160 THEN RAISE EXCEPTION 'A reviewer name and decision are required'; END IF;
  SELECT * INTO v_project FROM public.cv_projects WHERE id=v_link.resource_id AND owner_id=v_link.owner_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Project unavailable';END IF;
  IF (p_body->>'milestone_id') IS NULL OR (p_body->>'milestone_id') !~* '^[a-f0-9-]{36}$' THEN RAISE EXCEPTION 'Choose a milestone';END IF;
  v_milestone:=(p_body->>'milestone_id')::uuid;
  PERFORM 1 FROM public.cv_project_milestones WHERE id=v_milestone AND project_id=v_link.resource_id AND owner_id=v_link.owner_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Milestone unavailable';END IF;
  INSERT INTO public.cv_milestone_approvals(owner_id,project_id,milestone_id,link_id,reviewer_name,decision,feedback)
   VALUES(v_link.owner_id,v_link.resource_id,v_milestone,v_link.id,v_name,v_decision,left(coalesce(p_body->>'feedback',''),2000));
  IF v_decision='approved' THEN
   UPDATE public.cv_project_milestones SET complete=true WHERE id=v_milestone AND owner_id=v_link.owner_id;
  END IF;
 END IF;
 UPDATE public.cv_portal_links SET consumed_at=clock_timestamp() WHERE id=v_link.id;
 INSERT INTO public.cv_portal_events(owner_id,link_id,kind,resource_id,decision,detail)
 VALUES(v_link.owner_id,v_link.id,v_link.kind,v_link.resource_id,v_decision,
  jsonb_build_object('signer_name',v_name,'resource_version',v_link.resource_version,'verification_method','one_time_capability_link','identity_verified',false,'feedback',left(coalesce(p_body->>'feedback',''),2000)));
 RETURN jsonb_build_object('ok',true,'decision',v_decision,'kind',v_link.kind,'recorded_at',clock_timestamp());
END $$;

-- Least-privilege RPC access. Do not grant anonymous table access.
REVOKE ALL ON FUNCTION public.cv_hash_capability(text) FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.cv_issue_link(text,uuid,text,integer) FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.cv_revoke_link(uuid) FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.cv_provider_attest(uuid,text,boolean) FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.cv_portal_view(text) FROM PUBLIC, anonymous, authenticated;
REVOKE ALL ON FUNCTION public.cv_portal_respond(text,jsonb) FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.cv_issue_link(text,uuid,text,integer),public.cv_revoke_link(uuid),public.cv_provider_attest(uuid,text,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cv_portal_view(text),public.cv_portal_respond(text,jsonb) TO anonymous;
GRANT USAGE ON SCHEMA public TO anonymous;
COMMIT;
