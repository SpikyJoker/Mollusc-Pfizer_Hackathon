import { After, AfterAll, Before, BeforeAll, Given, Then, When, setDefaultTimeout } from '@cucumber/cucumber';
import { chromium, expect, request } from '@playwright/test';
import { spawn } from 'node:child_process';

Given('the scan returns a long finding with AI justification', async function () {
  await this.page.route(`${apiUrl}/scans/*/results`, async route => {
    const response = await route.fetch();
    const result = await response.json();
    const note = result.findings?.find(finding => finding.type === 'organised_note');
    if (note) {
      note.body = 'Confirm the support rota and export checks.\n\n'.repeat(150);
      note.relationshipReasons = Array.from({ length: 30 }, (_, index) => `Reason ${index + 1}: ` + 'The notes describe the same project and supporting decisions. '.repeat(8));
    }
    await route.fulfill({ json: result });
  });
});
Then('review fills the viewport and long content scrolls without moving decisions', async function () {
  await expect(this.page.getByRole('heading', { name: 'Review your findings', exact: true })).toBeVisible();
  for (const [width, height] of [[1440, 900], [390, 844], [320, 568], [844, 390]]) {
    await this.page.setViewportSize({ width, height });
    const card = this.page.getByLabel('Current finding', { exact: true });
    const box = await card.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(width - 48);
    expect(box.height).toBeGreaterThan(height * 0.35);
    expect(await this.page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height + 1);
    expect(await this.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    const description = this.page.getByRole('region', { name: 'Finding description', exact: true });
    await expect(this.page.getByRole('region', { name: 'AI justification', exact: true })).toHaveCount(0);
    expect(await description.evaluate(element => element.clientHeight)).toBeLessThanOrEqual(height * 0.48 + 1);
    const confirm = this.page.getByRole('button', { name: 'Confirm', exact: true });
    const before = await confirm.boundingBox();
    await description.evaluate(element => { element.scrollTop = 300; });
    expect(await description.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    const after = await confirm.boundingBox();
    expect(Math.abs(after.y - before.y)).toBeLessThan(1);
    expect(after.y + after.height).toBeLessThanOrEqual(height);
    await expect(confirm).toBeInViewport();
    await expect(this.page.getByRole('button', { name: 'Reject', exact: true })).toBeInViewport();
  }
});

Given('the scan returns many file previews', async function () {
  await this.page.route(`${apiUrl}/scans/*`, async route => {
    if (route.request().method() !== 'GET' || route.request().url().endsWith('/results')) return route.continue();
    const response = await route.fetch();
    const state = await response.json();
    if (!state.scanId) return route.fulfill({ response });
    const files = Array.from({ length: 60 }, (_, index) => ({ fileId: `preview-${index}`, filename: `Project notes ${index + 1}.docx`, appId: 'word', excerpt: 'Source context and follow-up actions. '.repeat(6), status: 'found' }));
    await route.fulfill({ json: { ...state, status: 'running', stage: 'check', stagePercent: 50, foundCount: files.length, processedCount: 0, files } });
  });
});
Then('scan controls stay fixed while files scroll on desktop and mobile', async function () {
  const list = this.page.getByRole('region', { name: 'Scan file list', exact: true });
  await expect(list).toBeVisible();
  for (const [width, height] of [[1440, 900], [390, 844], [320, 568], [844, 390]]) {
    await this.page.setViewportSize({ width, height });
    await list.evaluate(element => { element.scrollTop = 0; });
    const progress = this.page.getByRole('progressbar', { name: 'Scan progress' });
    const before = await progress.boundingBox();
    expect(await this.page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height + 1);
    expect(await this.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    expect(await list.evaluate(element => element.clientHeight)).toBeGreaterThan(35);
    await list.evaluate(element => { element.scrollTop = 300; });
    expect(await list.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    const after = await progress.boundingBox();
    expect(Math.abs(after.y - before.y)).toBeLessThan(1);
    expect(after.y + after.height).toBeLessThanOrEqual(height);
    await expect(this.page.getByRole('button', { name: 'Cancel scan', exact: true })).toBeInViewport();
  }
});

When('I open all findings', async function () {
  await this.page.getByRole('link', { name: /^(View all findings|Findings overview)$/ }).click();
  await expect(this.page.getByRole('heading', { name: 'All findings', exact: true })).toBeVisible();
});
Then('only one finding is shown with confirm and reject actions', async function () {
  await expect(this.page.getByRole('main').locator('[data-slot="card"]')).toHaveCount(1);
  await expect(this.page.getByRole('button', { name: 'Confirm', exact: true })).toBeVisible();
  await expect(this.page.getByRole('button', { name: 'Reject', exact: true })).toBeVisible();
  await expect(this.page.getByRole('button', { name: 'Create combined note' })).toHaveCount(0);
  await expect(this.page.getByText('Export finding', { exact: true })).toHaveCount(0);
  await expect(this.page.getByRole('button', { name: 'Download organised note', exact: true })).toHaveCount(0);
  await expect(this.page.getByRole('main').locator('[data-slot="card"]').getByText('Not decided', { exact: true })).toHaveCount(0);
});
When('I open confirmed finding exports', async function () {
  await this.page.getByRole('link', {name: /^Export confirmed findings/}).click();
});
Then('only the confirmed note can be exported', async function () {
  await expect(this.page.getByRole('heading', {name:'Confirmed findings',exact:true})).toBeVisible();
  await expect(this.page.getByRole('button', {name:'Download organised note',exact:true})).toBeVisible();
  await expect(this.page.getByRole('button', {name:'Download calendar event',exact:true})).toHaveCount(0);
});
When('I confirm the current finding', async function () { await this.page.getByRole('button', { name: 'Confirm', exact: true }).click(); });
When('I reject the current finding', async function () { await this.page.getByRole('button', { name: 'Reject', exact: true }).click(); });
Then('the next finding is shown', async function () { await expect(this.page.getByRole('heading', { name: 'Handover review', exact: true })).toBeVisible(); });
Then('the decisions table opens automatically', async function () {
  await expect(this.page).toHaveURL(/\/review\/all$/);
  await expect(this.page.getByRole('table', { name: 'Finding decisions' })).toBeVisible();
});
Then('the backend has one confirmed and one rejected finding', async function () {
  const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  expect(results.findings.map(finding => finding.decision).sort()).toEqual(['confirmed', 'rejected']);
});
When('I filter the table to not decided', async function () {
  const filters = this.page.getByRole('group', { name: 'Show findings' });
  await filters.getByRole('button', { name: 'Confirmed', exact: true }).click();
  await filters.getByRole('button', { name: 'Rejected', exact: true }).click();
  await this.page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(this.page.getByRole('button', { name: 'Apply', exact: true })).toBeEnabled();
});
When('I mark the first table finding as confirmed', async function () {
  const row = this.page.getByRole('table').getByRole('row').nth(0);
  this.editedTitle = await row.getByRole('button', { name: /^Export / }).innerText();
  await row.getByRole('button', { name: 'Confirmed', exact: true }).click();
});
When('I reset that table finding to not decided', async function () {
  await this.page.getByRole('table').getByRole('row').nth(0).getByRole('button', { name: 'Not decided', exact: true }).click();
});
When('I select only the confirmed status filter', async function () {
  const filters = this.page.getByRole('group', { name: 'Show findings' });
  await filters.getByRole('button', { name: 'Not decided', exact: true }).click();
  await filters.getByRole('button', { name: 'Rejected', exact: true }).click();
});
Then('no table findings match the applied filter', async function () {
  await expect(this.page.getByRole('table').getByRole('row')).toHaveCount(0);
  await expect(this.page.getByText('No findings match the applied filters.', { exact: false })).toBeVisible();
});
Then('both table rows remain visible', async function () { await expect(this.page.getByRole('table').getByRole('row')).toHaveCount(2); });
Then('only one table row remains', async function () { await expect(this.page.getByRole('table').getByRole('row')).toHaveCount(1); });
Then('the backend still has no decisions', async function () {
  const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  expect(results.findings.every(finding => finding.decision === 'pending')).toBe(true);
});
When('I apply the table changes', async function () {
  await this.page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(this.page.getByRole('button', { name: 'Apply', exact: true })).toBeEnabled();
});
Then('only one undecided table row remains', async function () {
  await expect(this.page.getByRole('table').getByRole('row')).toHaveCount(1);
  await expect(this.page.getByRole('table').getByRole('button', { name: `Export ${this.editedTitle}`, exact: true })).toHaveCount(0);
});
Then('the backend saves the confirmed decision', async function () {
  await expect.poll(async () => {
    const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
    return results.findings.filter(finding => finding.decision === 'confirmed').length;
  }).toBe(1);
});
When('the next decision save fails', async function () {
  await this.page.route('**/decisions', route => route.fulfill({ status: 503, json: { detail: 'Could not save decisions. Try again.' } }), { times: 1 });
});
Then('the draft is retained with a readable save error', async function () {
  await expect(this.page.getByRole('alert')).toContainText('Could not save decisions');
  await expect(this.page.getByRole('table').getByRole('row').nth(0).getByRole('button', { name: 'Confirmed', exact: true })).toHaveAttribute('aria-pressed', 'true');
});
async function openTableSearch(page) {
  const summary = page.locator('summary').filter({ hasText: /^Search and source filters/ });
  if (await summary.locator('..').getAttribute('open') === null) await summary.click();
  await openFilterOptions(page, 'Filter findings');
}
When('I require all related source files in the table', async function () {
  await openTableSearch(this.page);
  const panel = this.page.getByRole('region', { name: 'Filter findings' });
  await panel.locator('summary').filter({ hasText: /^Source files/ }).click();
  await panel.getByRole('checkbox', { name: /^context.docx/ }).check();
  await panel.getByRole('checkbox', { name: /^handover.docx/ }).check();
  await panel.getByLabel('Match selected source files', { exact: true }).selectOption('all');
});
Then('only the related finding matches the table', async function () {
  await expect(this.page.getByRole('table').getByRole('row')).toHaveCount(1);
  const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  const combined = results.findings.find(f => f.relationshipDetected);
  const title = combined.type === 'calendar_event' ? combined.title : combined.suggestedTitles[0];
  await expect(this.page.getByRole('table').getByRole('button', { name: `Export ${title}`, exact: true })).toBeVisible();
});
When('I filter table sources to an inner range of today', async function () {
  await openTableSearch(this.page);
  await this.page.getByLabel('Date field', { exact: true }).selectOption('modified');
  await this.page.getByLabel('Inner range', { exact: true }).selectOption('today');
});
When('I constrain the table outer range to today', async function () { await this.page.getByLabel('Outer range', { exact: true }).selectOption('today'); });

async function openFinding(world, type) {
  await expect.poll(async () => (await world.progress()).status).toBe('completed');
  await expect(world.page.getByRole('heading', { name: /^(Review your findings|All findings|Confirmed findings)$/ })).toBeVisible();
  const response = await backend.get(`/scans/${world.scanId}/results`);
  const finding = (await response.json()).findings.find(item => item.type === type);
  const link = world.page.getByRole('link', { name: /^(View all findings|Findings overview)$/ });
  if (await link.count()) await link.click();
  const title = type === 'calendar_event' ? finding.title : finding.suggestedTitles[0];
  await world.page.getByRole('table', { name: 'Finding decisions' }).getByRole('link', { name: title, exact: true }).first().click();
}
Then('the calendar timing is shown in a tag instead of the body', async function () {
  await openFinding(this, 'calendar_event');
  const tag = this.page.getByLabel('Calendar timing', { exact: true });
  await expect(tag).toContainText('1 Dec 2026');
  await expect(tag).toContainText('10:00–10:30');
  await expect(this.page.getByRole('main').locator('p').filter({ hasText: '2026-12-01T10:00' })).toHaveCount(0);
});
Then('the date tag remains unknown before export', async function () {
  const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  const event = results.findings.find(finding => finding.type === 'calendar_event');
  expect(event.start).toBeNull();
  await expect(this.page.getByLabel('Calendar timing', { exact: true })).toContainText('Date unknown');
  await expect(this.page.getByText('Export finding', { exact: true })).toHaveCount(0);
});
Then('the calendar export uses the source creation date as a labelled placeholder', async function () {
  await openFinding(this, 'calendar_event');
  await openExport(this);
  const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  const event = results.findings.find(finding => finding.type === 'calendar_event');
  const source = event.sources[0];
  expect(source.createdAt).toBeTruthy();
  expect(source.createdAt.slice(0,10)).not.toBe(source.modifiedAt.slice(0,10));
  const parts = new Intl.DateTimeFormat('en-GB', {year:'numeric',month:'2-digit',day:'2-digit',timeZone:event.timeZone}).formatToParts(new Date(source.createdAt));
  const part = type => parts.find(value => value.type === type).value;
  const day = part('year') + part('month') + part('day');
  const ics = await download(this.page, 'Download calendar event');
  expect(ics).toContain(`DTSTART;TZID=${event.timeZone}:${day}T000000`);
  expect(ics).toContain('X-MOLLUSC-DATE-UNKNOWN:TRUE');
  expect(ics).toContain('[Date unknown]');
  expect(ics).not.toContain('DTEND');
  await expect(this.page.getByLabel('Calendar timing', {exact:true})).toContainText('Date unknown');
});
async function openExport(world) {
  if (world.page.url().includes('/review/confirmed')) return;
  await expect(world.page.getByRole('button', { name: 'Confirm', exact: true })).toBeVisible();
  const previous = await world.page.getByRole('main').getByRole('heading', { level: 2 }).innerText();
  await world.page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(world.page.getByRole('main').getByRole('heading', { level: 2, name: previous, exact: true })).toHaveCount(0);
  const all = world.page.getByRole('link', { name: /^(View all findings|Findings overview)$/ });
  await expect.poll(async () => (await world.progress()).status).toBe('completed');
  if (await all.count()) await all.click();
  await world.page.getByRole('link', { name: /^Export confirmed findings/ }).click();
  await expect(world.page.getByRole('heading', { name: 'Confirmed findings', exact: true })).toBeVisible();
}

Given('the local AI identifies a relationship between those notes', async function () {
  await this.configure({ relatedNotes: true });
});
Then('related notes appear automatically with both source files', async function () {
  await this.page.getByRole('link',{name:/^(View all findings|Findings overview)$/}).click();
  const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  const combined = results.findings.find(f => f.relationshipDetected);
  expect(combined.sources).toHaveLength(2);
  const title = combined.type === 'calendar_event' ? combined.title : combined.suggestedTitles[0];
  await expect(this.page.getByRole('button',{name:`Export ${title}`,exact:true})).toBeVisible();
  expect(title).not.toBe('Related notes');
});
Then('the relationship and supporting notes are saved locally', async function () {
  const response = await backend.get('/related-notes');
  const saved = (await response.json()).notes;
  expect(saved).toHaveLength(1);
  expect(saved[0].members).toHaveLength(2);
  expect(saved[0].note.sources).toHaveLength(2);
  expect(saved[0].relationships).toHaveLength(1);
  expect(saved[0].relationships[0].leftEvidence).toBeTruthy();
});

When('I reveal a discovered file', async function () {
  await this.page.route('**/files/*/reveal', route => route.fulfill({ json: { opened: true } }));
  await this.page.getByRole('button', { name: /^Show .* in folder$/ }).first().click();
});
Then('the file manager action confirms success', async function () {
  await expect(this.page.getByRole('status').filter({ hasText: 'File shown in your file manager.' })).toBeVisible();
});
When('I reveal a file without the host helper', async function () {
  await this.page.route('**/files/*/reveal', route => {
    if (route.request().url().includes(':8178/')) return route.abort('connectionrefused');
    return route.fulfill({ status: 409, json: { detail: 'Host helper required' } });
  });
  await this.page.getByRole('button', { name: /^Show .* in folder$/ }).first().click();
});
Then('the files page explains how to start the helper', async function () {
  await expect(this.page.getByRole('status').filter({ hasText: 'start-file-manager.ps1' })).toBeVisible();
});
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const repository = path.dirname(frontend);
const uiUrl = 'http://127.0.0.1:4180';
const apiUrl = 'http://127.0.0.1:4181';
const children = [];
let browser;
let backend;
let logs = '';
let workspace;
setDefaultTimeout(20_000);

function launch(command, args, options = {}) {
  const child = spawn(command, args, { cwd: frontend, windowsHide: true, ...options });
  child.stdout.on('data', data => { logs += data; });
  child.stderr.on('data', data => { logs += data; });
  child.on('error', error => { logs += error.message; });
  children.push(child);
}

async function ready(url) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(500) });
      if (response.ok) return;
    } catch { /* Wait for the test server to bind its port. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Test server did not start at ${url}\n${logs}`);
}

BeforeAll({ timeout: 60_000 }, async function () {
  await mkdir(path.join(frontend, 'test-results'), { recursive: true });
  // Refuse to attach to an unrelated service occupying a test port.
  for (const url of [uiUrl, apiUrl]) {
    let occupied = false;
    try { await fetch(url, { signal: AbortSignal.timeout(300) }); occupied = true; } catch { /* Free port. */ }
    if (occupied) throw new Error(`Test port is already in use: ${url}`);
  }
  const venvPython = path.join(repository, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  const python = process.env.TEST_PYTHON || (existsSync(venvPython) ? venvPython : 'python');
  workspace = await mkdtemp(path.join(tmpdir(), 'mollusc-bdd-'));
  launch(python, ['-m', 'uvicorn', 'fixture_backend:app', '--app-dir', 'tests', '--host', '127.0.0.1', '--port', '4181'], {
    env: { ...process.env, MOLLUSC_TEST_ROOT: workspace },
  });
  launch(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4180', '--strictPort'], {
    env: { ...process.env, VITE_API_BASE_URL: apiUrl },
  });
  await Promise.all([ready(`${apiUrl}/scan-capabilities`), ready(uiUrl)]);
  backend = await request.newContext({ baseURL: apiUrl });
  browser = await chromium.launch({ headless: process.env.HEADED !== '1' });
});

