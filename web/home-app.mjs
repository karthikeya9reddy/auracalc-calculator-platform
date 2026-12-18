import { listPublicCalculators } from '/catalog/public/formula-registry.mjs';
import { FIELD_DIRECTORY } from '/catalog/field-directory.mjs';
import { createFieldToolIndex } from '/catalog/field-tool-index.mjs';
import { fieldRoute } from '/catalog/field-route.mjs';
import { catalogTopics, featuredTopics, searchTopics } from './catalog-topics.mjs';
import { makeSearchIndex, makeSearchIndexInBatches, searchIndex, searchTokens, matchesSearchText, intentCalculatorIds } from './unified-search.mjs';
import { MEASUREMENT_TOOLS } from './measurement-search.mjs';
import { formatResultNumber } from './result-number.mjs';
import { attachConversionQuery, makeConverterLookup, parseConversionPair } from './conversion-query.mjs';
import { makeToolSpecimen } from './eclipse/tool-specimen.mjs';

const calculators = listPublicCalculators();
const catalogTopicIndex = catalogTopics(calculators);
let converters;
let converterCatalogTask;
let converterLookup;
let converterSearchIndex;
let converterIndexTask;
let catalogRevision = 0;
let converterResultsPending = false;
let calculatorSearchIndex;
const measurementSearchIndex = makeSearchIndex(MEASUREMENT_TOOLS);
const scientificSearchIndex = makeSearchIndex([{
  id: 'scientific-pad', title: 'Scientific calculator',
  description: 'Evaluate arithmetic and scientific expressions with a keyboard or keypad.',
  keywords: ['trigonometry factorial square root logarithm sine cosine degrees radians'],
}]);
const calculatorById = new Map(calculators.map(definition => [definition.id, definition]));
const fieldToolMap = createFieldToolIndex(calculators);
const localeSelect = document.querySelector('#localeSelect');
const localeSupported = new Set(['en-US', 'en-GB', 'de-DE', 'fr-FR', 'hi-IN']);
const favoriteKey = 'auracalc.favorites.v1';
const CATALOG_PAGE_SIZE = 10;
const fieldPlates = new Map([
  ['Mathematics and arithmetic', 'geometry'],
  ['Physics, astronomy, astrophysics, and cosmology', 'orbit'],
  ['Education, assessment, and learning', 'steps'],
  ['Civil engineering', 'truss'],
  ['Personal and corporate finance', 'growth'],
  ['Everyday conversions, cooking, and household projects', 'scale'],
]);
const iconMarkupByName = {
  percent: '<circle cx="9" cy="9" r="3.5"/><circle cx="39" cy="39" r="3.5"/><path d="M39 9 9 39"/>',
  rectangle: '<rect x="7" y="10" width="34" height="28" rx="1"/><path d="M15 17h18M15 24h18M15 31h10"/>',
  cube: '<path d="m24 5 17 9.5v19L24 43 7 33.5v-19L24 5Z"/><path d="m7 14.5 17 10 17-10M24 25v18M15.5 10l17 10"/>',
  speed: '<path d="M7 35a18 18 0 1 1 34 0"/><path d="m24 27 10-10M13 35h22"/><circle cx="24" cy="27" r="2"/>',
  growth: '<path d="M7 38 19 26l8 7 14-17M30 16h11v11"/>',
  calendar: '<rect x="7" y="10" width="34" height="31" rx="2"/><path d="M15 6v8M33 6v8M7 19h34M16 27h4M28 27h4M16 34h4"/>',
  calculator: '<rect x="10" y="5" width="28" height="38" rx="3"/><path d="M16 12h16v7H16zM17 26h2M24 26h2M31 26h2M17 33h2M24 33h2M31 33h2"/>',
  heart: '<path d="M24 40S7 30 7 18a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 12-17 22-17 22Z"/>',
  arrow: '<path d="M12 36 36 12M17 12h19v19"/>',
  search: '<circle cx="21" cy="21" r="12"/><path d="m30 30 10 10"/>',
  history: '<path d="M8 15a17 17 0 1 1-2 13M8 7v9h9M24 14v11l8 5"/>',
  menu: '<path d="M7 12h34M7 24h34M7 36h34"/>',
  close: '<path d="m12 12 24 24M36 12 12 36"/>',
};
let locale = getInitialLocale();
let activeCategory = 'All tools';
let activeQuery = '';
let favoritesOnly = false;
let catalogVisibleLimit = CATALOG_PAGE_SIZE;
let showAllFields = false;
function getInitialLocale() {
  try {
    const stored = localStorage.getItem('nexora.locale.v1');
    if (localeSupported.has(stored)) return stored;
  } catch { /* Locale formatting is optional. */ }
  return localeSupported.has(navigator.language) ? navigator.language : 'en-US';
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = String(text);
  return element;
}

