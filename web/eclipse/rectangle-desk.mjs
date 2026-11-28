import { rectangleArea } from '/catalog/public/rectangle-area.mjs';
import { convertValue, executeCalculation } from '/src/calculation-core/index.mjs';

const el = id => document.getElementById('draft-' + id);
const length = el('length'), width = el('width'), unit = el('unit');
const svg = el('view'), shape = el('shape'), grip = el('grip'), edge = el('edge');
let previousUnit = unit.value;
let scale;
let drag;

function draw() {
  const inputs = { length: { value: length.valueAsNumber, unit: unit.value }, width: { value: width.valueAsNumber, unit: unit.value } };
  try {
    if (!length.validity.valid || !width.validity.valid) throw new Error();
    const result = executeCalculation(rectangleArea, inputs);
    const h = result.inputs.length.canonicalValue;
    const w = result.inputs.width.canonicalValue;
    scale = drag?.scale ?? Math.min(32, 160 / h, 300 / w);
    const x = 24 + w * scale;
    for (const [attr, value] of Object.entries({width:w*scale,height:h*scale})) shape.setAttribute(attr,value);
    edge.setAttribute('x1',x); edge.setAttribute('x2',x); edge.setAttribute('y2',24+h*scale);
    grip.setAttribute('cx',x); grip.setAttribute('cy',24+h*scale/2);
    const callout=el('width-label');
    callout.setAttribute('x',x > 230 ? x-16 : x+16);
    callout.setAttribute('text-anchor',x > 230 ? 'end' : 'start');
    callout.setAttribute('y',28+h*scale/2);
    callout.textContent='Width · '+width.value+' '+unit.value;
    el('label').textContent = length.value + ' × ' + width.value + ' ' + unit.value;
    const area = convertValue(result.outputs.area.value, 'm2', unit.value === 'cm' ? 'cm2' : 'm2');
    el('area').value = new Intl.NumberFormat(document.querySelector('#localeSelect').value,{maximumSignificantDigits:8}).format(area) + ' ' + unit.value + '²';
    const step=el('step').value;
    shape.setAttribute('fill-opacity',step === 'area' ? '1' : '0');
    edge.setAttribute('x1',step === 'area' ? x : 24);
    edge.setAttribute('x2',step === 'length' ? 24 : x);
    edge.setAttribute('y2',step === 'width' ? 24 : 24+h*scale);
    el('geometry').removeAttribute('visibility');
    el('open').hidden = false;
  } catch {
    el('geometry').setAttribute('visibility','hidden');
    el('area').value = 'Enter valid dimensions';
    el('open').hidden = true;
  }
}
el('step').addEventListener('change',draw);
for (const input of [length,width]) input.addEventListener('input',draw);
unit.addEventListener('change',()=>{
  for(const input of [length,width]) if(Number.isFinite(input.valueAsNumber)) input.value = convertValue(input.valueAsNumber,previousUnit,unit.value);
  previousUnit=unit.value;
  draw();
});
grip.addEventListener('pointerdown',event=>{
  if (!event.isPrimary || event.button !== 0) return;
  el('area').setAttribute('aria-live','off');
  drag={id:event.pointerId,scale};
  grip.setPointerCapture(event.pointerId);
});
grip.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId) return;
  const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const metres=Math.max(0,Math.min(300,point.x-24))/drag.scale;
  width.value=Number(convertValue(metres,'m',unit.value).toPrecision(4));
  draw();
});
grip.addEventListener('lostpointercapture',()=>{drag=null;el('area').setAttribute('aria-live','polite');draw();});
el('open').addEventListener('click',()=>{
  try {
    sessionStorage.setItem('nexora.restore.v1',JSON.stringify({calculatorId:rectangleArea.id,inputs:{
      length:{value:length.valueAsNumber,unit:unit.value},width:{value:width.valueAsNumber,unit:unit.value}
    }}));
  } catch { /* The calculator can still be opened with blank inputs. */ }
});
document.addEventListener('nexora:locale-change',draw);
draw();
