// Only continuous, single-output comparisons with a known physical meaning are
// registered here. The calculation engine evaluates each sample in entered units.
const profiles = new Map([
  ['simple-pendulum-period', ['length', 'period']],
  ['kinetic-energy', ['speed', 'kinetic-energy']],
  ['hydrostatic-gauge-pressure', ['depth', 'gauge-pressure']],
  ['rectangle-area', ['length', 'area']],
]);

export function sampleSensitivity(definition, result, rawInputs, evaluate, locale) {
  const profile = profiles.get(definition.id);
  if (!profile) return null;
  const [inputId, outputId] = profile;
  const entered = result.inputs[inputId];
  if (!(entered?.enteredValue > 0)) return null;
  const samples = [];
  for (let step = -4; step <= 4; step++) {
    const input = entered.enteredValue * (1 + step / 8);
    const inputs = { ...rawInputs, [inputId]: { value: input, unit: entered.enteredUnit } };
    const value = evaluate(definition, inputs, { locale }).outputs[outputId].value;
    if (!Number.isFinite(value)) return null;
    samples.push({ input, value });
  }
  return { inputId, outputId, samples };
}

export function createSensitivityControl(definition, result, rawInputs, evaluate, locale, unitSymbol) {
  if (!profiles.has(definition.id)) return null;
  const control = document.createElement('details');
  control.className = 'sensitivity';
  const summary = document.createElement('summary');
  summary.textContent = 'Explore input sensitivity';
  control.append(summary);
  control.addEventListener('toggle', () => {
    if (!control.open || control.childElementCount > 1) return;
    let study;
    try { study = sampleSensitivity(definition, result, rawInputs, evaluate, locale); }
    catch { /* One or more samples fell outside this instrument’s valid range. */ }
    const caption = document.createElement('p');
    control.append(caption);
    if (!study) {
      caption.textContent = 'This comparison needs a positive input with valid values from half to one and a half times its current value.';
      return;
    }
    const { inputId, outputId, samples } = study;
    const field = definition.inputs.find(input => input.id === inputId);
    const output = definition.outputs.find(item => item.id === outputId);
    const format = new Intl.NumberFormat(locale, { maximumSignificantDigits: 5 });
    const readout = document.createElement('output');
    const label = document.createElement('label');
    const range = document.createElement('input');
    range.type = 'range';
    range.min = '0'; range.max = '8'; range.step = '1'; range.value = '4';
    label.textContent = field.label;
    label.append(range);
    const ns = 'http://www.w3.org/2000/svg';
    const plot = document.createElementNS(ns, 'svg');
    plot.setAttribute('viewBox', '0 0 320 110');
    plot.setAttribute('aria-hidden', 'true');
    const values = samples.map(sample => sample.value);
    const min = Math.min(...values);
    const span = Math.max(...values) - min;
    const points = samples.map(({ value }, i) => [12 + 37*i, span ? 99 - 86*((value-min)/span) : 55]);
    const curve = document.createElementNS(ns, 'polyline');
    curve.setAttribute('points', points.map(point => point.join(',')).join(' '));
    const marker = document.createElementNS(ns, 'circle');
    marker.setAttribute('r', '4.5');
    const dots = document.createElementNS(ns, 'g');
    dots.classList.add('sample-points');
    for (const [x, y] of points) {
      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
      dot.setAttribute('r', 2.8);
      dots.append(dot);
    }
    plot.append(curve, dots, marker);
    const pointsOnly = document.createElement('button');
    pointsOnly.type = 'button';
    pointsOnly.className = 'plot-mode';
    pointsOnly.textContent = 'Points only';
    pointsOnly.setAttribute('aria-pressed', 'false');
    pointsOnly.addEventListener('click', () => {
      const enabled = pointsOnly.getAttribute('aria-pressed') !== 'true';
      pointsOnly.setAttribute('aria-pressed', String(enabled));
      curve.classList.toggle('omit-line', enabled);
    });
    caption.textContent = 'Sweep one input from 50% to 150% of its entered value. Other inputs stay fixed. Your saved calculation uses the original values.';
    const update = () => {
      const i = Number(range.value);
      const sample = samples[i];
      const text = format.format(sample.input) + ' ' + unitSymbol(result.inputs[inputId].enteredUnit)
        + ' → ' + output.label + ' ' + format.format(sample.value) + ' ' + unitSymbol(output.canonicalUnit);
      readout.textContent = text;
      range.setAttribute('aria-valuetext', text);
      marker.setAttribute('cx', String(points[i][0]));
      marker.setAttribute('cy', String(points[i][1]));
    };
    range.addEventListener('input', update);
    control.append(pointsOnly, plot, label, readout);
    update();
  });
  return control;
}