function makeIcon(name, className = 'ui-icon') {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 48 48');
  icon.setAttribute('class', className);
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '2');
  icon.setAttribute('stroke-linecap', 'round');
  icon.setAttribute('stroke-linejoin', 'round');
  icon.innerHTML = iconMarkupByName[name] || iconMarkupByName.calculator;
  return icon;
}

function normalize(value) {
  return String(value ?? '').toLocaleLowerCase(locale).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function formatNumber(value, options = {}) {
  return formatResultNumber(value, locale, options);
}

function readFavorites() {
  try {
    const parsed = JSON.parse(localStorage.getItem(favoriteKey) || '[]');
    return Array.isArray(parsed) ? parsed.filter(id => calculatorById.has(id)) : [];
  } catch { return []; }
}

let favorites = readFavorites();

function storeFavorites() {
  try { localStorage.setItem(favoriteKey, JSON.stringify(favorites)); } catch { showToast('This browser could not save your favorite tools.'); }
}

function calculatorPath(id) {
  return `/calculators/${encodeURIComponent(id)}/`;
}

function matchingCalculators(conversion) {
  const hasTokens = searchTokens(activeQuery).length > 0;
  const candidates = hasTokens ? searchIndex(calculatorSearchIndex ??= makeSearchIndex(calculators), activeQuery, Infinity) : calculators;
  const related = conversion && !conversion.matches.length ? new Set(intentCalculatorIds(activeQuery)) : new Set();
  const topic = catalogTopicIndex.members.get(activeCategory);
  return candidates.filter(definition => {
    if (conversion && !related.has(definition.id)) return false;
    if (topic && !topic.has(definition)) return false;
    if (favoritesOnly && !favorites.includes(definition.id)) return false;
    return hasTokens || !/convert|conversion/i.test(activeQuery);
  });
}

document.querySelector('.finder-examples')?.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const input = document.querySelector('#catalog-search');
  input.value = button.textContent;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.focus({ preventScroll: true });
});

function renderCategories() {
  const container = document.querySelector('#categoryFilters');
  if (!container || container.dataset.activeTopic === activeCategory) return;
  container.dataset.activeTopic = activeCategory;
  const { all, counts } = catalogTopicIndex;
  const featured = featuredTopics(catalogTopicIndex, activeCategory);
  container.replaceChildren();
  const label = node('span', 'catalog-category-label', 'Browse by topic');
  container.append(label);
  const makeTopic = (category, showCount = false) => {
    const button = node('button', `category topic-chip${activeCategory === category ? ' active' : ''}`, category);
    button.type = 'button'; button.dataset.topic = category;
    button.setAttribute('aria-pressed', String(activeCategory === category));
    if (showCount) {
      const count = counts.get(category);
      const badge = node('span', 'topic-chip-count', String(count));
      badge.setAttribute('aria-hidden', 'true');
      button.append(badge);
      button.setAttribute('aria-label', category + ', ' + count + (count === 1 ? ' calculator' : ' calculators'));
    }
    button.addEventListener('click', () => {
      activeCategory = category; catalogVisibleLimit = CATALOG_PAGE_SIZE; renderCatalog();
      [...document.querySelectorAll('#categoryFilters .topic-chip')].find(item => item.dataset.topic === category)?.focus();
    });
    return button;
  };
  const featuredRow = node('div', 'topic-featured');
  for (const category of ['All tools', ...featured]) featuredRow.append(makeTopic(category));
  container.append(featuredRow);
  const fields = node('a', 'catalog-fields-link', 'Browse all fields ↗');
  fields.href = '/fields/';
  const details = node('details', 'topic-disclosure');
  const summary = node('summary', 'topic-summary', `More topics · ${all.length}`);
  const panel = node('div', 'topic-panel');
  const searchLabel = node('label', 'topic-search-label', 'Find a topic'); searchLabel.htmlFor = 'topic-search';
  const search = node('input', 'topic-search'); search.id = 'topic-search'; search.type = 'search'; search.placeholder = 'Try finance, gears or roof pitch'; search.autocomplete = 'off';
  const list = node('div', 'topic-list');
  const result = node('p', 'topic-result'); result.setAttribute('role', 'status');
  const filter = () => {
    const query = search.value.trim();
    const matching = searchTopics(catalogTopicIndex, query);
    list.replaceChildren();
    let count = 0;
    const searching = searchTokens(query).length > 0;
    for (const {name, topics} of matching) {
      const group = node('details', 'topic-family');
      group.open = searching;
      const heading = node('summary', 'topic-family-label', name);
      heading.append(node('span', 'topic-family-count', topics.length + (topics.length === 1 ? ' topic' : ' topics')));
      const choices = node('div', 'topic-family-choices');
      for (const category of topics) choices.append(makeTopic(category, true));
      group.append(heading, choices);
      list.append(group);
      count += topics.length;
    }
    result.textContent = count ? count + (count === 1 ? ' topic' : ' topics') : 'No topics found. Try another word.';
  };
  search.addEventListener('input', filter);
  details.addEventListener('toggle', () => { if (details.open && !list.childElementCount) filter(); });
  panel.append(searchLabel, search, result, list, fields); details.append(summary, panel); container.append(details);
}

