import test from 'node:test';
import assert from 'node:assert/strict';
import { conversionQuery } from '../../web/conversion-query.mjs';
import { listPublicConverters } from '../../catalog/public/index.mjs';
test('explicit conversion quantities prefill only the exact directed converter',()=>{
  const tool=listPublicConverters().find(x=>x.id==='convert-newtons-to-pounds-force');
  assert.equal(conversionQuery(tool,'500 N to lbf').inputs.value.value,500);
  assert.equal(conversionQuery(tool,'-2e3 newtons to pounds-force').inputs.value.value,-2000);
  for(const query of ['500 lbf to N','500 N to kg','5,000 N to lbf','1e999 N to lbf','500 newtoms to pounds-force']) assert.equal(conversionQuery(tool,query),null,query);
});

test('compact amounts, arrows and mixed symbols and full names carry only exact matches', () => {
  const lookup = new Map(listPublicConverters().map(tool => [tool.id, tool]));
  const cases = [
    ['convert-degrees-celsius-to-degrees-fahrenheit', '−40°C to °F', -40, 'degC'],
    ['convert-kilometers-to-meters', '5km in metres', 5, 'km'],
    ['convert-square-meters-to-square-feet', '3m^2 → ft²', 3, 'm2'],
    ['convert-megabits-decimal-to-megabytes-decimal', '8 Mb to MB', 8, 'Mbit'],
  ];
  for (const [id, query, value, unit] of cases) {
    assert.deepEqual(conversionQuery(lookup.get(id), query)?.inputs.value, {value, unit}, query);
  }
  const voltage = lookup.get('convert-microvolts-to-millivolts');
  assert.equal(conversionQuery(voltage, '5 micorvolts to mV'), null);
  assert.equal(conversionQuery(voltage, '5 µV to MV'), null);
});
