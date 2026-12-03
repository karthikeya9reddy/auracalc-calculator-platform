import { parseFormula, evaluateFormulaDetailed } from '../builder-core.mjs';
const $ = id => document.getElementById(id);
const field = $('expression');
let memory = null;
let result = null;
const history = [];

function invalidate() {
  result = null;
  $('answer').textContent = '—';
  $('copy').disabled = true;
  $('notice').textContent = '';
}
field.addEventListener('input', invalidate);
$('angle').addEventListener('change', invalidate);

function insert(text, start = field.selectionStart, end = field.selectionEnd) {
  if (field.value.length - (end-start) + text.length > field.maxLength) return;
  field.setRangeText(text, start, end, 'end');
  field.focus();
  invalidate();
}
function calculate(event) {
  event.preventDefault();
  invalidate();
  try {
    const parsed = parseFormula(field.value);
    if (parsed.variables.length) throw new Error('Use numbers or functions here. For named variables, open Formula Studio.');
    result = evaluateFormulaDetailed(parsed.tree, {}, $('angle').value).value;
    $('answer').textContent = String(result);
    $('copy').disabled = false;
    history.unshift(field.value + ' = ' + result + ' (' + $('angle').value + ')');
    history.splice(20);
    $('history').replaceChildren(...history.map(line => Object.assign(document.createElement('li'), {textContent:line})));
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
  if (action) b.addEventListener('click',action);
  $(group).append(b);
}
for (const [label,text] of [['7','7'],['8','8'],['9','9'],['÷','/'],['4','4'],['5','5'],['6','6'],['×','*'],['1','1'],['2','2'],['3','3'],['−','-'],['0','0'],['.','.'],['(','('],['+','+'],[')',')']]) key('keys',label,()=>insert(text));
key('keys','⌫',()=>insert('',field.selectionStart===field.selectionEnd?Math.max(0,field.selectionStart-1):field.selectionStart), 'Backspace');
key('keys','Clear',()=>insert('',0,field.value.length));
key('keys','=',null,'Calculate');
key('scientific','±',()=>insert('-('+field.value+')',0,field.value.length),'Change sign of expression');
key('scientific','%',()=>insert('percent('+field.value+')',0,field.value.length),'Percent of expression');
for(const text of ['^','sqrt(','sin(','cos(','tan(','asin(','acos(','atan(','log(','ln(','exp(','pi()','e()','fact(','perm(','comb(','mod(',',']) key('scientific',text,()=>insert(text));
key('scientific','MS',()=>{if(result!==null){memory=result;$('notice').textContent='Result stored in memory.';}else $('notice').textContent='Calculate a result first.';},'Store result in memory');
key('scientific','MR',()=>{if(memory!==null) insert('('+memory+')');else $('notice').textContent='Memory is empty.';},'Recall memory');
key('scientific','MC',()=>{memory=null;$('notice').textContent='Memory cleared.';},'Clear memory');
