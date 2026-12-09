import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../src/search.ts', import.meta.url), 'utf8');
const javascript = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const { filterFiles, filterFindings, initialFilters, sourcesFor, folderOptions, matchesDateRanges } = await import('data:text/javascript;base64,' + Buffer.from(javascript).toString('base64'));
const now = new Date(2026, 10, 19, 12);
const files = [
  { fileId: 'today', filename: 'Release plan.docx', folder: '/Documents/Today', modifiedAt: '2026-11-19T09:00:00Z', appId: 'word', status: 'processed', excerpt: 'Arrange support coverage with Alex.' },
  { fileId: 'older', filename: 'Background.md', folder: '/Documents/Archive/Project', modifiedAt: '2026-11-01T09:00:00Z', appId: 'notepad', status: 'skipped', excerpt: 'Earlier project decisions.' },
];
const note = (id, sources) => ({ type: 'organised_note', findingId: id, fileId: sources[0].fileId, filename: sources[0].filename, sources, body: 'Project context', suggestedTitles: ['Context', 'Actions', 'Plan'], suggestedTags: ['handover'] });
const findings = [note('new-note', [files[0]]), note('old-note', [files[1]]), note('combined', files)];
const filters = changes => ({ ...initialFilters, ...changes });

test('file search covers names, folders and text previews without case sensitivity', () => {
  assert.deepEqual(filterFiles(files, filters({ query: 'SUPPORT Alex' }), now).map(file => file.fileId), ['today']);
  assert.deepEqual(filterFiles(files, filters({ query: 'archive' }), now).map(file => file.fileId), ['older']);
});
test('folder selection includes child folders and supports Windows paths', () => {
  assert.equal(filterFiles(files, filters({ folder: '/Documents/Archive' }), now)[0].fileId, 'older');
  assert.ok(folderOptions([{ ...files[0], folder: 'C:\\Documents\\Project' }]).includes('C:/Documents'));
});
test('AND and OR apply to the active criteria only', () => {
  const selection = { query: 'support', type: 'md' };
  assert.equal(filterFiles(files, filters({ ...selection, match: 'all' }), now).length, 0);
  assert.equal(filterFiles(files, filters({ ...selection, match: 'any' }), now).length, 2);
  assert.equal(filterFiles(files, filters({ match: 'any' }), now).length, 2);
});
test('status, date range and sorting operate on source metadata', () => {
  assert.equal(filterFiles(files, filters({ status: 'skipped' }), now)[0].fileId, 'older');
  assert.equal(filterFiles(files, filters({ date: 'today' }), now)[0].fileId, 'today');
  assert.equal(filterFiles(files, filters({ date: 'custom', from: '2026-11-01', to: '2026-11-01' }), now)[0].fileId, 'older');
  assert.equal(filterFiles(files, filters({ sort: 'newest' }), now)[0].fileId, 'today');
});
test('matching today retains older contributing context by default', () => {
  const result = filterFindings(findings, files, filters({ date: 'today' }), now);
  assert.deepEqual(new Set(result.map(finding => finding.findingId)), new Set(['new-note', 'combined']));
  assert.equal(sourcesFor(result.find(finding => finding.findingId === 'combined'), files).length, 2);
});
test('an outer range constrains other sources while folder matching can require every source', () => {
  assert.deepEqual(filterFindings(findings, files, filters({ date: 'today', outerDate: 'today' }), now).map(finding => finding.findingId), ['new-note']);
  assert.deepEqual(filterFindings(findings, files, filters({ folder: '/Documents/Today', includeRelated: false }), now).map(finding => finding.findingId), ['new-note']);
});
test('inner and outer ranges are independently optional and can be disjoint', () => {
  const today = ['2026-11-19', '2026-11-19'];
  const older = ['2026-11-01', '2026-11-01'];
  const dates = [['2026-11-19T12:00:00Z'], ['2026-11-01T12:00:00Z']];
  assert.ok(matchesDateRanges(dates, today, older));
  assert.ok(matchesDateRanges(dates, today, ['', '']));
  assert.ok(matchesDateRanges(dates, ['', ''], ['', '']));
  assert.equal(matchesDateRanges(dates, ['', ''], today), false);
  assert.equal(matchesDateRanges(dates, today, today), false);
  assert.equal(matchesDateRanges([[]], today, ['', '']), false);
  assert.equal(matchesDateRanges([dates[0], []], today, older), false);
  assert.ok(matchesDateRanges([dates[0], []], today, ['', '']));
});
test('all selected source files and any selected source file have distinct meanings', () => {
  const selection = { fileIds: ['today', 'older'] };
  assert.equal(filterFindings(findings, files, filters({ ...selection, sourceMatch: 'any' }), now).length, 3);
  assert.deepEqual(filterFindings(findings, files, filters({ ...selection, sourceMatch: 'all' }), now).map(finding => finding.findingId), ['combined']);
});
test('events use scheduled dates and notes support legacy single-source results', () => {
  const event = { type: 'calendar_event', findingId: 'event', fileId: 'older', filename: 'Background.md', title: 'Customer review', description: 'Review with Jordan', participants: ['Jordan'], start: '2026-11-19T10:00:00Z', end: null, timeZone: 'Europe/London' };
  assert.equal(filterFindings([event], files, filters({ date: 'today', query: 'Jordan' }), now).length, 1);
  const legacy = { ...findings[0] }; delete legacy.sources;
  assert.equal(filterFindings([legacy], files, filters({ date: 'today' }), now).length, 1);
  assert.equal(filterFindings([{ ...event, start: null }], files, filters({ date: 'today' }), now).length, 0);
});