// Keep the pictured subject stable when results are filtered or reordered.
const topicMarks = new Map([
  ['Percentages', ['percent', 'copper']],
  ['Geometry', ['geometry', 'sea']],
  ['Motion', ['orbit', 'indigo']],
  ['Everyday money', ['growth', 'ochre']],
  ['Mechanics', ['truss', 'sea']],
  ['Energy', ['wave', 'copper']],
  ['Electrical basics', ['wave', 'indigo']]
]);

const toolPrints = new Map([
  ['rectangle-area', 'area'], ['average-speed', 'speed'],
  ['discount-price', 'tag'], ['percentage-of-amount', 'percent']
]);
const engravings = {
  percent: 'M35 81L85 19 M47 33a11 11 0 1 1-22 0a11 11 0 1 1 22 0 M95 67a11 11 0 1 1-22 0a11 11 0 1 1 22 0',
  area: 'M12 18H108V82H12Z M36 18V82 M60 18V82 M84 18V82 M12 50H108',
  speed: 'M12 72A48 48 0 1 1 108 72H12Z M60 64L90 29 M26 40L34 46 M60 16V26 M66 63A6 6 0 1 1 54 63A6 6 0 1 1 66 63',
  tag: 'M10 50L52 9H102V59L65 95Z M85 25a5 5 0 1 1-10 0a5 5 0 1 1 10 0 M38 51H75 M50 39L46 43 M68 61L64 65',
  geometry: 'M60 10L99 31V70L60 91L21 70V31Z M21 31L60 52L99 31 M60 52V91 M60 10V52 M21 70L99 31',
  orbit: 'M14 68C-2 38 95 0 105 30S27 97 14 68Z M14 32C26 3 118 41 105 70S1 61 14 32Z M67 50a7 7 0 1 1-14 0a7 7 0 1 1 14 0',
  growth: 'M18 78V50H38V78 M49 78V38H69V78 M80 78V24H100V78 M10 78H110 M15 37L58 20L95 9',
  truss: 'M6 66H114 M9 62L34 28H86L111 62 M34 28V66L60 28L86 66V28 M60 28V66',
  steps: 'M10 36L60 14L110 36L60 58Z M28 45V68Q60 90 92 68V45 M106 38V73',
  scale: 'M60 15V84 M20 30H100 M20 30L5 60H35Z M100 30L85 60H115Z M36 84H84',
  wave: 'M6 50H114 M8 50Q34 -15 60 50T112 50 M8 50Q34 110 60 50T112 50'
};

