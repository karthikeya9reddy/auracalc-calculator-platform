export const MOTION_LOG_HEADER = 'elapsed_ms,media_ms,presented_frames,playback_dropped_frames,processing_ms,unit,state,speed';
export const MOTION_LOG_LIMIT = 18_000;

export function createMotionLog(startedAt) {
  let mediaOrigin;
  const rows = [];
  return {
    get size() { return rows.length; },
    record({ now, mediaTime, presentedFrames, playbackDroppedFrames, processingMs, unit, state, speed }) {
      if (rows.length >= MOTION_LOG_LIMIT) return false;
      if (Number.isFinite(mediaTime)) mediaOrigin ??= mediaTime;
      rows.push([
        now - startedAt,
        Number.isFinite(mediaTime) ? (mediaTime - mediaOrigin) * 1000 : null,
        Number.isSafeInteger(presentedFrames) && presentedFrames > 0 ? presentedFrames : null,
        Number.isSafeInteger(playbackDroppedFrames) && playbackDroppedFrames >= 0 ? playbackDroppedFrames : null,
        processingMs, unit, state, speed,
      ]);
      return rows.length < MOTION_LOG_LIMIT;
    },
    asCsv() {
      return [MOTION_LOG_HEADER, ...rows.map(row => row.join(','))].join('\n') + '\n';
    },
  };
}
