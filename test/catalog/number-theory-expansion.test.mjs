import test from 'node:test';
import assert from 'node:assert/strict';
import { executeCalculation } from '../../src/calculation-core/index.mjs';
import { numberTheoryExpansion as tools } from '../../catalog/public/number-theory-expansion.mjs';
const [factor, divisors, phi, base, continued, neighbors, order] = tools;
function run(tool, values) {
  return executeCalculation(tool,Object.fromEntries(Object.entries(values).map(([id,value])=>[id,{value,unit:'1'}])));
}
const count = (tool,n) => run(tool,{n}).outputs.count.value;
function coprime(a,b) {
  for(let i=2;i<=Math.min(a,b);i++) if(a%i===0 && b%i===0) return false;
  return true;
}
test('factor, divisor and totient results agree with small enumerations',()=>{
  for(let n=1;n<=128;n++) {
    const range=Array.from({length:n},(_,i)=>i+1);
    assert.equal(count(divisors,n),range.filter(i=>n%i===0).length);
    assert.equal(count(phi,n),range.filter(i=>coprime(i,n)).length);
    if(n===1) continue;
    const terms=run(factor,{n}).intermediates.representation.split(' × ').map(s=>s.split('^').map(Number));
    for(const [p] of terms) assert.equal(range.filter(i=>i<=p&&p%i===0).length,2);
    assert.equal(terms.reduce((product,[p,e=1])=>product*p**e,1),n);
  }
  for(const tool of [factor,divisors,phi]) for(const n of [0,1.5,1000001]) assert.throws(()=>run(tool,{n}));
  assert.equal(count(divisors,1e6),49);
});
test('integer representations round-trip including zero, negatives, large primes and different bases',()=>{
  for(const radix of [2,3,10,16,36]) for(const n of [-1e6,-71,0,1,999983]) {
    const s=run(base,{n,base:radix}).intermediates.representation;
    assert.equal(parseInt(s,radix),n);
  }
  for(const radix of [1,37,2.5]) assert.throws(()=>run(base,{n:3,base:radix}));
  for(let a=0;a<=15;a++) for(let b=1;b<=10;b++) {
    const terms=run(continued,{a,b}).intermediates.representation.match(/\d+/g).map(Number);
    let p=1,q=0;
    for(const term of terms.reverse()) [p,q]=[term*p+q,p];
    assert.equal(a*q,p*b);
  }
  assert.throws(()=>run(continued,{a:1,b:0}));
});
test('Farey neighbors match independent sorted fraction lists',()=>{
  for(let n=2;n<=12;n++) {
    const fractions=[[0,1],[1,1]];
    for(let b=2;b<=n;b++) for(let a=1;a<b;a++) if(coprime(a,b)) fractions.push([a,b]);
    fractions.sort(([a,b],[c,d])=>a*d-b*c);
    for(let i=1;i<fractions.length-1;i++) {
      const [a,b]=fractions[i];
      assert.equal(run(neighbors,{a,b,n}).intermediates.representation,fractions.slice(i-1,i+2).map(f=>f.join('/')).join(' < '));
    }
  }
  for (const [a,b,n] of [[0,1,2],[2,2,3],[2,4,5],[1,3,2]]) assert.throws(()=>run(neighbors,{a,b,n}));
});
test('multiplicative orders match direct iteration until first return',()=>{
  for(let m=2;m<25;m++) for(let a=1;a<=m;a++) {
    if(!coprime(a,m)) {assert.throws(()=>run(order,{a,m}));continue;}
    let residue=a%m,k=1;
    while(residue!==1){residue=residue*a%m;k++;}
    assert.equal(run(order,{a,m}).outputs.order.value,k);
  }
  assert.throws(()=>run(order,{a:1,m:1}));
});
