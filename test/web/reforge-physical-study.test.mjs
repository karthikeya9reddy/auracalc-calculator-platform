import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze } from '../../scripts/reforge-physical-study.mjs';

const header = 'reference,reference_unit,reading,reading_unit,outcome,elapsed_ms\n';
const protocol = {
  commit: '29d79659789712bb7df07da0979f291382287f45',
  date: '2026-12-12',
  device: 'Synthetic geometry',
  operatingSystem: 'Controlled fixture',
  browser: 'None, controlled example',
  calibration: 'Known rectangle',
  referenceSource: 'Fixture specification',
  conditions: 'Three examples with one occluded subject',
  confidenceBehavior: 'The occluded subject produced no reading',
  latencyMethod: 'Synthetic timestamps',
  mode: 'photo-length',
  evidence: 'simulated',
};

test('photo trial summaries normalize mixed units and retain zero references and withheld outcomes', () => {
  const report = analyze(header + '100,cm,950,mm,measured,120\n0,m,0.02,m,measured,25\n200,cm,,,occluded,400', protocol);
  assert.deepEqual(report.referenceRange, [0, 2]);
  assert.equal(report.unit, 'm');
  assert.equal(report.trials, 3);
  assert.equal(report.compared, 2);
  assert.equal(report.withheldFraction, 1 / 3);
  assert.equal(report.outcomes.occluded, 1);
  assert.ok(Math.abs(report.meanAbsoluteError - 0.035) < 1e-12);
  assert.ok(Math.abs(report.maxAbsoluteError - 0.05) < 1e-12);
  assert.equal(report.relativeErrorSampleCount, 1);
  assert.ok(Math.abs(report.meanAbsoluteRelativeError - 0.05) < 1e-12);
  assert.equal(report.p95ElapsedMs, 400);
  assert.equal(report.criteriaMet, null);
});

test('AR trial acceptance requires both enough measured results and bounded error and withholding', () => {
  const study = {
    ...protocol, mode: 'ar-surface-distance',
    criteria: { minimumCompared: 1, maximumAbsoluteError: 0.03, maximumWithheldFraction: 0.5, rationale: 'Synthetic threshold example' },
  };
  assert.equal(analyze(header + '2,m,202,cm,measured,110\n1,m,,,tracking-lost,', study).criteriaMet, true);
  assert.equal(analyze(header + '2,m,206,cm,measured,110\n1,m,,,tracking-lost,', study).criteriaMet, false);
  assert.equal(analyze(header + '2,m,202,cm,measured,110\n1,m,,,tracking-lost,\n2,m,,,tracking-lost,', study).criteriaMet, false);
  const withheld = analyze(header + '2,m,,,tracking-lost,', study);
  assert.equal(withheld.meanAbsoluteError, null);
  assert.equal(withheld.p95ElapsedMs, null);
  assert.equal(withheld.criteriaMet, false);
});

test('physical trials reject unit mismatches, inconsistent outcomes and invalid protocols', () => {
  assert.throws(() => analyze(header + '2,m,2,cm2,measured,10', protocol), /different dimensions/);
  assert.throws(() => analyze(header + '2,m,2,m,occluded,10', protocol), /empty reading/);
  assert.throws(() => analyze(header + '2,m,,m,measured,10', protocol), /Invalid reading/);
  assert.throws(() => analyze(header + '2,m,2,m,measured,-1', protocol), /Negative elapsed time/);
  assert.throws(() => analyze(header + '2,m,2,m,measured,10', { ...protocol, evidence: 'unknown' }), /physical or simulated/);
  assert.throws(() => analyze(header + '3.2,rad,180,deg,measured,10', { ...protocol, mode: 'photo-angle' }), /180 degrees/);
  assert.equal(analyze(header + '0.25,m2,2500,cm2,measured,10', { ...protocol, mode: 'photo-area' }).maxAbsoluteError, 0);
});