AfterAll(async function () {
  await browser?.close();
  await backend?.dispose();
  await Promise.all(children.map(child => new Promise(resolve => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once('exit', resolve);
    child.kill();
    const timeout = setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 3000);
    timeout.unref();
  })));
  if (workspace) await rm(workspace, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

Before(async function () {
  this.context = await browser.newContext();
  this.page = await this.context.newPage();
  this.browserErrors = [];
  this.page.on('pageerror', error => this.browserErrors.push(error.message));
  this.page.on('response', async response => {
    if (response.url() === `${apiUrl}/scans` && response.request().method() === 'POST' && response.status() === 202) {
      this.scanId = (await response.json()).scanId;
    }
  });
  this.configure = async options => {
    const response = await backend.post('/__test__/workspace', { data: options });
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  this.open = async () => {
    await this.page.goto(uiUrl);
  };
  this.progress = async () => {
    expect(this.scanId).toBeTruthy();
    return (await backend.get(`/scans/${this.scanId}`)).json();
  };
});

After(async function ({ result }) {
  try {
    if (result.status === 'FAILED' && this.page) {
      await this.attach(await this.page.screenshot({ fullPage: true }), 'image/png');
      await this.attach(JSON.stringify({ scanId: this.scanId, browserErrors: this.browserErrors, logs }, null, 2), 'application/json');
    }
  } finally {
    await this.context?.close();
  }
  if (this.browserErrors) expect(this.browserErrors).toEqual([]);
});

Given('an isolated workspace with a {string} document', async function (mode) {
  const fixture = await this.configure({ reset: true, mode });
  this.settings = fixture.settings;
  await this.context.addInitScript(settings => {
    if (!localStorage.getItem('mollusc.scan-settings')) {
      localStorage.setItem('mollusc.scan-settings', JSON.stringify(settings));
    }
  }, this.settings);
  await this.open();
  await expect(this.page.getByRole('button', { name: 'Start scan', exact: true })).toBeEnabled();
});

Given('the model returns {string}', async function (mode) {
  await this.configure({ mode });
});
When('I start a scan', async function () {
  this.scanId = undefined;
  await this.page.getByRole('button', { name: 'Start scan', exact: true }).click();
  await expect.poll(() => this.scanId).toBeTruthy();
});
Then('Scan navigation resumes progress and review while explicit home actions show the dashboard', async function () {
  const nav = this.page.getByRole('navigation',{name:'Workspace pages',exact:true});
  const scan = nav.getByRole('link',{name:'Scan',exact:true});
  const findings = nav.getByRole('link',{name:'View findings',exact:true});
  await expect.poll(async () => (await this.progress()).stage).toBe('organise');
  await findings.click();
  await scan.click();
  await expect(this.page).toHaveURL(/\/scan$/);
  await scan.click();
  await expect(this.page).toHaveURL(/\/$/);
  await findings.click();
  await scan.click();
  await expect(this.page).toHaveURL(/\/scan$/);
  await this.page.getByRole('link',{name:'Mollusc home',exact:true}).click();
  await expect(this.page).toHaveURL(/\/$/);
  await findings.click();
  await expect.poll(async () => (await this.progress()).status,{timeout:15000}).toBe('completed');
  await expect(scan).toHaveAttribute('href','/review');
  await expect(this.page).toHaveURL(/\/findings$/);
  await scan.click();
  await expect(this.page).toHaveURL(/\/review$/);
  await this.page.getByRole('link',{name:'Findings overview',exact:true}).click();
  await expect(this.page).toHaveURL(/\/review\/all$/);
  await findings.click();
  await scan.click();
  await expect(this.page).toHaveURL(/\/review\/all$/);
  await scan.click();
  await expect(this.page).toHaveURL(/\/$/);
});
Then('I see the organised note and calendar event', async function () {
  await expect(this.page.getByRole('heading', { name: 'Review your findings' })).toBeVisible();
  await expect(this.page.getByText('Confirm owners and share the handover plan.', { exact: true })).toBeVisible();
  await this.page.getByRole('link', { name: /^(View all findings|Findings overview)$/ }).click();
  await expect(this.page.getByRole('table').getByRole('button', { name: 'Export Handover review', exact: true })).toBeVisible();
  await this.page.getByRole('button', { name: 'Back to review', exact: true }).click();
});
Then('the backend reports {int} processed file(s)', async function (count) {
  await expect.poll(async () => (await this.progress()).status).toBe('completed');
  expect((await this.progress()).processedCount).toBe(count);
});
Then('the backend reports {int} found files', async function (count) {
  await expect.poll(async () => (await this.progress()).status).toBe('completed');
  expect((await this.progress()).foundCount).toBe(count);
});
When('I choose the note title {string}', async function (title) {
  await openExport(this);
  await this.page.getByLabel('Suggested title', { exact: true }).selectOption({ label: title });
});
When('I save the note', async function () {
  await openExport(this);
  await this.page.getByRole('button', { name: 'Save to folder', exact: true }).click();
});
When('I save the note twice', async function () {
  await openExport(this);
  for (let index = 0; index < 2; index++) {
    const response = this.page.waitForResponse(response => response.url().endsWith('/save'));
    await this.page.getByRole('button', { name: 'Save to folder', exact: true }).click();
    expect((await response).status()).toBe(200);
    await expect(this.page.getByRole('button', { name: 'Save to folder', exact: true })).toBeEnabled();
  }
});
Then('two separate text files contain the chosen title and note body', async function () {
  const { notes } = await (await backend.get('/__test__/artifacts')).json();
  expect(notes.map(note => note.name).sort()).toEqual(['Project handover (2).txt', 'Project handover.txt']);
  for (const note of notes) {
    expect(note.body).toContain('Project handover');
    expect(note.body).toContain('Confirm owners and share the handover plan.');
  }
});

async function download(page, label) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: label, exact: true }).click();
  const file = await pending;
  expect(await file.failure()).toBeNull();
  return readFile(await file.path(), 'utf8');
}
Then('the text download contains the note body', async function () {
  await openFinding(this, 'organised_note');
  await openExport(this);
  const body = await download(this.page, 'Download organised note');
  expect(body).toContain('Confirm owners and share the handover plan.');
  expect(body).not.toContain('Source:');
  expect(body).not.toContain('Tags:');
});
Then('the calendar download contains the event title and timing', async function () {
  await openFinding(this, 'calendar_event');
  await openExport(this);
  const body = await download(this.page, 'Download calendar event');
  expect(body).toContain('SUMMARY:Handover review');
  expect(body).toContain('DTSTART:20261201T100000Z');
  expect(body).toContain('DTEND:20261201T103000Z');
});
Then('the calendar date tag shows an unknown date', async function () {
  await openFinding(this, 'calendar_event');
  await expect(this.page.getByLabel('Calendar timing', {exact:true})).toContainText('Date unknown');
});
Then('the no findings page clearly explains the empty result', async function () {
  await expect(this.page).toHaveURL(/\/no-findings$/);
  await expect(this.page.getByRole('heading', { name: 'No findings', exact: true })).toBeVisible();
  await expect(this.page.getByRole('alert')).toContainText(/no notes or calendar events|No files matched|already reviewed/);
  await expect(this.page.getByRole('link', { name: 'Go to home', exact: true })).toBeVisible();
  await expect(this.page.getByRole('link', { name: 'View files found', exact: true })).toBeVisible();
  await expect(this.page.getByRole('img', { name: /Dirt fills a filter/ })).toBeVisible();
  await expect(this.page.getByRole('button', { name: 'Download organised note' })).toHaveCount(0);
});

