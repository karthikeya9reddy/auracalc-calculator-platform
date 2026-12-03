const STOP = new Set(['how', 'what', 'is', 'do', 'i', 'my', 'the', 'a', 'an', 'to', 'of', 'for', 'calculate', 'calculator', 'calculators', 'convert', 'converter', 'converters', 'conversion', 'does', 'much', 'use']);
export function normalizeSearch(value) {
  return String(value ?? '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(kilo|centi|milli)?met(?:re|er)s?\b/g, (_, prefix = '') => `${prefix}meter`)
    .replace(/\b(kilo|milli)?lit(?:re|er)s?\b/g, (_, prefix = '') => `${prefix}liter`)
    .replace(/\bfeet\b/g, 'foot').replace(/\binches\b/g, 'inch').replace(/\bpounds\b/g, 'pound')
    .replace(/\blbs?\b/g, 'lbm').trim();
}
function normalizedTokens(query) {
  return query.slice(0, 240).split(/[^\p{L}\p{N}]+/u).filter(word => word && !STOP.has(word)).slice(0, 16);
}
export function searchTokens(query) { return normalizedTokens(normalizeSearch(query)); }
// One edit, only for words of at least five characters; never fuzzy-match unit symbols.
function nearWord(a, b) {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const mismatch = []; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) mismatch.push(i);
    return mismatch.length <= 1 || (mismatch.length === 2 && mismatch[1] === mismatch[0] + 1 && a[mismatch[0]] === b[mismatch[1]] && a[mismatch[1]] === b[mismatch[0]]);
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  let i = 0; while (i < short.length && short[i] === long[i]) i++;
  return short.slice(i) === long.slice(i + 1);
}
function tokenMatch(text, words, token, fuzzyWords) {
  if (token.length < 3) return words.has(token);
  if (text.includes(token)) return true;
  if (token.length < 5) return false;
  if (fuzzyWords) return fuzzyWords.some(word => words.has(word));
  for (const word of words) {
    if (nearWord(token, word)) return true;
  }
  return false;
}
export function matchesSearchText(text, query) {
  const corpus = normalizeSearch(text), words = new Set(corpus.split(/[^\p{L}\p{N}]+/u));
  return searchTokens(query).every(token => tokenMatch(corpus, words, token));
}
const INTENTS = [
  [/\b(?:measure|estimate|find)\b.*\b(?:width|height|size|length|area|distance|angle)\b.*\b(?:photo|picture|image)\b|\bmeasure\b.*\bfrom (?:a |my )?(?:photo|picture|image)\b/i, 'photo'],
  [/\b(?:augmented reality|webxr)\b.*\b(?:measure|measurement|distance)\b|\b(?:track|measure)\b.*\b(?:ar marker|printed image)\b/i, 'ar'],
  [/\b(?:gps|location)\b.*\b(?:speed|fast|pace)\b|\b(?:speed|fast|pace)\b.*\b(?:gps|location|phone)\b|\bhow fast (?:am i|is my (?:car|bike))\b/i, 'speed'],
  [/\b(?:scientific|arithmetic|keypad|trigonometry|factorial)\b|\b(?:square|cube) root\b|\b(?:sine|cosine|tangent)\b.*\b(?:degree|radian)s?\b/i, 'scientific-pad'],
  [/\b(?:salary|pay|wage)s?\b.*\b(?:increas\w*|raise|rais\w*|change\w*)\b|\b(?:increase|raise|change)\b.*\b(?:salary|wages?|pay)\b/i, 'percentage-change'],
  [/\bhow many\b.*\btiles?\b|\btiles?\b.*\b(?:room|floor|need)\b/i, 'tile-quantity-estimate'],
  [/\bhow (?:fast|quickly)\b.*\b(?:moving|travell?ing|going)\b/i, 'average-speed'],
  [/\bgroup\b.*\b(?:fits?|divides?)\b.*\bboth\b/i, 'greatest-common-divisor'],
  [/\bforce\s+(?:over|divided by)\s+area\b/i, 'pressure-from-force-area'],
  [/\b(?:electricity|energy)\b.*\b(?:computer|appliance)\b|\b(?:computer|appliance)\b.*\b(?:electricity|energy)\b/i, 'electrical-energy-power-time'],
];
export function intentCalculatorIds(query) { return INTENTS.filter(([pattern]) => pattern.test(query)).map(([, id]) => id); }
const vocabularies = new WeakMap();
export function makeSearchIndex(definitions) {
  const vocabulary = new Map();
  const index = definitions.map(definition => {
    const text = normalizeSearch([definition.title, definition.id, definition.category, definition.discipline, definition.description, definition.method?.description, ...(definition.keywords || []), ...(definition.fields || [])].join(' '));
    const words = new Set(text.split(/[^\p{L}\p{N}]+/u));
    for (const word of words) {
      if (word.length < 4) continue;
      if (!vocabulary.has(word.length)) vocabulary.set(word.length, new Set());
      vocabulary.get(word.length).add(word);
    }
    return { definition, title: normalizeSearch(definition.title), keywords: normalizeSearch((definition.keywords || []).join(' | ')), text, words };
  });
  vocabularies.set(index, vocabulary);
  return index;
}
export function searchIndex(index, query, limit = 8) {
  const conversion = /^\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?\s+(.+\s+to\s+.+)\s*$/i.exec(query);
  const effectiveQuery = normalizeSearch(conversion ? conversion[1] : query);
  const tokens = normalizedTokens(effectiveQuery);
  const intents = intentCalculatorIds(query);
  if (!tokens.length) return [];
  const vocabulary = vocabularies.get(index);
  const fuzzyWords = tokens.map(token => {
    if (!vocabulary || token.length < 5) return undefined;
    const words = [];
    for (const length of [token.length - 1, token.length, token.length + 1]) {
      for (const word of vocabulary.get(length) || []) {
        if (nearWord(token, word)) words.push(word);
      }
    }
    return words;
  });
  const matches = [];
  for (const entry of index) {
    const intent = intents.includes(entry.definition.id);
    if (!intent && !tokens.every((token, i) => tokenMatch(entry.text, entry.words, token, fuzzyWords[i]))) continue;
    const score = (intent ? 100 : 0)
      + tokens.reduce((sum, token) => sum + (entry.title.includes(token) ? 5 : entry.text.includes(token) ? 1 : 0), 0)
      + (entry.title.includes(effectiveQuery) ? 10 : 0)
      + (entry.keywords.includes(effectiveQuery) ? 15 : 0);
    matches.push({ definition: entry.definition, score });
  }
  return matches.sort((a, b) => b.score - a.score || a.definition.title.localeCompare(b.definition.title))
    .slice(0, limit).map(entry => entry.definition);
}
