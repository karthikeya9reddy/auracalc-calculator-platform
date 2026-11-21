import { CalculationError } from './errors.mjs';
import { validateDefinition } from './definition.mjs';

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

function isDeeplyFrozen(value) {
  if (!value || typeof value !== 'object') return true;
  return Object.isFrozen(value) && Object.values(value).every(isDeeplyFrozen);
}

function snapshotDefinition(definition) {
  const {
    inputs = [], outputs = [], release = {}, references = [], assumptions = [],
    exclusions = [], warnings = [], limitations = [], verificationCases = [],
    method = {}, visualization, nextSteps = [], precision = {}, rounding = {},
    intendedAudience = '',
  } = definition;
  const metadata = JSON.parse(JSON.stringify({
    inputs, outputs, release, references, assumptions, exclusions, warnings,
    limitations, verificationCases, method, visualization, nextSteps, precision,
    rounding, intendedAudience,
  }));
  return deepFreeze({ ...definition, visualization: undefined, ...metadata });
}

export class CalculatorRegistry {
  #definitions = new Map();

  register(definition, { allowTestFixtures = false, reuseFrozenDefinition = false } = {}) {
    validateDefinition(definition);
    if (definition.visibility === 'test-only' && !allowTestFixtures) {
      throw new CalculationError('TEST_FIXTURE_NOT_ALLOWED', 'Test-only calculator definitions cannot be added to a production registry.');
    }
    if (this.#definitions.has(definition.id)) {
      throw new CalculationError('DUPLICATE_CALCULATOR_ID', 'A calculator with this identifier is already registered.', { calculatorId: definition.id });
    }
    // The generated catalog uses plain, deeply frozen metadata. Mutable
    // definitions still take the defensive snapshot path.
    const snapshot = reuseFrozenDefinition && isDeeplyFrozen(definition)
      ? definition
      : snapshotDefinition(definition);
    this.#definitions.set(snapshot.id, snapshot);
    return snapshot;
  }

  get(calculatorId) {
    const definition = this.#definitions.get(calculatorId);
    if (!definition) throw new CalculationError('UNKNOWN_CALCULATOR', 'No calculator is registered with this identifier.', { calculatorId });
    return definition;
  }

  list({ status, discipline } = {}) {
    return [...this.#definitions.values()].filter(definition => {
      if (status && definition.release.status !== status) return false;
      if (discipline && definition.discipline !== discipline) return false;
      return true;
    });
  }

  listPublished() {
    return [...this.#definitions.values()].filter(definition =>
      definition.visibility === 'public' && definition.release.status === 'published'
    );
  }
}
