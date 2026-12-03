import { createServer } from 'node:http';
import { access, readFile, realpath, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleLocalVision, handleVisionStatus } from './vision-service.mjs';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const servingBuild = process.argv[2] === 'dist';
const staticRoot = resolve(projectRoot, 'dist');
const webRoot = servingBuild ? staticRoot : resolve(projectRoot, 'web');
const listenPort = Number.parseInt(process.env.AURACALC_PORT || process.env.NEXORA_PORT || '4173', 10);
const listenHost = process.env.AURACALC_HOST || process.env.NEXORA_HOST || '127.0.0.1';
const reportOnly = 'Content-Security-Policy-Report-Only';
const headerFile = await readFile(resolve(webRoot, '_headers'), 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return '';
});
const previewHeaders = {};
for (const name of [reportOnly, 'Permissions-Policy', 'X-Frame-Options']) {
  const prefix = `${name}:`;
  const value = headerFile.split(/\r?\n/).map(line => line.trim()).find(line => line.startsWith(prefix));
  if (!value) continue;
  const headerName = name === reportOnly && process.env.AURACALC_ENFORCE_CSP === '1' ? 'Content-Security-Policy' : name;
  previewHeaders[headerName] = value.slice(prefix.length).trim();
}
const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'], ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'], ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.webp', 'image/webp'], ['.woff2', 'font/woff2'], ['.svg', 'image/svg+xml'], ['.txt', 'text/plain; charset=utf-8'], ['.xml', 'application/xml; charset=utf-8'],
]);

async function chooseFile(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (decoded.includes('\0') || decoded.includes('\\') || decoded.split('/').includes('..')) return null;
  let allowedRoot = webRoot;
  let relativePath = decoded.replace(/^\/+/, '');
  if (!servingBuild && (relativePath.startsWith('src/') || relativePath.startsWith('catalog/'))) {
    allowedRoot = projectRoot;
  } else if (!servingBuild && relativePath.startsWith('prototype/')) {
    allowedRoot = projectRoot;
  }
  if (!relativePath) relativePath = 'index.html';
  let target = resolve(allowedRoot, relativePath);
  if (target !== allowedRoot && !target.startsWith(`${allowedRoot}${sep}`)) return null;
  try {
    let info = await stat(target);
    if (info.isDirectory()) {
      target = resolve(target, 'index.html');
      info = await stat(target);
    }
    if (!info.isFile()) return null;
    const real = await realpath(target);
    const realRoot = await realpath(allowedRoot);
    if (real !== realRoot && !real.startsWith(`${realRoot}${sep}`)) return null;
    await access(real);
    return real;
  } catch { return null; }
}

const server = createServer(async (request, response) => {
  if (!servingBuild && request.url === '/api/vision/status' && request.method === 'GET') return handleVisionStatus(request, response, process.env.OPENAI_API_KEY);
  if (!servingBuild && request.url === '/api/vision/analyze' && request.method === 'POST') {
    return handleLocalVision(request, response, { apiKey: process.env.OPENAI_API_KEY, model: process.env.AURACALC_VISION_MODEL || 'gpt-4.1-mini' });
  }
  if (!['GET', 'HEAD'].includes(request.method || '')) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
    return;
  }
  let url;
  try {
    url = new URL(request.url || '/', 'http://localhost');
  } catch {
    response.writeHead(400).end('Invalid request URL');
    return;
  }
  let file = await chooseFile(url.pathname);
  const status = file ? 200 : 404;
  if (!file && request.headers.accept?.includes('text/html')) file = await chooseFile('/404.html');
  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  const extension = extname(file).toLowerCase();
  response.writeHead(status, {
    ...previewHeaders,
    'Content-Type': mimeTypes.get(extension) || 'application/octet-stream',
    'Cache-Control': servingBuild ? 'public, max-age=300' : 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  if (request.method === 'HEAD') response.end();
  else {
    const { createReadStream } = await import('node:fs');
    const stream = createReadStream(file);
    stream.on('error', () => response.destroy());
    response.on('close', () => stream.destroy());
    stream.pipe(response);
  }
});

server.listen(listenPort, listenHost, () => {
  console.log(`AuraCalc ${servingBuild ? 'build preview' : 'local site'} running at http://${listenHost}:${listenPort}`);
  console.log('Press Ctrl+C to stop this local server.');
});
