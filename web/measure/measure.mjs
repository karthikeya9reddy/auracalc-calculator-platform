import { pixelDistance, scaleFromReference, scaledArea, scaledDistance, polygonPixelArea, angleAt, createRectangleReference, rectifyPhotoPoints } from '../measurement-core.mjs';
import { listPublicCalculators } from '../../catalog/public/formula-registry.mjs';
import { convertValue } from '../../src/calculation-core/index.mjs';
import { createTravelEstimator, createTripSummary, maxFixAgeMs } from './speed-core.mjs';
import { setupAR } from './ar.mjs';
import { suggestImageSpan, suggestImageOutline, findImageOutlines } from './color-span.mjs';
import { measurementMode } from '../measurement-search.mjs';
import { measurementInputValue, measurementTargets } from '../measurement-handoff.mjs';
import { outputConversionPayload } from '../conversion-handoff.mjs';
import { makeSearchIndex, matchesSearchText, searchIndex } from '../unified-search.mjs';
import { registerServiceWorker } from '../offline-registration.mjs';

registerServiceWorker();

const $ = selector => document.querySelector(selector);
const units = { mm: 0.001, cm: 0.01, m: 1, in: 0.0254, ft: 0.3048 };
const imageInput = $('#photo-file');
const image = $('#measurement-image');
const video = $('#camera-video');
const canvas = $('#capture-canvas');
const overlay = $('#measurement-overlay');
const stage = $('#measurement-stage');
const layer = $('#measurement-layer');
const referenceLength = $('#reference-length');
const referenceUnit = $('#reference-unit');
const referenceWidth = $('#reference-rectangle-width');
const referenceHeight = $('#reference-rectangle-height');
const rectangleCorners = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
const status = $('#measure-status');
const output = $('#measurement-output');
const outputValue = $('#measurement-value');
const outputNote = $('#measurement-note');
const handoffList = $('#measurement-handoffs');
const coordinates = { x: $('#point-x'), y: $('#point-y') };
let stream = null;
let cameraGeneration = 0;
let requestingCamera = false;
let cameraFacing = null;
const startCameraButton = $('#camera-start');
const switchCameraButton = $('#camera-switch');
const captureFrameButton = $('#capture-frame');
let pendingPhotoUrl = null;

function discardPendingPhoto() {
  if (pendingPhotoUrl) URL.revokeObjectURL(pendingPhotoUrl);
  pendingPhotoUrl = null;
}
function releasePhoto() {
  if (image.src.startsWith('blob:')) URL.revokeObjectURL(image.src);
}
let mode = null;
let points = [];
let calibration = null;
let history = [];
let imageWidth = 0;
let imageHeight = 0;
let locale = 'en-US';
let visionRequest = null;
let visionConfig = 'unchecked';
let selectedMeasurement = null;
let outlineCandidates = [];
let outlineVertex = 0;
let movingOutlineVertex = false;
const photoEdits = [];
let editIndex = -1;

function resetPhotoEdits() {
  photoEdits.length = 0;
  editIndex = -1;
  selectedMeasurement = null;
  outlineCandidates = [];
}

function sameEntries(a, b) {
  return a.length === b.length && a.every((entry, i) => entry === b[i]);
}

function rememberPhotoEdit() {
  if (!imageWidth) return;
  const last = photoEdits[editIndex];
  if (last && last.mode === mode && last.calibration === calibration &&
      last.candidates === outlineCandidates && sameEntries(last.points, points) && sameEntries(last.readings, history)) return;
  // Individual marks, readings and scale records are immutable once recorded.
  photoEdits.splice(editIndex + 1);
  photoEdits.push({mode, points:[...points], calibration, readings:[...history], candidates:outlineCandidates,
    selectedMeasurement, referenceLength:referenceLength.value, referenceUnit:referenceUnit.value,
    referenceWidth:referenceWidth.value, referenceHeight:referenceHeight.value, outlineVertex});
  if (photoEdits.length > 100) photoEdits.shift();
  editIndex = photoEdits.length - 1;
}

function restorePhotoEdit(direction) {
  const next = photoEdits[editIndex + direction];
  if (!next) return;
  editIndex += direction;
  mode = next.mode;
  points = [...next.points];
  history = [...next.readings];
  calibration = next.calibration;
  outlineVertex = next.outlineVertex;
  outlineCandidates = next.candidates;
  movingOutlineVertex = false;
  selectedMeasurement = next.selectedMeasurement;
  referenceLength.value = next.referenceLength;
  referenceUnit.value = next.referenceUnit;
  referenceWidth.value = next.referenceWidth;
  referenceHeight.value = next.referenceHeight;
  if (mode === 'rectangle-scale') $('#rectangle-calibration').open = true;
  if (mode === 'review-width') {
    $('#span-left').value = points[0].x;
    $('#span-right').value = points[1].x;
    $('#accept-width').disabled = false;
  }
  const reading = history.find(item => item.id === selectedMeasurement);
  if (reading) showMeasurement(reading);
  else {
    output.hidden = true;
    handoffList.hidden = true;
    handoffList.replaceChildren();
  }
  renderMeasurements();
  setStatus(direction < 0 ? 'Measurement edit undone.' : 'Measurement edit restored.');
}

function visionMessage() {
  if (visionConfig === 'unchecked') return 'Open AI guidance to check availability.';
  if (visionConfig === 'checking') return 'Checking the AI connection…';
  if (visionConfig === 'unconfigured') return 'AI guidance is disabled here. You can find outlines and measure photos on this device.';
  if (visionConfig === 'unavailable') return 'Photo AI is unavailable right now. Local photo measurement is still available.';
  return imageWidth ? 'AI is configured. Add a question if you like, then choose Analyze.' : 'AI is configured. Choose a photo to begin.';
}
async function checkVisionConnection() {
  if (visionConfig === 'checking') return;
  const check = $('#vision-check');
  check.disabled = true;
  visionConfig = 'checking';
  updateVisionButton();
  $('#vision-status').textContent = visionMessage();
  try {
    const response = await fetch('/api/vision/status', { cache: 'no-store', ...(typeof AbortSignal.timeout === 'function' ? { signal: AbortSignal.timeout(5000) } : {}) });
    if (response.status === 404) visionConfig = 'unconfigured';
    else {
      if (!response.ok) throw new Error();
      const data = await response.json();
      visionConfig = data.configured === true ? 'ready' : 'unconfigured';
    }
  } catch { visionConfig = 'unavailable'; }
  check.disabled = false;
  updateVisionButton();
  $('#vision-status').textContent = visionMessage();
}
$('#vision-check').addEventListener('click', checkVisionConnection);
const visionDetails = $('#vision-check').closest('details');
visionDetails.addEventListener('toggle', () => {
  if (visionDetails.open && visionConfig === 'unchecked') checkVisionConnection();
});
if (visionDetails.open) checkVisionConnection();

function setStatus(message, kind = 'info') {
  status.textContent = message;
  status.dataset.kind = kind;
}

function stopCamera() {
  discardPendingPhoto();
  cameraGeneration++;
  requestingCamera = false;
  cameraFacing = null;
  startCameraButton.textContent = 'Open camera';
  if (document.activeElement === switchCameraButton || document.activeElement === captureFrameButton) {
    startCameraButton.focus();
  }
  switchCameraButton.hidden = true;
  stream?.getTracks().forEach(track => track.stop());
  stream = null;
  video.pause();
  video.srcObject = null;
  video.hidden = true;
  captureFrameButton.hidden = true;
}

