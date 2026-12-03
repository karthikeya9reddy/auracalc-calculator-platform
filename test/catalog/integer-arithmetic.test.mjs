import test from 'node:test';
import assert from 'node:assert/strict';
import { executeCalculation } from '../../src/calculation-core/index.mjs';
import { integerArithmetic } from '../../catalog/public/integer-arithmetic.mjs';

const [factor, inverse, cycles] = integerArithmetic;
function solve(tool, values) {
  return executeCalculation(tool, Object.fromEntries(Object.entries(values).map(([id,value]) => [id,{value,unit:'1'}]))).outputs;
}
test('equal groups agree with exhaustive divisor enumeration', () => {
  for(let a=0;a<=12;a++) for(let b=1;b<=12;b++) {
    const divisors=Array.from({length:b},(_,i)=>i+1).filter(d=>a%d===0&&b%d===0);
    assert.equal(solve(factor,{a,b}).factor.value,divisors.at(-1));
  }
  assert.throws(()=>solve(factor,{a:0,b:0}));
  assert.throws(()=>solve(factor,{a:1.5,b:2}));
});
test('modular inverse agrees with an independent search including negative residues', () => {
  for(let m=2;m<=12;m++) for(let a=-m;a<=m;a++) {
    const x=Array.from({length:m},(_,i)=>i).find(i=>(a*i-1)%m===0);
    if(x===undefined) assert.throws(()=>solve(inverse,{a,m}));
    else assert.equal(solve(inverse,{a,m}).inverse.value,x);
  }
  assert.throws(()=>solve(inverse,{a:1,m:1}));
});
test('coinciding cycles agree with enumeration for small periods and wraparound offsets',()=>{
  for(let m=1;m<=10;m++) for(let n=1;n<=10;n++) {
    const a=-2,b=8;
    const hits=Array.from({length:2*m*n+1},(_,i)=>i).filter(i=>(i-a)%m===0&&(i-b)%n===0);
    if(!hits.length) assert.throws(()=>solve(cycles,{a,b,m,n}));
    else {
      const out=solve(cycles,{a,b,m,n});
      assert.equal(out.first.value,hits[0]);
      assert.equal(out.period.value,hits[1]-hits[0]);
    }
  }
  const out=solve(cycles,{a:-1,b:-1,m:1000000,n:999999});
  assert.equal(out.first.value,999998999999);
  assert.throws(()=>solve(cycles,{a:0,b:1,m:0,n:2}));
});
