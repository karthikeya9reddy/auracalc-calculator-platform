import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('preview CSP permits the known application origins and retains permission limits', async () => {
  const headers = await readFile(new URL('../../web/_headers', import.meta.url), 'utf8');
  const policy = headers.match(/^\s*Content-Security-Policy-Report-Only:\s*(.+)$/m)?.[1];
  assert.ok(policy);
  const directives = new Map(policy.split(';').map(part => part.trim().split(/\s+/)).map(([name, ...sources]) => [name, sources]));
  assert.deepEqual(directives.get('default-src'), ["'none'"]);
  assert.deepEqual(directives.get('script-src'), ["'self'", 'https://static.cloudflareinsights.com']);
  assert.deepEqual(directives.get('connect-src'), ["'self'", 'https://api.frankfurter.dev', 'https://cloudflareinsights.com']);
  assert.deepEqual(directives.get('worker-src'), ["'self'"]);
  assert.deepEqual(directives.get('style-src-attr'), ["'none'"]);
  assert.ok(directives.get('img-src').includes('blob:'));
  assert.match(headers, /Permissions-Policy: camera=\(self\), geolocation=\(self\), xr-spatial-tracking=\(self\), microphone=\(\)/);
  assert.match(headers, /^\s*Strict-Transport-Security: max-age=86400$/m);
  assert.doesNotMatch(headers, /^\s*Content-Security-Policy:/m);
});