function closePhotoCamera(message) {
  stopCamera();
  if (!imageWidth) { stage.hidden = true; $('#measure-empty').hidden = false; }
  setStatus(message);
}

function setImageSource(source, width, height) {
  resetPhotoEdits();
  cancelVisionAnalysis();
  $('#vision-answer').hidden = true;
  releasePhoto();
  image.src = source;
  imageWidth = width;
  imageHeight = height;
  $('#vision-status').textContent = visionMessage();
  image.hidden = false;
  $('#measure-empty').hidden = true;
  stage.hidden = false;
  layer.style.width = '100%';
  $('#measure-zoom').value = '1';
  $('#measure-zoom-value').value = '1×';
  layer.style.aspectRatio = `${width} / ${height}`;
  overlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
  overlay.replaceChildren();
  points = [];
  calibration = null;
  mode = null;
  history = [];
  output.hidden = true;
  handoffList.hidden = true;
  renderMeasurements();
  updateControls();
  setStatus('Photo ready. Set a known reference length in the same plane before measuring real-world dimensions.');
}

function updateVisionButton() {
  $('#vision-analyze').disabled = !imageWidth || visionConfig !== 'ready' || Boolean(visionRequest);
}

function cancelVisionAnalysis() {
  if (!visionRequest) return;
  const request = visionRequest;
  visionRequest = null;
  request.abort();
  $('#vision-status').textContent = visionMessage();
  updateVisionButton();
}

function updateControls() {
  const hasImage = imageWidth > 0 && imageHeight > 0;
  const pixelsReady = hasImage && image.complete && image.naturalWidth > 0;
  $('#suggest-width').disabled = !pixelsReady;
  $('#suggest-outline').disabled = !pixelsReady;
  updateOutlineChoices();
  updateOutlineControls();
  $('#review-width').hidden = mode !== 'review-width';
  $('#set-scale').disabled = !hasImage;
  $('#set-rectangle-scale').disabled = !hasImage;
  updateVisionButton();
  $('#measure-length').disabled = !hasImage;
  $('#measure-area').disabled = !hasImage;
  $('#measure-angle').disabled = !hasImage;
  $('#finish-area').disabled = mode !== 'area' || points.length < 3;
  $('#undo-point').disabled = editIndex <= 0;
  $('#redo-point').disabled = editIndex + 1 >= photoEdits.length;
  $('#cancel-points').disabled = !mode;
  $('#export-measurements').disabled = history.length === 0;
  $('#scale-record').textContent = calibration ? describeReference(calibration) : 'No reference set · length is in pixels';
  const controls = { 'set-scale': 'scale', 'set-rectangle-scale': 'rectangle-scale', 'measure-length': 'length', 'measure-area': 'area', 'measure-angle': 'angle' };
  for (const [id, activeMode] of Object.entries(controls)) $('#'+id).setAttribute('aria-pressed', String(mode === activeMode));
  $('#clear-marks').disabled = points.length === 0 && history.length === 0 && !calibration;
  $('#place-coordinate').disabled = !mode || mode === 'outline-candidates' || mode === 'review-width' || (mode === 'review-outline' && !movingOutlineVertex);
}

image.addEventListener('load', updateControls);

function outlinePosition({ x, y }) {
  const row = y < imageHeight / 3 ? 'upper' : y < imageHeight * 2 / 3 ? 'middle' : 'lower';
  const column = x < imageWidth / 3 ? 'left' : x < imageWidth * 2 / 3 ? 'centre' : 'right';
  return row + ' ' + column;
}

function updateOutlineChoices() {
  const choices = $('#outline-choices');
  const show = mode === 'outline-candidates';
  $('#choose-outline').hidden = !show;
  choices.replaceChildren();
  if (!show) return;
  outlineCandidates.forEach((candidate, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'measure-button measure-button-secondary';
    button.dataset.outlineChoice = String(index);
    button.textContent = 'Outline ' + (index + 1) + ' · ' + outlinePosition(candidate.center);
    button.addEventListener('click', () => {
      reviewOutline(candidate.points);
      $('#outline-vertex').focus();
    });
    choices.append(button);
  });
}

function reviewOutline(outline) {
  polygonPixelArea(outline);
  points = outline;
  outlineVertex = 0;
  movingOutlineVertex = false;
  mode = 'review-outline';
  renderMeasurements();
  setStatus('Check the proposed outline. Adjust a point or use it to measure area.');
}

function updateOutlineControls() {
  const reviewing = mode === 'review-outline';
  $('#review-outline').hidden = !reviewing;
  if (!reviewing) {
    movingOutlineVertex = false;
    return;
  }
  const select = $('#outline-vertex');
  if (select.options.length !== points.length) {
    select.replaceChildren(...points.map((_, index) => new Option('Point ' + (index+1), String(index))));
  }
  select.value = String(outlineVertex);
  const move = $('#move-outline-vertex');
  move.setAttribute('aria-pressed', String(movingOutlineVertex));
  move.textContent = movingOutlineVertex ? 'Cancel move' : 'Move point';
  $('#accept-outline').disabled = movingOutlineVertex;
}

