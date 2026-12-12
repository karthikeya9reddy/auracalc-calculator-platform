export function rows(text, header) {
  const [first, ...lines] = text.trim().replace(/^\uFEFF/, '').split(/\r?\n/);
  if (first !== header) throw new Error('Expected CSV header ' + header);
  return lines.filter(line => line.trim()).map(line => {
    const cells = line.split(',');
    if (cells.length !== header.split(',').length) throw new Error('Unexpected CSV column count.');
    return cells;
  });
}

export function number(text, label) {
  if (!text.trim() || !Number.isFinite(Number(text))) throw new Error('Invalid ' + label);
  return Number(text);
}
