// Ground travel only. Coordinates are retained in memory for the current watch.
export const maxFixAgeMs = 6000;
export function deviceSpeed(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function displacement(a, b) {
  const radians = Math.PI / 180;
  const hav = Math.sin((b.latitude - a.latitude) * radians / 2) ** 2 +
    Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) *
    Math.sin((b.longitude - a.longitude) * radians / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, hav)));
}

export function createTravelEstimator(lastTimestampBeforeAcquisition = -Infinity) {
  let previous = null;
  let anchor = null;
  let lastTimestamp = lastTimestampBeforeAcquisition;
  let moving = false;
  let quiet = 0;

  function reacquire(state) {
    previous = anchor = null;
    moving = false;
    quiet = 0;
    return { state, speed: null };
  }

  return function observe(position, now) {
    const fix = position?.coords;
    const time = position?.timestamp;
    if (!Number.isFinite(time) || time > now || now - time >= maxFixAgeMs) return { state: 'ignored' };
    if (time <= lastTimestamp) return { state: 'ignored' };
    lastTimestamp = time;
    if (!fix || !Number.isFinite(fix.latitude) || Math.abs(fix.latitude) > 90 ||
        !Number.isFinite(fix.longitude) || Math.abs(fix.longitude) > 180 ||
        !Number.isFinite(fix.accuracy) || fix.accuracy <= 0 || fix.accuracy > 35) return reacquire('low-quality');
    if (previous && time - previous.time >= maxFixAgeMs) reacquire('acquiring');
    const point = { latitude: fix.latitude, longitude: fix.longitude, accuracy: fix.accuracy, time };
    if (previous && displacement(previous, point) > previous.accuracy + point.accuracy + 100 * (time - previous.time) / 1000)
      return reacquire('outlier');
    const prior = previous;
    previous = point;
    if (!anchor) anchor = point;
    const distance = displacement(anchor, point);
    const intervalStart = anchor.time;
    const elapsed = (time - intervalStart) / 1000;
    const resolved = elapsed >= 1 && distance > anchor.accuracy + point.accuracy;
    const native = deviceSpeed(fix.speed);
    if (resolved && distance / elapsed > 100) return reacquire('outlier');
    if (native !== null && native > 100) return reacquire('outlier');
    if (prior && native !== null) {
      const interval = (time - prior.time) / 1000;
      const travel = displacement(prior, point);
      const uncertainty = prior.accuracy + point.accuracy;
      // Allow position uncertainty and a changing velocity during the interval.
      const tolerance = uncertainty + 0.5 * 15 * interval ** 2;
      if (Math.abs(native * interval - travel) > tolerance) return reacquire('outlier');
    }

    // Starting motion needs position corroboration. A fresh native stop can end motion immediately.
    if (native !== null && native <= 0.25) {
      if (resolved) return reacquire('outlier');
      quiet++;
      moving = false;
      anchor = point;
      return quiet >= 2 ? { state: 'stationary', speed: 0 } : { state: 'checking-stop', speed: null };
    }
    quiet = 0;
    if (resolved) {
      anchor = point;
      moving = true;
    }
    if (moving && native !== null && (resolved || elapsed <= 3)) return { state: 'device', speed: native };
    if (resolved) return { state: 'positions', speed: distance / elapsed, intervalStart };
    if (elapsed > 12) {
      anchor = point;
      moving = false;
    }
    return { state: 'acquiring', speed: null };
  };
}

export function createTripSummary() {
  let peak = null;
  let seconds = 0;
  let metres = 0;
  let lastObservedTime = -Infinity;
  let previous = null;
  return {
    observe(speed, time, intervalStart) {
      if (!Number.isFinite(speed) || speed < 0 || !Number.isFinite(time)) return;
      if (time <= lastObservedTime) return;
      peak = peak === null ? speed : Math.max(peak, speed);
      if (Number.isFinite(intervalStart) && intervalStart < time) {
        // This speed describes the preceding interval. Count its uncovered portion once.
        const dt = (time - Math.max(intervalStart,lastObservedTime)) / 1000;
        metres += speed * dt;
        seconds += dt;
        previous = null;
      } else {
        if (previous && time - previous.time < maxFixAgeMs) {
          const dt = (time - previous.time) / 1000;
          metres += dt * (previous.speed + speed) / 2;
          seconds += dt;
        }
        previous = {speed,time};
      }
      lastObservedTime = time;
    },
    pause() { previous = null; },
    read() { return {peak,seconds,metres:seconds > 0 ? metres : null,average:seconds > 0 ? metres / seconds : null}; },
  };
}