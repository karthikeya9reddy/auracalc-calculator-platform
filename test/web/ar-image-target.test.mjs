import test from 'node:test';
import assert from 'node:assert/strict';
import { trackedImageRange } from '../../web/measure/ar-image-target.mjs';

function sample(camera,object,{state='tracked',index=0,emulated=false,viewerEmulated=false}={}) {
  const space={}, targetSpace={};
  const frame={
    getImageTrackingResults:()=>[{index,trackingState:state,imageSpace:targetSpace}],
    getViewerPose:reference=>{assert.equal(reference,space);return {transform:{position:camera},emulatedPosition:viewerEmulated};},
    getPose:(target,reference)=>{assert.equal(reference,space);assert.equal(target,targetSpace);return {transform:{position:object},emulatedPosition:emulated};},
  };
  return trackedImageRange(frame,space);
}

test('moving reference image uses simultaneous world-space viewer and target positions',()=>{
  const at=(x,y,z)=>({x,y,z});
  assert.equal(sample(at(0,0,0),at(0,0,-2)),2);
  assert.equal(sample(at(0,0,0),at(0,0,-3)),3);
  assert.equal(sample(at(0,0,-1),at(0,0,-3)),2);
  assert.equal(sample(at(9,1,-2),at(12,5,-2)),5);
  assert.equal(sample(at(1,0,0),at(0,0,0),{state:'emulated'}),null);
  assert.equal(sample(at(1,0,0),at(0,0,0),{index:1}),null);
  assert.equal(sample(at(1,0,0),at(0,0,0),{emulated:true}),null);
  assert.equal(sample(at(1,0,0),at(0,0,0),{viewerEmulated:true}),null);
  assert.equal(sample(at(1,0,0),at(NaN,0,0)),null);
  assert.equal(trackedImageRange({getImageTrackingResults:()=>[]},{}),null);
  assert.equal(trackedImageRange({},{}),null);
});