function subjectPrint(subject) {
  const ns = 'http://www.w3.org/2000/svg';
  const drawing = document.createElementNS(ns, 'svg');
  drawing.setAttribute('viewBox', '0 0 120 100');
  drawing.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(ns, 'path');
  line.setAttribute('d', engravings[subject] || engravings.wave);
  drawing.append(line);
  return drawing;
}
let printObserver;
function renderConverterSuggestions(additions, query, conversion, matchingConversions) {
  const currencyMatch = /currency|exchange|forex|\b(?:usd|eur|inr|gbp|jpy|dollar|rupee|euro|yen)\b/i.test(query);
  if (!conversion && !matchingConversions.length && !currencyMatch && !/convert|conversion/i.test(query)) return 0;

  const section = node('section', 'search-result-group');
  section.append(node('h3', '', conversion?.spelling ? 'Closest unit names' : 'Converters'));
  if (conversion && !matchingConversions.length && !currencyMatch) {
    section.append(node('p', '', 'No converter matches this unit pair. Check the symbols or choose a quantity in Unit converters.'));
  }
  const links = node('div', 'search-result-links');
  if (currencyMatch) {
    const currency = node('a', '', 'Currency exchange rates');
    currency.href = '/currency/';
    links.append(currency);
  }
  for (const match of matchingConversions) {
    const link = node('a', '', match.title);
    link.href = `/converters/${encodeURIComponent(match.id)}/`;
    attachConversionQuery(link, match, query);
    links.append(link);
  }
  const all = node('a', 'search-all-converters', 'Browse all converters ↗');
  all.href = '/converters/';
  links.append(all);
  section.append(links);
  additions.append(section);
  return matchingConversions.length + Number(currencyMatch) + Number(!conversion);
}

function updateSearchSummary(items, conversion, extraMatches) {
  const count = document.querySelector('#search-count');
  if (count && conversion && !items.length && conversion.matches.length) {
    const matches = conversion.matches.length;
    count.textContent = matches + (matches === 1 ? ' matching conversion' : ' matching conversions');
  } else if (count) count.textContent = activeQuery || favoritesOnly || activeCategory !== 'All tools'
    ? `${items.length} ${items.length === 1 ? 'calculator' : 'calculators'}${extraMatches ? ` · ${extraMatches} more suggestions` : ''}`
    : '';
  const empty = document.querySelector('#empty-state');
  if (empty) {
    empty.hidden = Boolean(conversion) || items.length > 0 || extraMatches > 0 || converterResultsPending;
    const message = empty.querySelector('p');
    if (message) message.textContent = 'No live calculator matches that search yet.';
  }
}

function createCalculatorCard(definition) {
  const wrapper = node('div', 'card-shell');
  wrapper.dataset.calculatorId = definition.id;
  const card = node('a', 'calc-card');
  card.href = calculatorPath(definition.id);
  card.setAttribute('data-testid', `calculator-card-${definition.id}`);

  const top = node('span', 'card-top');
  top.append(node('span', 'card-tag', `${definition.category}`));
  const name = node('span', 'card-name', definition.title);
  const description = node('span', 'card-description', definition.description);
  const footer = node('span', 'card-footer');
  footer.append(node('span', '', `${definition.inputs.length} input${definition.inputs.length === 1 ? '' : 's'}`), node('span', '', 'Open calculator →'));
  const [subject, ink] = topicMarks.get(definition.category) || ['wave', 'sea'];
  wrapper.dataset.ink = ink;
  const print = node('span', 'catalog-print');
  print.setAttribute('aria-hidden', 'true');
  print.append(subjectPrint(toolPrints.get(definition.id) || subject));
  const crest = node('span', 'tool-crest');
  crest.append(print, top);
  card.append(crest, name, description, footer);
  const favorite = node('button', 'card-favorite');
  favorite.type = 'button';
  favorite.append(makeIcon('heart', 'ui-icon'));
  favorite.setAttribute('data-testid', `favorite-${definition.id}`);
  favorite.addEventListener('click', () => toggleFavorite(definition.id, favorite));

  const preview = node('details', 'tool-preview');
  const toggle = node('summary', '', 'Preview');
  toggle.setAttribute('aria-label', 'Preview ' + definition.title);
  preview.append(toggle);
  preview.addEventListener('toggle', () => {
    if (!preview.open || preview.childElementCount > 1) return;
    const inline = makeToolSpecimen();
    inline.select(definition, card.href);
    preview.append(inline.stage);
  });
  wrapper.append(card, favorite, preview);
  return wrapper;
}

