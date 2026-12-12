import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogTopics, featuredTopics, searchTopics } from '../../web/catalog-topics.mjs';
import { TOPIC_FAMILIES, topicsForTool } from '../../catalog/topic-index.mjs';
import { listPublicCalculators, listPublicConverters } from '../../catalog/public/index.mjs';
import { converterSections } from '../../catalog/conversion-directory.mjs';
import { makeSearchIndex, searchIndex } from '../../web/unified-search.mjs';

test('featured topics stay compact and keep an extra selected topic visible', () => {
  const calculators = ['Geometry', 'Motion', 'Rare', 'Z', 'A', 'B', 'C', 'D', 'E'].map(category => ({ category }));
  const result = catalogTopics(calculators);
  const featured = featuredTopics(result, 'Rare');
  assert.equal(result.all.length, 9);
  assert.ok(featured.includes('Geometry'));
  assert.ok(featured.includes('Rare'));
  assert.ok(featured.length <= 8);
  assert.deepEqual(result.all, [...result.all].sort((a, b) => a.localeCompare(b)));
});

test('topic counts omit missing categories and update with the catalog', () => {
  const result = catalogTopics([{ category: 'Motion' }, { category: 'Motion' }, { category: 'Energy' }, {}]);
  assert.equal(result.counts.get('Motion'), 2);
  assert.deepEqual(result.all, ['Energy', 'Motion']);
});

test('every published calculator topic belongs to exactly one browsing family', () => {
  const tools = listPublicCalculators();
  const index = catalogTopics(tools);
  const declared = TOPIC_FAMILIES.flatMap(group => group.topics);
  const normalized = declared.map(topic => topic.toLowerCase());
  assert.equal(new Set(normalized).size, declared.length, 'duplicate family assignment');
  assert.deepEqual([...declared].sort(), [...index.all].sort());
  assert.ok(!index.groups.some(group => group.name === 'Other topics'));
  assert.deepEqual(new Set([...index.members.values()].flatMap(tools => [...tools])), new Set(tools));
  for (const tool of tools) {
    assert.ok(tool.category.trim(), tool.id);
    assert.ok(index.members.get(tool.category)?.has(tool), tool.id);
  }
  for (const [topic, members] of index.members) assert.equal(index.counts.get(topic), members.size, topic);
});

test('browse topics and search find percentage tools across the primary categories', () => {
  const calculators = listPublicCalculators();
  const index = catalogTopics(calculators);
  const percentageTools = [...index.members.get('Percentages')].map(tool => tool.id);
  const searched = searchIndex(makeSearchIndex(calculators), 'percentages', Infinity).map(tool => tool.id);
  for (const id of ['percentage-point-difference','discount-price','sales-tax-estimate','gross-margin','slope-grade-percent','final-exam-score-needed']) {
    assert.ok(percentageTools.includes(id), id);
    assert.ok(searched.includes(id), id);
  }
  assert.ok(!percentageTools.includes('logistic-percentile-cutoff'));
  assert.ok(searchTopics(index,'link utilization').some(group => group.name === 'Computing and digital media' && group.topics.includes('Network estimates')));
  assert.deepEqual(searchTopics(index,'unicorn passport'), []);
});

test('published converters retain one separate physical-quantity group per route', () => {
  const converters = listPublicConverters();
  const sections = converterSections();
  assert.equal(new Set(sections.map(section => section.route)).size, sections.length);
  const members = sections.flatMap(section => section.entries.map(tool => {
    assert.equal(tool.category, section.name);
    assert.deepEqual(topicsForTool(tool), [section.name]);
    return tool.id;
  }));
  assert.equal(new Set(members).size,members.length);
  assert.deepEqual([...members].sort(), converters.map(tool => tool.id).sort());
});
