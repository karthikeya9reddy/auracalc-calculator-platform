import test from 'node:test';
import assert from 'node:assert/strict';
import { executeCalculation } from '../../src/calculation-core/index.mjs';
import { reforgeGeometry } from '../../catalog/public/reforge-geometry.mjs';

function calculate(index, values) {
  const tool = reforgeGeometry[index];
  const inputs = Object.fromEntries(tool.inputs.map((input,i) => [input.id, {value:values[i],unit:input.defaultUnit || input.acceptedUnits[0]}]));
  return Object.values(executeCalculation(tool, inputs).outputs)[0].value;
}

function near(actual, expected) {
  assert.ok(Math.abs(actual-expected) <= Math.abs(expected)*1e-10, [actual,expected].join(' vs '));
}

test('sphere slices agree with integrated disk areas throughout the height range', () => {
  for (const radius of [0.25,1,7]) for (const height of [0,radius/4,radius,2*radius]) {
    const section = z => Math.PI*z*(2*radius-z);
    near(calculate(0,[radius,height]),height*(section(0)+4*section(height/2)+section(height))/6);
  }
  assert.throws(()=>calculate(0,[1,2.01]));
  assert.throws(()=>calculate(0,[0,0]));
});

test('frustum volume agrees with disk integration for either taper direction and flat limits', () => {
  for (const bottom of [0,1,5]) for (const top of [0,1,5]) for(const height of [0,1,9]) {
    const disk = r => Math.PI*r*r;
    near(calculate(1,[bottom,top,height]),height*(disk(bottom)+4*disk((bottom+top)/2)+disk(top))/6);
  }
  assert.throws(()=>calculate(1,[1,-1,3]));
});

test('ellipse axes recover focus distance in either order and at several scales', () => {
  for(const scale of [0.01,1,1e5]) {
    near(calculate(2,[4*scale,5*scale]),0.6);
    near(calculate(2,[5*scale,4*scale]),0.6);
    near(calculate(2,[scale,scale]),0);
  }
  assert.throws(()=>calculate(2,[0,1]));
});

test('arc segments cover the full disk in complementary pairs and retain tiny positive areas', () => {
  for (const radius of [1,3,100]) {
    near(calculate(3,[radius,Math.PI]),Math.PI*radius**2/2);
    for(const angle of [0,0.00999,0.01001,1,4]) {
      near(calculate(3,[radius,angle])+calculate(3,[radius,2*Math.PI-angle]),Math.PI*radius**2);
    }
    near(calculate(3,[radius,1e-8]),radius**2*1e-24/12);
  }
  assert.throws(()=>calculate(3,[1,7]));
});