function renderCatalog() {
  const revision = ++catalogRevision;
  converterResultsPending = false;
  printObserver?.disconnect();
  const grid = document.querySelector('#auraCalculatorGrid');
  if (!grid) return;
  renderCategories();
  const query = activeQuery.trim();
  const searching = Boolean(query) && !favoritesOnly;
  const pair = searching ? parseConversionPair(query) : null;
  const conversion = pair ? converterLookup?.(pair) : null;
  const items = matchingCalculators(conversion);
  const additions = document.querySelector('#unified-search-additions');
  let extraMatches = 0;
  if (additions) {
    additions.replaceChildren();
    additions.hidden = !searching;
    if (searching) {
      const matchingFields = conversion ? [] : FIELD_DIRECTORY.filter(field => searchTokens(query).length && matchesSearchText(field, query)).slice(0, 6);
      const matchingMeasurements = conversion ? [] : searchIndex(measurementSearchIndex, query, 3);
      const builderMatch = /builder|build (?:a |my |your )?calculator|custom (?:formula|calculator)|create (?:a |my |your )?calculator/i.test(query);
      if (matchingMeasurements.length) { const section = node('section', 'search-result-group'); section.append(node('h3', '', 'Measurement tools')); const links = node('div', 'search-result-links'); for (const tool of matchingMeasurements) { const link = node('a', '', tool.title); link.href = tool.href; links.append(link); } section.append(links); additions.append(section); extraMatches += matchingMeasurements.length; }
      if (!conversion && searchIndex(scientificSearchIndex, query, 1).length) {
        const link = node('a', '', 'Scientific calculator');
        link.href = '/scientific/';
        const group = node('div', 'search-result-links');
        group.append(link);
        additions.append(group);
        extraMatches++;
      }
      if (builderMatch) { const section = node('section', 'search-result-group'); section.append(node('h3', '', 'Build your own')); const links = node('div', 'search-result-links'); const link = node('a', '', 'Personal formula builder'); link.href = '/builder/'; links.append(link); section.append(links); additions.append(section); extraMatches++; }
      if (matchingFields.length) {
        const section = node('section', 'search-result-group'); section.append(node('h3', '', 'Fields'));
        const links = node('div', 'search-result-links');
        for (const field of matchingFields) { const link = node('a', '', field); link.href = fieldRoute(field); links.append(link); }
        section.append(links); additions.append(section); extraMatches += matchingFields.length;
      }
      if (!converters) {
        converterResultsPending = true;
        const pending = node('p', 'search-result-group', 'Opening the unit converter index…');
        pending.setAttribute('role', 'status');
        additions.append(pending);
        converterCatalogTask ??= import('/catalog/public/converter-registry.mjs')
          .then(module => {
            converters = module.listPublicConverters();
            converterLookup = makeConverterLookup(converters);
          })
          .catch(() => { converters = []; })
          .then(() => { if (activeQuery) renderCatalog(); });
      } else if (conversion || converterSearchIndex) {
        const matches = conversion?.matches ?? searchIndex(converterSearchIndex, query, 8);
        extraMatches += renderConverterSuggestions(additions, query, conversion, matches);
      } else {
        converterResultsPending = true;
        const pending = node('p', 'search-result-group', 'Searching unit converters…');
        pending.setAttribute('role', 'status');
        additions.append(pending);
        converterIndexTask ??= makeSearchIndexInBatches(converters, converterLookup).then(index => {
          converterSearchIndex = index;
          return index;
        });
        converterIndexTask.then(index => {
          if (revision !== catalogRevision) return;
          converterResultsPending = false;
          pending.remove();
          extraMatches += renderConverterSuggestions(additions, query, null, searchIndex(index, query, 8));
          additions.hidden = !additions.childElementCount;
          updateSearchSummary(items, conversion, extraMatches);
        });
      }
      additions.hidden = !additions.childElementCount;
    }
  }
  const visibleItems = items.slice(0, catalogVisibleLimit);
  const previousCards = new Map([...grid.children].map(card => [card.dataset.calculatorId, card]));
  const visibleIds = new Set(visibleItems.map(definition => definition.id));
  for (const [id, card] of previousCards) {
    if (!visibleIds.has(id)) card.remove();
  }
  visibleItems.forEach((definition, index) => {
    const card = previousCards.get(definition.id) ?? createCalculatorCard(definition);
    const favorite = card.querySelector('.card-favorite');
    const saved = favorites.includes(definition.id);
    favorite.classList.toggle('liked', saved);
    favorite.setAttribute('aria-pressed', String(saved));
    favorite.setAttribute('aria-label', saved ? 'Remove ' + definition.title + ' from saved tools' : 'Save ' + definition.title);
    if (card !== grid.children[index]) grid.insertBefore(card, grid.children[index] || null);
  });
  if (matchMedia('(prefers-reduced-motion:no-preference)').matches && 'IntersectionObserver' in window) {
    printObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('print-arrived');
        printObserver.unobserve(entry.target);
      }
    });
    for (const row of grid.children) {
      if (!row.classList.contains('print-arrived')) printObserver.observe(row);
    }
  }
  const pagination = document.querySelector('#catalog-pagination');
  const pageStatus = document.querySelector('#catalog-page-status');
  const loadMore = document.querySelector('#catalog-load-more');
  const remaining = items.length - visibleItems.length;
  if (pagination) pagination.hidden = remaining <= 0;
  if (pageStatus) pageStatus.textContent = `Showing ${visibleItems.length} of ${items.length} calculators.`;
  if (loadMore) {
    const nextBatch = Math.min(CATALOG_PAGE_SIZE, remaining);
    loadMore.textContent = `Show ${nextBatch} more ${nextBatch === 1 ? 'tool' : 'tools'}`;

  }
  updateSearchSummary(items, conversion, extraMatches);
  const clear = document.querySelector('#clear-search');
  if (clear) clear.hidden = !activeQuery;
  const favoritesButton = document.querySelector('#favorites-filter');
  if (favoritesButton) {
    favoritesButton.setAttribute('aria-pressed', String(favoritesOnly));
    favoritesButton.replaceChildren(makeIcon('heart', 'ui-icon'), document.createTextNode(' Saved tools '));
    const countBadge = node('span', 'favorites-count', favorites.length);
    favoritesButton.append(countBadge);
  }
  const toolCount = document.querySelector('#hero-tool-count');
  if (toolCount) toolCount.textContent = formatNumber(calculators.length, { maximumFractionDigits: 0 });
  const catalogLabel = document.querySelector('#catalog-live-label');
  if (catalogLabel) catalogLabel.textContent = `${calculators.length} LIVE FORMULA CALCULATORS`;
}

