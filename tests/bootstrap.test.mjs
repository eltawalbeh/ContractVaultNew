import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const main=readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
const html=readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const site=JSON.parse(readFileSync(new URL('../.figma/make/site.json', import.meta.url), 'utf8'));

test('React entrypoint mounts the real app, never a blank placeholder',()=>{
  assert.match(main,/import App from ['"]\.\/App['"]/);
  assert.match(main,/ReactDOM\.createRoot\(root\)\.render/);
  assert.match(main,/<App\s*\/>/);
  assert.doesNotMatch(main,/width:\s*5px|height:\s*5px|white page/i);
});
test('HTML has a meaningful startup fallback',()=>{
  assert.match(html,/id="root"/);
  assert.match(html,/Loading Contract Vault/);
  assert.match(html,/src="\/src\/main\.tsx"/);
});
test('Figma site metadata does not request a blank page',()=>{
  assert.match(site.description,/Contract Vault/);
  assert.doesNotMatch(site.description,/white page|5\s*[×x]\s*5/i);
});
