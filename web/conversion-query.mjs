import { nearWord } from './search-spelling.mjs';
import { getUnit } from '../src/calculation-core/units.mjs';

const plainNumber = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const symbolAliases = new Map([
  ['lb', 'lbm'], ['lbs', 'lbm'], ['kb', 'kbit'], ['Mb', 'Mbit'], ['Gb', 'Gbit'], ['Tb', 'Tbit'],
]);

function symbolKey(value) {
  const symbol = value.normalize('NFKC').trim().replace(/\s*\/\s*/g, '/').replace(/°\s+/g, '°').replace(/\^([23])\b/g, '$1');
  return 'symbol:' + (symbolAliases.get(symbol) ?? symbol);
}

function nameKey(value) {
  return 'name:' + value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+\(decimal\)$/g, '').replace(/^degrees?\s+(?=celsius|fahrenheit|rankine|reaumur)/, '')
    .replace(/\bfeet\b/g, 'foot').replace(/\binches\b/g, 'inch')
    .replace(/(met|lit)re(s?)\b/g, '$1er$2')
    .replace(/\b([a-z]{3,})(?<!s|u|i)s\b/g, '$1').replace(/\s+/g, ' ').trim();
}

function unitKeys(value) {
  return [symbolKey(value), nameKey(value)];
}

export function parseConversionPair(query) {
  const text = String(query ?? '').trim().slice(0, 240).replace(/^convert\s+/i, '').replace(/\s*[?]+$/, '');
  const pair = /^(.*?)\s*(?:→|->)\s*(.+)$/.exec(text)
    ?? /^(.+?)\s+(?:to|into)\s+(.+)$/i.exec(text)
    ?? /^(.+?)\s+in\s+(.+)$/i.exec(text);
  if (!pair) return null;
  let [, source, target] = pair;
  target = target.trim().replace(/\s+converter$/i, '');
  source = source.trim().replace(/^−/, '-');
  const amount = /^([+-]?(?:[\d.,]+)(?:e[+-]?\d+)?)\s*(?=[\p{L}°])/iu.exec(source);
  const value = amount && plainNumber.test(amount[1]) && Number.isFinite(Number(amount[1])) ? Number(amount[1]) : null;
  if (amount) source = source.slice(amount[0].length);
  return source && target ? { source, target, value } : null;
}

function converterUnits(definition, unitsById) {
  if (definition.catalogKind !== 'converter' || definition.inputs?.length !== 1 || definition.outputs?.length !== 1) return null;
  return [definition.inputs[0], definition.outputs[0]].map(field => {
    const id = field.canonicalUnit;
    const saved = unitsById?.get(id);
    if (saved) return saved;
    const unit = getUnit(id);
    const side = { id, keys: new Set([
      symbolKey(id), symbolKey(unit.symbol), nameKey(field.label.replace(/^Value in /i, '')),
    ]) };
    unitsById?.set(id, side);
    return side;
  });
}

const shortSymbol = /^[\p{L}\d°^/·]{1,4}$/u;

export function makeConverterLookup(definitions) {
  const aliases = new Map();
  const routes = new Map();
  const unitsById = new Map();
  for (const definition of definitions) {
    const units = converterUnits(definition, unitsById);
    if (!units) continue;
    const [from, to] = units;
    if (!routes.has(from.id)) routes.set(from.id, new Map());
    routes.get(from.id).set(to.id, definition);
  }
  if (!routes.size) return null;
  for (const unit of unitsById.values()) {
    for (const key of unit.keys) {
      if (!aliases.has(key)) aliases.set(key, new Set());
      aliases.get(key).add(unit.id);
    }
  }
  const candidates = text => new Set(unitKeys(text).flatMap(key => [...(aliases.get(key) ?? [])]));
  const unitNames = [...aliases].filter(([key]) => key.startsWith('name:')).map(([key, ids]) => [key.slice(5), ids]);
  const spellingMatches = text => {
    if (!/^[\p{L}\s-]{5,}$/u.test(text)) return [];
    const name = nameKey(text).slice(5);
    return new Set(unitNames.filter(([candidate]) => nearWord(name, candidate)).flatMap(([,ids]) => [...ids]));
  };
  const directedMatches = (origins, destinations) => {
    const matches = [];
    for (const origin of origins) {
      for (const destination of destinations) {
        const definition = routes.get(origin)?.get(destination);
        if (definition) matches.push(definition);
      }
    }
    return matches;
  };
  return ({source, target}) => {
    const from = candidates(source);
    const to = candidates(target);
    if (from.size && to.size) return { matches: directedMatches(from, to), spelling: false };
    const suggestions = from.size ? directedMatches(from, spellingMatches(target))
      : to.size ? directedMatches(spellingMatches(source), to) : [];
    if (suggestions.length) return { matches: suggestions, spelling: true };
    const looksDirected = (from.size && shortSymbol.test(target)) || (to.size && shortSymbol.test(source));
    return looksDirected ? { matches: [], spelling: false } : null;
  };
}

/** Carry only an explicit numeric quantity and exact directed pair. */
export function conversionQuery(definition, query) {
  const pair = parseConversionPair(query);
  const units = converterUnits(definition);
  if (!pair || pair.value === null || !units) return null;
  const [from, to] = units;
  if (!unitKeys(pair.source).some(key => from.keys.has(key)) || !unitKeys(pair.target).some(key => to.keys.has(key))) return null;
  return { calculatorId: definition.id, methodVersion: definition.version, inputs: { [definition.inputs[0].id]: {value:pair.value,unit:from.id} } };
}

export function attachConversionQuery(link, definition, query) {
  const payload = conversionQuery(definition, query);
  if (!payload) return;
  link.title = 'Open with ' + Object.values(payload.inputs)[0].value + ' already entered';
  link.addEventListener('click', () => {
    try { sessionStorage.setItem('nexora.restore.v1', JSON.stringify(payload)); }
    catch { /* Route remains usable without browser storage. */ }
  });
}
