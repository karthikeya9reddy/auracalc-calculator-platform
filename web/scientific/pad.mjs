import { parseFormula, evaluateFormulaDetailed } from '../builder-core.mjs';
import { registerServiceWorker } from '../offline-registration.mjs';
import { makeSearchIndex, searchIndex } from '../unified-search.mjs';
import { getUnit } from '../../src/calculation-core/units.mjs';

registerServiceWorker();
const $ = id => document.getElementById(id);
const field = $('expression');
let memory = null;
let result = null;
const history = [];

function invalidate() {
  result = null;
  $('answer').textContent = '—';
  $('copy').disabled = true;
  $('continue').hidden = true;
  $('notice').textContent = '';
}
field.addEventListener('input', invalidate);
$('angle').addEventListener('change', invalidate);

function insert(text, start = field.selectionStart, end = field.selectionEnd) {
  if (field.value.length - (end-start) + text.length > field.maxLength) return;
  field.setRangeText(text, start, end, 'end');
  invalidate();
}
const functionsWithTwoArguments = new Set(['mod(', 'perm(', 'comb(']);
function continueWithToken(token) {
  if (result === null || field.selectionStart !== field.value.length || field.selectionEnd !== field.value.length) return false;
  let text;
  if (/^[+\-*/^%]$/.test(token)) text = '(' + result + ')' + token;
  else if (/^[a-z]+\($/.test(token)) text = token + result + (functionsWithTwoArguments.has(token) ? ',' : ')');
  else if (/^[\d.a-z]$/i.test(token) || token.startsWith('(') || token === 'pi()' || token === 'e()') text = token;
  else return false;
  insert(text, 0, field.value.length);
  return true;
}
function enterToken(token) {
  if (!continueWithToken(token)) insert(token);
}
field.addEventListener('beforeinput', event => {
  if (!event.cancelable || event.isComposing || event.inputType !== 'insertText' || event.data?.length !== 1) return;
  if (continueWithToken(event.data)) event.preventDefault();
});

$('clear-entry').addEventListener('click', event => {
  const { value, selectionStart, selectionEnd } = field;
  if (selectionStart !== selectionEnd) insert('');
  else if (result !== null && selectionStart === value.length) insert('', 0, value.length);
  else {
    const caret = value.slice(0, selectionStart).trimEnd().length;
    const entries = /(?:^|[+\-*/^(,\s])((?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d*)?)(?=$|[+\-*/^%,)\s])/g;
    for (const match of value.matchAll(entries)) {
      const end = match.index + match[0].length;
      const start = end - match[1].length;
      if (start < caret && caret <= end) {
        insert('', start, end);
        break;
      }
    }
  }
  if (event.pointerType === 'mouse' && value !== field.value) field.focus({preventScroll:true});
});

function calculate(event) {
  event.preventDefault();
  invalidate();
  try {
    const parsed = parseFormula(field.value);
    if (parsed.variables.length) throw new Error('Use numbers or functions here. For named variables, open Formula Studio.');
    result = evaluateFormulaDetailed(parsed.tree, {}, $('angle').value).value;
    $('answer').textContent = Number(result.toPrecision(15)).toString();
    $('copy').disabled = false;
    $('continue').hidden = false;
    history.unshift({expression:field.value, angle:$('angle').value, answer:$('answer').textContent});
    history.splice(20);
    $('history').replaceChildren(...history.map(entry => {
      const item = document.createElement('li');
      const recall = document.createElement('button');
      recall.type = 'button';
      recall.textContent = entry.expression + ' = ' + entry.answer + ' (' + entry.angle + ')';
      recall.addEventListener('click', () => {
        field.value = entry.expression;
        $('angle').value = entry.angle;
        invalidate();
        field.focus();
      });
      item.append(recall);
      return item;
    }));
  } catch (error) { $('notice').textContent = error.message; }
}
$('pad').addEventListener('submit', calculate);
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(String(result)); $('notice').textContent = 'Result copied.'; }
  catch { $('notice').textContent = 'Select the result to copy it manually.'; }
});
function key(group, label, action, accessibleName) {
  const b = document.createElement('button');
  b.type = action ? 'button' : 'submit';
  b.textContent = label;
  if (accessibleName) b.setAttribute('aria-label',accessibleName);
  if (action) b.addEventListener('click', event => {
    const previousExpression = field.value;
    action();
    if (event.pointerType === 'mouse' && field.value !== previousExpression) field.focus({preventScroll:true});
  });
  $(group).append(b);
}
for (const [label,text] of [['7','7'],['8','8'],['9','9'],['÷','/'],['4','4'],['5','5'],['6','6'],['×','*'],['1','1'],['2','2'],['3','3'],['−','-'],['0','0'],['.','.'],['(','('],['+','+'],[')',')']]) key('keys',label,()=>enterToken(text));
key('keys','⌫',()=>insert('',field.selectionStart===field.selectionEnd?Math.max(0,field.selectionStart-1):field.selectionStart), 'Backspace');
key('keys','Clear',()=>insert('',0,field.value.length));
key('keys','=',null,'Calculate');
key('scientific','±',()=>insert(result === null ? (field.value ? '-('+field.value+')' : '-') : String(-result),0,field.value.length),'Change sign of expression');
key('scientific','%',()=>{if (field.value && !continueWithToken('%')) insert('percent('+field.value+')',0,field.value.length);},'Percent of expression');
for(const [label,token] of [['xʸ','^'],['√','sqrt('],['π','pi()'],['sin','sin('],['cos','cos('],['tan','tan('],['sin⁻¹','asin('],['cos⁻¹','acos('],['tan⁻¹','atan('],['log','log('],['ln','ln('],['exp','exp('],['e','e()'],['n!','fact('],['mod','mod('],['nPr','perm('],['nCr','comb('],[',',',']]) key(['^','sqrt(','pi()','fact(','ln('].includes(token)?'scientific':'extra-keys',label,()=>enterToken(token));
key('extra-keys','MS',()=>{if(result!==null){memory=result;$('notice').textContent='Result stored in memory.';}else $('notice').textContent='Calculate a result first.';},'Store result in memory');
key('extra-keys','MR',()=>{if(memory!==null) enterToken('('+memory+')');else $('notice').textContent='Memory is empty.';},'Recall memory');
key('extra-keys','MC',()=>{memory=null;$('notice').textContent='Memory cleared.';},'Clear memory');
$('mode').addEventListener('change',()=>{
  const standard=$('mode').value==='Standard';
  $('scientific').hidden=standard;
  $('functions').hidden=standard;
  $('keypad').classList.toggle('standard',standard);
});
let returnTo;
try {
  const incoming=JSON.parse(sessionStorage.getItem('auracalc.pad-input.v1'));
  sessionStorage.removeItem('auracalc.pad-input.v1');
  if(incoming && Number.isFinite(incoming.number)){
    returnTo=incoming.returnTo;
    field.value=String(incoming.number);
    $('origin').textContent=incoming.source+' · '+incoming.label+'. Arithmetic uses the displayed numeric value.';
    $('origin').hidden=false;
  }
} catch { /* The keypad also works without browser storage. */ }
const examples = new Map([
  ['#power',['2^10','rad']], ['#root',['sqrt(144)','rad']], ['#angle',['sin(30)','deg']]
]);
const example=examples.get(location.hash);
if(example){
  returnTo=undefined;
  field.value=example[0];
  $('angle').value=example[1];
  $('origin').hidden=true;
  $('pad').requestSubmit();
}
const dialog = $('send');
const search = $('destination');
const choices = $('choices');
const fields = $('target');
let destinations;
let selectedTool;
let visibleLimit = 8;
const transferNumber = new Intl.NumberFormat(document.documentElement.lang || 'en', {maximumSignificantDigits:17});

