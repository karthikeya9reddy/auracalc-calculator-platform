import { lockPatch, follow, relativeSpeed, planarSpeed } from './tracker.mjs';
import { rectangleProjector } from '../../src/calculation-core/rectangle-projection.mjs';
import { createMotionLog } from './motion-log.mjs';

const $ = id => document.getElementById(id);
const video = $('source'), view = $('view');
const ctx = view.getContext('2d', { willReadFrequently: true });
const cornerNames = ['upper-left', 'upper-right', 'lower-right', 'lower-left'];
const planar = () => $('mode').value === 'plane';
const status = text => { if ($('status').textContent !== text) $('status').textContent = text; };
let expiry, stream, frame, target, lastTime, callback, lastFrameAt;
let landmarks = [];
let generation = 0;
let benchmark;
let recording = false;

function recordBenchmark(state, frameData = {}) {
  if (!recording) return;
  recording = benchmark.record({
    now: performance.now(),
    unit: planar() ? 'm/s' : 'px/s',
    state,
    ...frameData,
  });
  $('download-benchmark').disabled = false;
  if (!recording) $('benchmark-status').textContent = 'The benchmark log is full. Download the recorded samples.';
}

$('download-benchmark').onclick = () => {
  if (!benchmark?.size) return;
  const url = URL.createObjectURL(new Blob([benchmark.asCsv()], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'auracalc-camera-motion.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function reset(message) {
  clearTimeout(expiry);
  landmarks = [];
  target = null;
  lastTime = null;
  $('speed').textContent = '—';
  status(message);
}

function stop(message = 'Camera stopped.') {
  generation++;
  if (callback != null) video.cancelVideoFrameCallback?.(callback);
  stream?.getTracks().forEach(track => track.stop());
  stream = frame = callback = null;
  video.srcObject = null;
  ctx.clearRect(0, 0, view.width, view.height);
  $('start').disabled = false;
  $('stop').disabled = true;
  $('record-benchmark').disabled = false;
  if (recording) {
    recording = false;
    $('benchmark-status').textContent = benchmark.size ? 'Session ended. The benchmark log is ready to download.' :
      'The session ended before a camera frame could be recorded.';
  }
  reset(message);
}

function select(x, y) {
  if (!frame || performance.now() - lastFrameAt > 350) return;
  if (target) reset('Choose the first fixed mark.');
  const lock = lockPatch(frame, view.width, view.height, x, y);
  if (!lock) {
    status('Choose a textured mark farther from the frame edge.');
    return;
  }
  const isPlanar = planar();
  const required = isPlanar ? 4 : 1;
  if (isPlanar && (!$('coplanar').checked || ![$('reference-width'), $('reference-height')].every(
    field => Number.isFinite(field.valueAsNumber) && field.valueAsNumber > 0))) {
    status('Enter the measured rectangle dimensions and confirm the shared plane.');
    return;
  }
  if (landmarks.some(mark => Math.hypot(mark.x - lock.x, mark.y - lock.y) <= 10)) {
    status('Choose a mark distinct from the previous marks.');
    return;
  }
  if (landmarks.length < required) {
    const candidate = [...landmarks, lock];
    if (isPlanar && candidate.length === required && !rectangleProjector(candidate)) {
      reset('Calibration corners are too close, too flat or out of order. Select the four corners clockwise from the upper-left.');
      return;
    }
    landmarks = candidate;
    status(landmarks.length === required ? 'Select the textured moving target.' :
      'Select the ' + cornerNames[landmarks.length] + ' corner.');
    return;
  }
  if (isPlanar && !rectangleProjector(landmarks)?.(lock)) {
    status('Select a target inside the calibration rectangle, on the same plane.');
    return;
  }
  target = lock;
  status(isPlanar ? 'Tracking the target inside the calibrated plane.' : 'Tracking target relative to landmark.');
}

function drawMarks() {
  ctx.strokeStyle = '#83e4ff';
  if (planar() && landmarks.length === 4) {
    ctx.beginPath();
    ctx.moveTo(landmarks[0].x, landmarks[0].y);
    landmarks.slice(1).forEach(mark => ctx.lineTo(mark.x, mark.y));
    ctx.closePath();
    ctx.stroke();
  }
  landmarks.forEach(mark => ctx.strokeRect(mark.x - 5, mark.y - 5, 10, 10));
  if (target) {
    ctx.strokeStyle = '#ffc34a';
    ctx.strokeRect(target.x - 5, target.y - 5, 10, 10);
  }
}

function processFrame(mediaTime) {
  ctx.drawImage(video, 0, 0, view.width, view.height);
  const rgba = ctx.getImageData(0, 0, view.width, view.height).data;
  frame ??= new Uint8Array(view.width * view.height);
  for (let i = 0; i < frame.length; i++) frame[i] = (rgba[4*i] + 2*rgba[4*i+1] + rgba[4*i+2]) / 4;
  let state = 'selecting', speed = null;
  if (landmarks.length) {
    const previous = { corners: landmarks, target };
    landmarks = landmarks.map(mark => follow(frame, view.width, view.height, mark));
    if (target) target = follow(frame, view.width, view.height, target);
    const dt = mediaTime - lastTime;
    if (landmarks.some(mark => !mark) || (previous.target && !target)) {
      if (previous.target) state = 'lost';
      reset('Tracking lost. Select the fixed marks and target again.');
    } else if (lastTime !== null && (!Number.isFinite(dt) || dt <= 0 || dt > 0.25)) {
      if (previous.target) state = 'frame-gap';
      reset('Camera frame gap. Select the fixed marks again.');
    } else if (target && lastTime !== null) {
      const isPlanar = planar();
      speed = isPlanar
        ? planarSpeed(previous, { corners: landmarks, target }, $('reference-width').valueAsNumber, $('reference-height').valueAsNumber, dt)
        : relativeSpeed({ anchor: previous.corners[0], target: previous.target }, { anchor: landmarks[0], target }, dt);
      if (speed === null) {
        state = 'invalid-calibration';
        reset('Calibration was lost or the target left the rectangle. Select the fixed marks again.');
      } else {
        state = 'tracking';
        $('speed').textContent = speed.toFixed(isPlanar ? 2 : 1) + (isPlanar ? ' m/s' : ' px/s');
      }
    }
    drawMarks();
  }
  clearTimeout(expiry);
  if (landmarks.length) expiry = setTimeout(() => {
    if (target) recordBenchmark('stalled');
    reset('Camera frames paused. Select the fixed marks again.');
  }, 350);
  lastTime = mediaTime;
  lastFrameAt = performance.now();
  return { state, speed };
}

$('pick').onclick = () => {
  const x = $('x').valueAsNumber, y = $('y').valueAsNumber;
  if (Number.isFinite(x) && Number.isFinite(y)) select(x, y);
};
view.onclick = event => {
  const box = view.getBoundingClientRect();
  select((event.clientX-box.left)*view.width/box.width, (event.clientY-box.top)*view.height/box.height);
};
$('reset').onclick = () => reset('Choose the first fixed mark.');
$('stop').onclick = () => stop();
$('start').onclick = async () => {
  stop();
  const token = generation;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !video.requestVideoFrameCallback) {
    status('Camera tracking requires a secure connection and browser support for video frame timestamps.');
    return;
  }
  $('start').disabled = true;
  $('stop').disabled = false;
  $('record-benchmark').disabled = true;
  status('Requesting the camera…');
  try {
    const acquired = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (token !== generation) {
      acquired.getTracks().forEach(track => track.stop());
      return;
    }
    stream = acquired;
    acquired.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
      if (token === generation) stop('The camera stopped providing frames.');
    }, { once: true }));
    video.srcObject = stream;
    await video.play();
    if (token !== generation) return;
    view.width = 320;
    view.height = Math.max(1, Math.round(320 * video.videoHeight / video.videoWidth));
    status(planar() ? 'Choose the upper-left calibration corner.' : 'Choose a textured fixed landmark.');
    if ($('record-benchmark').checked) {
      benchmark = createMotionLog(performance.now());
      recording = true;
      $('download-benchmark').disabled = true;
      $('benchmark-status').textContent = 'Recording a local benchmark log.';
    }
    const draw = (_, meta) => {
      if (token !== generation) return;
      try {
        const start = recording ? performance.now() : null;
        const { state, speed } = processFrame(meta.mediaTime);
        if (start !== null) recordBenchmark(state, {
          mediaTime: meta.mediaTime,
          presentedFrames: meta.presentedFrames,
          playbackDroppedFrames: video.getVideoPlaybackQuality?.()?.droppedVideoFrames,
          processingMs: performance.now() - start,
          speed,
        });
        callback = video.requestVideoFrameCallback(draw);
      } catch {
        stop('Could not read the camera frame. Restart the camera to try again.');
      }
    };
    callback = video.requestVideoFrameCallback(draw);
  } catch {
    if (token === generation) stop('Camera unavailable. Check permission and device support.');
  }
};
window.addEventListener('pagehide', () => stop());
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

for (const id of ['mode', 'reference-width', 'reference-height', 'coplanar']) {
  $(id).addEventListener('input', () => {
    $('calibration').hidden = !planar();
    reset('Settings changed. Choose the first fixed mark again.');
  });
}
