import test from 'node:test';
import assert from 'node:assert/strict';
import { executeCalculation } from '../../src/calculation-core/index.mjs';
import { reforgeProbability as tools } from '../../catalog/public/reforge-probability.mjs';

function run(i,...values) {
  const tool=tools[i], inputs=Object.fromEntries(tool.inputs.map((f,j)=>[f.id,{value:values[j],unit:f.canonicalUnit}]));
  return Object.values(executeCalculation(tool,inputs).outputs).map(output=>output.value);
}
function near(value,expected,tolerance=1e-11) {
  assert.ok(Math.abs(value-expected)<=tolerance*Math.max(Math.abs(expected),1e-300),[value,expected].join(' vs '));
}
test('uniform subsets give the exact hypergeometric distribution, including impossible counts',()=>{
  for(let draw=0;draw<=7;draw++){
    const hits=Array(8).fill(0);
    for(let mask=0;mask<128;mask++){
      const chosen=Array.from({length:7},(_,i)=>(mask>>i)&1);
      if(chosen.reduce((a,b)=>a+b,0)===draw)hits[chosen.slice(0,3).reduce((a,b)=>a+b,0)]++;
    }
    const total=hits.reduce((a,b)=>a+b,0);
    hits.forEach((n,k)=>near(run(0,7,3,draw,k)[0],n/total));
  }
  assert.throws(()=>run(0,3,1,4,1));
  near(run(0,2000,2000,2000,2000)[0],1);
});
test('Poisson interval handles zero, the central mass of a large mean and small tails',()=>{
  near(run(1,0,0,2)[0],1);near(run(1,0,1,2)[0],0);
  near(run(1,1,1,3)[0],(1+.5+1/6)/Math.E);
  near(run(1,1000,0,2000)[0],1);
  const center=run(1,1000,1000,1000)[0];
  near(center,0.0126146113487215);
  near(run(1,1000,1001,1001)[0]/center,1000/1001);
  assert.throws(()=>run(1,1,3,2));
});
test('fair-coin sequences recover the first and rth-success probabilities',()=>{
  for(let n=1;n<=8;n++){
    let any=0,first=0;
    const final=Array(n+1).fill(0);
    for(let bits=0;bits<2**n;bits++){
      if(bits)any++;
      if(bits===1)first++;
      if(bits&1)final[bits.toString(2).replaceAll('0','').length]++;
    }
    const [by,on]=run(2,.5,n);near(by,any/2**n);near(on,first/2**n);
    for(let r=1;r<=n;r++) near(run(3,r,n,.5)[0],final[r]/2**n);
  }
  near(run(2,1,1)[1],1);near(run(2,0,1)[0],0);
  near(run(2,1e-16,2)[0],2e-16);
  near(run(3,2,2,1)[0],1);near(run(3,2,3,1)[0],0);near(run(3,2,1,1)[0],0);
});
test('Bayes odds and conditional table agree with direct frequency counts',()=>{
  const [agivenb,bgivena,joint]=run(7,2,3,6,9);
  near(agivenb,.25);near(bgivena,.4);near(joint,.1);
  const [updated]=run(4,5/15,(2/5)/(6/15));
  near(updated,agivenb);
  assert.throws(()=>run(7,0,0,2,3));
  near(run(4,0,5)[0],0);
});
test('birthday events agree with enumeration and coupon waits with first-step expectation',()=>{
  for(let n=0;n<=5;n++){
    let distinct=0;
    for(let i=0;i<3**n;i++){
      let code=i;const labels=new Set();
      for(let j=0;j<n;j++){labels.add(code%3);code=Math.floor(code/3);}
      if(labels.size===n)distinct++;
    }
    near(run(5,n,3)[0],1-distinct/3**n);
  }
  near(run(5,23,365)[0],.507297234323985);
  for(let k=0;k<7;k++){
    const current=run(6,7,k)[0], next=run(6,7,k+1)[0];
    near(current,1+k/7*current+(7-k)/7*next);
  }
  near(run(6,7,7)[0],0);assert.throws(()=>run(6,2,3));
});
test('exponential quantiles invert their distribution and dice match ordered face enumeration',()=>{
  for(const q of [0,1e-16,.25,.99,.999999]) near(-Math.expm1(-run(8,3,q)[0]/3),q);
  assert.throws(()=>run(8,1,1));
  for(let target=0;target<=14;target++){
    let count=0;for(let a=1;a<=4;a++)for(let b=1;b<=8;b++)if(a+b===target)count++;
    const [p,pairs]=run(9,4,8,target);near(p,count/32);assert.equal(pairs,count);
  }
});

test('Weibull survival and failure handle characteristic age, unit conversion and small tails',()=>{
  const tool=tools.find(item=>item.id==='weibull-lifetime-probability');
  function estimate(age,scale,shape){
    return executeCalculation(tool,{age:{value:age,unit:'min'},scale:{value:scale,unit:'h'},shape:{value:shape,unit:'1'}}).outputs;
  }
  for(const k of [0.5,1,3]) near(estimate(60,1,k).survival.value,1/Math.E);
  near(estimate(120,1,2).survival.value,Math.exp(-4));
  near(estimate(0,1,2).failure.value,0);
  near(estimate(0.00006,1,3).failure.value,1e-18);
  assert.throws(()=>estimate(1,0,1));
});

test('logistic cutoff inverts cumulative probabilities and rejects infinite endpoints',()=>{
  const i=tools.findIndex(tool=>tool.id==='logistic-percentile-cutoff');
  for(const p of [1e-15,.25,.5,.75,1-1e-12]){
    const [x]=run(i,-3,2,p);
    near(1/(1+Math.exp(-(x+3)/2)),p);
  }
  near(run(i,0,1,.75)[0],Math.log(3));
  assert.throws(()=>run(i,0,1,0));
  assert.throws(()=>run(i,0,1,1));
  assert.throws(()=>run(i,1,0,.5));
});