function renderMeasurements() {
  rememberPhotoEdit();
  overlay.replaceChildren();
  overlay.style.setProperty('--label-size', `${Math.max(14,imageWidth / 45)}px`);
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs = {}, text = null) => {
    const el = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
    if (text !== null) el.textContent = text;
    return el;
  };
  if (mode === 'outline-candidates') {
    outlineCandidates.forEach(({ points: boundary, center }, index) => {
      overlay.append(make('polygon', {
        points: boundary.map(point => point.x + ',' + point.y).join(' '),
        class: 'outline-proposal', 'data-outline-choice': index,
      }), make('text', { x: center.x, y: center.y, class: 'marker-label outline-proposal-label' }, String(index + 1)));
    });
  }
  if (mode === 'review-width') {
    for (const point of points) overlay.append(make('line', {x1:point.x,x2:point.x,y1:0,y2:imageHeight,class:'scale-line'}));
  }
  if (calibration) {
    const [a, b] = calibration.points;
    if (calibration.kind === 'rectangle') {
      overlay.append(make('polygon', { points: calibration.points.map(p => p.x + ',' + p.y).join(' '), class: 'scale-line', fill: 'none' }));
    } else {
      overlay.append(make('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'scale-line' }));
    }
    const label = calibration.kind === 'rectangle' ? rectangleDimensions(calibration) : format(calibration.length) + ' ' + calibration.unit;
    overlay.append(make('text', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 12, class: 'marker-label' }, 'REF · ' + label));
    calibration.points.forEach((point, index) => overlay.append(make('circle', { cx: point.x, cy: point.y, r: Math.max(5, imageWidth * 0.006), class: 'scale-point' }), make('text', { x: point.x + 9, y: point.y - 9, class: 'marker-label' }, `R${index + 1}`)));
  }
  for (const item of history) {
    if (item.kind === 'length' || item.kind === 'pixel-length') {
      overlay.append(make('line', { x1: item.points[0].x, y1: item.points[0].y, x2: item.points[1].x, y2: item.points[1].y, class: 'measure-line' }));
      overlay.append(make('text', { x: (item.points[0].x + item.points[1].x) / 2, y: (item.points[0].y + item.points[1].y) / 2 - 12, class: 'marker-label' }, `${format(item.value)} ${item.unit}`));
    } else if (item.kind === 'angle') {
      overlay.append(make('polyline', {points:item.points.map(p=>`${p.x},${p.y}`).join(' '),class:'measure-line',fill:'none'}));
      overlay.append(make('text', {x:item.points[1].x+imageWidth*.02,y:item.points[1].y-imageWidth*.02,class:'marker-label'},`${format(item.value)}°`));
    } else {
      overlay.append(make('polygon', { points: item.points.map(point => `${point.x},${point.y}`).join(' '), class: 'measure-polygon' }));
      const center = item.points.reduce((sum, point) => ({ x: sum.x + point.x / item.points.length, y: sum.y + point.y / item.points.length }), { x: 0, y: 0 });
      overlay.append(make('text', { x: center.x, y: center.y, class: 'marker-label' }, `${format(item.value)} ${item.unit}`));
    }
  }
  if (mode === 'length' && points.length) {
    overlay.append(make('circle', { cx: points[0].x, cy: points[0].y, r: Math.max(5, imageWidth * 0.006), class: 'measure-point' }));
    if (points[1]) overlay.append(make('line', { x1: points[0].x, y1: points[0].y, x2: points[1].x, y2: points[1].y, class: 'measure-line measure-line-active' }));
  } else if ((mode === 'area' || mode === 'angle' || mode === 'rectangle-scale' || mode === 'review-outline') && points.length) {
    overlay.append(make(mode==='area' || mode==='review-outline' ? 'polygon' : 'polyline', { points: points.map(point => `${point.x},${point.y}`).join(' '), class: mode === 'rectangle-scale' ? 'scale-line' : 'measure-polygon measure-polygon-active', ...(mode === 'rectangle-scale' ? { fill: 'none' } : {}) }));
  }
  points.forEach((point, index) => {
    const radius = Math.max(5, imageWidth * .006);
    if (mode === 'review-outline' && index !== outlineVertex) {
      overlay.append(make('circle', { cx: point.x, cy: point.y, r: radius*.55, class: 'measure-point' }));
      return;
    }
    const nextEndpoint = mode === 'scale' && points.length === 1;
    const alignLeft = point.x > imageWidth / 2;
    if (nextEndpoint) overlay.append(make('circle', {cx:point.x,cy:point.y,r:radius*2.2,class:'endpoint-ring'}));
    overlay.append(make('circle', {cx:point.x,cy:point.y,r:radius,class:'measure-point'}),
      make('text', {x:point.x+(alignLeft ? -1 : 1)*radius*1.6,
        y:point.y < imageHeight*.12 ? point.y+radius*3 : point.y-radius*1.6,
        'text-anchor':alignLeft ? 'end' : 'start',class:'marker-label'},
      nextEndpoint ? '1 · Mark the other endpoint' : String(index+1)));
  });
  updateControls();
  renderNotebook();
}

function pickPoint(event) {
  if (!mode) return;
  const transform = overlay.getScreenCTM();
  if (!transform) return;
  const pointInImage = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
  if (!Number.isFinite(pointInImage.x) || !Number.isFinite(pointInImage.y) ||
      pointInImage.x < 0 || pointInImage.y < 0 || pointInImage.x > imageWidth || pointInImage.y > imageHeight) return;
  const point = { x: pointInImage.x, y: pointInImage.y };
  addPoint(point);
}


