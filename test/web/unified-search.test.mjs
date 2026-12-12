import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSearchIndex, makeSearchIndexInBatches, searchIndex, matchesSearchText } from '../../web/unified-search.mjs';
import { listPublicConverters } from '../../catalog/public/index.mjs';
import { makeConverterLookup } from '../../web/conversion-query.mjs';
import { listPublicCalculators } from '../../catalog/public/index.mjs';

test('unified search finds converter pages using everyday terms and abbreviations', () => {
  const index = makeSearchIndex(listPublicConverters());
  assert.ok(searchIndex(index, 'meters to kilometers converter').some(item => item.id === 'convert-meters-to-kilometers'));
  assert.ok(searchIndex(index, 'm to km').some(item => item.id === 'convert-meters-to-kilometers'));
  assert.deepEqual(searchIndex(index, 'converter'), []);
  assert.ok(searchIndex(index, 'kilometres to metres').some(item => item.id === 'convert-kilometers-to-meters'));
  assert.equal(matchesSearchText('Civil engineering and construction', 'construction civil'), true);
});

test('food energy search finds the calculator that asks for label information', () => {
  const index = makeSearchIndex(listPublicCalculators());
  assert.ok(searchIndex(index, 'grams to calories').some(item => item.id === 'food-energy-from-label'));
});

test('search understands natural intent, bounded typos, quantities and strict short unit tokens', () => {
  const calculators = makeSearchIndex(listPublicCalculators()), converters = makeSearchIndex(listPublicConverters());
  assert.equal(searchIndex(calculators,'force over area')[0].id,'pressure-from-force-area');
  assert.equal(searchIndex(calculators,'how much electricity does my computer use')[0].id,'electrical-energy-power-time');
  assert.ok(searchIndex(calculators,'rectangel area').some(x=>x.id==='rectangle-area'));
  assert.ok(searchIndex(converters,'500 N to lbf').some(x=>x.id==='convert-newtons-to-pounds-force'));
  assert.ok(searchIndex(converters,'kg to lbs').some(x=>x.id==='convert-kilograms-to-pounds'));
  assert.equal(matchesSearchText('kilometer','m'),false);
  assert.equal(matchesSearchText('capital','calorie'),false);
});

test('plain-language Reforge benchmarks resolve to usable calculator IDs',()=>{
  const index=makeSearchIndex(listPublicCalculators());
  for(const [query,id] of [
    ['I want to find how much percentage my salary increased','percentage-change'],
    ['How many tiles do I need for my room?','tile-quantity-estimate'],
    ['How quickly is this moving?','average-speed'],
    ['how big a group fits both counts','greatest-common-divisor']
  ]) assert.equal(searchIndex(index,query,1)[0]?.id,id);
});
test('directed searches preserve SI case, pair order and dimension', () => {
  const index = makeSearchIndex([...listPublicCalculators(), ...listPublicConverters()]);
  for (const [query, expected] of [
    ['12 ft in m', 'convert-feet-to-meters'],
    ['−40°C to °F', 'convert-degrees-celsius-to-degrees-fahrenheit'],
    ['5km to metres', 'convert-kilometers-to-meters'],
    ['8 MB to Mb', 'convert-megabytes-decimal-to-megabits-decimal'],
    ['8 Mb to MB', 'convert-megabits-decimal-to-megabytes-decimal'],
    ['20 MW to W', 'convert-megawatts-to-watts'],
    ['m^2 → ft^2', 'convert-square-meters-to-square-feet'],
    ['micorvolts to mV', 'convert-microvolts-to-millivolts'],
    ['grams to calories', 'food-energy-from-label'],
  ]) assert.deepEqual(searchIndex(index, query).map(tool => tool.id), [expected], query);
  for (const query of ['20 mW to W', '20 mW to watts', '10 kg to meters', 'm to m']) {
    assert.deepEqual(searchIndex(index, query), [], query);
  }
});

test('word boundaries and practical questions lead to relevant calculators', () => {
  const index = makeSearchIndex(listPublicCalculators());
  for (const [query, expected] of [
    ['I need enough paint for two coats on a wall','paint-volume-coverage'],
    ['What will this cost after 20 percent off?','discount-price'],
    ['how much is a 15 percent tip on the bill','tip-calculator'],
    ['the water pressure five metres below the surface','hydrostatic-gauge-pressure'],
    ['how much water flows through the pipe per second','volumetric-flow-rate'],
    ['voltage divided by current','ohms-law'],
    ['find the travelling speed from distance and time','average-speed'],
  ]) assert.equal(searchIndex(index, query)[0]?.id, expected, query);
  assert.ok(searchIndex(index, 'tile').every(tool => tool.title.toLowerCase().startsWith('tile')));
});

test('batched converter indexing yields without changing matching or ranking', async () => {
  const converters = listPublicConverters();
  const synchronous = makeSearchIndex(converters);
  let finished = false;
  const building = makeSearchIndexInBatches(converters, makeConverterLookup(converters)).then(index => {
    finished = true;
    return index;
  });
  await Promise.resolve();
  assert.equal(finished, false);
  const batched = await building;
  for (const query of ['12 ft in m', '8 Mb to MB', 'micorvolts to mV', 'kilometre', 'temperature', 'converter', '10 kg to meters']) {
    assert.deepEqual(searchIndex(batched, query).map(tool => tool.id), searchIndex(synchronous, query).map(tool => tool.id), query);
  }
});
