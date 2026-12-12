import assert from 'node:assert/strict';
import test from 'node:test';
import { createMotionLog, MOTION_LOG_HEADER, MOTION_LOG_LIMIT } from '../../prototype/reforge-motion/motion-log.mjs';
import { analyzeMotion } from '../../scripts/reforge-motion-study.mjs';

test('camera study measures retained tracking and metric error without filling missing readings', () => {
  const log = [
    MOTION_LOG_HEADER,
    '0,0,1,0,2,m/s,selecting,',
    '40,40,2,0,4,m/s,tracking,2',
    '80,80,4,1,5,m/s,lost,',
    '120,120,5,1,3,m/s,selecting,',
    '160,160,6,1,7,m/s,tracking,4',
    '200,200,7,1,4,px/s,tracking,100',
    '550,,,,,px/s,stalled,',
  ].join('\n');
  const result = analyzeMotion(log, 'start_media_ms,end_media_ms,reference_mps\n0,120,0\n120,300,3');
  assert.equal(result.frames, 6);
  assert.equal(result.trackedFraction, 0.5);
  assert.equal(result.trackingLossEvents, 2);
  assert.equal(result.recoveryCount, 1);
  assert.equal(result.recoveryElapsedMs.p50, 80);
  assert.equal(result.endedDuringLoss, true);
  assert.equal(result.framesMissedByCallbacks, 1);
  assert.equal(result.playbackReportedDroppedFrames, 1);
  assert.equal(result.mediaFrameIntervalMs.p95, 40);
  assert.equal(result.mediaCallbackCadenceFps.p50, 25);
  assert.equal(result.processingMs.p95, 7);
  assert.deepEqual(result.reference, {
    compared: 2, withheld: 3, withheldFraction: 0.6,
    meanAbsoluteErrorMps: 1.5, maxAbsoluteErrorMps: 2, meanRelativeError: 1 / 3,
  });
  assert.throws(() => analyzeMotion(log, 'start_media_ms,end_media_ms,reference_mps\n0,100,1\n99,300,3'), /nonoverlapping/);
});

test('camera logger normalizes timestamps and caps the memory-only numeric recording', () => {
  const log = createMotionLog(1000);
  const frame = {
    now: 1040, mediaTime: 10, presentedFrames: 42, processingMs: 5,
    unit: 'm/s', state: 'tracking', speed: 1.25,
  };
  assert.equal(log.record(frame), true);
  assert.equal(log.record({ now: 1400, state: 'stalled', unit: 'm/s' }), true);
  const csv = MOTION_LOG_HEADER + '\n40,0,42,,5,m/s,tracking,1.25\n400,,,,,m/s,stalled,\n';
  assert.equal(log.asCsv(), csv);
  assert.equal(analyzeMotion(csv).framesMissedByCallbacks, null);
  assert.equal(analyzeMotion(csv).playbackReportedDroppedFrames, null);
  for (let i = log.size; i < MOTION_LOG_LIMIT; i++) log.record({ ...frame, now: 1420 + i });
  assert.equal(log.record(frame), false);
  assert.equal(log.size, MOTION_LOG_LIMIT);
});