function addPoint(point) {
  if (!mode || mode === 'outline-candidates' || mode === 'review-width') return;
  if (mode === 'review-outline') {
    if (!movingOutlineVertex) return;
    const revised = points.map((mark, index) => index === outlineVertex ? point : mark);
    try {
      polygonPixelArea(revised);
      points = revised;
      movingOutlineVertex = false;
      setStatus('Point updated. Review the outline or measure its area.');
      renderMeasurements();
    } catch (error) { setStatus(error.message, 'error'); }
    return;
  }
  if (mode === 'suggest-outline') {
    try { reviewOutline(suggestImageOutline(image, point)); }
    catch (error) { setStatus(error.message, 'error'); }
    return;
  }
  if (mode === 'suggest-width') {
    try {
      points=suggestImageSpan(image,point);
      mode='review-width';
      $('#accept-width').disabled=false;
      $('#span-left').value=String(points[0].x);
      $('#span-right').value=String(points[1].x);
      setStatus('Check the proposed edges against your subject. You can correct either position.');
      renderMeasurements();
    } catch(error) {setStatus(error.message,'error');}
    return;
  }
  if(points.length>=200){setStatus('Use at most 200 boundary points.','error');return;}
  points.push(point);
  try {
    if (calibration?.kind === 'rectangle' && ['length','area','angle'].includes(mode)) rectifyPhotoPoints([point], calibration);
    if (mode === 'rectangle-scale') {
      if (points.length === 4) {
        calibration = createRectangleReference(points, referenceWidth.value, referenceHeight.value, referenceUnit.value);
        points = [];
        mode = null;
        setStatus('Rectangle set. Measure points inside it on the same surface.', 'success');
      } else {
        setStatus('Mark the ' + rectangleCorners[points.length] + ' corner.');
      }
    } else if(mode==='scale' && points.length===2) {
      const pixels=pixelDistance(...points), length=Number(referenceLength.value);
      if(pixels<20)throw new Error('Mark a reference at least 20 image pixels long.');
      calibration={points:[...points],pixels,length,unit:referenceUnit.value,metresPerPixel:scaleFromReference(pixels,length,referenceUnit.value)};
      points=[];mode=null;setStatus('Scale set. Keep measured points on the same plane as this reference.','success');
    } else if(mode==='length' && points.length===2) {
      savePhotoLength(points);
    } else if(mode==='angle' && points.length===3) {
      const value=angleAt(...measurementPoints());saveMeasurement({kind:'angle',points:[...points],value,unit:'°',canonicalValue:value,canonicalUnit:'deg'});
    } else setStatus(mode==='area'?points.length+' boundary points. Trace in order, then finish the area.':mode==='angle'?(points.length===1?'Mark the corner (the vertex).':'Mark the end of the second arm.'):'Mark the second endpoint.');
  }catch(error){points.pop();setStatus(error.message,'error');}
  renderMeasurements();
}
function format(value,maximumFractionDigits=4){return new Intl.NumberFormat(locale,{maximumFractionDigits,maximumSignificantDigits:7}).format(value);}
function rectangleDimensions(reference) {
  return format(reference.width) + ' × ' + format(reference.height) + ' ' + reference.unit;
}
function describeReference(reference) {
  return reference.kind === 'rectangle' ? 'Reference rectangle: ' + rectangleDimensions(reference) :
    'Reference: ' + format(reference.length) + ' ' + reference.unit + ' · ' + format(reference.pixels) + ' px';
}
function measurementPoints(marks = points) {
  return calibration?.kind === 'rectangle' ? rectifyPhotoPoints(marks, calibration) : marks;
}
function savePhotoLength(marks) {
  const pixels = pixelDistance(...marks);
  if (!pixels) throw new Error('Choose two distinct endpoints.');
  const measured = calibration ? scaledDistance(...measurementPoints(marks), measurementScale(), calibration.unit) : null;
  saveMeasurement({
    kind: measured ? 'length' : 'pixel-length',
    points: [...marks], pixels, value: measured?.value ?? pixels, unit: measured?.unit ?? 'px',
    canonicalValue: measured?.metres ?? null, canonicalUnit: measured ? 'm' : null,
  });
}
function measurementScale() {
  return calibration.kind === 'rectangle' ? 1 : calibration.metresPerPixel;
}
function finishArea() {
  if ((mode !== 'area' && mode !== 'review-outline') || points.length < 3 || movingOutlineVertex) return;
  try {
    const measured = calibration ? scaledArea(measurementPoints(), measurementScale(), calibration.unit) : null;
    const assisted = mode === 'review-outline';
    const outlineMethod = 'Area of a reviewed outline suggested by local colour selection.';
    const lineMethod = calibration && calibration.kind !== 'rectangle' ? ' The area uses the known reference scale.' : '';
    saveMeasurement({
      kind: measured ? 'area' : 'pixel-area',
      points: [...points], value: measured?.value ?? polygonPixelArea(points), unit: measured?.unit ?? 'px²',
      canonicalValue: measured?.squareMetres ?? null, canonicalUnit: measured ? 'm2' : null,
      method: assisted ? outlineMethod + lineMethod : undefined,
    });
  } catch (error) { setStatus(error.message, 'error'); }
}
function saveMeasurement(item) {
  if(history.length>=40)throw new Error('This photo has 40 readings. Remove a reading before adding another.');
  item.id=crypto.randomUUID();
  item.reference = calibration && (item.kind !== 'angle' || calibration.kind === 'rectangle') ? structuredClone(calibration) : null;
  item.at = new Date().toISOString();
  if (item.reference?.kind === 'rectangle') {
    const referenceMethod = 'Perspective-corrected estimate on the same plane, using a measured four-corner reference rectangle.';
    item.method = item.method ? item.method + ' ' + referenceMethod : referenceMethod;
  }
  history.push(item);selectedMeasurement=item.id;points=[];mode=null;renderMeasurements();showMeasurement(item);
  setStatus(item.canonicalUnit ? 'Reading saved. Keep measuring or continue in a calculator.' : 'Image reading saved. Set a reference to measure in physical units.', 'success');
}
function showMeasurement(item){
  output.hidden=false;outputValue.textContent=format(item.value)+' '+item.unit;
  if (item.reference?.kind === 'rectangle') {
    outputNote.textContent = 'Perspective-corrected estimate · ' + describeReference(item.reference) + '.';
  } else outputNote.textContent=item.canonicalValue == null?'Pixels only. Set a known reference for physical dimensions.':item.kind==='angle'?'Angle in the image plane. Perspective can change the apparent angle.': 'Image estimate · recorded reference '+format(item.reference.length)+' '+item.reference.unit+' across '+format(item.reference.pixels)+' px. This reading keeps its original scale.';
  renderHandoffs(item);
}
function renderNotebook(){
  const list=$('#measurement-notebook');list.replaceChildren();$('#notebook-count').textContent=String(history.length);
  if(!history.length){const p=document.createElement('p');p.className='notebook-empty';p.textContent='Your lengths, areas and angles stay together here for this photo.';list.append(p);return;}
  history.forEach((item,index)=>{
    const row=document.createElement('div');row.className='notebook-row';
    const select=document.createElement('button');select.type='button';select.className='notebook-reading';select.setAttribute('aria-pressed',String(selectedMeasurement===item.id));
    const title=document.createElement('strong');title.textContent=(index+1)+'. '+format(item.value)+' '+item.unit;
    const note=document.createElement('span');note.textContent=item.reference?.kind === 'rectangle' ? describeReference(item.reference) : item.kind==='angle'?'Image-plane angle':item.reference?'Reference '+format(item.reference.length)+' '+item.reference.unit:'Pixels · no scale';
    select.append(title,note);select.addEventListener('click',()=>{selectedMeasurement=item.id;photoEdits[editIndex].selectedMeasurement=item.id;showMeasurement(item);renderNotebook();});
    const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.className='notebook-remove';remove.setAttribute('aria-label','Remove reading '+(index+1));
    remove.addEventListener('click',()=>{history=history.filter(r=>r.id!==item.id);if(selectedMeasurement===item.id){const next=history.at(-1);selectedMeasurement=next?.id;if(next)showMeasurement(next);else{output.hidden=true;handoffList.hidden=true;}}renderMeasurements();});
    row.append(select,remove);list.append(row);
  });
}
function renderHandoffs(item, target = handoffList) {
  target.replaceChildren();
  const candidates = measurementTargets(item, listPublicCalculators());
  const conversion = measurementConversion(item);
  target.hidden = !candidates.length && !conversion;
  if (target.hidden) return;

  const heading = document.createElement('h3');
  heading.textContent = 'Continue with this measurement';
  const help = document.createElement('p');
  help.textContent = 'Choose the input that matches what you measured. You can edit the value in the calculator.';
  const feedback = document.createElement('p');
  feedback.setAttribute('role', 'status');
  target.append(heading, help);

  if (candidates.length) {
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Find a calculator or an input';
    search.setAttribute('aria-label', 'Search measurement destinations');
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Choose a compatible calculator and input');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'measure-button measure-button-secondary';
    button.textContent = 'Continue with this value';

    const tools = new Map();
    for (const { definition, field } of candidates) {
      if (!tools.has(definition.id)) tools.set(definition.id, { ...definition, keywords: [...(definition.keywords ?? [])] });
      tools.get(definition.id).keywords.push(field.label);
    }
    let searchData;
    const populate = () => {
      const query = search.value.trim();
      feedback.textContent = '';
      let matches = candidates;
      if (query) {
        searchData ??= makeSearchIndex([...tools.values()]);
        const ranks = new Map(searchIndex(searchData, query, tools.size).map((tool, i) => [tool.id,i]));
        matches = candidates.filter(({ definition }) => ranks.has(definition.id)).sort((a,b) =>
          ranks.get(a.definition.id) - ranks.get(b.definition.id) ||
          Number(matchesSearchText(b.field.label, query)) - Number(matchesSearchText(a.field.label, query)));
      }
      select.replaceChildren(...matches.map(({definition,field}) =>
        new Option(definition.title + ' — ' + field.label, definition.id + '/' + field.id)));
      button.disabled = !matches.length;
      help.textContent = matches.length ? 'Choose the input that matches what you measured. You can edit the value in the calculator.' :
        'No compatible inputs match that search. Try a tool name or a different task.';
    };
    populate();
    search.addEventListener('input', populate);
    button.addEventListener('click', () => {
      const candidate = candidates.find(({definition,field}) => definition.id + '/' + field.id === select.value);
      if (candidate) carryToCalculator(candidate.definition, candidate.field, item, feedback);
    });
    search.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing && select.options.length === 1) {
        event.preventDefault();
        button.click();
      }
    });
    target.append(search, select, button);
  }
  if (conversion) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'measure-button measure-button-secondary';
    button.textContent = 'Convert measurement units';
    button.addEventListener('click', () => {
      if (!activeMeasurement(item)) return;
      const payload = measurementConversion(item);
      if (payload) storeMeasurementTransfer('auracalc.convert-output.v1', payload, '/converters/', feedback);
    });
    target.append(button);
  }
  target.append(feedback);
}

function measurementConversion(item) {
  return outputConversionPayload({value: item.canonicalValue, unit: item.canonicalUnit},
    item.source ?? (item.kind === 'speed' ? 'Device speedometer' : 'Visual Measurement Lab'), 'Measurement');
}

function activeMeasurement(item) {
  if (item.kind !== 'speed' || (item === speedItem && Date.now() - Date.parse(item.measuredAt) < maxFixAgeMs)) return true;
  clearReading('Reading expired. Wait for another fix before continuing.');
  return false;
}

