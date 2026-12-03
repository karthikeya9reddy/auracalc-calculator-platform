import test from 'node:test';
import assert from 'node:assert/strict';
import { createTravelEstimator, createTripSummary, maxFixAgeMs } from '../../web/measure/speed-core.mjs';

function trace() {
  const observe = createTravelEstimator();
  return (t, metres, speed, accuracy = 2, now = t) => observe({
    timestamp: t,
    coords: { latitude: 0, longitude: metres / 111195, accuracy, speed },
  }, now);
}
test('stationary jitter with a positive sensor speed never establishes travel', () => {
  const sample = trace();
  for (let i = 0; i < 60; i++) assert.equal(sample(i * 1000, i % 3, 1).speed, null);
});
test('travel, braking and two independent quiet fixes', () => {
  const sample = trace();
  assert.equal(sample(0, 0, 10).speed, null);
  assert.equal(sample(1000, 10, 10).speed, 10);
  assert.equal(sample(2000, 17, 4).speed, 4);
  assert.equal(sample(3000, 19, 0).speed, null);
  assert.equal(sample(3000, 19, 0).state, 'ignored');
  assert.deepEqual(sample(4000, 19, 0), { state: 'stationary', speed: 0 });
});
test('position fallback uses metres and seconds and reacquires after a gap', () => {
  const sample = trace();
  sample(0, 0, null);
  const result = sample(2000, 20, null);
  assert.equal(result.state, 'positions');
  assert.ok(Math.abs(result.speed - 10) < 0.001);
  assert.equal(sample(2000 + maxFixAgeMs, 90, null).speed, null);
});
test('rejects inaccurate, conflicting, stale and disordered observations', () => {
  const sample = trace();
  sample(0, 0, 0);
  assert.equal(sample(1000, 0, 0, 100).state, 'low-quality');
  assert.equal(sample(500, 10, 10).state, 'ignored');
  assert.equal(sample(2000, 10, 2, 1, 9000).state, 'ignored');
  sample(9000, 0, 5);
  assert.equal(sample(10000, 10, 90).state, 'outlier');
  sample(11000, 0, null);
  assert.equal(sample(12000, 2000, null).state, 'outlier');
});

test('trip statistics weight elapsed time and exclude pauses and expired intervals',()=>{
  const trip=createTripSummary();
  trip.observe(0,0);trip.observe(10,2000);trip.observe(10,5000);
  trip.pause();trip.observe(50,10000);trip.observe(50,20000);
  assert.deepEqual(trip.read(),{peak:50,seconds:5,metres:40,average:8});
});