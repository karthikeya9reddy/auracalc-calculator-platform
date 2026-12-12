import { matchesSearchText } from './unified-search.mjs';

const input = document.querySelector('#field-directory-search');
const grid = document.querySelector('#field-directory-grid');
const status = document.querySelector('#field-directory-status');
const empty = document.querySelector('#field-directory-empty');
const cards = [...(grid?.querySelectorAll('[data-field-name]') || [])];

function normalize(value) {
  return String(value || '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

input?.addEventListener('input', () => {
  const query = normalize(input.value);
  let visible = 0;
  for (const card of cards) {
    const matches = matchesSearchText(card.dataset.fieldName, query);
    card.hidden = !matches;
    if (matches) visible += 1;
  }
  if (status) status.textContent = query ? `${visible} ${visible === 1 ? 'field' : 'fields'} match “${input.value.trim()}”.` : `Showing all ${cards.length} fields.`;
  if (empty) empty.hidden = visible > 0;
});

const menuButton = document.querySelector('#fieldDirectoryMenu');
const navigation = document.querySelector('#fieldDirectoryNavigation');
menuButton?.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  navigation?.classList.toggle('open', open);
});
navigation?.addEventListener('click', event => {
  if (!event.target.closest('a')) return;
  navigation.classList.remove('open');
  menuButton?.setAttribute('aria-expanded', 'false');
  menuButton?.setAttribute('aria-label', 'Open navigation menu');
});

if (grid && cards.length) {
  const layout = document.createElement('div');
  layout.className = 'field-browse-layout';
  const panel = document.createElement('aside');
  panel.className = 'field-inspector';
  panel.setAttribute('aria-label','Tools in the selected field');
  grid.before(layout);
  layout.append(grid,panel);
  let catalog;
  let selected;
  async function preview(card) {
    selected?.classList.remove('field-selected');
    selected = card;
    panel.replaceChildren();
    if (!card) return;
    card.classList.add('field-selected');
    catalog ??= import('/catalog/public/formula-registry.mjs').then(module => module.listPublicCalculators());
    const definitions = await catalog;
    if (card !== selected) return;
    const tools = definitions.filter(tool => tool.fields.some(field => field.toLowerCase() === card.dataset.fieldName));
    const title = document.createElement('strong');
    title.textContent = card.querySelector('strong')?.textContent || card.dataset.fieldName;
    panel.append(title);
    for (const tool of tools.slice(0,4)) {
      const link = document.createElement('a');
      link.href = '/calculators/' + tool.id + '/'; link.textContent = tool.title; panel.append(link);
    }
    const more = document.createElement('a');
    more.href = card.href; more.textContent = tools.length ? 'Open field directory' : 'View field coverage';panel.append(more);
  }
  for (const card of cards) {
    card.addEventListener('focus',()=>preview(card));
    card.addEventListener('pointerenter',()=>preview(card));
  }
  input?.addEventListener('input',()=>preview(cards.find(card=>!card.hidden)));
  preview(cards[0]);
}
