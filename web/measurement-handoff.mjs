import { convertValue, dimensionsEqual, getUnit } from '../src/calculation-core/index.mjs';

const preferred = {
  length: ['rectangle-area', 'right-triangle-hypotenuse', 'average-speed'],
  'ar-length': ['rectangle-area', 'right-triangle-hypotenuse'],
  area: ['tile-quantity-estimate', 'floor-screed-volume', 'paint-volume-coverage'],
  speed: ['kinetic-energy', 'kinetic-energy-from-mass-speed'],
};

export function measurementInputValue(reading, field) {
  if (!Number.isFinite(reading.canonicalValue) || field.semanticType || field.workflowFrom) return null;
  try {
    const source = getUnit(reading.canonicalUnit);
    const target = getUnit(field.canonicalUnit);
    if (!dimensionsEqual(source.dimension, field.dimension) || source.temperatureKind !== target.temperatureKind) return null;
    const value = convertValue(reading.canonicalValue, source.id, target.id);
    if (!Number.isFinite(value) || (field.integer && !Number.isSafeInteger(value)) ||
        value < (field.range?.min ?? -Infinity) || value > (field.range?.max ?? Infinity)) return null;
    return value;
  } catch {
    return null;
  }
}

export function measurementTargets(reading, definitions) {
  const preferredIds = preferred[reading.kind] ?? [];
  const rank = id => {
    const index = preferredIds.indexOf(id);
    return index >= 0 ? index : preferredIds.length;
  };
  return definitions.flatMap(definition => definition.inputs
    .filter(field => measurementInputValue(reading, field) !== null)
    .map(field => ({ definition, field })))
    .sort((a,b) => rank(a.definition.id) - rank(b.definition.id));
}
