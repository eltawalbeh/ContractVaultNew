-- Only in the separate cv_registry database. No customer tables here.
begin;
do $$ begin if current_database() <> 'cv_registry' then raise exception 'Wrong database'; end if; end $$;
create schema if not exists vault_registry;
revoke all on schema vault_registry from public, anonymous, authenticated;
create table if not exists vault_registry.operators (uid text primary key);
create table if not exists vault_registry.sites (
 host text primary key, label text, endpoint text, challenge bytea, expires_at timestamptz,
 changed_at timestamptz default now(),
 check (length(host) <= 253 and host ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$' and host <> 'contractv.figma.site')
);
revoke all on all tables in schema vault_registry from public, anonymous, authenticated;

create or replace function public.cv_setup_admin(p_action text,p_host text)
returns text language plpgsql security definer set search_path=pg_catalog as $$
declare secret text := replace(gen_random_uuid()::text,'-','');
begin
 if not exists(select 1 from vault_registry.operators where uid=auth.user_id()::text) then
   raise exception 'Owner access required';
 end if;
 if p_action='check' then return 'ok'; end if;
 if p_action='reset' then
   delete from vault_registry.sites where host=p_host;
   return 'reset';
 end if;
 if p_action is distinct from 'issue' then raise exception 'Invalid action'; end if;
 insert into vault_registry.sites(host,challenge,expires_at)
 values(p_host,sha256(convert_to(secret,'UTF8')),now()+interval '20 minutes')
 on conflict(host) do update set challenge=excluded.challenge,expires_at=excluded.expires_at;
 return secret;
end $$;

create or replace function public.cv_setup_get(p_host text)
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce((select jsonb_build_object('name',label,'base',endpoint)
 from vault_registry.sites where host=p_host and endpoint is not null),'{}'::jsonb)
$$;

create or replace function public.cv_setup_save(p_host text,p_code text,p_name text,p_base text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_base is null or length(p_base)>320 or
    p_base !~ '^https://ep-[a-z0-9-]+(\.c-[0-9]+)?\.[a-z0-9-]+\.aws\.neon\.tech/[a-zA-Z0-9_-]{1,63}$'
    or p_base like 'https://ep-billowing-mountain-bae5swjx.%'
    or p_name is null or length(trim(p_name)) not between 1 and 70 or p_name ~ '[[:cntrl:]]'
 then raise exception 'Invalid workspace'; end if;
 update vault_registry.sites set label=trim(p_name),endpoint=p_base,challenge=null,expires_at=null,changed_at=now()
 where host=p_host and expires_at>now() and challenge=sha256(convert_to(p_code,'UTF8'));
 if not found then raise exception 'Invalid or expired setup code'; end if;
 return true;
end $$;
revoke all on function public.cv_setup_admin(text,text),public.cv_setup_get(text),public.cv_setup_save(text,text,text,text) from public,anonymous,authenticated;
grant usage on schema public to anonymous, authenticated;
grant execute on function public.cv_setup_admin(text,text) to authenticated;
grant execute on function public.cv_setup_get(text),public.cv_setup_save(text,text,text,text) to anonymous,authenticated;
notify pgrst,'reload schema';
commit;