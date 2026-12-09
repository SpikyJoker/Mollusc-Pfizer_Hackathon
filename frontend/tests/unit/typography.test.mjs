import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = fileURLToPath(new URL('../../src/', import.meta.url));
const variants = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'blockquote', 'ul', 'inlineCode', 'lead', 'largeText', 'smallText']);
const textElements = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span', 'small', 'strong', 'em', 'blockquote', 'code', 'pre', 'time', 'label', 'legend', 'summary', 'li', 'ul', 'ol', 'td', 'th', 'caption', 'dt', 'dd', 'figcaption', 'cite', 'abbr', 'address', 'mark', 's', 'del', 'ins', 'u', 'b', 'i', 'sub', 'sup']);
// Native list items can contain Typography without becoming text-style variants.
textElements.delete('li');

test('frontend text elements use Typography while retaining their native semantics', async () => {
  const offenders = [];
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) { await walk(file); continue; }
      if (!/\.(tsx|jsx)$/.test(file) || entry.name === 'typography.tsx') continue;
      const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      function slotted(node) {
        const owner = ts.isJsxSelfClosingElement(node) ? node.parent : node.parent?.parent;
        return owner && ts.isJsxElement(owner) && owner.openingElement.tagName.getText(source) === 'Typography'
          && owner.openingElement.attributes.properties.some(attribute => ts.isJsxAttribute(attribute) && attribute.name.text === 'asChild');
      }
      function visit(node) {
        if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && textElements.has(node.tagName.getText(source)) && !slotted(node)) {
          offenders.push(`${path.relative(root, file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1} <${node.tagName.getText(source)}>`);
        }
        if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText(source) === 'Typography') {
          for (const attribute of node.attributes.properties) {
            if (!ts.isJsxAttribute(attribute)) continue;
            const initializer = attribute.initializer;
            const value = initializer && (ts.isStringLiteral(initializer) ? initializer.text : ts.isJsxExpression(initializer) && initializer.expression && ts.isStringLiteral(initializer.expression) ? initializer.expression.text : undefined);
            if (attribute.name.text === 'as' || (attribute.name.text === 'variant' && value && !variants.has(value))) {
              offenders.push(`${path.relative(root, file)}: Typography must use the shared original variants`);
            }
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
  }
  await walk(root);
  assert.deepEqual(offenders, [], `Use Typography with the appropriate semantic variant:\n${offenders.join('\n')}`);
});

test('Typography keeps the shared style set without element-specific variants', async () => {
  const source = ts.createSourceFile('typography.tsx', await readFile(path.join(root, 'components/ui/typography.tsx'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let actual;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'typographyVariants') {
      const options = node.initializer.arguments[1];
      const nested = options.properties.find(property => property.name.getText(source) === 'variants').initializer;
      actual = nested.properties.find(property => property.name.getText(source) === 'variant').initializer.properties.map(property => property.name.getText(source));
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  // A neutral style token may exist without adding per-element text variants.
  assert.deepEqual(actual.filter(variant => variant !== 'inherit').sort(), [...variants].sort());
});

test('muted composes with each text size without changing semantics or leaking into HTML', async () => {
  async function loadModule(file, aliases = {}) {
    let javascript = ts.transpileModule(await readFile(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
    javascript = javascript.replace(/from (["'])([^"']+)\1/g, (_, quote, name) => `from ${quote}${aliases[name] ?? import.meta.resolve(name)}${quote}`);
    return `data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`;
  }
  const utils = await loadModule(path.join(root, 'lib/utils.ts'));
  const { Typography } = await import(await loadModule(path.join(root, 'components/ui/typography.tsx'), { '@/lib/utils': utils }));
  for (const [variant, tag] of [['h1', 'h1'], ['h5', 'h5'], ['p', 'p'], ['smallText', 'small']]) {
    const plain = renderToStaticMarkup(createElement(Typography, { variant }, 'Text'));
    const muted = renderToStaticMarkup(createElement(Typography, { variant, muted: true }, 'Text'));
    assert.ok(muted.startsWith(`<${tag} `));
    assert.ok(muted.includes('text-muted-foreground'));
    assert.ok(!plain.includes('text-muted-foreground'));
    assert.ok(!/\smuted[=\s>]/.test(muted));
    const styles = html => html.match(/class="([^"]*)"/)[1].split(/\s+/).filter(token => !['text-inherit', 'text-muted-foreground'].includes(token)).sort();
    assert.deepEqual(styles(muted), styles(plain));
  }
  const label = renderToStaticMarkup(createElement(Typography, { variant: 'smallText', muted: true, asChild: true }, createElement('label', { htmlFor: 'name' }, 'Name')));
  assert.ok(label.startsWith('<label '));
  assert.ok(label.includes('for="name"'));
  assert.ok(label.includes('text-muted-foreground'));
});
