import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../../src/workspace.ts',import.meta.url),'utf8');
const code = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText;
const {calendarTitle} = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
test('calendar titles omit scheduling suffixes without removing agenda text',()=>{
  assert.equal(calendarTitle('Meeting with Manav (12:00, 2027-11-23)'),'Meeting with Manav');
  assert.equal(calendarTitle('Meeting with Manav (2027-11-23, 12:00)'),'Meeting with Manav');
  assert.equal(calendarTitle('Meeting with Manav on 2026-11-23 at 12:00'),'Meeting with Manav');
  assert.equal(calendarTitle('Meet Manav about the quarterly report'),'Meet Manav about the quarterly report');
  assert.equal(calendarTitle('Review (Quarterly report)'),'Review (Quarterly report)');
  assert.equal(calendarTitle('Review 2027 budget'),'Review 2027 budget');
});