function buttonWithText(title, hint) {
  const button = document.createElement('button');
  button.type = 'button';
  const name = document.createElement('strong');
  name.textContent = title;
  const note = document.createElement('small');
  note.textContent = hint;
  button.append(name, note);
  return button;
}
function choose(tool) {
  selectedTool = tool;
  $('transfer-status').textContent = '';
  $('browse-step').hidden = true;
  $('field-step').hidden = false;
  $('tool-title').textContent = tool.title;
  fields.replaceChildren();
  for (const input of tool.inputs) {
    const unit = input.unitLabel || (input.canonicalUnit === '1' ? '' : getUnit(input.canonicalUnit).symbol);
    const invalid = (input.integer && !Number.isInteger(result)) ||
      result < (input.range?.min ?? -Infinity) || result > (input.range?.max ?? Infinity);
    const preview = transferNumber.format(result) + (unit ? ' ' + unit : '');
    const button = buttonWithText(input.label, invalid ? preview+' · outside the allowed input range' : preview+' →');
    button.disabled = invalid;
    button.addEventListener('click', () => {
      if (result === null || !dialog.open || selectedTool !== tool) return;
      try {
        const original = tool.id === returnTo?.calculatorId && tool.version === returnTo.version ? returnTo : null;
        sessionStorage.setItem('nexora.restore.v1', JSON.stringify({
          calculatorId:tool.id, fromScientific:input.id,
          currencyCode:original?.currencyCode, locale:original?.locale,
          inputs:{...original?.inputs,[input.id]:{value:result,unit:input.canonicalUnit}}
        }));
        location.href='/calculators/'+encodeURIComponent(tool.id)+'/';
      } catch { $('transfer-status').textContent='This browser could not transfer the value. Copy the result to continue.'; }
    });
    fields.append(button);
  }
  $('tool-title').focus();
}
function draw() {
  if (!destinations) return;
  const query = search.value.trim();
  const { tools, index } = destinations;
  const matches = query ? searchIndex(index, query, tools.length) : tools;
  choices.replaceChildren();
  for (const tool of matches.slice(0, visibleLimit)) {
    const isSource = tool.id === returnTo?.calculatorId && tool.version === returnTo.version;
    const button = buttonWithText(tool.title, isSource ? 'Return to your inputs' : tool.category);
    button.addEventListener('click', () => choose(tool));
    choices.append(button);
  }
  $('more').hidden=matches.length<=visibleLimit;
  $('transfer-status').textContent=matches.length ? (matches.length===1?'1 matching calculator.':'Showing '+Math.min(visibleLimit,matches.length)+' of '+matches.length+' calculators.') : 'No matches. Try a shorter name or a subject.';
}
function browse(){
  selectedTool=null;
  $('field-step').hidden=true;
  $('browse-step').hidden=false;
  draw();
  search.focus();
}
$('continue').addEventListener('click',async()=>{
  if(result===null)return;
  $('transfer-value').textContent=transferNumber.format(result);
  search.value=''; visibleLimit=8;
  dialog.showModal();browse();
  if (!destinations) {
    $('transfer-status').textContent = 'Loading calculators…';
    try {
      const { listPublicCalculators } = await import('../../catalog/public/formula-registry.mjs');
      const tools = listPublicCalculators().filter(tool => tool.inputs.length);
      const source = tools.findIndex(tool => tool.id === returnTo?.calculatorId && tool.version === returnTo.version);
      if (source > 0) tools.unshift(...tools.splice(source, 1));
      destinations = { tools, index: makeSearchIndex(tools) };
      if (dialog.open) draw();
    }catch{$('transfer-status').textContent='Unable to load calculators. Close and reopen to retry.';}
  }
});
search.addEventListener('input',()=>{visibleLimit=8;draw();});
search.addEventListener('keydown', event => {
  if (event.isComposing || (event.key !== 'ArrowDown' && event.key !== 'Enter')) return;
  event.preventDefault();
  const first = choices.firstElementChild;
  if (event.key === 'Enter' && choices.childElementCount === 1) first.click();
  else first?.focus();
});
$('more').addEventListener('click',()=>{const previous=visibleLimit;visibleLimit+=8;draw();choices.children[previous]?.focus();});
$('back').addEventListener('click',browse);
$('close-transfer').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{if(result!==null)$('continue').focus();});