When('I view the files found', async function () {
  await this.page.getByRole('link', { name: 'View files found', exact: true }).click();
});
Then('I can browse the original file and its preview', async function () {
  await expect(this.page).toHaveURL(/\/scan-files$/);
  await expect(this.page.getByRole('heading', { name: 'Files found', exact: true })).toBeVisible();
  await expect(this.page.getByRole('heading', { name: 'handover.docx', exact: true })).toBeVisible();
  await expect(this.page.getByText('Handover review and next steps', { exact: true })).toBeVisible();
  await expect(this.page.getByRole('list', { name: 'Files found during the scan' }).getByText('Processed', { exact: true })).toBeVisible();
});
Then('the files view excludes the previously reviewed source file', async function () {
  await expect(this.page.getByRole('heading', { name: 'handover.docx', exact: true })).toHaveCount(0);
  await expect(this.page.getByText('0 files found during this scan', { exact: true })).toBeVisible();
  const state = await this.progress();
  expect(state.foundCount).toBe(0);
  expect(state.filteredCount).toBe(0);
  expect(state.ignoredCount).toBe(1);
  expect(state.files).toEqual([]);
  expect(state.warnings).toEqual([]);
});
Then('the files view explains that no files were found', async function () {
  await expect(this.page.getByRole('heading', { name: 'Files found', exact: true })).toBeVisible();
  await expect(this.page.getByText('0 files found during this scan', { exact: true })).toBeVisible();
  await expect(this.page.getByText('No files matched your scan settings.', { exact: true })).toBeVisible();
});
When('I return to the empty scan results', async function () {
  await this.page.getByRole('link', { name: 'Back to scan results', exact: true }).click();
});
When('I use the primary home action', async function () {
  await this.page.getByRole('link', { name: 'Go to home', exact: true }).click();
});
Then('I am back on the home page', async function () {
  await expect(this.page).toHaveURL(/\/$/);
  await expect(this.page.getByRole('heading', { name: 'Ready to scan', exact: true })).toBeVisible();
});

Given("the workspace has files in today's folder and an older archive", async function () {
  const fixture = await this.configure({ multipleFiles: true });
  this.todayFolder = fixture.documentRoot.replace(/\\/g, '/') + '/Today';
  this.settings.recent = false;
  await this.page.evaluate(settings => localStorage.setItem('mollusc.scan-settings', JSON.stringify(settings)), this.settings);
  await this.page.reload();
});
When('I browse the files from the findings page', async function () {
  await this.page.getByRole('link', { name: 'Browse files found', exact: true }).click();
});
When('I search files for {string}', async function (query) {
  await this.page.getByRole('searchbox', { name: 'Search files', exact: true }).fill(query);
});
async function openFilterOptions(page, name) {
  const details = page.getByRole('region', { name }).locator('details').first();
  if (await details.getAttribute('open') === null) await details.locator('summary').first().click();
}
When("I filter files to today's folder", async function () {
  await openFilterOptions(this.page, 'Filter files');
  await this.page.getByLabel('Folder', { exact: true }).selectOption(this.todayFolder);
});
Then('no files match the active filters', async function () {
  await expect(this.page.getByText('No files match these filters. Clear filters to see all files found.', { exact: true })).toBeVisible();
});
When('I match at least one file filter', async function () {
  await this.page.getByLabel('Match filters', { exact: true }).selectOption('any');
});
Then('both source files are listed', async function () {
  const list = this.page.getByRole('list', { name: 'Files found during the scan' });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list.getByRole('heading', { name: 'context.docx', exact: true })).toBeVisible();
  await expect(list.getByRole('heading', { name: 'handover.docx', exact: true })).toBeVisible();
});
When('I clear the file filters', async function () {
  await this.page.getByRole('button', { name: 'Clear filters', exact: true }).click();
});
Then('I see a readable model error', async function () {
  await expect(this.page.getByRole('heading', { name: 'Scan stopped', exact: true })).toBeVisible();
  await expect(this.page.getByRole('progressbar', { name: 'Scan progress' })).toHaveCount(0);
  await expect(this.page.getByRole('alert')).toContainText('Could not get findings from local Ollama');
  expect((await (await backend.get('/__test__/artifacts')).json()).staged).toEqual([]);
});
When('I return to scan settings', async function () {
  await this.page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  this.scanId = null;
});
When('I cancel the running scan', async function () {
  await expect.poll(async () => (await this.progress()).stage).toBe('organise');
  await this.page.getByRole('button', { name: 'Cancel scan', exact: true }).click();
});
Then('the backend reports cancellation after cleaning staged files', async function () {
  await expect.poll(async () => (await this.progress()).status).toBe('cancelled');
  expect((await (await backend.get('/__test__/artifacts')).json()).staged).toEqual([]);
  await expect(this.page.getByRole('heading', { name: 'Ready to scan' })).toBeVisible();
  this.scanId = null;
});
When('I enable skipping previously processed content', async function () {
  await this.page.getByText('Scan settings', { exact: true }).click();
  await this.page.getByRole('switch', { name: /Skip previously scanned files/ }).check();
});
When('I edit the source document', async function () {
  await this.configure({ edit: true });
});
Given('the destination is unwritable', async function () {
  await this.configure({ unwritable: true });
});
Then('I see a folder save error', async function () {
  await expect(this.page.getByRole('alert')).toContainText('Could not write to the configured folder');
});
Given('the document is in an excluded child directory', async function () {
  await this.configure({ excluded: true });
  this.settings.excludedFolders = [{ path: 'Archive', label: 'Archived documents' }];
  await this.page.evaluate(settings => localStorage.setItem('mollusc.scan-settings', JSON.stringify(settings)), this.settings);
  await this.page.reload();
});
Given('the source document is eight days old', async function () {
  await this.configure({ old: true });
});
Given('an invalid Word document exists beside the readable document', async function () {
  await this.configure({ invalid: true });
});
Then('a warning identifies the unreadable document', async function () {
  await this.page.getByText(/Scan warnings/).click();
  await expect(this.page.getByText(/broken.docx: could not extract content/)).toBeVisible();
});
Then('review preparation shows activity and counts only eligible files', async function () {
  await expect(this.page.getByText(/Checking connections and preparing your review/)).toBeVisible();
  await expect(this.page.getByText('1 of 1',{exact:true})).toBeVisible();
  await expect(this.page.getByText('1 of 2',{exact:true})).toHaveCount(0);
  await expect(this.page.getByRole('heading',{name:'Review your findings',exact:true})).toBeVisible();
});
Given('the browser cannot reach the backend', async function () {
  await this.page.route(`${apiUrl}/**`, route => route.abort('connectionrefused'));
});
When('I open the workspace', async function () { await this.open(); });
Then('starting a scan is disabled and a connection error is shown', async function () {
  await expect(this.page.getByRole('button', { name: 'Start scan', exact: true })).toBeDisabled();
  await expect(this.page.getByRole('alert')).toContainText('Cannot reach the local backend');
});
When('the backend connection is restored', async function () {
  await this.page.unroute(`${apiUrl}/**`);
  await this.page.getByRole('button', { name: 'Reconnect', exact: true }).click();
});
Then('I can start a scan', async function () {
  await expect(this.page.getByRole('button', { name: 'Start scan', exact: true })).toBeEnabled();
  await expect(this.page.getByRole('alert')).toHaveCount(0);
});
When('I change the destination folder', async function () {
  await this.page.getByText('Scan settings', { exact: true }).click();
  await this.page.getByLabel('Target folder for gathered notes').fill('Documents/Updated');
});
When('I reload the workspace', async function () { await this.page.reload(); });
Then('the destination folder is preserved', async function () {
  await this.page.getByText('Scan settings', { exact: true }).click();
  await expect(this.page.getByLabel('Target folder for gathered notes')).toHaveValue('Documents/Updated');
});
When('I submit a scan with an invalid {}', async function (field) {
  this.validationResponse = await backend.post('/scans', { data: {
    ...this.settings, ...(field === 'app' ? { apps: ['unknown'] } : { fileTypes: ['exe'] }),
  } });
});
Then('the backend rejects it with validation error {int}', async function (status) {
  expect(this.validationResponse.status()).toBe(status);
});

