import assert from 'node:assert/strict';
import test from 'node:test';
import { watchCalculationInputs } from '../../web/numeric-input.mjs';

test('calculator form watches values, calculation units and native invalid controls', () => {
  const listeners = new Map();
  const form = {
    addEventListener(type, listener, options) {
      listeners.set(type, { listener, options });
    },
  };
  const calls = [];
  watchCalculationInputs(form, [{ id: 'length' }, { id: 'width', required: false }],
    () => calls.push('edit'), () => calls.push('invalid'));
  const dispatch = (type, name) => listeners.get(type).listener({ target: { name } });

  dispatch('input', 'length');
  dispatch('input', 'width');
  dispatch('change', 'width-unit');
  dispatch('change', 'display-currency');
  dispatch('input', 'output-display-unit');
  dispatch('invalid', 'length');

  assert.deepEqual(calls, ['edit', 'edit', 'edit', 'invalid']);
  assert.equal(listeners.get('invalid').options.capture, true);
});
