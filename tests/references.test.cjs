'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const files = fs.readdirSync(root).filter((name) => name.endsWith('.html'));
const missing = [];
const attr = /(?:src|href)=["']([^"'#?]+)["']/g;

for (const file of files) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  for (const match of html.matchAll(attr)) {
    const target = match[1];
    if (/^(?:https?:|data:|mailto:|javascript:|#)/i.test(target)) continue;
    const resolved = path.resolve(root, target);
    if (!resolved.startsWith(root + path.sep) || !fs.existsSync(resolved)) {
      missing.push(`${file} -> ${target}`);
    }
  }
}

assert.deepEqual(missing, [], `Missing local references:\n${missing.join('\n')}`);
console.log(`references.test.cjs ok (${files.length} HTML files)`);
