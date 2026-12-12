// Permit one edit in terms of at least five characters. Unit symbols use exact matching.
export function nearWord(query, word) {
  if (query.length < 5 || Math.abs(query.length - word.length) > 1) return false;
  if (query === word) return true;

  const [short, long] = query.length <= word.length ? [query, word] : [word, query];
  let difference = 0;
  while (difference < short.length && short[difference] === long[difference]) difference++;

  if (short.length !== long.length) return short.slice(difference) === long.slice(difference + 1);
  if (short.slice(difference + 1) === long.slice(difference + 1)) return true;
  return short[difference] === long[difference + 1] && short[difference + 1] === long[difference]
    && short.slice(difference + 2) === long.slice(difference + 2);
}
