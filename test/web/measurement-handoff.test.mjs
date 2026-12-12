import assert from 'node:assert/strict';
import test from 'node:test';
import { getUnit } from '../../src/calculation-core/index.mjs';
import { listPublicCalculators } from '../../catalog/public/index.mjs';
import { measurementInputValue, measurementTargets } from '../../web/measurement-handoff.mjs';

const length = { kind:'length', canonicalValue:250, canonicalUnit:'cm' };
const field = { canonicalUnit:'m', dimension:getUnit('m').dimension, range:{min:0,max:5} };

test('measurement inputs validate the current reading, unit dimension, type and range', () => {
  assert.equal(measurementInputValue(length,field),2.5);
  assert.equal(measurementInputValue({ ...length, canonicalValue:0 },field),0);
  assert.equal(measurementInputValue({ ...length, canonicalValue:600 },field),null);
  assert.equal(measurementInputValue({ ...length, canonicalValue:null },field),null);
  assert.equal(measurementInputValue({ ...length, canonicalUnit:'unknown' },field),null);
  assert.equal(measurementInputValue({ ...length, canonicalUnit:'s' },field),null);
  assert.equal(measurementInputValue(length,{...field,integer:true}),null);
  assert.equal(measurementInputValue(length,{...field,semanticType:'named-quantity'}),null);
  assert.equal(measurementInputValue(length,{...field,workflowFrom:['another-tool.length']}),null);
});

test('measurement destinations rank useful tools and respect the calculator registry', () => {
  const catalog = listPublicCalculators();
  const first = reading => measurementTargets(reading,catalog)[0];
  assert.equal(first(length).definition.id,'rectangle-area');
  assert.equal(first({kind:'area',canonicalValue:3,canonicalUnit:'m2'}).definition.id,'tile-quantity-estimate');
  assert.equal(first({kind:'speed',canonicalValue:3,canonicalUnit:'m/s'}).definition.id,'kinetic-energy');
  assert.deepEqual(measurementTargets({kind:'pixel-area',canonicalValue:null,canonicalUnit:null},catalog),[]);
});