function toggleFavorite(id, trigger) {
  const hadFocus = document.activeElement === trigger;
  favorites = favorites.includes(id) ? favorites.filter(item => item !== id) : [...favorites, id];
  storeFavorites();
  renderCatalog();
  if (hadFocus && !trigger.isConnected) document.querySelector('#favorites-filter')?.focus();
}

function renderFields() {
  const grid = document.querySelector('#field-grid');
  const status = document.querySelector('#field-status');
  const toggle = document.querySelector('#toggle-fields');
  if (!grid) return;
  const query = normalize(activeQuery);
  const visibleFields = !query ? FIELD_DIRECTORY : FIELD_DIRECTORY.filter(name => {
    const linkedTools = fieldToolMap.get(name) || [];
    const toolWords = linkedTools.map(definition => `${definition.title} ${definition.description} ${(definition.keywords || []).join(' ')}`).join(' ');
    const text = normalize(`${name} ${toolWords}`);
    return matchesSearchText(text, query);
  });
  const showHighlights = !activeQuery && !showAllFields;
  const shown = showHighlights ? visibleFields.filter(name => fieldPlates.has(name)) : visibleFields;
  grid.dataset.layout = showHighlights ? 'plates' : 'index';
  grid.replaceChildren();
  const mostTools = Math.max(1, ...Array.from(fieldToolMap.values(), tools => tools.length));
  for (const name of FIELD_DIRECTORY) {
    if (!shown.includes(name)) continue;
    const linked = fieldToolMap.get(name) || [];
    const card = node('a', `field-card${linked.length ? ' has-tools' : ''}`);
    card.href = fieldRoute(name);
    if (showHighlights) {
      const plate = node('span', 'field-plate');
      plate.dataset.figure = fieldPlates.get(name);
      plate.setAttribute('aria-hidden', 'true');
      plate.append(subjectPrint(plate.dataset.figure));
      card.append(plate);
    }
    const copy = node('span', 'field-copy');
    copy.append(node('strong', '', name));
    const count = node('span', 'field-count');
    if (linked.length) {
      count.append(node('b', '', String(linked.length)),
        node('span', '', linked.length === 1 ? 'related tool' : 'related tools'));
    } else {
      count.textContent = 'Research mapped · no live tools';
    }
    const scale = node('span', 'field-scale');
    scale.setAttribute('aria-hidden', 'true');
    scale.style.setProperty('--coverage', String(linked.length / mostTools));
    const arrow = node('span', 'field-arrow', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    card.append(copy, count, scale, arrow);
    grid.append(card);
  }
  if (status) status.textContent = activeQuery
    ? `${visibleFields.length} research ${visibleFields.length === 1 ? 'field' : 'fields'} match this search.`
    : showAllFields ? `Showing all ${FIELD_DIRECTORY.length} research field groups.` : 'Six fields to explore';
  if (toggle) {
    toggle.hidden = Boolean(activeQuery);
    toggle.setAttribute('aria-expanded', String(showAllFields));
    toggle.innerHTML = showAllFields ? 'Show highlights <span aria-hidden="true">↑</span>' : `View all ${FIELD_DIRECTORY.length} fields <span aria-hidden="true">↓</span>`;
  }
}

function showToast(message) {
  const toast = document.querySelector('#toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function scrollToContent(target, block = 'start') {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  target?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block });
}

function setupSearch() {
  const input = document.querySelector('#catalog-search');
  const form = document.querySelector('#calculatorSearchForm');
  document.querySelector('.browse-instruments')?.addEventListener('click', event => {
    event.preventDefault();
    focusCatalogSearch();
  });
  input?.addEventListener('input', () => {
    activeQuery = input.value.trim();
    activeCategory = 'All tools';
    favoritesOnly = false;
    catalogVisibleLimit = CATALOG_PAGE_SIZE;
    renderCatalog();
    renderFields();
  });
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    const submittedQuery = activeQuery;
    if (converterResultsPending && !converters && parseConversionPair(submittedQuery)) {
      await converterCatalogTask;
      if (activeQuery !== submittedQuery) return;
    }
    if (submittedQuery && !document.querySelector('#auraCalculatorGrid .calc-card')) {
      if (converterResultsPending && !converters) await converterCatalogTask;
      if (activeQuery !== submittedQuery) return;
      if (converterResultsPending) {
        const revision = catalogRevision;
        await converterIndexTask;
        if (revision !== catalogRevision) return;
      }
      const suggestions = document.querySelectorAll('#unified-search-additions:not([hidden]) a:not(.search-all-converters)');
      if (suggestions.length === 1) {
        suggestions[0].click();
        return;
      }
      if (suggestions.length > 1) {
        suggestions[0].focus();
        return;
      }
    }
    scrollToContent(document.querySelector('#explore'));
  });
  input?.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      const first = document.querySelector('#unified-search-additions:not([hidden]) a') || document.querySelector('#auraCalculatorGrid .calc-card');
      if (first) { event.preventDefault(); first.focus(); }
    }
    if (event.key === 'Escape') { clearSearch(); input.focus(); }
  });
  document.querySelector('#clear-search')?.addEventListener('click', clearSearch);
  document.querySelector('#reset-search')?.addEventListener('click', clearSearch);
  document.querySelector('#focus-search')?.addEventListener('click', focusCatalogSearch);
  document.querySelector('#favorites-filter')?.addEventListener('click', () => {
    favoritesOnly = !favoritesOnly;
    catalogVisibleLimit = CATALOG_PAGE_SIZE;
    renderCatalog();
  });
  document.querySelector('#catalog-load-more')?.addEventListener('click', () => {
    const firstNewIndex = catalogVisibleLimit;
    catalogVisibleLimit += CATALOG_PAGE_SIZE;
    renderCatalog();
    const cards = document.querySelector('#auraCalculatorGrid').children;
    cards[firstNewIndex]?.querySelector('.calc-card').focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== '/' && !(event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey))) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
    if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    focusCatalogSearch();
  });
}

