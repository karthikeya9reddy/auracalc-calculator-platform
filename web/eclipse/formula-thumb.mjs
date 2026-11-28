import { parseFormula, sampleFormula } from '../builder-core.mjs';

export function formulaThumbnail(record) {
  const compiled = parseFormula(record.formula);
  const variable = compiled.variables[0];
  if (!variable) return null;
  const values = Object.fromEntries(compiled.variables.map(key=>[key,record.rawInputs?.[key]?.value]));
  if (!Object.values(values).every(Number.isFinite)) return null;
  const center = values[variable];
  const span = Math.abs(center) / 2 || 1;
  const data = sampleFormula(compiled.tree, values, variable, center-span, center+span);
  const valid = data.filter(point=>Number.isFinite(point.y));
  if (valid.length<2) return null;
  const low=Math.min(...valid.map(point=>point.y)), high=Math.max(...valid.map(point=>point.y));
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('class','sample-thumb');
  svg.setAttribute('viewBox','0 0 110 40');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',variable+' from '+data[0].x+' to '+data.at(-1).x+', sampled result range '+low+' to '+high);
  data.forEach((point,index)=>{
    if (!Number.isFinite(point.y)) return;
    const dot=document.createElementNS(ns,'circle');
    dot.setAttribute('cx',4+102*index/(data.length-1));
    dot.setAttribute('cy',high===low?20:36-32*(point.y-low)/(high-low));
    dot.setAttribute('r','1.8'); dot.setAttribute('fill','currentColor'); svg.append(dot);
  });
  return svg;
}