When('I open scan settings', async function () {
  await this.page.getByText('Scan settings', { exact: true }).click();
});
Then('Sticky Notes is marked unavailable and cannot be selected', async function () {
  await expect(this.page.getByRole('checkbox', { name: 'Sticky Notes (unavailable)', exact: true })).toBeDisabled();
});
When('one progress request loses its connection', async function () {
  await this.page.route(`${apiUrl}/scans/${this.scanId}`, async route => {
    await this.configure({ mode: 'normal' });
    await route.abort('connectionrefused');
  }, { times: 1 });
});
Then('the scan eventually opens the review page', async function () {
  await expect(this.page.getByRole('heading', { name: 'Review your findings' })).toBeVisible({ timeout: 15_000 });
  await expect(this.page.getByRole('alert')).toHaveCount(0);
});
Given('only plain text files are selected', async function () {
  this.settings.fileTypes = ['txt'];
  await this.page.evaluate(settings => localStorage.setItem('mollusc.scan-settings', JSON.stringify(settings)), this.settings);
  await this.page.reload();
});
When('I disable the recent filter', async function () {
  await this.page.getByText('Scan settings', { exact: true }).click();
  await this.page.getByRole('switch', { name: /Recent files only/ }).uncheck();
});
Then('results are unavailable while the scan is running', async function () {
  await expect.poll(async () => (await this.progress()).stage).toBe('organise');
  const response = await backend.get(`/scans/${this.scanId}/results`);
  expect(response.status()).toBe(409);
  await backend.post(`/scans/${this.scanId}/cancel`);
  await expect.poll(async () => (await this.progress()).status).toBe('cancelled');
});
When('I request a scan that does not exist', async function () {
  this.validationResponse = await backend.get('/scans/unknown-scan');
});
Then('the backend responds with error {int}', async function (status) {
  expect(this.validationResponse.status()).toBe(status);
});

Given('the backend cannot access any document folders', async function () {
  await this.configure({ missingRoots: true });
});
Then('the scan fails with a document access explanation', async function () {
  await expect.poll(async () => (await this.progress()).status).toBe('failed');
  await expect(this.page.getByRole('alert')).toContainText('No document locations are accessible');
  await expect(this.page.getByRole('heading', { name: 'Review your findings' })).toHaveCount(0);
});
Then('I see a warning about inaccessible document folders', async function () {
  await expect(this.page.getByRole('alert')).toContainText('No document locations are accessible');
});
Then('the source folder list identifies the fixture document directory', async function () {
  await this.page.getByText('Drives and folders searched', { exact: true }).click();
  await expect(this.page.getByText(this.settings.folder.replace(/[\\/]exports$/, ''), { exact: true })).toBeVisible();
});

Given('the source is a settings file containing only fullscreen=1', async function () {
  await this.configure({ configuration: true });
  this.settings.apps = ['notepad'];
  this.settings.fileTypes = ['txt'];
  await this.page.evaluate(settings => localStorage.setItem('mollusc.scan-settings', JSON.stringify(settings)), this.settings);
  await this.page.reload();
});
Then('full finding analysis has not been called', async function () {
  const artifacts = await (await backend.get('/__test__/artifacts')).json();
  expect(artifacts.modelRequests).toBe(0);
});
Then('the review contains an organised note but no calendar events', async function () {
  await expect(this.page.getByRole('heading', { name: 'Review your findings', exact: true })).toBeVisible();
  await expect(this.page.getByText('Confirm owners and share the handover plan.', { exact: true })).toBeVisible();
  const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  expect(results.findings.some(finding => finding.type === 'calendar_event')).toBe(false);
  await expect(this.page.getByRole('button', { name: 'Download calendar event', exact: true })).toHaveCount(0);
});
Then('the event has no invented attendees or location', async function () {
  const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  const event = results.findings.find(finding => finding.type === 'calendar_event');
  expect(event.participants).toEqual([]);
  expect(event.location).toBeNull();
  await expect(this.page.getByText('John', { exact: true })).toHaveCount(0);
  await expect(this.page.getByText('Conference Room A', { exact: true })).toHaveCount(0);
});

Then('the unapplied changes reminder is hidden', async function () {
  await expect(this.page.getByText('Press Apply to save your changes and update the list.', { exact: true })).toHaveCount(0);
});
Then('the unapplied changes reminder is shown', async function () {
  await expect(this.page.getByText('Press Apply to save your changes and update the list.', { exact: true })).toBeVisible();
});

Then('a new scan is blocked until findings are reviewed', async function () {
  await expect(this.page.getByRole('button', { name: 'Start scan', exact: true })).toBeDisabled();
  await expect(this.page.getByText('Finish reviewing your findings and file choices before starting a new scan.', { exact: false })).toBeVisible();
});
When('I continue reviewing findings', async function () {
  await this.page.getByRole('link', { name: 'Continue reviewing findings', exact: true }).click();
});
Then('I can start a new scan', async function () {
  await expect(this.page.getByRole('button', { name: 'Start scan', exact: true })).toBeEnabled();
});

When('I finish the findings process', async function () {
  await this.page.getByRole('button', { name: 'Done', exact: true }).click();
});
Then('Done is disabled and the table has only back navigation', async function () {
  await expect(this.page.getByRole('button', { name: 'Done', exact: true })).toBeDisabled();
  await expect(this.page.getByRole('navigation', { name: 'Review navigation' })).toHaveCount(0);
  const footer = this.page.getByRole('main').locator('footer');
  await expect(footer.getByRole('button', { name: 'Back to review', exact: true })).toBeVisible();
  for (const width of [390, 1440]) {
    await this.page.setViewportSize({ width, height: 844 });
    const back = await footer.getByRole('button', { name: 'Back to review', exact: true }).boundingBox();
    const apply = await footer.getByRole('button', { name: 'Apply', exact: true }).boundingBox();
    expect(back.x + back.width).toBeLessThan(apply.x);
    await expect(footer.getByRole('button', {name:'Back to review',exact:true}).locator('svg')).toBeVisible({ visible: width < 640 });
  }
});
When('I export the first finding by title', async function () {
  const download = this.page.waitForEvent('download');
  await this.page.getByRole('table').getByRole('button', { name: /^Export / }).first().click();
  expect((await download).suggestedFilename()).toMatch(/\.(txt|ics)$/);
});
When('I decide every table finding', async function () {
  for (const group of await this.page.getByRole('table').getByRole('group').all()) {
    await group.getByRole('button', { name: 'Confirmed', exact: true }).click();
  }
  await expect(this.page.getByRole('button', { name: 'Done', exact: true })).toBeEnabled();
});
Then('finishing stays on the table after a save error', async function () {
  await expect(this.page.getByRole('alert')).toContainText('Could not save decisions');
  await expect(this.page).toHaveURL(/\/review\/all$/);
  await expect(this.page.getByRole('button', { name: 'Done', exact: true })).toBeEnabled();
});

Then('status filters preserve saved findings and undo restores the last applied state', async function () {
  const table = this.page.getByRole('table', { name: 'Finding decisions' });
  const rows = table.getByRole('row');
  const filters = this.page.getByRole('group', { name: 'Show findings' });
  const undo = this.page.getByRole('button', { name: 'Undo changes', exact: true });
  const apply = async () => {
    await this.page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(undo).toBeDisabled();
  };
  const select = async (wanted) => {
    for (const name of ['Not decided', 'Confirmed', 'Rejected']) {
      const button = filters.getByRole('button', { name, exact: true });
      if ((await button.getAttribute('aria-pressed') === 'true') !== wanted.includes(name)) await button.click();
    }
  };
  await expect(rows).toHaveCount(2);
  await rows.nth(0).getByRole('button', { name: 'Confirmed', exact: true }).click();
  await rows.nth(1).getByRole('button', { name: 'Rejected', exact: true }).click();
  await expect(rows).toHaveCount(2);
  await apply();
  let results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  expect(results.findings.map(f => f.decision).sort()).toEqual(['confirmed', 'rejected']);
  for (const [state, count] of [['Confirmed',1],['Rejected',1],['Not decided',0]]) {
    await select([state]);
    await apply();
    await expect(rows).toHaveCount(count);
    if(count) await expect(rows.first().getByRole('button', { name: state, exact:true })).toHaveAttribute('aria-pressed','true');
  }
  await select(['Not decided','Confirmed','Rejected']);
  await apply();
  await expect(rows).toHaveCount(2);
  await rows.nth(0).getByRole('button',{name:'Not decided',exact:true}).click();
  await select(['Rejected']);
  await expect(rows).toHaveCount(2);
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(undo).toBeDisabled();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).getByRole('button',{name:'Confirmed',exact:true})).toHaveAttribute('aria-pressed','true');
  await this.page.locator('summary').filter({hasText:/^Search and source filters/}).click();
  await this.page.getByRole('searchbox',{name:'Search findings',exact:true}).fill('no matching finding');
  await expect(rows).toHaveCount(2);
  await undo.click();
  await expect(this.page.getByRole('searchbox',{name:'Search findings',exact:true})).toHaveValue('');
  await expect(undo).toBeDisabled();

  for(const name of ['Not decided','Confirmed','Rejected']) await expect(filters.getByRole('button',{name,exact:true})).toHaveAttribute('aria-pressed','true');
  results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  expect(results.findings.map(f => f.decision).sort()).toEqual(['confirmed','rejected']);
});