function clearSearch() {
  activeQuery = '';
  favoritesOnly = false;
  activeCategory = 'All tools';
  catalogVisibleLimit = CATALOG_PAGE_SIZE;
  const input = document.querySelector('#catalog-search');
  if (input) input.value = '';
  renderCatalog();
  renderFields();
  input?.focus();
}

const sweepingMenuSheets = new Set();

function setMenuExpanded(expanded, focusFirst = false) {
  const button = document.querySelector('#mobile-menu-button');
  const nav = document.querySelector('#main-navigation');
  const header = nav.closest('.opening-header');
  button.setAttribute('aria-expanded', String(expanded));
  button.setAttribute('aria-label', expanded ? 'Close navigation menu' : 'Open navigation menu');
  nav.classList.toggle('open', expanded);
  nav.inert = !expanded;
  header.classList.toggle('is-menu-reversing', sweepingMenuSheets.size > 0);
  header.classList.toggle('is-menu-open', expanded);
  document.documentElement.classList.toggle('home-menu-open', expanded);
  document.querySelector('main').inert = expanded;
  if (expanded && focusFirst) nav.querySelector('a')?.focus({ preventScroll: true });
}

function focusCatalogSearch() {
  if (document.querySelector('dialog[open]')) return;
  if (document.querySelector('#mobile-menu-button').getAttribute('aria-expanded') === 'true') {
    setMenuExpanded(false);
  }
  document.querySelector('#catalog-search').focus({ preventScroll: true });
  scrollToContent(document.querySelector('#explore'));
}

