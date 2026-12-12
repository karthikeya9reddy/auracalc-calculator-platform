// Browsing families preserve canonical category names on calculator and field pages.
export const TOPIC_FAMILIES = Object.freeze([
  { name: 'Mathematics and statistics', topics: [
    'Averages', 'Descriptive statistics', 'Geometry', 'Integer arithmetic', 'Linear algebra', 'Percentages',
    'Probability', 'Ratios', 'Sequences', 'Statistics', 'Triangle geometry', 'Vectors',
  ] },
  { name: 'Money and business', topics: [
    'Annuities', 'Business metrics', 'Business planning', 'Everyday money', 'Finance estimates', 'Growth analysis',
    'Inventory planning', 'Loan planning', 'Production throughput', 'Retention scenarios', 'Return analysis',
    'Revenue scenarios', 'Unit economics',
  ] },
  { name: 'Home, travel and learning', topics: [
    'Cooking', 'Food labels', 'Garden estimates', 'Grades and study planning', 'Practical planning',
    'Time and motion', 'Transportation estimates', 'Travel estimates',
  ] },
  { name: 'Construction and materials', topics: [
    'Beam statics', 'Earthworks', 'Elastic stability study', 'Geotechnical engineering', 'Material estimates',
    'Material properties', 'Materials takeoff', 'Mechanics of materials', 'Pipe geometry', 'Roof geometry',
    'Section geometry', 'Site geometry', 'Stormwater estimate', 'Surface finishing estimates', 'Water estimates',
  ] },
  { name: 'Motion and machines', topics: [
    'Actuator planning', 'Circular motion', 'Fleet capacity', 'Gears', 'Kinematics', 'Machines and mechanisms',
    'Mechanics', 'Motion', 'Rotating machinery', 'Rotating motion', 'Rotational mechanics', 'Simple machines',
    'Vehicle mechanics', 'Work and power',
  ] },
  { name: 'Energy, heat and fluids', topics: [
    'Building heat flow', 'Compressible flow basics', 'Energy', 'Energy and household', 'Energy estimates',
    'Energy systems', 'Fluid mechanics', 'Gas laws', 'Heat transfer', 'HVAC estimates', 'Hydraulic actuators',
    'Hydraulic systems', 'Momentum flow', 'Pipe flow', 'Power', 'Thermal physics', 'Thermodynamics', 'Ventilation',
  ] },
  { name: 'Electricity and electronics', topics: [
    'AC power', 'Capacitors', 'Circuit fundamentals', 'Circuit transients', 'Current and conductors',
    'Electrical basics', 'Electrical energy', 'Electrical power', 'Magnetic energy', 'Power supply performance',
    'Three-phase power',
  ] },
  { name: 'Computing and digital media', topics: [
    'AI infrastructure', 'AI operating costs', 'Capacity planning', 'Compute planning', 'Data engineering',
    'Data sizing', 'Display geometry', 'IPv4 capacity', 'Media storage', 'Model evaluation', 'Model memory planning',
    'Model sizing', 'Network estimates', 'Parallel performance', 'Reliability metrics',
    'Render planning', 'Storage planning', 'VFX and animation',
  ] },
  { name: 'Chemistry and resources', topics: [
    'Acid-base chemistry', 'Chemistry', 'Nutrient estimates', 'Ore and samples', 'Process ratios',
    'Sample calculations', 'Slurry balance', 'Solution concentration', 'Solutions', 'Stoichiometry', 'Yield estimates',
  ] },
  { name: 'Physics, optics and space', topics: [
    'Astronomy tools', 'Camera motion', 'Light and photons', 'Orbital mechanics', 'Oscillations',
    'Oscillations and signals', 'Photography', 'Quantum physics', 'Radioactive decay', 'Special relativity',
    'Waves', 'Waves and signals',
  ] },
]);

const crossLists = new Map([
  ['Triangle geometry', 'Geometry'], ['Roof geometry', 'Geometry'], ['Section geometry', 'Geometry'],
  ['Pipe geometry', 'Geometry'], ['Site geometry', 'Geometry'], ['Display geometry', 'Geometry'],
  ['Circular motion', 'Motion'], ['Kinematics', 'Motion'], ['Rotating motion', 'Motion'],
  ['Energy and household', 'Energy'], ['Energy estimates', 'Energy'], ['Energy systems', 'Energy'],
]);

const percentLabel = /\bpercent(?:age)?\b|\(\s*%\s*\)/i;
const percentFormula = /\bpercent(?:age)?\b|\d+\s*%|\(\s*%\s*\)/i;

function usesPercent(tool) {
  const quantities = [...(tool.inputs ?? []), ...(tool.outputs ?? [])];
  return quantities.some(field => field.unitLabel === '%' || percentLabel.test(field.label ?? ''))
    || percentLabel.test(tool.title ?? '')
    || percentFormula.test(tool.method?.description ?? '');
}

/** A tool can appear in additional browse topics without acquiring a second URL. */
export function topicsForTool(tool) {
  if (!tool.category) return [];
  const topics = new Set([tool.category]);
  if (tool.catalogKind !== 'converter') {
    const related = crossLists.get(tool.category);
    if (related) topics.add(related);
    if (usesPercent(tool)) topics.add('Percentages');
  }
  return [...topics];
}