function storeMeasurementTransfer(key, payload, route, feedback) {
  try {
    sessionStorage.setItem(key, JSON.stringify(payload));
    location.href = route;
  } catch {
    feedback.textContent = 'This browser could not prepare the handoff. Your measurement is still shown.';
  }
}

function carryToCalculator(definition, field, item, feedback) {
  if (!activeMeasurement(item)) return;
  const value = measurementInputValue(item, field);
  if (value === null) {
    feedback.textContent = 'This reading falls outside the selected input’s supported range. Choose another input.';
    return;
  }
  storeMeasurementTransfer('auracalc.visual-measurement.v1', {
    calculatorId: definition.id,
    inputId: field.id,
    value,
    unit: field.canonicalUnit,
    source: item.source ?? (item.kind === 'speed' ? 'Device speedometer' : 'Visual Measurement Lab'),
    method: item.method ?? (item.kind === 'angle' ? 'Image-plane angle through three selected points. Perspective affects the apparent angle.' : 'Known reference length and selected image points. Planar estimate.'),
    measuredAt: item.measuredAt ?? item.at,
  }, '/calculators/' + encodeURIComponent(definition.id) + '/', feedback);
}

async function requestPhotoCamera(facing = 'environment', previous = null, notice = '') {
  stopCamera();
  const generation = cameraGeneration;
  requestingCamera = true;
  startCameraButton.textContent = 'Cancel camera request';
  setStatus(previous ? 'Switching cameras…' : 'Waiting for camera permission.');
  let acquired;
  try {
    const facingMode = previous || notice ? { exact: facing } : { ideal: facing };
    acquired = await navigator.mediaDevices.getUserMedia({ video: { facingMode }, audio: false });
    if (generation !== cameraGeneration) {
      acquired.getTracks().forEach(track => track.stop());
      return;
    }
    stream = acquired;
    const track = stream.getVideoTracks()[0];
    track.addEventListener('ended', () => {
      if (generation === cameraGeneration) closePhotoCamera('Camera disconnected. Open it again or choose a photo.');
    }, { once: true });
    const reportedFacing = track.getSettings().facingMode;
    cameraFacing = ['user', 'environment'].includes(reportedFacing) ? reportedFacing : previous ? facing : null;
    video.srcObject = stream;
    video.hidden = false;
    await video.play();
    if (generation !== cameraGeneration) return;
    requestingCamera = false;
    startCameraButton.textContent = 'Close camera';
    switchCameraButton.hidden = !cameraFacing || Boolean(notice);
    switchCameraButton.textContent = cameraFacing === 'user' ? 'Switch to rear camera' : 'Switch to front camera';
    captureFrameButton.hidden = false;
    const captureHint = imageWidth ? 'Capturing a frame replaces your current photo and measurements.' : 'Capture a frame to start measuring.';
    setStatus(`${notice || 'Camera ready.'} ${captureHint}`);
  } catch (error) {
    if (generation !== cameraGeneration) return;
    if (!acquired && previous && ['NotFoundError', 'OverconstrainedError', 'NotReadableError'].includes(error.name)) {
      await requestPhotoCamera(previous, null, 'The other camera is unavailable. The previous camera has reopened.');
      return;
    }
    stopCamera();
    setStatus(error.name === 'NotAllowedError' ? 'Camera permission was denied. Choose a photo instead or allow camera access in your browser.' : 'The camera could not start on this device. Choose a photo instead.', 'error');
  }
}

startCameraButton.addEventListener('click', () => {
  if (requestingCamera || stream) {
    closePhotoCamera('Camera closed. Open it again or choose a photo.');
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus('Camera access is unavailable here. Open the site on HTTPS or localhost, or choose a photo instead.', 'error');
    return;
  }
  void requestPhotoCamera();
});

switchCameraButton.addEventListener('click', () => {
  if (cameraFacing && stream && !requestingCamera) {
    void requestPhotoCamera(cameraFacing === 'environment' ? 'user' : 'environment', cameraFacing);
  }
});

captureFrameButton.addEventListener('click', () => {
  if (!video.videoWidth || !video.videoHeight) return;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d', { alpha: false }).drawImage(video, 0, 0, canvas.width, canvas.height);
  const captured = canvas.toDataURL('image/jpeg', 0.92);
  stopCamera();
  setImageSource(captured, canvas.width, canvas.height);
});

imageInput.addEventListener('change', () => {
  const file = imageInput.files?.[0];
  if (!file || !file.type.startsWith('image/')) return;
  if(file.size>20*1024*1024){setStatus('Choose an image smaller than 20 MB.','error');return;}
  stopCamera();
  const selectedUrl = URL.createObjectURL(file);
  pendingPhotoUrl = selectedUrl;
  const probe = new Image();
  function rejectPhoto(message) {
    if (pendingPhotoUrl !== selectedUrl) return;
    discardPendingPhoto();
    imageInput.value = '';
    setStatus(message, 'error');
  }
  probe.onload = () => {
    if (pendingPhotoUrl !== selectedUrl) return;
    if (probe.naturalWidth * probe.naturalHeight > 40_000_000) {
      rejectPhoto('Choose a photo with fewer than 40 million pixels.');
      return;
    }
    pendingPhotoUrl = null;
    setImageSource(selectedUrl, probe.naturalWidth, probe.naturalHeight);
  };
  probe.onerror = () => rejectPhoto('This image could not be opened. Try a different photo format.');
  probe.src = selectedUrl;
});

$('#set-scale').addEventListener('click', () => {
  const length = Number(referenceLength.value);
  if (!Number.isFinite(length) || length <= 0) {
    setStatus('Enter the real-world length of the reference before marking its endpoints.', 'error');
    referenceLength.focus();
    return;
  }
  mode = 'scale';
  points = [];
  renderMeasurements();
  setStatus('Tap the two ends of a known length that lies on the same surface as the object you want to measure.');
});

$('#set-rectangle-scale').addEventListener('click', () => {
  const invalid = [referenceWidth, referenceHeight].find(field => !Number.isFinite(field.valueAsNumber) || field.valueAsNumber <= 0);
  if (invalid) {
    setStatus('Enter the measured width and height of the reference rectangle.', 'error');
    invalid.focus();
    return;
  }
  mode = 'rectangle-scale';
  points = [];
  renderMeasurements();
  setStatus('Mark the top-left corner first, then move clockwise. The first two corners define the width.');
});

$('#measure-length').addEventListener('click', () => {
  mode = 'length';
  points = [];
  renderMeasurements();
  setStatus(calibration?.kind === 'rectangle' ? 'Tap two endpoints inside the calibration rectangle.' : calibration ? 'Tap two endpoints on the same plane as your reference.' : 'No scale is set. You can measure pixels only, or set a known reference length first.');
});

$('#measure-area').addEventListener('click', () => {
  mode = 'area';
  points = [];
  renderMeasurements();
  setStatus(calibration ? 'Tap around the boundary in order, then finish the area.' : 'Tap around the boundary to measure square pixels. Set a reference for physical area.');
});

function startMarkedOutline(message = 'Select a point inside a single-colour subject with a contrasting background.') {
  points = [];
  outlineCandidates = [];
  mode = 'suggest-outline';
  renderMeasurements();
  setStatus(message);
}

