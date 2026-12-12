import test from 'node:test';
import assert from 'node:assert/strict';
import { pixelDistance, polygonPixelArea, scaleFromReference, scaledArea, scaledDistance, angleAt, createRectangleReference, rectifyPhotoPoints } from '../../web/measurement-core.mjs';
import { convertValue, getUnit } from '../../src/calculation-core/index.mjs';

test('pixel distance uses Euclidean distance and rejects invalid coordinates', () => {
  assert.equal(pixelDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.throws(() => pixelDistance({ x: 'bad', y: 0 }, { x: 3, y: 4 }), /finite pixel coordinates/);
});

test('known reference creates a consistent metric scale and transfers to supported units', () => {
  const metresPerPixel = scaleFromReference(100, 20, 'cm');
  const result = scaledDistance({ x: 0, y: 0 }, { x: 150, y: 0 }, metresPerPixel, 'm');
  assert.equal(result.value, 0.3);
  assert.ok(Math.abs(convertValue(result.metres, 'm', 'ft') - 0.984251968503937) < 1e-12);
  assert.ok(getUnit('m'));
});

test('scale rejects missing or unsupported calibration values', () => {
  assert.throws(() => scaleFromReference(0, 2, 'm'), /greater than zero/);
  assert.throws(() => scaleFromReference(10, -2, 'cm'), /greater than zero/);
  assert.throws(() => scaleFromReference(10, 2, 'yd'), /supported length unit/);
});

test('polygon area and calibrated area agree with a known rectangle', () => {
  const corners = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }];
  assert.equal(polygonPixelArea(corners), 5000);
  const metresPerPixel = scaleFromReference(100, 1, 'm');
  const result = scaledArea(corners, metresPerPixel, 'm');
  assert.equal(result.value, 0.5);
  assert.ok(Math.abs(convertValue(result.squareMetres, 'm2', 'ft2') - 5.381955208354861) < 1e-12);
});

test('area requires at least three points and rejects degenerate calibration scale', () => {
  assert.throws(() => polygonPixelArea([{ x: 0, y: 0 }, { x: 1, y: 1 }]), /3–200/);
  assert.throws(() => scaledArea([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], 0, 'm'), /greater than zero/);
});

test('area rejects crossed boundaries, duplicate points, degenerate shapes and overflow',()=>{
  for(const p of [[[0,0],[10,10],[0,10],[10,0]],[[0,0],[1,0],[0,0]],[[0,0],[1,1],[2,2]],[[0,0],[1e300,0],[0,1e300]]])assert.throws(()=>polygonPixelArea(p.map(([x,y])=>({x,y}))));
  const shape=[[0,0],[4,0],[4,1],[1,1],[1,4],[0,4]].map(([x,y])=>({x:x+1e9,y:y+1e9}));
  assert.equal(polygonPixelArea(shape),7);assert.equal(polygonPixelArea([...shape].reverse()),7);
  assert.throws(()=>scaledDistance({x:0,y:0},{x:1e200,y:0},1e200));
  assert.throws(()=>pixelDistance({x:null,y:0},{x:1,y:0}));
});

test('photo angle uses the middle point and rejects coincident vertices',()=>{
  assert.equal(angleAt({x:1,y:0},{x:0,y:0},{x:0,y:1}),90);
  assert.equal(angleAt({x:-1,y:0},{x:0,y:0},{x:1,y:0}),180);
  assert.throws(()=>angleAt({x:0,y:0},{x:0,y:0},{x:1,y:1}));
});

test('rectangular photo calibration recovers physical geometry from a tilted image', () => {
  const project = ([x,y]) => ({x:(70*x+14*y+35)/(1+.17*x+.1*y),y:(7*x+64*y+15)/(1+.17*x+.1*y)});
  const corners = [[0,0],[2,0],[2,1],[0,1]].map(project);
  const reference = createRectangleReference(corners,200,100,'cm');
  const marks = [[0,0],[1,0],[1,.5],[0,.5]].map(project);
  const points = rectifyPhotoPoints(marks,reference);
  assert.ok(Math.abs(scaledDistance(points[0],points[1],1,'cm').value - 100) < 1e-10);
  assert.ok(Math.abs(scaledArea(points,1,'m').squareMetres - .5) < 1e-12);
  assert.ok(Math.abs(angleAt(points[0],points[1],points[2]) - 90) < 1e-10);
  assert.throws(() => rectifyPhotoPoints([project([2.01,.5])],reference), /inside the calibration rectangle/);
  assert.throws(() => createRectangleReference([corners[0],corners[2],corners[1],corners[3]],200,100,'cm'), /four distinct corners/);
  assert.throws(() => createRectangleReference(corners,200,0,'cm'), /Rectangle height/);
});
