import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { convertValue } from '../src/calculation-core/units.mjs';
import { number, rows } from './reforge-study-csv.mjs';

const header = 'reference,reference_unit,reading,reading_unit,outcome,elapsed_ms';
const units = new Map([
  ['photo-length', 'm'],
  ['photo-area', 'm2'],
  ['photo-angle', 'deg'],
  ['ar-surface-distance', 'm'],
  ['ar-marker-distance', 'm'],
]);

function requireText(record, keys) {
  for (const key of keys) {
    if (typeof record?.[key] !== 'string' || !record[key].trim()) {
      throw new Error('Missing study detail: ' + key);
    }
  }
}

function measurement(rawValue, fromUnit, unit, label) {
  const value = number(rawValue, label);
  if (value < 0) throw new Error('Negative ' + label + '.');
  const converted = convertValue(value, fromUnit, unit);
  if (unit === 'deg' && converted > 180 + Number.EPSILON * 180) {
    throw new Error('The photo angle must be between 0 and 180 degrees.');
  }
  return converted;
}

function readTrial(row, unit) {
  const [target, targetUnit, reading, readingUnit, outcome, time] = row.map(cell => cell.trim());
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(outcome)) throw new Error('Invalid trial outcome.');
  const reference = measurement(target, targetUnit, unit, 'reference measurement');
  const elapsedMs = time ? number(time, 'elapsed time') : null;
  if (elapsedMs < 0) throw new Error('Negative elapsed time.');
  if (outcome !== 'measured') {
    if (reading || readingUnit) throw new Error('A withheld trial must have an empty reading and reading unit.');
    return { reference, outcome, elapsedMs, error: null };
  }
  return {
    reference, outcome, elapsedMs,
    error: Math.abs(measurement(reading, readingUnit, unit, 'reading') - reference),
  };
}

function mean(values) {
  return values.length ? values.reduce((result, value, i) => result + (value - result) / (i + 1), 0) : null;
}

function maximum(values) {
  return values.length ? values.reduce((result, value) => Math.max(result, value), 0) : null;
}

function checkCriteria(criteria, report) {
  if (criteria === undefined) return null;
  requireText(criteria, ['rationale']);
  const { minimumCompared, maximumAbsoluteError, maximumWithheldFraction } = criteria;
  if (!Number.isInteger(minimumCompared) || minimumCompared < 1 ||
      !Number.isFinite(maximumAbsoluteError) || maximumAbsoluteError < 0 ||
      !Number.isFinite(maximumWithheldFraction) || maximumWithheldFraction < 0 || maximumWithheldFraction > 1) {
    throw new Error('Invalid acceptance criteria.');
  }
  return report.compared >= minimumCompared && report.maxAbsoluteError <= maximumAbsoluteError &&
    report.withheldFraction <= maximumWithheldFraction;
}

export function analyze(trialText, protocol) {
  requireText(protocol, ['commit', 'date', 'device', 'operatingSystem', 'browser', 'calibration', 'referenceSource',
    'conditions', 'confidenceBehavior', 'latencyMethod']);
  if (!/^[0-9a-f]{40}$/i.test(protocol.commit)) throw new Error('Supply the full preview commit SHA.');
  const unit = units.get(protocol.mode);
  if (!unit) throw new Error('Unsupported photo or AR measurement mode.');
  if (!['physical', 'simulated'].includes(protocol.evidence)) throw new Error('Label evidence physical or simulated.');

  const trials = rows(trialText, header).map(row => readTrial(row, unit));
  if (!trials.length) throw new Error('At least one trial is required.');
  const outcomes = Object.create(null);
  const absoluteErrors = [], relativeErrors = [], latencies = [];
  let minimumReference = Infinity, maximumReference = 0;
  for (const { reference, outcome, elapsedMs, error } of trials) {
    outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
    minimumReference = Math.min(minimumReference, reference);
    maximumReference = Math.max(maximumReference, reference);
    if (elapsedMs !== null) latencies.push(elapsedMs);
    if (error === null) continue;
    absoluteErrors.push(error);
    if (reference > 0) {
      const ratio = error / reference;
      if (!Number.isFinite(ratio)) throw new Error('Relative error exceeds the numeric range.');
      relativeErrors.push(ratio);
    }
  }
  latencies.sort((a, b) => a - b);
  const compared = absoluteErrors.length;
  const withheld = trials.length - compared;
  const report = {
    unit,
    referenceRange: [minimumReference, maximumReference],
    trials: trials.length,
    compared,
    withheld,
    withheldFraction: withheld / trials.length,
    outcomes,
    meanAbsoluteError: mean(absoluteErrors),
    maxAbsoluteError: maximum(absoluteErrors),
    relativeErrorSampleCount: relativeErrors.length,
    meanAbsoluteRelativeError: mean(relativeErrors),
    maxAbsoluteRelativeError: maximum(relativeErrors),
    elapsedSampleCount: latencies.length,
    p95ElapsedMs: latencies.length ? latencies[Math.ceil(latencies.length * 0.95) - 1] : null,
    maxElapsedMs: maximum(latencies),
  };
  return { protocol, ...report, criteriaMet: checkCriteria(protocol.criteria, report) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 4) throw new Error('Supply the trial CSV and the measurement protocol JSON.');
  const [trialText, protocolText] = await Promise.all(process.argv.slice(2).map(path => readFile(path, 'utf8')));
  console.log(JSON.stringify(analyze(trialText, JSON.parse(protocolText.replace(/^\uFEFF/, ''))), null, 2));
}
