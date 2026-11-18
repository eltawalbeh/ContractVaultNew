const ts=require('typescript');
const fs=require('node:fs');
const path=require('node:path');
const {test}=require('node:test');
const assert=require('node:assert/strict');
require.extensions['.ts']=function(module,file){
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 module._compile(js,file);
};
const {calendarCells,dateISO,sortByDueDate,countCompleted}=require('../src/projects/schedule.ts');
test('month view begins on Monday and always includes 42 dates',()=>{
 const dates=calendarCells(new Date(Date.UTC(2026,10,1)));
 assert.equal(dates.length,42);assert.equal(dates[0].getUTCDay(),1);
 assert.equal(dateISO(dates[0]),'2026-10-26');assert.equal(dateISO(dates[41]),'2026-12-06');
});
test('leap-day dates survive UTC calendar generation',()=>{
 const dates=calendarCells(new Date(Date.UTC(2028,1,1))).map(dateISO);
 assert(dates.includes('2028-02-29'));
});
test('timeline sorts only tasks with due dates',()=>{
 const tasks=[{dueDate:'2026-12-10',status:'done'},{dueDate:null,status:'todo'},{dueDate:'2026-11-03',status:'in_progress'}];
 assert.deepEqual(sortByDueDate(tasks).map(x=>x.dueDate),['2026-11-03','2026-12-10']);
 assert.equal(countCompleted(tasks),1);
});