$('#suggest-outline').addEventListener('click', () => {
  try {
    const candidates = findImageOutlines(image);
    if (candidates.length) {
      outlineCandidates = candidates;
      points = [];
      mode = 'outline-candidates';
      renderMeasurements();
      setStatus('Choose a numbered outline and review it before measuring.');
      return;
    }
  } catch {
    // The marked-point and manual tools remain available if scanning fails.
  }
  startMarkedOutline('No clear outlines found. Mark a point inside a distinct subject or trace its edge.');
});

$('#mark-outline-subject').addEventListener('click', () => {
  startMarkedOutline();
  overlay.focus({ preventScroll: true });
});
$('#outline-vertex').addEventListener('change', event => {
  outlineVertex = Number(event.target.value);
  movingOutlineVertex = false;
  renderMeasurements();
});
$('#move-outline-vertex').addEventListener('click', () => {
  movingOutlineVertex = !movingOutlineVertex;
  renderMeasurements();
  setStatus(movingOutlineVertex ? 'Choose a new position for point ' + (outlineVertex+1) + '.' : 'Point move cancelled. The outline is unchanged.');
});
$('#accept-outline').addEventListener('click', finishArea);

$('#suggest-width').addEventListener('click',()=>{
  points=[];mode='suggest-width';renderMeasurements();
  setStatus('Select a point inside a single-colour subject with a contrasting background. You will review its horizontal span.');
});
function proposedSpan() {
  const left=$('#span-left').valueAsNumber,right=$('#span-right').valueAsNumber;
  if(!Number.isFinite(left)||!Number.isFinite(right)||left<0||left>=right||right>imageWidth) return null;
  return [{x:left,y:points[0].y},{x:right,y:points[0].y}];
}
for(const id of ['span-left','span-right']) $('#'+id).addEventListener('input',()=>{
  if(mode!=='review-width')return;
  const span=proposedSpan();$('#accept-width').disabled=!span;
  if(span){points=span;renderMeasurements();}
});
$('#accept-width').addEventListener('click',()=>{
  if(mode!=='review-width')return;
  const span=proposedSpan();
  if(!span)return;
  try { savePhotoLength(span); }
  catch(error) { setStatus(error.message, 'error'); }
});
$('#finish-area').addEventListener('click', finishArea);
$('#measure-angle').addEventListener('click',()=>{mode='angle';points=[];renderMeasurements();setStatus(calibration?.kind === 'rectangle' ? 'Inside the rectangle, mark the first arm, corner, then second arm.' : 'Mark three points: first arm, corner, then second arm. This measures the angle in the image plane.');});
$('#cancel-points').addEventListener('click',()=>{mode=null;points=[];renderMeasurements();setStatus('Selection cancelled. Your saved readings are unchanged.');});
for (const [control, affects] of [[referenceLength, 'line'], [referenceWidth, 'rectangle'], [referenceHeight, 'rectangle'], [referenceUnit, 'both']]) {
  control.addEventListener('input', () => {
    const applies = kind => affects === 'both' || affects === kind;
    const calibrated = calibration && applies(calibration.kind ?? 'line');
    const marking = (mode === 'scale' && applies('line')) || (mode === 'rectangle-scale' && applies('rectangle'));
    if (!calibrated && !marking) return;
    if (calibrated) calibration = null;
    points = [];
    mode = null;
    renderMeasurements();
    setStatus('Reference changed. Mark it again. Saved readings keep their original reference.');
  });
}
$('#load-demo').addEventListener('click',()=>{
  stopCamera();imageInput.value='';
  referenceLength.value='100';referenceUnit.value='cm';setImageSource('/measure/demo.svg',1000,700);
  calibration={points:[{x:250,y:590},{x:750,y:590}],pixels:500,length:100,unit:'cm',metresPerPixel:.002};renderMeasurements();
  setStatus('Practice board: scale is set to 100 cm across the ruler. The tabletop is 100 × 60 cm. Try a length, area (0.6 m²), or a corner (90°).','success');
});
$('#export-measurements').addEventListener('click',()=>{
  const lines=['AuraCalc · Photo measurement report',new Date().toISOString(),`Image: ${imageWidth} × ${imageHeight} pixels`,'Estimates from user-marked points. Perspective, reference placement and image resolution affect accuracy.'];
  const printPoints = marks => marks.map(p => '(' + p.x + ', ' + p.y + ')').join(' → ');
  history.forEach((item, i) => {
    lines.push('', 'Reading ' + (i + 1) + ' · ' + item.kind, 'Answer: ' + item.value + ' ' + item.unit,
      'Image points: ' + printPoints(item.points));
    if (item.reference?.kind === 'rectangle') {
      const { width, height, unit, points: corners } = item.reference;
      lines.push('Reference rectangle: ' + width + ' × ' + height + ' ' + unit, 'Reference corners: ' + printPoints(corners));
    } else if (item.reference) {
      const { length, unit, pixels, metresPerPixel } = item.reference;
      lines.push('Reference: ' + length + ' ' + unit + ' across ' + pixels + ' pixels · scale ' + metresPerPixel + ' m/px');
    } else lines.push('No physical scale used.');
    const method = item.method ?? (item.kind === 'area' ? 'Simple polygon area × scale².' :
      item.kind === 'pixel-area' ? 'Area of the marked image polygon in square pixels.' :
      item.kind === 'angle' ? 'Angle between vectors at the middle point (image plane).' :
      'Endpoint pixel distance × reference scale (if set).');
    lines.push('Method: ' + method, 'Recorded: ' + item.at);
  });
  const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='auracalc-photo-measurements.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('#undo-point').addEventListener('click', () => restorePhotoEdit(-1));
$('#redo-point').addEventListener('click', () => restorePhotoEdit(1));
$('#clear-marks').addEventListener('click', () => {
  points = [];
  history = [];
  calibration = null;
  mode = null;
  output.hidden = true;
  handoffList.hidden = true;
  renderMeasurements();
  setStatus('Marks and scale cleared.');
});
overlay.addEventListener('click', event => {
  if (mode !== 'outline-candidates') {
    pickPoint(event);
    return;
  }
  const index = event.target.closest('[data-outline-choice]')?.dataset.outlineChoice;
  const candidate = outlineCandidates[index];
  if (candidate) reviewOutline(candidate.points);
});

$('#place-coordinate').addEventListener('click', () => {
  const xPercent = Number(coordinates.x.value);
  const yPercent = Number(coordinates.y.value);
  if (!coordinates.x.value.trim() || !coordinates.y.value.trim() || !Number.isFinite(xPercent) || !Number.isFinite(yPercent) || xPercent < 0 || xPercent > 100 || yPercent < 0 || yPercent > 100) {
    setStatus('Enter X and Y positions between 0 and 100 percent.', 'error');
    return;
  }
  const point = { x: imageWidth * xPercent / 100, y: imageHeight * yPercent / 100 };
  addPoint(point);
  renderMeasurements();
});

$('#localeSelect').addEventListener('change', event => { locale = event.target.value; renderMeasurements(); const item=history.find(r=>r.id===selectedMeasurement);if(item)showMeasurement(item);showSpeed(); });
const zoomControl = $('#measure-zoom');
function setPhotoZoom(value) {
  zoomControl.value = String(value);
  const zoom = zoomControl.valueAsNumber;
  layer.style.width = zoom * 100 + '%';
  $('#measure-zoom-value').value = format(zoom, 2) + '×';
}

zoomControl.addEventListener('input', () => setPhotoZoom(zoomControl.valueAsNumber));

let pinch = null;
let suppressPinchClick = false;
function touchPair(touches) {
  const [a, b] = touches;
  return {x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2,
    distance:Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY)};
}

stage.addEventListener('touchstart', event => {
  if (event.touches.length === 1) suppressPinchClick = false;
  if (event.touches.length !== 2 || !imageWidth) { pinch = null; return; }
  const pair = touchPair(event.touches);
  const box = layer.getBoundingClientRect();
  if (!pair.distance || !box.width || !box.height) return;
  pinch = {zoom:zoomControl.valueAsNumber, distance:pair.distance,
    x:(pair.x-box.left)/box.width, y:(pair.y-box.top)/box.height};
  suppressPinchClick = true;
  event.preventDefault();
}, {passive:false});

stage.addEventListener('touchmove', event => {
  if (!pinch || event.touches.length !== 2) return;
  event.preventDefault();
  const pair = touchPair(event.touches);
  setPhotoZoom(pinch.zoom * pair.distance / pinch.distance);
  const box = layer.getBoundingClientRect();
  stage.scrollLeft += box.left + pinch.x*box.width - pair.x;
  stage.scrollTop += box.top + pinch.y*box.height - pair.y;
}, {passive:false});

for (const type of ['touchend','touchcancel']) {
  stage.addEventListener(type, () => { pinch = null; }, {passive:true});
}
// Some mobile browsers emit a compatibility click when the last finger lifts.
stage.addEventListener('click', event => {
  if (suppressPinchClick && event.detail > 0) {
    event.stopPropagation();
    suppressPinchClick = false;
  }
}, true);
$('#reset-measurement').addEventListener('click', () => {
  resetPhotoEdits();
  cancelVisionAnalysis();
  stopCamera();
  imageInput.value = '';
  releasePhoto();
  image.removeAttribute('src');
  image.hidden = true;
  stage.hidden = true;
  layer.style.width = '100%';
  $('#measure-zoom').value = '1';
  $('#measure-zoom-value').value = '1×';
  $('#measure-empty').hidden = false;
  imageWidth = 0;
  imageHeight = 0;
  points = [];
  history = [];
  calibration = null;
  mode = null;
  output.hidden = true;
  handoffList.hidden = true;
  $('#vision-answer').hidden = true;
  $('#vision-status').textContent = visionMessage();
  renderMeasurements();
  setStatus('Choose a photo or camera frame to begin.');
});

$('#vision-analyze').addEventListener('click', async () => {
  if (!imageWidth || image.hidden || visionRequest) return;
  if (visionConfig !== 'ready') { $('#vision-status').textContent = visionMessage(); return; }
  const question = $('#vision-question').value.trim() || 'Identify the main object and explain how I can measure it.';
  const controller = new AbortController(); visionRequest = controller;
  let timedOut = false;
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 50000);
  const button = $('#vision-analyze'); button.disabled = true; $('#vision-answer').hidden = true;
  $('#vision-status').textContent = 'Sending the selected image and your question for analysis…';
  try {
    if (typeof image.decode === 'function') await image.decode();
    else if (!image.complete || !image.naturalWidth) await new Promise((resolve, reject) => { image.addEventListener('load', resolve, { once: true }); image.addEventListener('error', reject, { once: true }); });
    if (controller.signal.aborted) return;
    const resized = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    resized.width = Math.max(1, Math.round(image.naturalWidth * scale)); resized.height = Math.max(1, Math.round(image.naturalHeight * scale));
    resized.getContext('2d').drawImage(image, 0, 0, resized.width, resized.height);
    const response = await fetch('/api/vision/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: resized.toDataURL('image/jpeg', .82), question }), signal: controller.signal });
    const result = await response.json().catch(() => ({}));
    if (controller.signal.aborted) return;
    if (!response.ok || !result.answer) throw new Error(result.error || 'AI analysis is not configured on this server.');
    $('#vision-answer').textContent = result.answer;
    $('#vision-answer').hidden = false;
    $('#vision-status').textContent = 'AI guidance is ready. Confirm the object and set a reference before measuring.';
  } catch (error) {
    if (visionRequest === controller && !controller.signal.aborted) {
      $('#vision-status').textContent = error.message || 'Unable to analyze this image.';
    }
  } finally {
    clearTimeout(timeout);
    if (visionRequest === controller) {
      if (timedOut) $('#vision-status').textContent = 'AI guidance timed out. Try again or continue measuring locally.';
      visionRequest = null;
      updateVisionButton();
    }
  }
});

const arReadings=[];
function showARReading(reading){
  const {metres,kind,measuredAt}=reading;
  $('#ar-result-note').textContent=kind==='marker'?'Saved camera-to-marker centre range. Accuracy depends on tracking and the physical image width.':'Saved distance between two surface points. Tracking can drift.';
  $('#ar-result').hidden = false;
  $('#ar-value').textContent = `About ${format(metres)} m`;
  renderHandoffs({kind:'ar-length', canonicalValue:metres, canonicalUnit:'m', measuredAt,
    source:kind==='marker'?'AR image range':'AR surface measurement',
    method:kind==='marker'?'Distance from the camera to a tracked image centre using the measured print width.':'Distance between two WebXR tracked surface points; subject to tracking drift.'
  }, $('#ar-handoffs'));
}
const ar = setupAR({ onResult: (metres,kind='surface') => {
  const reading={metres,kind,measuredAt:new Date().toISOString()};
  arReadings.push(reading);if(arReadings.length>20)arReadings.shift();showARReading(reading);
  $('#ar-notebook').replaceChildren(...arReadings.map((entry,i)=>{const {metres:n,kind}=entry;const b=document.createElement('button');b.type='button';b.className='measure-button measure-button-secondary';b.textContent=`${i+1} · ${format(n)} m · ${kind==='marker'?'Image range':'Surface distance'}`;b.addEventListener('click',()=>showARReading(entry));return b;}));
} });
for (const button of document.querySelectorAll('[data-measure-mode]')) button.addEventListener('click', () => {
  const selected = button.dataset.measureMode;
  for (const choice of document.querySelectorAll('[data-measure-mode]')) { const active = choice === button; choice.classList.toggle('active', active); choice.setAttribute('aria-pressed', String(active)); }
  for (const panel of document.querySelectorAll('[data-measure-panel]')) panel.hidden = panel.dataset.measurePanel !== selected;
  if (selected !== 'photo') { stopCamera(); cancelVisionAnalysis(); if (!imageWidth) { stage.hidden = true; $('#measure-empty').hidden = false; } $('#vision-status').textContent = visionMessage(); }
  if (selected !== 'ar') ar.stop();
  if (selected !== 'speed') { stopSpeed(); speedStatus.textContent = 'Stopped. Start again when you need a reading.'; }
});

$('#ar-photo-fallback').addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const photoTab = $('[data-measure-mode="photo"]');
  photoTab.click();
  photoTab.focus();
});