function setupNavigation() {
  const button = document.querySelector('#mobile-menu-button');
  const nav = document.querySelector('#main-navigation');
  const planes = nav.closest('.opening-header').querySelector('.menu-planes');
  // Transform events track reversals without asking the browser to flush styles on tap.
  planes.addEventListener('transitionrun', event => {
    if (event.propertyName === 'transform' && event.target.parentElement === planes) sweepingMenuSheets.add(event.target);
  });
  function finishSweep(event) {
    if (event.propertyName === 'transform') sweepingMenuSheets.delete(event.target);
  }
  planes.addEventListener('transitionend', finishSweep);
  planes.addEventListener('transitioncancel', finishSweep);
  button?.addEventListener('click', event => setMenuExpanded(button.getAttribute('aria-expanded') !== 'true', event.detail === 0));
  nav?.addEventListener('click', event => {
    if (event.target.closest('a')) setMenuExpanded(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || button?.getAttribute('aria-expanded') !== 'true') return;
    setMenuExpanded(false);
    button.focus();
  });
  document.addEventListener('pointerdown', event => {
    if (button?.getAttribute('aria-expanded') === 'true' && !nav.contains(event.target) && !button.contains(event.target)) setMenuExpanded(false);
  });
  document.querySelector('#toggle-fields')?.addEventListener('click', () => {
    showAllFields = !showAllFields;
    renderFields();
  });
}

function setupLocale() {
  if (localeSelect && localeSupported.has(locale)) localeSelect.value = locale;
  document.addEventListener('nexora:locale-change', () => {
    const value = localeSelect?.value;
    if (localeSupported.has(value)) locale = value;
    renderCatalog();
    renderFields();
  });
}

function setupFeedbackPrefill() {
  const params = new URLSearchParams(location.search);
  const feedbackType = document.querySelector('#feedbackType');
  const message = document.querySelector('#feedbackMessage');
  if (params.has('feedback') && feedbackType) {
    const requested = params.get('feedback');
    feedbackType.value = ['idea', 'usability', 'calculation', 'accessibility'].includes(requested) ? requested : 'calculation';
    const calculatorId = params.get('calculator');
    if (message && calculatorId && calculatorById.has(calculatorId)) message.value = `Possible issue with ${calculatorById.get(calculatorId).title}: `;
    const field = params.get('field');
    if (message && field && FIELD_DIRECTORY.includes(field)) message.value = `Calculator suggestion for ${field}: `;
    setTimeout(() => scrollToContent(document.querySelector('#feedback')), 150);
  }
}

setupSearch();
setupNavigation();
setupLocale();
setupFeedbackPrefill();
renderCatalog();
renderFields();
