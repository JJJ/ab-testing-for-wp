'use strict';

const { deepStrictEqual, ok } = require('node:assert');
const { mkdtempSync, readFileSync, readdirSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { webpack } = require('./tasks.cjs');

const output = mkdtempSync(join(tmpdir(), 'ab-testing-build-'));
try {
  webpack('production', ['--output-path', output]);
  const files = readdirSync(output).sort();
  ok(files.length, 'Webpack generated no bundles');
  deepStrictEqual(readdirSync('dist').sort(), files, 'Unexpected or missing production files');
  for (const name of files) {
    ok(readFileSync(join(output, name)).equals(readFileSync(join('dist', name))), 'Rebuild dist/' + name);
  }
} finally {
  rmSync(output, { force: true, recursive: true });
}
