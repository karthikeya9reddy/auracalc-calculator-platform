import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFormula,evaluateFormulaDetailed} from '../../web/builder-core.mjs';
const run=(s,u)=>evaluateFormulaDetailed(parseFormula(s).tree,{},u).value;
test('scientific pad preserves precedence and selects angle units per evaluation',()=>{
  assert.equal(run('-2^2+2^3^2'),508);
  assert.equal(run('asin(1)','deg'),90);
  assert.ok(Math.abs(run('sin(30)','deg')-.5)<1e-14);
  assert.ok(Math.abs(run('sin(pi()/2)')-1)<1e-14);
  assert.throws(()=>run('tan(90)','deg'));
  assert.throws(()=>run('tan(360000000000090)','deg'));
  assert.ok(Math.abs(run('sin(360000000000030)','deg')-.5)<1e-14);
  const trace=evaluateFormulaDetailed(parseFormula('sin(30)').tree,{},'deg');
  assert.equal(trace.steps[0].expression,'sin(30°)');
  assert.equal(run('percent(35)*80'),28);
});
test('counts stay exact and unsupported inputs fail clearly',()=>{
  assert.equal(run('comb(52,5)'),2598960);
  assert.equal(run('perm(10,3)'),720);
  assert.equal(run('mod(-5,3)'),1);
  assert.equal(run('(5+5)%*80'),8);
  assert.equal(run('.5%'),.005);
  assert.equal(run('fact(0)'),1);
  assert.equal(run('fact(18)'),6402373705728000);
  for(const expr of ['fact(19)','fact(-1)','comb(1,2)','perm(2.2,1)','mod(2,0)','acos(2)']) assert.throws(()=>run(expr));
});
