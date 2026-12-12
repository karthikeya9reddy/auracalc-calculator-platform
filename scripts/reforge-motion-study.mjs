import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { MOTION_LOG_HEADER } from '../prototype/reforge-motion/motion-log.mjs';
import { number, rows } from './reforge-study-csv.mjs';

const referenceHeader = 'start_media_ms,end_media_ms,reference_mps';
const lossStates = new Set(['lost', 'frame-gap', 'invalid-calibration', 'stalled', 'frame-resized']);
const states = new Set(['selecting', 'tracking', ...lossStates]);
const optional = (text, label) => text.trim() ? number(text, label) : null;
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

function percentiles(values) {
  if (!values.length) return null;
  const ordered = [...values].sort((a, b) => a - b);
  const pick = quantile => ordered[Math.ceil(ordered.length * quantile) - 1];
  return { p05: pick(0.05), p50: pick(0.50), p95: pick(0.95), max: ordered.at(-1) };
}

function readSamples(log) {
  return rows(log, MOTION_LOG_HEADER).map(([elapsed, media, presented, dropped, processing, unit, state, speed]) => {
    const sample = {
      elapsedMs: number(elapsed, 'elapsed time'),
      mediaMs: optional(media, 'media time'),
      presented: optional(presented, 'presented frame counter'),
      dropped: optional(dropped, 'playback dropped frame counter'),
      processingMs: optional(processing, 'processing time'),
      unit, state,
      speed: optional(speed, 'speed'),
    };
    if (sample.elapsedMs < 0 || sample.processingMs < 0 || sample.speed < 0 ||
        !['m/s', 'px/s'].includes(unit) || !states.has(state) ||
        (state === 'stalled') !== (sample.mediaMs === null) ||
        (state === 'tracking') !== (sample.speed !== null)) {
      throw new Error('Unexpected benchmark sample.');
    }
    for (const count of [sample.presented, sample.dropped]) {
      if (count !== null && (!Number.isSafeInteger(count) || count < 0)) throw new Error('Invalid browser frame counter.');
    }
    return sample;
  });
}

function compareReference(frames, text) {
  const windows = rows(text, referenceHeader).map(([start, end, speed]) => ({
    start: number(start, 'reference start'), end: number(end, 'reference end'), speed: number(speed, 'reference speed'),
  })).sort((a, b) => a.start - b.start);
  if (!windows.length || windows.some((entry, index) =>
    entry.start < 0 || entry.start >= entry.end || entry.speed < 0 || (index && entry.start < windows[index - 1].end))) {
    throw new Error('Reference windows must be nonoverlapping, with positive durations and nonnegative speeds.');
  }
  const errors = [], relativeErrors = [];
  let aligned = 0;
  for (const frame of frames) {
    if (frame.unit !== 'm/s') continue;
    const window = windows.find(({ start, end }) => start <= frame.mediaMs && frame.mediaMs < end);
    if (!window) continue;
    aligned++;
    if (frame.speed === null) continue;
    const error = Math.abs(frame.speed - window.speed);
    errors.push(error);
    if (window.speed > 0) relativeErrors.push(error / window.speed);
  }
  return {
    compared: errors.length,
    withheld: aligned - errors.length,
    withheldFraction: aligned ? (aligned - errors.length) / aligned : null,
    meanAbsoluteErrorMps: mean(errors),
    maxAbsoluteErrorMps: errors.length ? Math.max(...errors) : null,
    meanRelativeError: mean(relativeErrors),
  };
}

export function analyzeMotion(log, reference) {
  const samples = readSamples(log);
  if (samples.some((sample, i) => i && sample.elapsedMs < samples[i - 1].elapsedMs)) {
    throw new Error('Benchmark samples must be in elapsed-time order.');
  }
  const frames = samples.filter(sample => sample.mediaMs !== null);
  const mediaIntervals = [], recoveryTimes = [];
  let lossEvents = 0, unavailableSince, missedPresented = null, playbackDropped = null;
  let lastFrame;
  for (const sample of samples) {
    if (lossStates.has(sample.state)) {
      lossEvents++;
      unavailableSince ??= sample.elapsedMs;
    }
    if (sample.state === 'tracking' && unavailableSince !== undefined) {
      recoveryTimes.push(sample.elapsedMs - unavailableSince);
      unavailableSince = undefined;
    }
    if (sample.mediaMs === null) continue;
    if (lastFrame) {
      const interval = sample.mediaMs - lastFrame.mediaMs;
      if (interval > 0) mediaIntervals.push(interval);
      if (lastFrame.presented !== null && sample.presented !== null && sample.presented >= lastFrame.presented) {
        missedPresented = (missedPresented ?? 0) + Math.max(0, sample.presented - lastFrame.presented - 1);
      }
      if (lastFrame.dropped !== null && sample.dropped !== null && sample.dropped >= lastFrame.dropped) {
        playbackDropped = (playbackDropped ?? 0) + sample.dropped - lastFrame.dropped;
      }
    }
    lastFrame = sample;
  }
  const tracked = frames.filter(frame => frame.speed !== null).length;
  return {
    frames: frames.length,
    tracked,
    trackedFraction: frames.length ? tracked / frames.length : null,
    trackingLossEvents: lossEvents,
    recoveryCount: recoveryTimes.length,
    recoveryElapsedMs: percentiles(recoveryTimes),
    endedDuringLoss: unavailableSince !== undefined,
    framesMissedByCallbacks: missedPresented,
    playbackReportedDroppedFrames: playbackDropped,
    mediaFrameIntervalMs: percentiles(mediaIntervals),
    mediaCallbackCadenceFps: percentiles(mediaIntervals.map(interval => 1000 / interval)),
    processingMs: percentiles(frames.map(frame => frame.processingMs).filter(ms => ms !== null)),
    reference: reference === undefined ? null : compareReference(frames, reference),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length < 3 || process.argv.length > 4) throw new Error('Supply a camera CSV and an optional reference CSV.');
  const [log, reference] = await Promise.all(process.argv.slice(2).map(file => readFile(file, 'utf8')));
  console.log(JSON.stringify(analyzeMotion(log, reference), null, 2));
}
