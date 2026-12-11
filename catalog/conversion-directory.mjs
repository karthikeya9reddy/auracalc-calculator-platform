import { publicConverterDefinitions } from './public/index.mjs';

export const conversionDirectoryRoute = '/conversion-directory/';

export function converterSections() {
  const groups = new Map();
  for (const definition of publicConverterDefinitions) {
    const name = definition.category;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(definition);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([name, entries]) => ({
    name,
    route: conversionDirectoryRoute + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '') + '/',
    entries: entries.sort((a, b) => a.title.localeCompare(b.title, 'en')),
  }));
}
