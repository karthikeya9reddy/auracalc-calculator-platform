import { CalculatorRegistry } from '../../src/calculation-core/registry.mjs';
import { unitConversionCalculators } from './unit-conversion-expansion.mjs';

export { unitConversionGroups } from './unit-conversion-expansion.mjs';
export const publicConverterDefinitions = unitConversionCalculators;

export const converterRegistry = new CalculatorRegistry();
for (const definition of publicConverterDefinitions) {
  converterRegistry.register(definition, { reuseFrozenDefinition: true });
}

export function listPublicConverters() {
  return converterRegistry.listPublished();
}
