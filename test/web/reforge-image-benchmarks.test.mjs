import test from 'node:test';
import assert from 'node:assert/strict';
import { polygonPixelArea } from '../../web/measurement-core.mjs';
import {horizontalSpan,colourOutline,foregroundOutlines} from '../../web/measure/color-span.mjs';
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
const board = [[0, 0], [2, 0], [2, 1.6], [0, 1.6]];
const imageFrame = (position, [a, b, c, d, e, f, g, h]) => {
  const project = ([x, y]) => {
    const w = 1 + g*x + h*y;
    return { x: (a*x + b*y + c) / w, y: (d*x + e*y + f) / w };
  };
  return { corners: board.map(project), target: project(position) };
};
const frontal = [80, 0, 40, 0, 80, 18, 0, 0];
const oblique = [134, -40, 135, 24, 74, 43, 0.23, -0.09];

test('perspective-calibrated motion separates a known planar speed from camera movement', () => {
  const previous = imageFrame([0.5, 0.5], frontal);
  const current = imageFrame([0.56, 0.58], oblique);
  assert.ok(Math.abs(planarSpeed(previous, current, 2, 1.6, 0.1) - 1) < 1e-10);
  assert.ok(planarSpeed(previous, imageFrame([0.5, 0.5], oblique), 2, 1.6, 0.1) < 1e-10);
});

test('planar measurements withhold speed after gaps, loss of the calibrated plane or an out-of-bounds target', () => {
  const previous = imageFrame([0.5, 0.5], frontal);
  const current = imageFrame([0.56, 0.58], oblique);
  const [a, b, c, d] = current.corners;
  assert.equal(planarSpeed(previous, current, 0, 1.6, 0.1), null);
  assert.equal(planarSpeed(previous, current, 2, 1.6, 0.4), null);
  assert.equal(planarSpeed(previous, imageFrame([2.01, 0.5], oblique), 2, 1.6, 0.1), null);
  assert.equal(planarSpeed(previous, { ...current, corners: [a, c, b, d] }, 2, 1.6, 0.1), null);
  assert.equal(planarSpeed(previous, { ...current, corners: [a, b, c] }, 2, 1.6, 0.1), null);
  assert.equal(planarSpeed(previous, imageFrame([0.6, 0.7], [60, 0, 0, 0, 4, 0, 0, 0]), 2, 1.6, 0.1), null);
});

test('colour outlines retain concave boundaries and select one of multiple objects', () => {
  const lShape = (x,y) => x >= 28 && y >= 12 && ((x < 68 && y < 22) || (x < 48 && y < 42));
  const second = (x,y) => x >= 95 && x < 115 && y >= 25 && y < 45;
  const image = testImage(128,80,(x,y)=>lShape(x,y) || second(x,y));
  const boundary = colourOutline(image,50,18);
  assert.equal(boundary.length,6);
  assert.equal(polygonPixelArea(boundary),800);
  assert.equal(polygonPixelArea(colourOutline(image,100,30)),400);
});

test('colour outlines decline holes, clipped subjects and an indistinct background', () => {
  const ring = testImage(128,80,(x,y)=>x>=20&&x<85&&y>=10&&y<60 && !(x>=35&&x<45&&y>=20&&y<30));
  assert.throws(()=>colourOutline(ring,25,25), /trace the boundary manually/i);
  const clipped = testImage(64,64,(x,y)=>x<20&&y<30);
  assert.throws(()=>colourOutline(clipped,8,10), /frame edge/i);
  assert.throws(()=>colourOutline(testImage(64,64,()=>true),32,32), /frame edge/i);
});

test('automatic outlines recover separate silhouettes, including a portrait rotation', () => {
  const shape = (x,y) => (x >= 8 && x < 48 && y >= 10 && y < 34)
    || (x >= 95 && x < 115 && y >= 32 && y < 52);
  for (const image of [
    testImage(128,80,shape),
    testImage(80,128,(x,y)=>shape(y,79-x)),
  ]) {
    const outlines = foregroundOutlines(image);
    assert.deepEqual(outlines.map(outline => polygonPixelArea(outline.points)), [960,400]);
  }
});

test('automatic outlines decline clipped, faint and perforated silhouettes', () => {
  const clippedAndIntact = testImage(96,80,(x,y)=>(x<24 && y<39) || (x>=55 && x<75 && y>=35 && y<52));
  assert.deepEqual(foregroundOutlines(clippedAndIntact).map(outline=>polygonPixelArea(outline.points)), [340]);
  const ring = testImage(80,80,(x,y)=>x>=20&&x<65&&y>=10&&y<60 && !(x>=35&&x<45&&y>=20&&y<30));
  assert.deepEqual(foregroundOutlines(ring), []);
  const faint = testImage(80,80,()=>false);
  for(let y=25;y<55;y++) for(let x=23;x<53;x++) faint.data.set([60,60,60,255],(y*80+x)*4);
  assert.deepEqual(foregroundOutlines(faint), []);
  const uneven = testImage(80,80,(x,y)=>x>40||y>40);
  assert.deepEqual(foregroundOutlines(uneven), []);
});
