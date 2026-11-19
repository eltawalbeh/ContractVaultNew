import {spawnSync} from 'node:child_process';
import process from 'node:process';
const CHECK_SQL=String.raw`
WITH required_triggers(name) AS (
 SELECT unnest(ARRAY[
  'cv_contract_signed_guard','cv_contract_signed_insert_guard','cv_project_signed_guard',
  'cv_attested_versions_guard','cv_lock_attested_contract'
 ])
),
required_functions(name) AS (
 SELECT unnest(ARRAY[
  'cv_issue_link','cv_revoke_link','cv_provider_attest','cv_portal_view','cv_portal_respond'
 ])
)
SELECT json_build_object(
 'tables', (SELECT count(*)::int FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'cv_%'),
 'missing_rls', COALESCE((SELECT json_agg(tablename) FROM pg_tables
    WHERE schemaname='public' AND tablename LIKE 'cv_%' AND NOT rowsecurity),'[]'::json),
 'anonymous_table_access',COALESCE((SELECT json_agg(tablename) FROM pg_tables
    WHERE schemaname='public' AND tablename LIKE 'cv_%'
      AND (has_table_privilege('anonymous',format('public.%I',tablename),'SELECT')
       OR has_table_privilege('anonymous',format('public.%I',tablename),'INSERT')
       OR has_table_privilege('anonymous',format('public.%I',tablename),'UPDATE')
       OR has_table_privilege('anonymous',format('public.%I',tablename),'DELETE'))),'[]'::json),
 'missing_triggers',COALESCE((SELECT json_agg(name) FROM required_triggers
    WHERE NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname=name AND NOT tgisinternal)),'[]'::json),
 'missing_functions',COALESCE((SELECT json_agg(name) FROM required_functions
    WHERE to_regproc('public.'||name) IS NULL),'[]'::json),
 'neon_auth_schema',to_regnamespace('neon_auth') IS NOT NULL,
 'pgcrypto_enabled',EXISTS(SELECT 1 FROM pg_extension WHERE extname='pgcrypto'),
 'anonymous_can_issue_link',has_function_privilege('anonymous','public.cv_issue_link(text,uuid,text,integer)','EXECUTE'),
 'anonymous_can_view_portal',has_function_privilege('anonymous','public.cv_portal_view(text)','EXECUTE'),
 'anonymous_can_respond_portal',has_function_privilege('anonymous','public.cv_portal_respond(text,jsonb)','EXECUTE')
)::text;
`;
export function assessDatabaseEvidence(d){
 const failures=[];
 if(!Number.isInteger(d?.tables)||d.tables<20)failures.push('Expected at least 20 cv_* application tables.');
 for(const [key,message] of [
  ['missing_rls','All application tables must have Row-Level Security enabled.'],
  ['anonymous_table_access','Anonymous role cannot have direct CRUD on application tables.'],
  ['missing_triggers','All signed-contract and project guard triggers must exist.'],
  ['missing_functions','All client portal and attestation RPCs must be installed.']
 ]){
  if(!Array.isArray(d?.[key])||d[key].length>0)failures.push(message);
 }
 if(d?.neon_auth_schema!==true)failures.push('Neon Auth schema is missing.');
 if(d?.pgcrypto_enabled!==true)failures.push('pgcrypto is missing.');
 if(d?.anonymous_can_issue_link!==false)failures.push('Anonymous role must not issue client links.');
 if(d?.anonymous_can_view_portal!==true||d?.anonymous_can_respond_portal!==true)
  failures.push('Validated anonymous portal RPC permissions are missing.');
 return {passed:failures.length===0,failures,details:d};
}
export function inspectDatabase(connectionUri){
 if(!connectionUri||!/^postgres(ql)?:\/\//.test(connectionUri))
  throw new Error('Use a server-only PostgreSQL connection URI in CV_OPERATOR_DATABASE_URL.');
 const proc=spawnSync('psql',['--no-psqlrc','--set','ON_ERROR_STOP=1','--no-align','--tuples-only',
  '--dbname',connectionUri,'--file','-'],{
  input:CHECK_SQL,encoding:'utf8',timeout:45000,stdio:['pipe','pipe','pipe']
 });
 if(proc.error||proc.status!==0)throw new Error('Database security inspection failed. Review the operator-only psql logs.');
 let data;
 try{data=JSON.parse(proc.stdout.trim())}catch{throw new Error('Database inspection produced unreadable JSON.')}
 return assessDatabaseEvidence(data);
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).pathname===new URL(import.meta.url).pathname){
 try{
  const result=inspectDatabase(process.env.CV_OPERATOR_DATABASE_URL);
  console.log(JSON.stringify(result,null,2));
  if(!result.passed)process.exitCode=1;
 }catch(e){console.error(e instanceof Error?e.message:String(e));process.exitCode=1}
}
