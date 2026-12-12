import { TOPIC_FAMILIES, topicsForTool } from '../catalog/topic-index.mjs';
import { matchesSearchText, searchTokens } from './unified-search.mjs';

const PREFERRED = ['Percentages', 'Geometry', 'Motion', 'Everyday money', 'Mechanics', 'Energy', 'Electrical basics'];

export function catalogTopics(calculators) {
  const members = new Map();
  for (const definition of calculators) {
    for (const topic of topicsForTool(definition)) {
      if (!members.has(topic)) members.set(topic, new Set());
      members.get(topic).add(definition);
    }
  }

  const all = [...members.keys()].sort((a, b) => a.localeCompare(b));
  const counts = new Map(all.map(topic => [topic, members.get(topic).size]));
  const preferred = PREFERRED.filter(topic => members.has(topic));
  const ranked = [...all].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b));
  const featured = [...preferred, ...ranked.filter(topic => !preferred.includes(topic))].slice(0, 7);

  const assigned = new Set(TOPIC_FAMILIES.flatMap(group => group.topics));
  const groups = [
    ...TOPIC_FAMILIES.map(({name, topics}) => ({name, topics: topics.filter(topic => members.has(topic))})),
    {name:'Other topics', topics: all.filter(topic => !assigned.has(topic))},
  ].filter(group => group.topics.length);

  const terms = new Map(all.map(topic => [
    topic,
    [topic, ...[...members.get(topic)].map(tool => [tool.title, ...(tool.keywords ?? [])].join(' '))],
  ]));
  return { all, featured, counts, members, groups, terms };
}

export function featuredTopics(catalog, active = 'All tools') {
  return catalog.members.has(active) && !catalog.featured.includes(active)
    ? [...catalog.featured, active] : catalog.featured;
}

export function searchTopics(catalog, query) {
  if (!searchTokens(query).length) return catalog.groups;
  return catalog.groups.map(({name, topics}) => ({
    name,
    topics: matchesSearchText(name, query) ? topics : topics.filter(topic =>
      catalog.terms.get(topic).some(text => matchesSearchText(text, query))),
  })).filter(group => group.topics.length);
}
