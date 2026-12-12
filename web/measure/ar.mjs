import { distance3d, createHitStabilizer, maxTrackingGapMs } from './ar-core.mjs';

import { setupImageTarget, trackedImageRange } from './ar-image-target.mjs';

export function setupAR({ onResult, now = () => performance.now() }) {
  const $ = selector => document.querySelector(selector);
  const root = $('#ar-overlay');
  const status = $('#ar-status');
  const live = $('#ar-live-status');
  const value = $('#ar-live-value');
  const place = $('#ar-place');
  let session = null, hitSource = null, hit = null, first = null, generation = 0;
  const markerStart=$('#ar-target-start');
  const target=markerStart && setupImageTarget({file:$('#ar-target-file'),width:$('#ar-target-width'),button:markerStart,message:$('#ar-target-status')});
  let markerMode=false, markerDistance=null;
  let hitReceivedAt = -Infinity;
  const stabilizer=createHitStabilizer();
  let freshnessTimer;
  function clearStaleHit() {
    const hadFirstPoint = first !== null;
    clearPoint();
    live.textContent = hadFirstPoint
      ? 'Tracking paused. Set the first point again.'
      : 'Tracking paused. Hold steady on the target again.';
  }
  function checkFreshness() {
    freshnessTimer=undefined;
    if (!session || (!first && !hit && markerDistance === null)) return;
    const remaining=maxTrackingGapMs-(now()-hitReceivedAt);
    if (remaining<=0) clearStaleHit();
    else freshnessTimer=setTimeout(checkFreshness,remaining);
  }
  const clearPoint=()=>{clearTimeout(freshnessTimer);freshnessTimer=undefined;first=null;hit=null;markerDistance=null;stabilizer.reset();place.disabled=true;place.textContent=markerMode?'Save current range':'Set first point';value.textContent='';};
  $('#ar-reset-point')?.addEventListener('click',clearPoint);
  $('#ar-check')?.addEventListener('click',async()=>{
    try{status.textContent=window.isSecureContext&&await navigator.xr?.isSessionSupported('immersive-ar')?'Your browser supports AR sessions. Start to check surface tracking and request permission.':'AR sessions are unavailable on this device or browser. Use Photo measurement with a known reference length.';}catch{status.textContent='AR support could not be checked. Photo measurement remains available.';}
  });
  const reset = () => { try { hitSource?.cancel(); } catch {} hitSource = null; session = null; clearPoint(); root.hidden = true; $('#ar-start').disabled = false; target?.setBusy(false); };
  root.addEventListener('beforexrselect', event => event.preventDefault());
  $('#ar-start').addEventListener('click',()=>start(false));
  markerStart?.addEventListener('click',()=>start(true));
  async function start(useMarker) {
    const selected=useMarker ? target.settings() : null;
    if (session || $('#ar-start').disabled || (useMarker && !selected)) return;
    if (!window.isSecureContext || !navigator.xr) { status.textContent = 'AR is unavailable. Use HTTPS or localhost on a supported mobile browser.'; return; }
    markerMode=useMarker;
    clearPoint();
    if ($('#ar-reset-point')) $('#ar-reset-point').hidden=useMarker;
    const crosshair=root.querySelector?.('.ar-crosshair');
    if(crosshair)crosshair.hidden=useMarker;
    live.textContent=useMarker?'Aim at the selected printed image.':'Looking for a surface…';
    target?.setBusy(true);
    $('#ar-start').disabled = true;
    root.hidden = false;
    const currentGeneration = ++generation;
    try {
      const active = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: [useMarker?'image-tracking':'hit-test','dom-overlay'], domOverlay:{root}, ...(useMarker?{trackedImages:[selected]}:{}) });
      if (currentGeneration !== generation) { try { await active.end(); } catch {} return; }
      session = active;
      active.addEventListener('end', () => { if (session === active) { reset(); status.textContent = 'AR session ended. Start again to measure another distance.'; } });
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl', { xrCompatible: true, alpha: true });
      if (!gl) throw new Error('WebGL is unavailable.');
      await gl.makeXRCompatible();
      if (currentGeneration !== generation || session !== active) return;
      active.updateRenderState({ baseLayer: new XRWebGLLayer(active, gl) });
      const space = await active.requestReferenceSpace('local');
      const viewer = useMarker ? null : await active.requestReferenceSpace('viewer');
      if (currentGeneration !== generation || session !== active) return;
      space.addEventListener?.('reset', () => {
        if (session !== active) return;
        clearPoint();
        live.textContent = 'Tracking changed. Find the target or surface again.';
      });
      active.addEventListener('visibilitychange', () => {
        if (session === active && active.visibilityState !== 'visible') clearPoint();
      });
      const source = useMarker ? null : await active.requestHitTestSource({ space: viewer });
      if (currentGeneration !== generation || session !== active) { source?.cancel(); return; }
      hitSource = source;
      let previousFrameTime = null;
      const frameLoop = (time, frame) => {
        if (currentGeneration !== generation || session !== active) return;
        active.requestAnimationFrame(frameLoop);
        const receivedAt = now();
        // The timer can pause with the browser. A gap in the frame stream still invalidates the pair.
        if (!Number.isFinite(time) || (previousFrameTime !== null &&
            (time < previousFrameTime || time - previousFrameTime > maxTrackingGapMs ||
              receivedAt - hitReceivedAt >= maxTrackingGapMs))) clearStaleHit();
        if (!Number.isFinite(time)) return;
        previousFrameTime = time;
        hitReceivedAt = receivedAt;
        const layer = active.renderState.baseLayer;
        gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if(useMarker) {
          markerDistance=active.visibilityState==='visible' ? trackedImageRange(frame, space) : null;
          place.disabled=markerDistance===null;
          if(markerDistance!==null && freshnessTimer===undefined)freshnessTimer=setTimeout(checkFreshness,maxTrackingGapMs);
          const hint=markerDistance===null?'Target unavailable. Aim at the same printed image.':'Tracking image centre. Save to keep this range.';
          if(live.textContent!==hint)live.textContent=hint;
          value.textContent=markerDistance===null?'':'About '+markerDistance.toFixed(2)+' m';
          return;
        }
        const pose = frame.getHitTestResults(hitSource)[0]?.getPose(space);
        const viewerPose = frame.getViewerPose?.(space);
        const trackingLost = pose?.emulatedPosition ||
          (typeof frame.getViewerPose === 'function' && (!viewerPose || viewerPose.emulatedPosition));
        if (trackingLost && first) clearPoint();
        const p = pose && !trackingLost && active.visibilityState !== 'hidden' && active.visibilityState !== 'visible-blurred' ? pose.transform.position : null;
        hit = stabilizer.update(p && {x:p.x,y:p.y,z:p.z},time);
        place.disabled = !hit;
        if (hit && freshnessTimer===undefined) freshnessTimer=setTimeout(checkFreshness,maxTrackingGapMs);
        const message = hit ? (first ? 'Aim steady. Save the second point.' : 'Aim steady. Set the first point.') : p ? 'Hold your aim steady for a moment…' : 'Looking for a surface. Move the camera slowly.';
        if (live.textContent !== message) live.textContent = message;
        value.textContent = first && hit ? `About ${distance3d(first, hit).toFixed(2)} m` : '';
      };
      active.requestAnimationFrame(frameLoop);
    } catch {
      if(currentGeneration!==generation)return;
      const active = session;
      if (active) { try { await active.end(); } catch {} }
      if(currentGeneration!==generation)return;
      reset(); status.textContent = useMarker ? 'Image tracking could not start on this device. Try measuring two stationary surface points or use photo measurement.' : 'Could not start AR. Your device must support immersive AR, surface hit testing, and on-screen controls; allow camera permission or use photo measurement.';
    } finally {
      if (currentGeneration === generation) {
        $('#ar-start').disabled = !!session;
        target?.setBusy(!!session);
      }
    }
  }
  place.addEventListener('click', () => {
    if (!session || (!hit && markerDistance === null)) return;
    if (now()-hitReceivedAt >= maxTrackingGapMs) {
      clearStaleHit();
      return;
    }
    if (markerMode) {
      onResult(markerDistance,'marker');
      live.textContent='Camera-to-marker range saved.';
      return;
    }
    if (!first) { first = { ...hit }; hit=null;stabilizer.reset();place.disabled=true;place.textContent = 'Save distance'; return; }
    const metres = distance3d(first, hit);
    if(metres<.01){live.textContent='Choose points at least 1 cm apart. Very short distances are unsuitable for this tool.';return;}
    onResult(metres);
    clearPoint();live.textContent='Distance saved. Set another first point or finish AR.';
  });
  const stop = () => {
    const currentGeneration = ++generation;
    const active = session;
    root.hidden = true;
    clearPoint();
    if (!active) {
      reset();
      return;
    }
    return active.end().catch(() => {}).finally(() => {
      if (currentGeneration === generation && session === active) reset();
    });
  };
  $('#ar-exit').addEventListener('click', stop);
  window.addEventListener('pagehide', event => {
    stop();
    if (!event.persisted) target?.release();
  });
  return { stop };
}
