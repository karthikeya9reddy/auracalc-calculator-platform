import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze } from '../../scripts/reforge-speed-study.mjs';

const observations = 'fix_ms,callback_ms,position_accuracy_m,provider_mps,display_mps,state,callback_to_frame_ms\n';
const reference = 'start_fix_ms,end_fix_ms,reference_mps\n';
test('field analysis counts observed misses separately and never interpolates across reference gaps', () => {
  const log = observations+'0,4,2,0,0,stationary,4\n5,8,3,1,1,device,6\n10,15,30,,,acquiring,\n20,25,2,4,4,device,8\n25,28,2,5,5,device,9';
  const results = analyze(log,reference+'0,15,0\n20,25,3');
  assert.deepEqual(results,{received:5,outsideReference:1,compared:3,withheld:1,withheldFraction:.25,
    meanAbsoluteErrorMps:2/3,maxAbsoluteErrorMps:1,stationaryCompared:2,stationaryFalseMotion:1,callbackToFrameP95Ms:8});
  assert.equal(analyze(observations,reference+'0,10,5').meanAbsoluteErrorMps,null);
  assert.throws(()=>analyze(log,reference+'0,10,2\n9,20,3'));
  assert.throws(()=>analyze(log,reference+'0,10,'));
});
