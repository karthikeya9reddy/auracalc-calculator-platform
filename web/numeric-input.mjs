import { parseLocalizedNumber } from '../src/calculation-core/number-input.mjs';

const numericCharacters = /[^\p{Nd}eE+\-−.,/\s\u066B\u066C'’]/u;
const magnitudeCharacters = /[^\p{Nd}a-zA-Z+\-−.,/\s\u066B\u066C'’]/u;

/** Reformat valid values without reinterpreting their original decimal and grouping separators. */
export function formatNumericEntry(value, locale, sourceLocale = locale, options) {
  let number = value;
  if (typeof value !== 'number') {
    const text = String(value ?? '');
    if (!text.trim() || sourceLocale === locale) return text;
    try { number = parseLocalizedNumber(text, sourceLocale, options); }
    catch { return text; }
  }
  return new Intl.NumberFormat(locale, { useGrouping: false, maximumSignificantDigits: 17 }).format(number);
}

/** Keep localized numeric entry and allow scale words only on explicitly opted-in fields. */
export function configureNumericInput(input, { allowMagnitudeWords = false } = {}) {
  input.type = 'text';
  // Magnitude-enabled fields accept entries such as “123 million”; mobile
  // decimal keyboards would hide the letters users need for that format.
  input.inputMode = allowMagnitudeWords ? 'text' : 'decimal';
  input.autocomplete = 'off';
  input.spellcheck = false;

  input.addEventListener('beforeinput', event => {
    if (event.isComposing || !event.inputType?.startsWith('insert') || typeof event.data !== 'string') return;
    if ((allowMagnitudeWords ? magnitudeCharacters : numericCharacters).test(event.data)) event.preventDefault();
  });

  const validateCharacters = () => {
    input.setCustomValidity((allowMagnitudeWords ? magnitudeCharacters : numericCharacters).test(input.value)
      ? (allowMagnitudeWords ? 'Use digits, number separators, and supported scale words only.' : 'Use digits and number separators only.')
      : '');
  };

  input.addEventListener('input', validateCharacters);
  input.addEventListener('change', validateCharacters);
  validateCharacters();
  return input;
}

// Formatting controls can share the form without changing its calculation.
export function watchCalculationInputs(form, fields, onEdit, onInvalid = onEdit) {
  const names = new Set(fields.flatMap(field => [field.id, `${field.id}-unit`]));
  const watch = callback => event => {
    if (names.has(event.target.name)) callback();
  };
  const edit = watch(onEdit);
  form.addEventListener('input', edit);
  form.addEventListener('change', edit);
  // Native validation can prevent submit, and invalid doesn't bubble.
  form.addEventListener('invalid', watch(onInvalid), { capture: true });
}
