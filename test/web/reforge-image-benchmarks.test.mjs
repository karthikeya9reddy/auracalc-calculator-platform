import test from 'node:test';
import assert from 'node:assert/strict';
import {horizontalSpan} from '../../web/measure/color-span.mjs';
import {planarSpeed} from '../../prototype/reforge-motion/tracker.mjs';

function testImage(width,height,object) {
  const data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const v=object(x,y)?175+(x+y)%8:40;
    data.set([v,v,v,255],4*(y*width+x));
  }
  return {width,height,data};
}
test('width suggestion recovers a bounded foreground subject and rejects background and clipped features',()=>{
  for(const x of [8,39,72]) {
    const image=testImage(128,80,(px,py)=>px>=x&&px<x+32&&py>=15&&py<55);
    assert.deepEqual(horizontalSpan(image,x+12,30),{left:x,right:x+32,top:15,bottom:55});
    assert.throws(()=>horizontalSpan(image,1,1));
  }
  assert.throws(()=>horizontalSpan(testImage(64,64,(x,y)=>x<18&&y<30),8,10));
  assert.throws(()=>horizontalSpan(testImage(64,64,(x,y)=>x===20&&y===20),20,20));
});
test('known planar motion is invariant under independent image translation, rotation and uniform zoom',()=>{
  const transform=(x,y,a,s,dx,dy)=>({x:dx+s*(x*Math.cos(a)-y*Math.sin(a)),y:dy+s*(x*Math.sin(a)+y*Math.cos(a))});
  const frame=(target,a,s,dx,dy)=>({anchor:transform(0,0,a,s,dx,dy),reference:transform(2,0,a,s,dx,dy),target:transform(...target,a,s,dx,dy)});
  const previous=frame([.5,.5],0,40,8,10);
  for(const angle of [0,.1,1,Math.PI]) {
    const current=frame([.56,.58],angle,60,100,50);
    assert.ok(Math.abs(planarSpeed(previous,current,2,.1)-1)<1e-10);
    assert.ok(planarSpeed(previous,frame([.5,.5],angle,60,50,20),2,.1)<1e-10);
    assert.equal(planarSpeed(previous,current,0,.1),null);
    assert.equal(planarSpeed(previous,current,2,.4),null);
  }
  assert.equal(planarSpeed(previous,frame([1,1],0,4,0,0),2,.1),null);
});
