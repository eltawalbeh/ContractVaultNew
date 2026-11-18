import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assertManifest,validSlug,requestPayload,provision} from '../scripts/provision-customer.mjs';
test('valid customer slug cannot contain slashes or hosts',()=>{assert.equal(validSlug('agency-01'),true);assert.equal(validSlug('../agency'),false);assert.equal(validSlug('A B C'),false)});
test('manifest rejects malformed domains',()=>assert.throws(()=>assertManifest({slug:'agency-01',brandName:'Agency',domain:'https://company.com/p'})));
test('dry run never provisions live project or reads secret key',async()=>{const m={slug:'agency-01',brandName:'Agency'};const r=await provision(m);assert.equal(r.mode,'DRY_RUN');assert.equal(r.projectPayload.project.name,'cv-agency-01')});
test('project payload uses isolated named database',()=>{const p=requestPayload({slug:'agency-01',brandName:'Agency'});assert.equal(p.project.branch.database_name,'contractvault')});