let speedWatch = null;
let speedGeneration = 0;
let speedItem = null;
let speedExpiry = null;
let trip = createTripSummary();
const speedStatus = $('#speed-status');
const speedHandoffs = $('#speed-handoffs');
const speedLog = [];
let logOrigin = null;
const captureLog = $('#speed-log-enable');
const exportLog = $('#speed-log-export');
captureLog.addEventListener('change', () => {
  if (captureLog.checked) {
    speedLog.length = 0;
    logOrigin = Date.now();
    exportLog.disabled = true;
  }
});
function logObservation(position, reading, arrival) {
  if (!captureLog.checked || speedLog.length >= 600) return;
  const row = [position.timestamp - logOrigin, Date.now() - logOrigin,
    position.coords.accuracy, position.coords.speed, reading.speed, reading.state, null];
  speedLog.push(row);
  requestAnimationFrame(() => { row[6] = Number((performance.now() - arrival).toFixed(2)); });
  if (speedLog.length === 600) captureLog.checked = false;
  exportLog.disabled = false;
}
exportLog.addEventListener('click', () => {
  const header = 'fix_ms,callback_ms,position_accuracy_m,provider_mps,display_mps,state,callback_to_frame_ms';
  const csv = [header,...speedLog.map(row => row.join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  const link = document.createElement('a');
  link.href = url; link.download = 'auracalc-speed-observations.csv'; link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
});
const speedMessages = {
  acquiring: 'Waiting for movement distinguishable from location drift.',
  'low-quality': 'Location accuracy is too low. Waiting for a clearer reading.',
  outlier: 'Inconsistent location reading. Reacquiring.',
  'checking-stop': 'Checking for a stop…',
  stationary: 'Stationary according to recent location readings.',
  device: 'Device-reported ground speed',
  positions: 'Average ground speed estimated between location fixes',
};

function showSpeed() {
  const unit = $('#speed-unit').value;
  const stats = trip.read();
  const formatSpeed = speed => speed === null ? '—' : format(convertValue(speed, 'm/s', unit), 2) + ' ' + unit;
  $('#trip-max').textContent = formatSpeed(stats.peak);
  $('#trip-average').textContent = formatSpeed(stats.average);
  $('#trip-time').textContent = format(stats.seconds, 1) + ' s';
  const distanceUnit = unit === 'mph' ? 'mi' : unit === 'km/h' ? 'km' : 'm';
  $('#trip-distance').textContent = stats.metres === null ? '—' : format(convertValue(stats.metres, 'm', distanceUnit), 4) + ' ' + distanceUnit;
  const value = speedItem ? convertValue(speedItem.canonicalValue, 'm/s', unit) : null;
  $('#speed-unit-label').textContent = unit;
  $('#speed-value').textContent = value === null ? '—' : format(value, 2);
  const limit = [10, 30, 60, 120, 240, 400].find(bound => bound >= (value ?? 0));
  $('#speed-scale').textContent = format(limit, 0);
  const needle = $('#speed-needle');
  needle.style.visibility = value === null ? 'hidden' : 'visible';
  needle.setAttribute('transform', 'rotate(' + (-90 + 180 * (value ?? 0) / limit) + ' 120 106)');
}

function clearReading(message) {
  clearTimeout(speedExpiry);
  speedItem = null;
  trip.pause();
  speedHandoffs.hidden = true;
  speedHandoffs.replaceChildren();
  showSpeed();
  speedStatus.textContent = message;
}

function stopSpeed(message = 'Stopped. Start again to request a fresh reading.') {
  speedGeneration++;
  if (speedWatch !== null) navigator.geolocation.clearWatch(speedWatch);
  speedWatch = null;
  clearReading(message);
  $('#speed-start').disabled = false;
  $('#speed-stop').disabled = true;
}

$('#speed-unit').addEventListener('change', showSpeed);
$('#speed-start').addEventListener('click', () => {
  if (!navigator.geolocation || !window.isSecureContext) {
    stopSpeed('Location access requires HTTPS or localhost and a supported browser.');
    return;
  }
  stopSpeed('Waiting for a fresh location reading…');
  $('#speed-start').disabled = true;
  $('#speed-stop').disabled = false;
  const generation = speedGeneration;
  let observe = createTravelEstimator();
  function interruptSignal(message) {
    observe = createTravelEstimator(Date.now());
    clearReading(message);
  }
  try {
    speedWatch = navigator.geolocation.watchPosition(position => {
      if (generation !== speedGeneration) return;
      const arrival = performance.now();
      const now = Date.now();
      const reading = observe(position, now);
      logObservation(position, reading, arrival);
      if (reading.state === 'ignored') return;
      clearTimeout(speedExpiry);
      if (reading.speed === null) {
        clearReading(speedMessages[reading.state]);
      } else {
        trip.observe(reading.speed, position.timestamp, reading.intervalStart);
        const needsControls = !speedItem;
        speedItem ??= { kind: 'speed', canonicalUnit: 'm/s' };
        Object.assign(speedItem, { canonicalValue: reading.speed, method: speedMessages[reading.state], measuredAt: new Date(position.timestamp).toISOString() });
        showSpeed();
        if (needsControls) renderHandoffs(speedItem, speedHandoffs);
        speedStatus.textContent = speedMessages[reading.state] + ' · ' + new Date(position.timestamp).toLocaleTimeString(locale) +
          ' · position accuracy approximately ' + format(position.coords.accuracy, 0) + ' m.';
      }
      speedExpiry = setTimeout(() => {
        if (generation === speedGeneration) interruptSignal('Reading expired. Waiting for a fresh location fix.');
      }, Math.max(0, maxFixAgeMs - (Date.now() - position.timestamp)));
    }, error => {
      if (generation !== speedGeneration) return;
      if (error.code === 1) stopSpeed('Location permission denied. Check the browser permission before restarting.');
      else interruptSignal('Location signal unavailable. Waiting for a fresh fix.');
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: maxFixAgeMs });
  } catch {
    stopSpeed('Location access could not start. Check your browser settings.');
  }
});
$('#speed-stop').addEventListener('click', () => stopSpeed());
$('#trip-reset').addEventListener('click', () => {
  stopSpeed('Trip reset. Start again to measure a new trip.');
  captureLog.checked = false; speedLog.length = 0; exportLog.disabled = true;
  trip = createTripSummary();
  showSpeed();
});
function pauseLiveMeasurements() {
  if (requestingCamera || stream) closePhotoCamera('Camera paused while the page was hidden. Open it again to resume.');
  if (speedWatch !== null) stopSpeed('Paused while the page was hidden. Start again to resume.');
  cancelVisionAnalysis();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseLiveMeasurements();
});

$('#check-capabilities').addEventListener('click', async () => {
  const camera = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
  const location = window.isSecureContext && !!navigator.geolocation;
  let ar = 'AR support unavailable';
  try { if (navigator.xr?.isSessionSupported) ar = await navigator.xr.isSessionSupported('immersive-ar') ? 'AR sessions supported by browser' : 'AR sessions not supported'; } catch { ar = 'AR support could not be checked'; }
  $('#capability-status').textContent = `${camera ? 'Camera API available' : 'Camera API unavailable'} · ${location ? 'Location API available' : 'Location API unavailable'} · ${ar}. Permissions and actual depth measurement support are separate.`;
});

window.addEventListener('pagehide', event => {
  pauseLiveMeasurements();
  if (!event.persisted) releasePhoto();
});

$('#measurement-overlay').addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    mode = null;
    points = [];
    renderMeasurements();
    setStatus('Point selection cancelled.');
  }
});

const params = new URLSearchParams(location.search);
const defaultMode = document.body.dataset.measureDefault || 'photo';
const initialMode = measurementMode(location.search, defaultMode);
if (initialMode !== 'photo' || initialMode !== defaultMode) document.querySelector(`[data-measure-mode="${initialMode}"]`)?.click();
if (['en-US','en-GB','de-DE','fr-FR','hi-IN'].includes(params.get('locale'))) {
  locale = params.get('locale');
  $('#localeSelect').value = locale;
}
setStatus('Choose a photo or camera frame to begin.');
renderMeasurements();
