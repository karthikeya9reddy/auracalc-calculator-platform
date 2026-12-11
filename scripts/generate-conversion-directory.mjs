import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { converterSections, conversionDirectoryRoute } from '../catalog/conversion-directory.mjs';
import { escapeHtml } from './generate-pages-lib.mjs';

async function writeDirectoryPage(webRoot, route, title, description, content) {
  const directory = resolve(webRoot, route.slice(1));
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, 'index.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | AuraCalc</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${route}">
  <link rel="icon" href="/icon.svg">
  <link rel="stylesheet" href="/app.css">
  <link rel="stylesheet" href="/aura-theme.css">
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header"><a class="brand" href="/">AuraCalc</a></header>
  <main id="main" class="section-shell tool-page">
    <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><a href="/converters/">Unit converter</a>${route === conversionDirectoryRoute ? '' : `<a href="${conversionDirectoryRoute}">Conversion directory</a>`}</nav>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(description)}</p>
    <ul class="directory-links">${content}</ul>
  </main>
</body>
</html>
`, 'utf8');
}

export async function generateConversionDirectory(webRoot) {
  const sections = converterSections();
  await writeDirectoryPage(webRoot, conversionDirectoryRoute, 'Conversion directory',
    'Browse unit conversions by measurement type. Each conversion has a calculator and a documented method.',
    ['<li><a href="/currency/">Currency converter</a></li>', ...sections.map(({ route, name }) => `<li><a href="${route}">${escapeHtml(name)}</a></li>`)].join('\n'));
  await Promise.all(sections.map(({ name, route, entries }) => writeDirectoryPage(webRoot, route, name,
    `Choose from ${entries.length} conversion pairs. Open a pair to enter a value and see the conversion method.`,
    entries.map(({ id, title }) => `<li><a href="/converters/${encodeURIComponent(id)}/">${escapeHtml(title)}</a></li>`).join('\n'))));
}
