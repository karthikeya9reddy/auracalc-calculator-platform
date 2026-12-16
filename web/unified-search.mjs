import { topicsForTool } from '../catalog/topic-index.mjs';
import { nearWord } from './search-spelling.mjs';
import { makeConverterLookup, parseConversionPair } from './conversion-query.mjs';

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
function tokenMatch(text, words, token, fuzzyWords) {
  if (token.length < 3) return words.has(token);
  if (words.has(token)) return true;
  if (text.includes(token)) {
    for (const word of words) if (word.startsWith(token)) return true;
  }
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
  [/\b(?:measure|estimate|find)\b.*\b(?:width|height|size|length|area|distance|angle)\b.*\b(?:photo|picture|image)\b|\bmeasure\b.*\bfrom (?:a |my )?(?:photo|picture|image)\b|\bwhat size\b.*\b(?:photo|picture|image)\b/i, 'photo'],
  [/\b(?:augmented reality|webxr)\b.*\b(?:measure|measurement|distance)\b|\b(?:track|measure)\b.*\b(?:ar marker|printed image)\b/i, 'ar'],
  [/\b(?:gps|location)\b.*\b(?:speed|fast|pace)\b|\b(?:speed|fast|pace)\b.*\b(?:gps|location|phone)\b|\bhow fast (?:am i|is my (?:car|bike))\b/i, 'speed'],
  [/\b(?:scientific|arithmetic|keypad|trigonometry|factorial)\b|\b(?:square|cube) root\b|\b(?:sine|cosine|tangent)\b.*\b(?:degree|radian)s?\b/i, 'scientific-pad'],
  [/\b(?:salary|pay|wage)s?\b.*\b(?:increas\w*|raise|rais\w*|change\w*)\b|\b(?:increase|raise|change)\b.*\b(?:salary|wages?|pay)\b/i, 'percentage-change'],
  [/\bhow many\b.*\btiles?\b|\btiles?\b.*\b(?:room|floor|need)\b/i, 'tile-quantity-estimate'],
  [/\bhow (?:fast|quickly)\b(?!\s+am i\b).*\b(?:moving|travell?ing|going)\b/i, 'average-speed'],
  [/\bgroup\b.*\b(?:fits?|divides?)\b.*\bboth\b/i, 'greatest-common-divisor'],
  [/\b(?:paint)\b.*\b(?:coats?|wall|coverage|need)\b|\b(?:wall|coats?)\b.*\bpaint\b/i, 'paint-volume-coverage'],
  [/\b(?:cost|price|pay)\b.*\b(?:percent(?:age)?|%)\s*off\b|\bhow much\b.*\bafter\b.*\bdiscount\b/i, 'discount-price'],
  [/\btip\b.*\b(?:bill|meal|check)\b|\b(?:bill|meal|check)\b.*\btip\b/i, 'tip-calculator'],
  [/\b(?:water|fluid)\s+pressure\b.*\b(?:below|depth|surface)\b/i, 'hydrostatic-gauge-pressure'],
  [/\b(?:flow|flows|flowing)\b.*\bpipe\b.*\bper (?:second|minute)\b/i, 'volumetric-flow-rate'],
  [/\bvoltage\s*(?:over|divided by|\/)\s*current\b/i, 'ohms-law'],
  [/\bgrams?\s+(?:to|in)\s+calories\b/i, 'food-energy-from-label'],
  [/\bspeed\b.*\bdistance\b.*\btime\b/i, 'average-speed'],
  [/\bforce\s+(?:over|divided by)\s+area\b/i, 'pressure-from-force-area'],
  [/\b(?:electricity|energy)\b.*\b(?:computer|appliance)\b|\b(?:computer|appliance)\b.*\b(?:electricity|energy)\b/i, 'electrical-energy-power-time'],
];
export function intentCalculatorIds(query) { return INTENTS.filter(([pattern]) => pattern.test(query)).map(([, id]) => id); }
const indexes = new WeakMap();
function indexSearchDefinition(definition, vocabulary) {
  const text = normalizeSearch([definition.title, definition.id, ...topicsForTool(definition), definition.discipline, definition.description, definition.method?.description, ...(definition.keywords || []), ...(definition.fields || [])].join(' '));
  const words = new Set(text.split(/[^\p{L}\p{N}]+/u));
  for (const word of words) {
    if (word.length < 4) continue;
    if (!vocabulary.has(word.length)) vocabulary.set(word.length, new Set());
    vocabulary.get(word.length).add(word);
  }
  const title = normalizeSearch(definition.title);
  return { definition, title, primaryTopic: normalizeSearch(definition.category), titleWords: new Set(title.split(/[^\p{L}\p{N}]+/u)), keywords: ' ' + normalizeSearch((definition.keywords || []).join(' | ')) + ' ', text, words };
}

export function makeSearchIndex(definitions) {
  const vocabulary = new Map();
  const index = definitions.map(definition => indexSearchDefinition(definition, vocabulary));
  indexes.set(index, { vocabulary, conversions: makeConverterLookup(definitions) });
  return index;
}

export async function makeSearchIndexInBatches(definitions, conversions) {
  const vocabulary = new Map();
  const index = [];
  const batchSize = 64;
  for (let start = 0; start < definitions.length; start += batchSize) {
    // Yield between batches so typing, keyboard commands and painting remain responsive.
    await new Promise(resolve => setTimeout(resolve, 0));
    for (const definition of definitions.slice(start, start + batchSize)) {
      index.push(indexSearchDefinition(definition, vocabulary));
    }
  }
  indexes.set(index, { vocabulary, conversions });
  return index;
}
export function directedConversionSearch(index, query) {
  const lookup = indexes.get(index)?.conversions;
  const pair = lookup && parseConversionPair(query);
  return pair ? lookup(pair) : null;
}

export function searchIndex(index, query, limit = 8) {
  const { vocabulary, conversions } = indexes.get(index) ?? {};
  const pair = conversions && parseConversionPair(query);
  const directed = pair && conversions(pair);
  if (directed?.matches.length) return directed.matches.slice(0, limit);
  const effectiveQuery = normalizeSearch(pair && conversions ? pair.source + ' to ' + pair.target : query);
  const tokens = normalizedTokens(effectiveQuery);
  const intents = intentCalculatorIds(query);
  if (!tokens.length) return [];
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
    if (directed && !intent) continue;
    if (!intent && !tokens.every((token, i) => tokenMatch(entry.text, entry.words, token, fuzzyWords[i]))) continue;
    const score = (intent ? 100 : 0)
      + tokens.reduce((sum, token) => sum + (entry.titleWords.has(token) ? 6 : tokenMatch(entry.title, entry.titleWords, token, []) ? 3 : entry.words.has(token) ? 1 : 0), 0)
      + (entry.title === effectiveQuery ? 150 : 0)
      + (entry.primaryTopic === effectiveQuery ? 14 : 0)
      + (entry.title.includes(effectiveQuery) ? 10 : 0)
      + (entry.keywords.includes(' ' + effectiveQuery + ' ') ? 15 : 0);
    matches.push({ definition: entry.definition, score });
  }
  return matches.sort((a, b) => b.score - a.score || a.definition.title.localeCompare(b.definition.title))
    .slice(0, limit).map(entry => entry.definition);
}