Given('the scan returns a Markdown finding', async function () {
  await this.page.route(`${apiUrl}/scans/*/results`, async route => {
    const response = await route.fetch();
    const result = await response.json();
    const note = result.findings.find(finding => finding.type === 'organised_note');
    note.body = '# Release notes\n\n**Important** and *helpful* with ~~old~~ text.\n\n- First task\n- Second task\n\n1. Review\n2. Publish\n\n> Source context\n\n[Reference](https://example.com) and `inline code`.\n\n```text\nCode block\n```\n\n| Owner | Status |\n| --- | --- |\n| Maya | Ready |\n\n- [x] Checked\n\n<script>alert("unsafe")</script>';
    note.relationshipReasons = ['**Shared project** with a [reference](https://example.com).'];
    await route.fulfill({json:result});
  });
});
Then('Markdown formatting is rendered inside the finding', async function () {
  const description = this.page.getByRole('region',{name:'Finding description',exact:true});
  await expect(description.getByRole('heading',{name:'Release notes',exact:true})).toBeVisible();
  await expect(description.locator('strong')).toHaveText('Important');
  await expect(description.locator('em')).toHaveText('helpful');
  await expect(description.locator('del')).toHaveText('old');
  await expect(description.locator('ol > li')).toHaveCount(2);
  await expect(description.locator('blockquote')).toContainText('Source context');
  await expect(description.locator('pre code')).toContainText('Code block');
  await expect(description.getByRole('table')).toContainText('Maya');
  await expect(description.getByRole('checkbox')).toBeChecked();
  await expect(description.locator('script')).toHaveCount(0);
  await expect(this.page.getByRole('region',{name:'AI justification',exact:true})).toHaveCount(0);
});

Then('the overview downloads a plain text finding without source details or tags', async function () {
  const result = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  const note = result.findings.find(f => f.type === 'organised_note');
  const pending = this.page.waitForEvent('download');
  await this.page.getByRole('button',{name:`Export ${note.suggestedTitles[0]}`,exact:true}).click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(/\.txt$/);
  const body = await readFile(await file.path(),'utf8');
  expect(body).toContain('Confirm owners and share the handover plan.');
  expect(body).not.toContain('Source:');
  expect(body).not.toContain('Tags:');
  expect(body).not.toContain('# ');
});

