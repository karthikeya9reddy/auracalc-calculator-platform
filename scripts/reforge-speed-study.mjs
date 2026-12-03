import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const logHeader = 'fix_ms,callback_ms,position_accuracy_m,provider_mps,display_mps,state,callback_to_frame_ms';
const referenceHeader = 'start_fix_ms,end_fix_ms,reference_mps';

function rows(text, header) {
  const [first, ...lines] = text.trim().replace(/^\uFEFF/, '').split(/\r?\n/);
  if (first !== header) throw new Error('Expected CSV header ' + header);
  return lines.filter(line => line.trim()).map(line => {
    const cells = line.split(',');
    if (cells.length !== header.split(',').length) throw new Error('Unexpected CSV column count.');
    return cells;
  });
}

function number(text, label) {
  if (!text.trim() || !Number.isFinite(Number(text))) throw new Error('Invalid ' + label);
  return Number(text);
}

export function analyze(logText, referenceText) {
  const windows = rows(referenceText, referenceHeader).map(([from,to,speed]) => ({
    from:number(from,'start'), to:number(to,'end'), speed:number(speed,'reference speed'),
  })).sort((a,b)=>a.from-b.from);
  if (!windows.length) throw new Error('At least one reference interval is required.');
  for (const [i,window] of windows.entries()) {
    if (window.from >= window.to || window.speed < 0 || (i && window.from < windows[i-1].to)) {
      throw new Error('Reference intervals must be positive in duration, disjoint, and have nonnegative speeds.');
    }
  }
  const errors = [], frames = [];
  let received = 0, outsideReference = 0, stationaryCompared = 0, stationaryFalseMotion = 0;
  for (const row of rows(logText, logHeader)) {
    received++;
    const t = number(row[0],'fix time');
    const window = windows.find(({from,to})=>t >= from && t < to);
    if (!window) { outsideReference++; continue; }
    if (row[6] !== '') {
      const latency = number(row[6],'callback-to-frame time');
      if (latency < 0) throw new Error('Negative frame time.');
      frames.push(latency);
    }
    if (!row[4].trim()) continue;
    const value = number(row[4],'displayed speed');
    if (value < 0) throw new Error('Negative displayed speed.');
    errors.push(Math.abs(value-window.speed));
    if (window.speed === 0) {
      stationaryCompared++;
      if (value > 0) stationaryFalseMotion++;
    }
  }
  const covered = received-outsideReference;
  frames.sort((a,b)=>a-b);
  return {received,outsideReference,compared:errors.length,withheld:covered-errors.length,
    withheldFraction:covered ? (covered-errors.length)/covered : null,
    meanAbsoluteErrorMps:errors.length ? errors.reduce((a,b)=>a+b,0)/errors.length : null,
    maxAbsoluteErrorMps:errors.length ? Math.max(...errors) : null,
    stationaryCompared,stationaryFalseMotion,
    callbackToFrameP95Ms:frames.length ? frames[Math.ceil(frames.length*0.95)-1] : null};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 4) throw new Error('Supply the observation CSV and the synchronized reference CSV.');
  const [log, reference] = await Promise.all(process.argv.slice(2).map(file=>readFile(file,'utf8')));
  console.log(JSON.stringify(analyze(log,reference),null,2));
}
