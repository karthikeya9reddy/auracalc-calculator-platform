import { rectangleProjector } from '../../src/calculation-core/rectangle-projection.mjs';

// Keep the original patch to limit drift. Compare mean-centered brightness so
// uniform exposure changes do not move the match.
const half = 4;
const patchSide = 2 * half + 1;
const patchSize = patchSide ** 2;
const radius = 9;
const minimumVariance = 12 ** 2;
const minimumScore = 0.87;
const separation = 0.07;
const scores = new Float32Array((2 * radius + 1) ** 2);

export function lockPatch(frame, width, height, x, y) {
  x = Math.round(x);
  y = Math.round(y);
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < half || y < half || x >= width - half || y >= height - half) return null;
  const patch = new Float64Array(patchSize);
  let sum = 0;
  let index = 0;
  for (let row = y - half; row <= y + half; row++) {
    for (let column = x - half; column <= x + half; column++) {
      const sample = frame[row * width + column];
      patch[index++] = sample;
      sum += sample;
    }
  }
  const mean = sum / patchSize;
  let energy = 0;
  for (let i = 0; i < patchSize; i++) {
    patch[i] -= mean;
    energy += patch[i] ** 2;
  }
  return energy >= minimumVariance * patchSize ? { x, y, patch, energy } : null;
}

export function follow(frame, width, height, lock) {
  const left = Math.max(half, lock.x - radius);
  const top = Math.max(half, lock.y - radius);
  const right = Math.min(width - half - 1, lock.x + radius);
  const bottom = Math.min(height - half - 1, lock.y + radius);
  let bestScore = minimumScore;
  let bestX = -1;
  let bestY = -1;
  let n = 0;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      let sum = 0;
      let squares = 0;
      let product = 0;
      let i = 0;
      for (let row = y - half; row <= y + half; row++) {
        for (let column = x - half; column <= x + half; column++) {
          const sample = frame[row * width + column];
          sum += sample;
          squares += sample * sample;
          product += sample * lock.patch[i++];
        }
      }
      const energy = squares - sum ** 2 / patchSize;
      const score = energy >= minimumVariance * patchSize ? product / Math.sqrt(lock.energy * energy) : 0;
      scores[n++] = score;
      if (score >= bestScore) {
        bestScore = score;
        bestX = x;
        bestY = y;
      }
    }
  }
  if (bestX < 0) return null;
  n = 0;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const score = scores[n++];
      if (score > bestScore - separation && (x - bestX) ** 2 + (y - bestY) ** 2 > 4) return null;
    }
  }
  return { ...lock, x: bestX, y: bestY };
}

export function relativeSpeed(previous,current,dt) {
  if (!Number.isFinite(dt) || dt<=0 || dt>0.25) return null;
  const dx=(current.target.x-previous.target.x)-(current.anchor.x-previous.anchor.x);
  const dy=(current.target.y-previous.target.y)-(current.anchor.y-previous.anchor.y);
  return Math.hypot(dx,dy)/dt;
}

export function planarSpeed(previous, current, widthMetres, heightMetres, dt) {
  if (![widthMetres, heightMetres, dt].every(value => Number.isFinite(value) && value > 0) || dt > 0.25) return null;
  const a = rectangleProjector(previous.corners)?.(previous.target);
  const b = rectangleProjector(current.corners)?.(current.target);
  if (!a || !b) return null;
  const speed = Math.hypot((b.x-a.x)*widthMetres, (b.y-a.y)*heightMetres) / dt;
  return Number.isFinite(speed) ? speed : null;
}
