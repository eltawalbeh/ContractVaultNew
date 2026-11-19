import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const admin=readFileSync(new URL('../src/components/WorkspaceAdmin.tsx',import.meta.url),'utf8');
const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');

test('administration uses the sidebar, not duplicate navigation tabs',()=>{
  assert.doesNotMatch(admin,/admin-tabs|Administration tabs|setTab\(/);
  assert.match(admin,/section\.title/);
  for(const section of ['clients','clauses','activity','settings'])assert.match(admin,new RegExp(section+":\\{title:"));
});
test('team access and password security belong under settings',()=>{
  assert.match(admin,/tab==='settings'/);
  assert.match(admin,/admin-team-panel/);
  assert.match(admin,/id="cv-account-security"/);
  assert.doesNotMatch(admin,/tab==='team'/);
});
test('clause save action requires title and text, with visible guidance',()=>{
  assert.match(admin,/clauseValidation=validateClauseInput\(clauseDraft\)/);
  assert.match(admin,/disabled=\{busy\|\|clauseValidation\.length>0\}/);
  assert.match(admin,/admin-required-note/);
  assert.match(admin,/admin-form-actions/);
});
test('account ellipsis is an accessible actionable menu with sign out',()=>{
  assert.match(app,/aria-label="Open account menu"/);
  assert.match(app,/aria-expanded=\{accountMenuOpen\}/);
  assert.match(app,/role="menuitem"/);
  assert.match(app,/closeOnEscape/);
  assert.match(app,/setAccountMenuOpen\(false\)/);
  assert.doesNotMatch(app,/role="menuitem"[^\n]*Workspace settings/);
  assert.match(app,/role="menuitem"[^\n]*Account security/);
  assert.match(app,/role="menuitem"[^\n]*Sign out/);
  assert.match(css,/\.cv-account-menu\{/);
});
