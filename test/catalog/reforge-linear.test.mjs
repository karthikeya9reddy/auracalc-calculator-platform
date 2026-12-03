import test from 'node:test';
import assert from 'node:assert/strict';
import { executeCalculation } from '../../src/calculation-core/index.mjs';
import { reforgeLinear } from '../../catalog/public/reforge-linear.mjs';

function run(index, values) {
  const tool = reforgeLinear[index];
  const inputs = Object.fromEntries(tool.inputs.map((field,i) => [field.id,{value:values[i],unit:'1'}]));
  return Object.values(executeCalculation(tool,inputs).outputs).map(q=>q.value);
}
function close(a,b) {
  assert.ok(Math.abs(a-b)<=1e-12*Math.max(Math.abs(b),1e-250),a+' vs '+b);
}
test('pivoted solver recovers known unknowns under row exchange and rescaling',()=>{
  for (const scale of [1e-20,1,1e20]) {
    const [x,y,residual]=run(0,[0,2*scale,3*scale,-scale,8*scale,2*scale]);
    close(x,2); close(y,4); assert.ok(residual<=1e-12*scale);
  }
  assert.throws(()=>run(0,[1,2,2,4,3,6]));
});
test('condition numbers match independently computed inverse row sums',()=>{
  for(const scale of [1e-20,-1,1e20]) {
    const [condition,reciprocal]=run(1,[4*scale,scale,2*scale,scale]);
    // Inverse of unscaled matrix has rows (0.5,-0.5), (-1,2).
    close(condition,15); close(reciprocal,1/15);
  }
  assert.throws(()=>run(1,[1,1,1,1]));
});
test('Cholesky factor reconstructs symmetric inputs with either off-diagonal sign',()=>{
  for (const scale of [1e-20,1,1e20]) for(const sign of [-1,1]) {
    const [a,b,d]=run(2,[4*scale,sign*2*scale,10*scale]);
    close(a*a,4*scale);close(a*b,sign*2*scale);close(b*b+d*d,10*scale);
    assert.ok(a>0 && d>0);
  }
  assert.throws(()=>run(2,[1,2,1]));
  assert.throws(()=>run(2,[1,1,1]));
});
