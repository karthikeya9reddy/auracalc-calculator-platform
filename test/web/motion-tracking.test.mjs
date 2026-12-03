import test from 'node:test';
import assert from 'node:assert/strict';
import {lockPatch,follow,relativeSpeed} from '../../prototype/reforge-motion/tracker.mjs';
test('motion tracker rejects blank frames and finds a known translated textured patch',()=>{
  const frame=new Uint8Array(64*64);
  assert.equal(lockPatch(frame,64,64,22,22),null);
  for(let y=16;y<29;y++)for(let x=16;x<29;x++)frame[64*y+x]=(x*23+y*67+x*y)%255;
  const base=lockPatch(frame,64,64,22,22);
  const next=new Uint8Array(frame.length);next.set(frame.subarray(0,-5),5);
  const point=follow(next,64,64,base);
  assert.deepEqual([point.x,point.y],[27,22]);
  assert.equal(follow(new Uint8Array(frame.length),64,64,point),null);
  const previous={anchor:{x:5,y:5},target:{x:20,y:10}};
  const current={anchor:{x:7,y:5},target:{x:27,y:10}};
  assert.equal(relativeSpeed(previous,current,.1),50);
  assert.equal(relativeSpeed(previous,current,.5),null);
});
