export function annularSection(result, locale) {
  const outer = result.inputs['outer-diameter'].canonicalValue;
  const inner = result.inputs['inner-diameter'].canonicalValue;
  const innerRadius = 70 * (inner / outer);
  const format = new Intl.NumberFormat(locale,{maximumSignificantDigits:7});
  const panel = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Inspect the cross-section';
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 300 180');
  svg.setAttribute('aria-hidden','true');
  const part = (tag, attrs, text) => {
    const item=document.createElementNS(svg.namespaceURI,tag);
    for(const [name,value] of Object.entries(attrs)) item.setAttribute(name,value);
    if(text)item.textContent=text;
    svg.append(item);
  };
  part('circle',{cx:90,cy:90,r:(70+innerRadius)/2,fill:'none',stroke:'var(--glacier)','stroke-width':70-innerRadius});
  part('line',{x1:20,x2:160,y1:90,y2:90,stroke:'var(--copper)','stroke-dasharray':'4 2'});
  part('text',{x:168,y:94,fill:'currentColor'},'Outside Ø');
  part('line',{x1:90,x2:90,y1:90-innerRadius,y2:90+innerRadius,stroke:'var(--ink)'});
  const table=document.createElement('table');
  for(const [label,value,unit] of [['Outside diameter',outer,'m'],['Inside diameter',inner,'m'],['Material area',result.outputs.area.value,'m²']]){
    const row=table.insertRow();
    const heading=document.createElement('th');heading.scope='row';heading.textContent=label;
    row.append(heading);row.insertCell().textContent=format.format(value)+' '+unit;
  }
  panel.append(summary,svg,table);
  return panel;
}
