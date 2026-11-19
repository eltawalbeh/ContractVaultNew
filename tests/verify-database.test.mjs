import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessDatabaseEvidence,inspectDatabase} from '../scripts/verify-database.mjs';
const evidence={tables:20,missing_rls:[],anonymous_table_access:[],missing_triggers:[],missing_functions:[],
 neon_auth_schema:true,pgcrypto_enabled:true,anonymous_can_issue_link:false,
 anonymous_can_view_portal:true,anonymous_can_respond_portal:true};
test('fully protected database evidence passes security assessment',()=>{
 assert.equal(assessDatabaseEvidence(evidence).passed,true);
});
test('missing RLS or broad anonymous grants fail the release gate',()=>{
 for(const patch of [{missing_rls:['cv_clients']},{anonymous_table_access:['cv_contracts']},
  {missing_triggers:['cv_contract_signed_guard']},{anonymous_can_issue_link:true},{tables:19}]){
  assert.equal(assessDatabaseEvidence({...evidence,...patch}).passed,false);
 }
});
test('operator database inspection will not accept frontend HTTPS or missing DB secret',()=>{
 assert.throws(()=>inspectDatabase('https://public.neon.tech/contractvault'),/server-only/);
 assert.throws(()=>inspectDatabase(undefined),/server-only/);
});
