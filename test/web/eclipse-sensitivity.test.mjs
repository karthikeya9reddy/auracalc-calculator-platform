import test from 'node:test';
import assert from 'node:assert/strict';
import { listPublicCalculators } from '../../catalog/public/index.mjs';
import { executeCalculation } from '../../src/calculation-core/index.mjs';
import { sampleSensitivity } from '../../web/eclipse/sensitivity.mjs';

test('kinetic energy sweep uses entered units and keeps the original result and draft intact', () => {
  const tool = listPublicCalculators().find(item => item.id === 'kinetic-energy');
  const draft = { mass: { value: 2, unit: 'kg' }, speed: { value: 36, unit: 'km/h' } };
  const actual = executeCalculation(tool, draft);
  const { samples } = sampleSensitivity(tool, actual, draft, executeCalculation, 'de-DE');
  assert.equal(samples.length, 9);
  assert.deepEqual(samples[0], { input: 18, value: 25 });
  assert.deepEqual(samples[4], { input: 36, value: 100 });
  assert.deepEqual(samples[8], { input: 54, value: 225 });
  assert.equal(actual.outputs['kinetic-energy'].value, 100);
  assert.equal(draft.speed.value, 36);
});

test('a zero base has no relative sweep and unregistered tools do not run evaluations', () => {
  const tool = listPublicCalculators().find(item => item.id === 'kinetic-energy');
  const draft = { mass: { value: 2, unit: 'kg' }, speed: { value: 0, unit: 'm/s' } };
  assert.equal(sampleSensitivity(tool, executeCalculation(tool, draft), draft, assert.fail), null);
  assert.equal(sampleSensitivity({ id: 'other' }, {}, {}, assert.fail), null);
});
