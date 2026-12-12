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

test('incircle obeys right-triangle and equilateral identities and rejects a collapsed triangle', () => {
  for (const [a,b,c] of [[5,12,13],[3,4,5],[24,7,25]]) near(calculate(4,[c,a,b]),(a+b-c)/2);
  near(calculate(4,[3,3,3]),Math.sqrt(3)/2);
  assert.throws(()=>calculate(4,[1,2,3]));
  near(calculate(4,[1e10,1e10,1e-4]),5e-5);
});

test('circumcenter is equally distant from three translated points, including an obtuse triangle', () => {
  const tool=reforgeGeometry[5];
  for(const coords of [[0,0,6,0,2,1],[-12,1,-8,1,-12,4],[103,100,100,103,97,100]]) {
    const inputs=Object.fromEntries(tool.inputs.map((input,i)=>[input.id,{value:coords[i],unit:'m'}]));
    const {x,y,radius}=executeCalculation(tool,inputs).outputs;
    for(let i=0;i<6;i+=2) near(Math.hypot(coords[i]-x.value,coords[i+1]-y.value),radius.value);
  }
  assert.throws(()=>calculate(5,[0,0,2,3,4,6]));
  assert.throws(()=>calculate(5,[1,1,1,1,1,1]));
});

test('distance to finite segment handles endpoints, an interior perpendicular, and coincident endpoints', () => {
  near(calculate(6,[4,-2,1,-2,1,5]),3);
  near(calculate(6,[4,2,1,-2,1,5]),3);
  near(calculate(6,[4,9,1,-2,1,5]),5);
  near(calculate(6,[4,9,1,5,1,5]),5);
  near(calculate(6,[1,3,1,5,1,-2]),0);
});

test('overlap matches independently integrated vertical slices under containment, intersection and tangency', () => {
  for (const [r,s,d] of [[2,4,1],[4,2,1],[2,2,3],[1,3,3.25],[1,1,0],[1,3,4],[1,3,6]]) {
    const lo=Math.max(-r,d-s), hi=Math.min(r,d+s);
    let sum=0;
    const n=8000, width=(hi-lo)/n;
    for(let i=0;lo<hi && i<n;i++){
      const x=lo+(i+.5)*width;
      sum+=2*width*Math.sqrt(Math.max(0,Math.min(r*r-x*x,s*s-(x-d)**2)));
    }
    const measured=calculate(7,[r,s,d]);
    assert.ok(Math.abs(measured-sum)<2e-5);
    near(measured,calculate(7,[s,r,d]));
  }
  assert.ok(calculate(7,[1,1,2-1e-10])>0);
  near(calculate(7,[1,1-Number.EPSILON,2*Number.EPSILON]),Math.PI);
  near(calculate(7,[1e12,1e-6,1e12]),Math.PI*1e-12/2);
  assert.throws(()=>calculate(7,[-1,2,1]));
});