Then('single review decisions immediately match the overview and reviewed items stay out of the queue', async function () {
  const title = this.page.getByLabel('Current finding', {exact:true}).getByRole('heading').first();
  const firstTitle = await title.innerText();
  await this.page.getByRole('button',{name:'Confirm',exact:true}).click();
  await expect(this.page.getByLabel('Current finding',{exact:true}).getByRole('heading').first()).not.toHaveText(firstTitle);
  await this.page.getByRole('link',{name:/^(View all findings|Findings overview)$/}).click();
  const table = this.page.getByRole('table',{name:'Finding decisions'});
  const confirmed = table.getByRole('group',{name:`Decision for ${firstTitle}`,exact:true});
  await expect(confirmed.getByRole('button',{name:'Confirmed',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(this.page.getByRole('button',{name:'Undo changes',exact:true})).toBeDisabled();
  await this.page.getByRole('button',{name:'Back to review',exact:true}).click();
  await expect(this.page.getByLabel('Current finding',{exact:true}).getByRole('heading').first()).not.toHaveText(firstTitle);
  const secondTitle = await this.page.getByLabel('Current finding',{exact:true}).getByRole('heading').first().innerText();
  await this.page.getByRole('button',{name:'Reject',exact:true}).click();
  await expect(this.page).toHaveURL(/\/review\/all$/);
  await expect(this.page.getByLabel('Current finding',{exact:true})).toHaveCount(0);
  await expect(confirmed.getByRole('button',{name:'Confirmed',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(table.getByRole('group',{name:`Decision for ${secondTitle}`,exact:true}).getByRole('button',{name:'Rejected',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(this.page.getByRole('button',{name:'Back to review',exact:true})).toBeDisabled();
  const results = await (await backend.get(`/scans/${this.scanId}/results`)).json();
  expect(results.findings.map(f=>f.decision).sort()).toEqual(['confirmed','rejected']);
  await confirmed.getByRole('button',{name:'Not decided',exact:true}).click();
  await this.page.getByRole('button',{name:'Apply',exact:true}).click();
  await expect(this.page.getByRole('button',{name:'Back to review',exact:true})).toBeEnabled();
  await this.page.getByRole('button',{name:'Back to review',exact:true}).click();
  await expect(this.page.getByLabel('Current finding',{exact:true}).getByRole('heading').first()).toHaveText(firstTitle);
});

Then('original file content is available only through the source modal', async function () {
  await expect(this.page.getByRole('region',{name:'AI justification',exact:true})).toHaveCount(0);
  await expect(this.page.getByRole('list',{name:'Sources for this finding',exact:true})).toHaveCount(0);
  const response = await (await backend.get(`/scans/${this.scanId}`)).json();
  const source = await (await backend.get(`/scans/${this.scanId}/files/${response.files[0].fileId}/text`)).json();
  for(const width of [1440,390]) {
    await this.page.setViewportSize({width,height:844});
    await this.page.getByRole('button',{name:'View original file',exact:true}).click();
    const dialog = this.page.getByRole('dialog');
    await expect(dialog.getByRole('region',{name:'Original file contents'})).toContainText(source.text);
    const box = await dialog.boundingBox();
    expect(box.width).toBeLessThanOrEqual(width);
    const expectedHeight = width < 640 ? 844 : 844*.8;
    await expect.poll(async()=>Math.abs((await dialog.boundingBox()).height-expectedHeight)).toBeLessThan(1);
    await expect(dialog.locator('[data-slot="dialog-title"]')).toHaveText(response.files[0].filename);
    await expect(dialog.locator('[data-slot="dialog-title"]')).toHaveCSS('font-weight','400');
    await expect(dialog.getByText('The source documents used for this finding.',{exact:true})).toHaveCount(0);
    await dialog.getByRole('button',{name:'Close',exact:true}).click();
    await expect(dialog).toHaveCount(0);
  }
});

Given('a finding has two original source files', async function () {
  await this.page.route(`${apiUrl}/scans/*/results`, async route => {
    const response = await route.fetch();
    const result = await response.json();
    const note = result.findings.find(f => f.type === 'organised_note');
    note.sources = [{fileId:note.fileId,filename:note.filename},{fileId:'second-original',filename:'Quarterly report context.txt'}];
    await route.fulfill({json:result});
  });
  await this.page.route(`${apiUrl}/scans/*/files/second-original/text`, route => route.fulfill({json:{text:'The next meeting with Manav discusses the quarterly report.\n'.repeat(150)}}));
});
Then('the icon source viewer switches files and shows all files in a scrollable modal', async function () {
  const trigger = this.page.getByRole('button',{name:'View original files',exact:true});
  await expect(trigger).toHaveText('');
  for(const width of [1440,390]) {
    await this.page.setViewportSize({width,height:844});
    await trigger.click();
    const dialog = this.page.getByRole('dialog');
    await expect(dialog.getByRole('button',{name:'Previous file',exact:true})).toBeDisabled();
    await expect(dialog.getByRole('heading',{name:'Quarterly report context.txt',exact:true})).toHaveCount(0);
    await dialog.getByRole('button',{name:'Next file',exact:true}).click();
    await expect(dialog.getByRole('heading',{name:'Quarterly report context.txt',exact:true})).toBeVisible();
    await expect(dialog.getByRole('button',{name:'Next file',exact:true})).toBeDisabled();
    await dialog.getByRole('button',{name:'Previous file',exact:true}).click();
    await expect(dialog.getByRole('heading',{name:'Quarterly report context.txt',exact:true})).toHaveCount(0);
    await dialog.getByRole('button',{name:'Show all files',exact:true}).click();
    const contents = dialog.getByRole('region',{name:'Original file contents',exact:true});
    await expect(contents.getByRole('heading')).toHaveCount(2);
    await this.page.screenshot({path:`test-results/source-modal-${width}.png`});
    await contents.evaluate(el=>el.scrollTop=el.scrollHeight);
    expect(await contents.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
    const expectedHeight = width < 640 ? 844 : 844*.8;
    const expectedWidth = width < 640 ? width : width*.8;
    await expect.poll(async()=>Math.abs((await dialog.boundingBox()).height-expectedHeight)).toBeLessThan(1);
    await expect.poll(async()=>Math.abs((await dialog.boundingBox()).width-expectedWidth)).toBeLessThan(1);
    await dialog.getByRole('button',{name:'Show one file',exact:true}).click();
    await expect(contents.getByRole('heading')).toHaveCount(0);
    await expect.poll(async()=>Math.abs((await dialog.boundingBox()).height-expectedHeight)).toBeLessThan(1);
    await dialog.getByRole('button',{name:'Close',exact:true}).click();
  }
});

Then('the dashboard stays fixed while its settings card scrolls', async function () {
  const settings = this.page.locator('.scan-settings');
  await settings.locator('summary').first().click();
  for(const [width,height] of [[930,1261],[744,1008],[616,1277],[390,844],[320,568],[844,390]]) {
    await this.page.setViewportSize({width,height});
    const main = this.page.getByRole('main');
    expect(await this.page.evaluate(()=>document.documentElement.scrollHeight)).toBeLessThanOrEqual(height+1);
    expect(await this.page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    expect(await main.evaluate(el=>getComputedStyle(el).overflowY)).toBe('hidden');
    expect(await main.evaluate(el=>el.scrollHeight)).toBeLessThanOrEqual(await main.evaluate(el=>el.clientHeight)+1);
    const box = await settings.boundingBox();
    expect(box.y+box.height).toBeLessThanOrEqual(height-8);
    expect(box.height).toBeGreaterThan(80);
    await settings.evaluate(el=>el.scrollTop=el.scrollHeight);
    await expect(this.page.getByRole('textbox',{name:'Target folder for gathered notes',exact:true})).toBeInViewport();
    await expect(this.page.getByRole('button',{name:'Start scan',exact:true})).toBeInViewport();
    await expect(this.page.locator('header').first()).toBeInViewport();
    expect(await main.evaluate(el=>el.scrollTop)).toBe(0);
  }
});

Given('the calendar title repeats its scheduling information', async function () {
  await this.page.route(`${apiUrl}/scans/*/results`, async route => {
    const response = await route.fetch();
    const result = await response.json();
    const event = result.findings.find(f=>f.type==='calendar_event');
    event.title='Meeting with Manav (12:00, 2027-11-23)';
    event.start='2026-11-23T12:00:00+00:00';
    event.end=null;
    result.findings=[event];
    await route.fulfill({json:result});
  });
});
Then('the title is concise and the larger file viewer is in the finding header', async function () {
  for(const [width,height] of [[1440,900],[390,844],[320,568]]) {
    await this.page.setViewportSize({width,height});
    const header=this.page.getByRole('region',{name:'Finding title and timing',exact:true});
    await expect(header.getByRole('heading',{name:'Meeting with Manav',exact:true})).toBeVisible();
    await expect(header).not.toContainText('2027-11-23');
    const viewer=header.getByRole('button',{name:'View original file',exact:true});
    const box=await viewer.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(48);
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect((await viewer.locator('svg').boundingBox()).width).toBeGreaterThanOrEqual(28);
    await expect(viewer).toBeInViewport();
    await expect(this.page.getByRole('region',{name:'Finding details',exact:true}).getByRole('button',{name:'View original file',exact:true})).toHaveCount(0);
  }
  await this.page.getByRole('link',{name:/^(View all findings|Findings overview)$/}).click();
  const pending=this.page.waitForEvent('download');
  await this.page.getByRole('button',{name:'Export Meeting with Manav',exact:true}).click();
  const file=await pending;
  const text=await readFile(await file.path(),'utf8');
  expect(text).toContain('SUMMARY:Meeting with Manav');
  expect(text).not.toContain('2027-11-23');
  expect(text).toContain('DTSTART:20261123T120000Z');
});

Then('scan settings expand in height without changing dashboard width or position', async function () {
  const settings=this.page.locator('.scan-settings');
  const settle=async()=>this.page.evaluate(async()=>{void document.body.offsetHeight;await document.fonts.ready;await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})));});
  for(const [width,height] of [[1776,1181],[1557,1143],[744,1008],[390,844],[320,568]]) {
    await this.page.setViewportSize({width,height});
    await settle();
    const targets=[this.page.getByRole('main'),this.page.locator('.dashboard-scan-card'),settings];
    const closed=await Promise.all(targets.map(el=>el.boundingBox()));
    await settings.locator('summary').first().click();
    await settle();
    const open=await Promise.all(targets.map(el=>el.boundingBox()));
    for(let i=0;i<targets.length;i++)for(const key of (i===2 ? ['x','y','width'] : ['x','y','width','height']))expect(Math.abs(closed[i][key]-open[i][key])).toBeLessThan(1);
    expect(open[2].height).toBeGreaterThan(closed[2].height);
    expect(open[2].y+open[2].height).toBeLessThanOrEqual(height-8);
    await settings.locator('summary').first().click();
    await settle();
    const reclosed=await Promise.all(targets.map(el=>el.boundingBox()));
    for(let i=0;i<targets.length;i++)for(const key of ['x','y','width','height'])expect(Math.abs(closed[i][key]-reclosed[i][key])).toBeLessThan(1);
  }
});


When('I open the post-review file choices', async function () {
  await this.page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(this.page.getByRole('heading', {name:'Finish and organise files',exact:true})).toBeVisible();
});
Then('cleanup defaults preserve processed originals and remove them from their old folders', async function () {
  await expect(this.page.getByRole('checkbox', {name:'Remove handover.docx',exact:true})).toBeChecked();
  await expect(this.page.getByRole('checkbox', {name:'Archive for context handover.docx',exact:true})).toBeChecked();
  await expect(this.page.getByRole('checkbox', {name:'Search again handover.docx',exact:true})).not.toBeChecked();
  for (const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]) {
    await this.page.setViewportSize({width,height});
    expect(await this.page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height+1);
    expect(await this.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    await expect(this.page.getByRole('button',{name:'Save and finish',exact:true})).toBeInViewport();
  }
  await this.page.setViewportSize({width:1440,height:900});
  await this.page.getByRole('button',{name:'View original file',exact:true}).click();
  await expect(this.page.getByRole('dialog')).toContainText('Handover review and next steps');
  await this.page.keyboard.press('Escape');
});
Then('only processed files appear in final choices and excluded originals are kept', async function () {
  const table = this.page.getByRole('table');
  await expect(table.getByText('handover.docx',{exact:true})).toBeVisible();
  await expect(table.getByText('broken.docx',{exact:true})).toHaveCount(0);
  await expect(table.getByText('A development reference.docx',{exact:true})).toHaveCount(0);
  const request = this.page.waitForRequest(value=>value.method()==='POST' && /\/scans\/[^/]+\/finish$/.test(new URL(value.url()).pathname));
  await this.page.getByRole('button',{name:'Save and finish',exact:true}).click();
  const choices = (await request).postDataJSON().files;
  const state = await this.progress();
  for (const file of state.files.filter(file=>file.status!=='processed')) {
    expect(choices.find(choice=>choice.fileId===file.fileId)).toMatchObject({deleteOriginal:false,saveOriginal:false,allowAgain:false});
  }
  await expect(this.page.getByRole('button',{name:'Start scan',exact:true})).toBeEnabled();
  const artifacts = await (await backend.get('/__test__/artifacts')).json();
  expect(artifacts.sources.sort()).toEqual(['A development reference.docx','broken.docx']);
});
When('I save the reviewed files and finish', async function () {
  await this.page.getByRole('button',{name:'Save and finish',exact:true}).click();
  await expect(this.page.getByRole('button',{name:'Start scan',exact:true})).toBeEnabled();
});
Then('the library contains the confirmed finding and preserved original only', async function () {
  const artifacts = await (await backend.get('/__test__/artifacts')).json();
  expect(artifacts.sources).toEqual([]);
  expect(artifacts.libraryFiles).toHaveLength(2);
  expect(artifacts.libraryFiles.some(file=>file.includes('Originals'))).toBeTruthy();
  expect(artifacts.libraryFiles.some(file=>file.endsWith('.txt'))).toBeTruthy();
});

When('I complete review while keeping original files', async function () {
  await this.page.getByRole('button',{name:'Confirm',exact:true}).click();
  await this.page.getByRole('button',{name:'Reject',exact:true}).click();
  await this.page.getByRole('button',{name:'Done',exact:true}).click();
  await this.page.getByRole('checkbox',{name:'Remove handover.docx',exact:true}).uncheck();
  await this.page.getByRole('checkbox',{name:'Archive for context handover.docx',exact:true}).uncheck();
  await this.page.getByRole('button',{name:'Save and finish',exact:true}).click();
  await expect(this.page.getByRole('button',{name:'Start scan',exact:true})).toBeEnabled();
});


Given('the Mollusc library contains an RTB project note', async function () {
  await this.configure({seedProjectLibrary:true});
});
When('I start library collation', async function () {
  await this.page.getByRole('navigation',{name:'Workspace pages',exact:true}).getByRole('link',{name:'Collate findings',exact:true}).click();
  await this.page.getByRole('textbox',{name:'Question',exact:true}).fill('RTB project handover');
  await this.page.getByRole('button',{name:'Find files',exact:true}).click();
  await expect(this.page.getByRole('button',{name:'Reject RTB meeting.txt',exact:true})).toBeVisible();
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
});
Then('question-led collation reads selected library files without changing them', async function () {
  await expect(this.page.getByRole('article',{name:'Collated finding',exact:true})).toContainText('The selected files describe the requested topic.');
  const artifacts = await (await backend.get('/__test__/artifacts')).json();
  expect(artifacts.sources).toEqual(['handover.docx']);
  expect(artifacts.libraryFiles).toEqual(['RTB meeting.txt']);
  expect(this.scanId).toBeUndefined();
});


Given('discovery includes an unrelated software document', async function () {
  await this.configure({screeningFiles:true});
});
Given('all documents are excluded by the initial AI check', async function () {
  await this.configure({allFiltered:true});
});
Then('I can finish skipped files directly and avoid screening them again', async function () {
  await expect(this.page).toHaveURL(/\/no-findings$/);
  const before = await (await backend.get('/__test__/artifacts')).json();
  expect(before.screeningRequests).toBe(1);
  await this.page.getByRole('button',{name:'Finish file choices',exact:true}).click();
  await expect(this.page).toHaveURL(/\/$/);
  await expect(this.page.getByRole('button',{name:'Start scan',exact:true})).toBeEnabled();
  await expect(this.page.getByRole('heading',{name:'Finish and organise files',exact:true})).toHaveCount(0);
  await this.page.getByRole('button',{name:'Start scan',exact:true}).click();
  await expect(this.page).toHaveURL(/\/no-findings$/);
  const after = await (await backend.get('/__test__/artifacts')).json();
  expect(after.screeningRequests).toBe(before.screeningRequests);
  expect(after.libraryFiles).toEqual([]);
  expect(after.sources).toEqual(['handover.docx']);
});
Then('the unrelated file tints red slides left fades and the remaining file moves up', async function () {
  const list = this.page.getByRole('region',{name:'Scan file list',exact:true});
  await expect(list.getByRole('listitem').filter({hasText:'A development reference.docx'})).toBeVisible();
  const frames = await this.page.evaluate(() => new Promise(resolve => {
    const started = performance.now();
    const samples = [];
    function capture() {
      const rows = [...document.querySelectorAll('[aria-label="Scan file list"] li')];
      const removed = rows.find(row=>row.textContent.includes('A development reference.docx'));
      const kept = rows.find(row=>row.textContent.includes('handover.docx'));
      if (!removed) { samples.push({removed:true, kept:!!kept}); resolve(samples); return; }
      const card = removed.querySelector('[data-slot="card"]');
      const slide = removed.querySelector('.scan-file-exit');
      samples.push({filtered:removed.dataset.filtered==='true', color:getComputedStyle(card).backgroundColor,
        opacity:slide ? Number(getComputedStyle(slide).opacity) : 1,
        x:slide ? new DOMMatrixReadOnly(getComputedStyle(slide).transform).m41 : 0,
        keptY:kept?.getBoundingClientRect().y});
      if (performance.now()-started > 4000) resolve(samples);
      else requestAnimationFrame(capture);
    }
    capture();
  }));
  const visible = frames.filter(frame=>!frame.removed);
  expect(visible.some(frame=>frame.filtered)).toBeTruthy();
  expect(new Set(visible.map(frame=>frame.color)).size).toBeGreaterThan(1);
  expect(Math.min(...visible.map(frame=>frame.opacity))).toBeLessThan(0.9);
  expect(Math.min(...visible.map(frame=>frame.x))).toBeLessThan(0);
  const positions = visible.map(frame=>frame.keptY).filter(value=>value!==undefined);
  expect(Math.min(...positions)).toBeLessThan(positions[0]);
  expect(frames.at(-1)).toEqual({removed:true,kept:true});
  await expect(this.page.getByRole('button',{name:'Confirm',exact:true})).toBeVisible();
  const progress = await this.progress();
  expect(progress.filteredCount).toBe(1);
  expect(progress.processedCount).toBe(1);
  expect(progress.files.find(file=>file.filename==='A development reference.docx').status).toBe('filtered');
  const artifacts = await (await backend.get('/__test__/artifacts')).json();
  expect(artifacts.screeningRequests).toBeGreaterThan(0);
});


Then('header navigation separates scanning from the settings-free Mollusc page', async function () {
  const nav = this.page.getByRole('navigation',{name:'Workspace pages',exact:true});
  await expect(nav.getByRole('link',{name:'Scan',exact:true})).toHaveAttribute('aria-current','page');
  await expect(this.page.getByRole('button',{name:'Find files',exact:true})).toHaveCount(0);
  const scanBackground = await this.page.locator('.dashboard-scan-card').evaluate(element=>getComputedStyle(element).backgroundColor);
  await nav.getByRole('link',{name:'Collate findings',exact:true}).click();
  await expect(this.page).toHaveURL(/\/collate-findings$/);
  await expect(this.page.getByRole('heading',{name:'What would you like to find?',exact:true})).toBeVisible();
  await expect(nav.getByRole('link',{name:'Collate findings',exact:true})).toHaveAttribute('aria-current','page');
  await expect(this.page.getByText('Scan settings',{exact:true})).toHaveCount(0);
  await this.page.getByRole('textbox',{name:'Question',exact:true}).fill('RTB project');
  const libraryBackground = await this.page.getByRole('form',{name:'Collation question',exact:true}).evaluate(element=>getComputedStyle(element).backgroundColor);
  expect(libraryBackground).not.toBe(scanBackground);
  for (const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]) {
    await this.page.setViewportSize({width,height});
    expect(await this.page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    expect(await this.page.evaluate(()=>document.documentElement.scrollHeight)).toBeLessThanOrEqual(height+1);
    await expect(nav.getByRole('link',{name:'Scan',exact:true})).toBeInViewport();
    await expect(nav.getByRole('link',{name:'Collate findings',exact:true})).toBeInViewport();
    await expect(nav.getByRole('link',{name:'View findings',exact:true})).toBeInViewport();
    await expect(this.page.getByRole('button',{name:'Find files',exact:true})).toBeInViewport();
    const button = await this.page.getByRole('button',{name:'Find files',exact:true}).boundingBox();
    expect(button.y + button.height).toBeLessThanOrEqual(height+1);
    if (width === 390) await this.page.screenshot({path:path.join(frontend,'test-results','mollusc-findings-mobile.png')});
  }
  await nav.getByRole('link',{name:'Scan',exact:true}).click();
  await expect(this.page).toHaveURL(/\/$/);
  await expect(this.page.getByRole('button',{name:'Start scan',exact:true})).toBeVisible();
});
Given('scan settings have no selected apps or file types', async function () {
  this.settings.apps = []; this.settings.fileTypes = [];
  await this.page.evaluate(settings=>localStorage.setItem('mollusc.scan-settings',JSON.stringify(settings)),this.settings);
  await this.page.reload();
  await expect(this.page.getByRole('button',{name:'Start scan',exact:true})).toBeDisabled();
});


When('I open saved findings', async function () {
  await this.page.getByRole('navigation',{name:'Workspace pages',exact:true}).getByRole('link',{name:'View findings',exact:true}).click();
  await expect(this.page).toHaveURL(/\/findings$/);
});
Then('I can read export and recycle the saved finding without deleting archived context', async function () {
  const title = this.page.getByRole('button',{name:'View Handover plan',exact:true});
  await title.click();
  const dialog = this.page.getByRole('dialog');
  await expect(dialog.getByRole('heading',{name:'Handover plan',exact:true})).toBeVisible();
  await expect(dialog).toContainText('Confirm owners and share the handover plan.');
  const pending = this.page.waitForEvent('download');
  await dialog.getByRole('button',{name:'Export',exact:true}).click();
  expect((await pending).suggestedFilename()).toMatch(/\.txt$/);
  await dialog.getByRole('button',{name:'Delete',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(title).toHaveCount(0);
  await expect(this.page.getByText('Finding moved to the Recycle Bin.',{exact:true})).toBeVisible();
  const artifacts = await (await backend.get('/__test__/artifacts')).json();
  expect(artifacts.libraryFiles).toHaveLength(1);
  expect(artifacts.libraryFiles[0]).toContain('Originals');
});
Given('the library already contains saved notes calendar events and archived originals', async function () {
  await this.configure({seedSavedLibrary:true,manySavedFindings:true});
});
Then('saved findings support search project and type filters with calendar export', async function () {
  await expect(this.page.getByRole('button',{name:'View RTB readiness',exact:true})).toBeVisible();
  await expect(this.page.getByText('Original context should not be a finding row.',{exact:true})).toHaveCount(0);
  await this.page.getByRole('searchbox',{name:'Search saved findings',exact:true}).fill('quarterly reporting');
  await expect(this.page.getByRole('button',{name:'View RTB readiness',exact:true})).toBeVisible();
  await expect(this.page.getByRole('button',{name:'View Quarterly review',exact:true})).toHaveCount(0);
  await this.page.getByRole('searchbox',{name:'Search saved findings',exact:true}).fill('');
  await this.page.getByRole('combobox',{name:'Finding type',exact:true}).selectOption('calendar_event');
  await this.page.getByRole('combobox',{name:'Finding project',exact:true}).selectOption('RTB');
  await this.page.getByRole('button',{name:'View Quarterly review',exact:true}).click();
  const dialog = this.page.getByRole('dialog');
  await expect(dialog.getByLabel('Calendar timing',{exact:true})).toContainText('1 Dec 2026');
  await expect(dialog.getByLabel('Location',{exact:true})).toContainText('Cedar room');
  for (const [width,height] of [[1440,900],[390,844],[320,568]]) {
    await this.page.setViewportSize({width,height});
    const heading = await dialog.getByRole('heading',{name:'Quarterly review',exact:true}).boundingBox();
    const timing = await dialog.getByLabel('Calendar timing',{exact:true}).boundingBox();
    const modal = await dialog.boundingBox();
    expect(timing.x).toBeGreaterThanOrEqual(heading.x + heading.width);
    expect(timing.y).toBeLessThan(heading.y + heading.height);
    expect(heading.y).toBeLessThan(timing.y + timing.height);
    expect(timing.width).toBeLessThan(modal.width * 0.7);
    await expect(dialog.getByRole('button',{name:'Export',exact:true})).toBeInViewport();
  }
  await this.page.setViewportSize({width:1440,height:900});
  const pending = this.page.waitForEvent('download');
  await dialog.getByRole('button',{name:'Export',exact:true}).click();
  expect((await pending).suggestedFilename()).toMatch(/\.ics$/);
  await this.page.keyboard.press('Escape');
  await this.page.getByRole('combobox',{name:'Finding type',exact:true}).selectOption('');
  await this.page.getByRole('combobox',{name:'Finding project',exact:true}).selectOption('');
  const list = this.page.getByRole('region',{name:'Saved findings',exact:true});
  for (const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]) {
    await this.page.setViewportSize({width,height});
    expect(await this.page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    expect(await this.page.evaluate(()=>document.documentElement.scrollHeight)).toBeLessThanOrEqual(height+1);
    expect(await list.evaluate(element=>element.scrollHeight)).toBeGreaterThan(await list.evaluate(element=>element.clientHeight));
    await list.evaluate(element=>element.scrollTop=250);
    expect(await list.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);
    const nav = this.page.getByRole('navigation',{name:'Workspace pages',exact:true});
    for (const name of ['Scan','Collate findings','View findings']) await expect(nav.getByRole('link',{name,exact:true})).toBeInViewport();
    if (width===390) await this.page.screenshot({path:path.join(frontend,'test-results','saved-findings-mobile.png')});
  }
});


Given('the library contains two related notes and unrelated context', async function () {
  await this.configure({questionLibrary:true});
});
When('I ask a focused question about Casey', async function () {
  await this.page.getByRole('navigation',{name:'Workspace pages',exact:true}).getByRole('link',{name:'Collate findings',exact:true}).click();
  await this.page.getByRole('textbox',{name:'Question',exact:true}).fill('What am I meeting Casey about tomorrow?');
  await this.page.getByRole('button',{name:'Find files',exact:true}).click();
  await expect(this.page).toHaveURL(/\/collate-findings\/[^/]+\/files$/);
  this.collationId = new URL(this.page.url()).pathname.split('/')[2];
  await expect(this.page.getByRole('button',{name:'Reject Casey meeting.txt',exact:true})).toBeVisible();
  await expect(this.page.getByRole('button',{name:'Reject Earlier request.txt',exact:true})).toBeVisible();
});
Then('I review retrieved files before the model runs and can exclude evidence', async function () {
  const artifacts = await (await backend.get('/__test__/artifacts')).json();
  expect(artifacts.modelRequests).toBe(0);
  await expect(this.page.getByText('Garden plans',{exact:true})).toHaveCount(0);
  await this.page.getByRole('button',{name:'Read Earlier request.txt',exact:true}).click();
  await expect(this.page.getByRole('dialog')).toContainText('Casey requested a salary review');
  await this.page.keyboard.press('Escape');
  await this.page.getByRole('button',{name:'Reject Earlier request.txt',exact:true}).click();
  await expect(this.page.getByRole('button',{name:'Reject Earlier request.txt',exact:true})).toHaveCount(0);
  await expect(this.page.getByRole('button',{name:'Undo file removal',exact:true})).toBeEnabled();
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
  await expect(this.page.getByRole('article',{name:'Collated finding',exact:true})).toContainText('The selected files describe the requested topic.');
  await expect(this.page.getByText('Possible connection (unconfirmed):',{exact:false})).toHaveCount(0);
});
When('I collate both retrieved files', async function () {
  await this.page.getByRole('link',{name:'Back to files',exact:true}).click();
  await this.page.getByRole('button',{name:'Undo file removal',exact:true}).click();
  await expect(this.page.getByRole('button',{name:'Reject Earlier request.txt',exact:true})).toBeVisible();
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
});
Then('the answer separates facts from assumptions with readable evidence and changes no files', async function () {
  const finding = this.page.getByRole('article',{name:'Collated finding',exact:true});
  await expect(finding).not.toContainText('Possible connection (unconfirmed):');
  await expect(finding).toContainText('These notes may be connected');
  await finding.getByRole('button',{name:'View supporting files',exact:true}).click();
  await this.page.getByRole('dialog').getByRole('button',{name:'Next file',exact:true}).click();
  await expect(this.page.getByRole('dialog')).toContainText('Casey requested a salary review');
  await this.page.keyboard.press('Escape');
  const artifacts = await (await backend.get('/__test__/artifacts')).json();
  expect(artifacts.libraryFiles).toHaveLength(3);
  expect(artifacts.sources).toEqual(['handover.docx']);
  for (const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]) {
    await this.page.setViewportSize({width,height});
    expect(await this.page.evaluate(()=>document.documentElement.scrollHeight)).toBeLessThanOrEqual(height+1);
    expect(await this.page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    for (const name of ['Accept','Reject','Export']) {
      const button = this.page.getByRole('button',{name,exact:true});
      await expect(button).toBeInViewport();
      const box = await button.boundingBox();
      expect(box.y+box.height).toBeLessThanOrEqual(height+1);
    }
    if(width===390) await this.page.screenshot({path:path.join(frontend,'test-results','collation-review-mobile.png')});
  }
});
Then('an answer failure keeps the question and selected files for retry', async function () {
  await this.configure({mode:'qa failure'});
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
  await expect(this.page.getByRole('alert')).toContainText('could not provide a supported answer');
  await expect(this.page.getByRole('button',{name:'Reject Earlier request.txt',exact:true})).toBeVisible();
  expect((await (await backend.get(`/library/collations/${this.collationId}`)).json()).question).toBe('What am I meeting Casey about tomorrow?');
  await this.configure({mode:'normal'});
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
  await expect(this.page.getByRole('article',{name:'Collated finding',exact:true})).toContainText('The selected files describe the requested topic.');
});


Then('I can stop an answer without changing any files', async function () {
  await this.configure({mode:'slow answer'});
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
  await expect.poll(async () => (await (await backend.get('/__test__/artifacts')).json()).modelRequests).toBeGreaterThan(0);
  await this.page.getByRole('button',{name:'Stop',exact:true}).click();
  await expect(this.page).toHaveURL(/\/files$/);
  await expect(this.page.getByRole('button',{name:'Submit',exact:true})).toBeEnabled();
  const artifacts = await (await backend.get('/__test__/artifacts')).json();
  expect(artifacts.libraryFiles).toHaveLength(3);
});


Then('unfinished file choices resume from the animated history page', async function () {
  await this.page.getByRole('button',{name:'Reject Earlier request.txt',exact:true}).click();
  await this.page.getByRole('navigation',{name:'Workspace pages',exact:true}).getByRole('link',{name:'Collate findings',exact:true}).click();
  await expect(this.page.getByRole('heading',{name:'What would you like to find?',exact:true})).toBeVisible();
  await this.page.getByRole('button',{name:'History',exact:true}).click();
  await expect(this.page).toHaveURL(/\/collate-findings\/history$/);
  await expect(this.page.getByRole('heading',{name:'Pending collations',exact:true})).toBeVisible();
  await this.page.getByRole('link',{name:/What am I meeting Casey about tomorrow/}).click();
  await expect(this.page).toHaveURL(/\/files$/);
  await this.page.reload();
  await expect(this.page.getByRole('button',{name:'Reject Earlier request.txt',exact:true})).toHaveCount(0);
  await this.page.getByRole('button',{name:'Undo file removal',exact:true}).click();
  await expect(this.page.getByRole('button',{name:'Reject Earlier request.txt',exact:true})).toBeVisible();
});
Then('pending history fits its content and can be deleted directly', async function () {
  await this.page.getByRole('navigation',{name:'Workspace pages',exact:true}).getByRole('link',{name:'Collate findings',exact:true}).click();
  await this.page.getByRole('button',{name:'History',exact:true}).click();
  const remove = this.page.getByRole('button',{name:'Delete What am I meeting Casey about tomorrow?',exact:true});
  await expect(remove).toBeVisible();
  for (const [width,height] of [[1440,900],[390,844]]) {
    await this.page.setViewportSize({width,height});
    const box = await this.page.getByRole('region',{name:'Pending collations',exact:true}).boundingBox();
    expect(box.height).toBeLessThan(height / 2);
    expect(box.width).toBeLessThanOrEqual(width);
    await expect(remove).toBeInViewport();
  }
  await remove.click();
  await expect(this.page.getByText('No pending collations.',{exact:true})).toBeVisible();
  await this.page.reload();
  await expect(this.page.getByText('No pending collations.',{exact:true})).toBeVisible();
  expect((await (await backend.get('/library/collations/pending')).json()).collations).toEqual([]);
  expect((await (await backend.get('/__test__/artifacts')).json()).libraryFiles).toHaveLength(3);
});
Then('a pending review survives leaving and can be rejected and exported immediately', async function () {
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
  await expect(this.page.getByRole('article',{name:'Collated finding',exact:true})).toBeVisible();
  await this.page.getByRole('navigation',{name:'Workspace pages',exact:true}).getByRole('link',{name:'Collate findings',exact:true}).click();
  await this.page.getByRole('button',{name:'History',exact:true}).click();
  await this.page.getByRole('link',{name:/What am I meeting Casey about tomorrow/}).click();
  await expect(this.page).toHaveURL(/\/review$/);
  await this.page.reload();
  await expect(this.page.getByRole('article',{name:'Collated finding',exact:true})).toBeVisible();
  await this.page.getByRole('button',{name:'Reject',exact:true}).click();
  await expect(this.page.getByRole('status')).toContainText('Rejected.');
  const download = this.page.waitForEvent('download');
  await this.page.getByRole('button',{name:'Export',exact:true}).click();
  expect((await download).suggestedFilename()).toMatch(/\.txt$/);
  expect((await (await backend.get('/library/collations/pending')).json()).collations).toEqual([]);
});
Then('accepting the collated finding saves it and removes it from pending history', async function () {
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
  await expect(this.page.getByRole('article',{name:'Collated finding',exact:true})).toBeVisible();
  const download = this.page.waitForEvent('download');
  await this.page.getByRole('button',{name:'Export',exact:true}).click();
  expect((await download).suggestedFilename()).toMatch(/\.txt$/);
  await this.page.getByRole('button',{name:'Accept',exact:true}).click();
  await expect(this.page.getByRole('status')).toContainText('Accepted and saved');
  expect((await (await backend.get('/library/collations/pending')).json()).collations).toEqual([]);
  expect((await (await backend.get('/__test__/artifacts')).json()).libraryFiles).toHaveLength(4);
  await this.page.getByRole('navigation',{name:'Workspace pages',exact:true}).getByRole('link',{name:'View findings',exact:true}).click();
  const filter = this.page.getByRole('combobox',{name:'Finding type',exact:true});
  await filter.selectOption('collated_finding');
  const region = this.page.getByRole('region',{name:'Saved findings',exact:true});
  await expect(region.getByRole('button',{name:/^View /})).toHaveCount(1);
  await expect(region).toContainText('Collated finding');
  const collatedTitle = await region.getByRole('button',{name:/^View /}).getAttribute('aria-label');
  await filter.selectOption('organised_note');
  await expect(region.getByRole('button',{name:collatedTitle,exact:true})).toHaveCount(0);
  await filter.selectOption('collated_finding');
  await region.getByRole('button',{name:/^Delete /}).click();
  await expect(this.page.getByRole('status')).toContainText('Finding moved to the Recycle Bin.');
  await expect(region.getByRole('button',{name:/^View /})).toHaveCount(0);
  await this.page.reload();
  await filter.selectOption('collated_finding');
  await expect(region.getByRole('button',{name:/^View /})).toHaveCount(0);
  expect((await (await backend.get('/__test__/artifacts')).json()).libraryFiles).toHaveLength(3);

});


Then('collated times are readable and participant names are not repeated', async function () {
  await this.configure({mode:'readable timing'});
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
  const finding = this.page.getByRole('article',{name:'Collated finding',exact:true});
  await expect(finding).toContainText(/You are meeting Casey (?:tomorrow at midday \(23\/11 at 12pm\)|on 23\/11 at 12pm)\./);
  await expect(finding).not.toContainText('2026-11-23T12:00:00');
  await expect(finding.getByLabel('Calendar timing',{exact:true})).toHaveCount(0);
  await expect(finding).toContainText('The selected files do not say what the meeting is about.');
  await expect(finding.getByText('Casey',{exact:true})).toHaveCount(0);
  await expect(finding).not.toContainText('Possible connection (unconfirmed)');
});
Then('a timing-only note cannot supply an invented meeting agenda', async function () {
  await this.page.getByRole('button',{name:'Reject Earlier request.txt',exact:true}).click();
  await this.configure({mode:'missing agenda'});
  await this.page.getByRole('button',{name:'Submit',exact:true}).click();
  await expect(this.page.getByRole('article',{name:'Collated finding',exact:true})).toContainText("I couldn't find that information in the selected files.");
  await expect(this.page.getByRole('button',{name:'Accept',exact:true})).toBeDisabled();
  await expect(this.page.getByRole('button',{name:'Export',exact:true})).toBeDisabled();
});
