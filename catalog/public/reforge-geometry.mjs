import { CalculationError } from '../../src/calculation-core/index.mjs';
import { D, L2, L3, equation, positive, qin, qout, sout } from './equation-definition.mjs';

const length = (id, label) => qin(id, label, D.length, 'm', ['m', 'cm', 'ft'], { max: 1e12 });
const volume = qout('volume', 'Volume', L3, 'm3', ['m3', 'ft3']);
const area = qout('area', 'Segment area', L2, 'm2', ['m2', 'ft2']);

function geometry(reference, spec) {
  return equation({
    discipline: 'Geometry', fields: ['Mathematics and arithmetic'], category: 'Geometry',
    citation: 'Wolfram MathWorld, ' + reference.replace(/([a-z])([A-Z])/g, '$1 $2'),
    sourceUrl: 'https://mathworld.wolfram.com/' + reference + '.html',
    assumptions: ['Dimensions describe the ideal Euclidean shape specified here.'],
    limitations: ['Results inherit the uncertainty of the supplied dimensions.'],
    exclusions: ['Wall thickness and material allowances are outside this model.'],
    ...spec,
  });
}

export const reforgeGeometry = [
  geometry('SphericalCap', {
    id: 'spherical-cap-volume', title: 'Spherical cap volume',
    description: 'Find the volume cut from a sphere by a flat plane using the sphere radius and cap height.',
    keywords: ['dome volume', 'sphere slice'], formula: 'V = πh²(R − h/3).',
    inputs: [length('radius', 'Sphere radius'), length('height', 'Cap height')],
    outputs: [volume], verificationCases: ['A hemisphere of radius 3 m has volume 18π m³.', 'A cap of zero height has zero volume.'],
    solve({radius, height}) {
      positive(radius, 'radius', 'Sphere radius');
      if (height > 2 * radius) throw new CalculationError('CAP_HEIGHT', 'Cap height cannot exceed the sphere diameter.', {fieldId:'height'});
      return {outputs: {volume: [Math.PI * height ** 2 * (radius - height / 3), 'm3']},
        steps: ['Measure the cap height perpendicular to the cutting plane.', 'Multiply πh² by the sphere radius minus one third of that height.']};
    },
  }),
  geometry('ConicalFrustum', {
    id: 'conical-frustum-volume', title: 'Conical frustum volume',
    description: 'Calculate the capacity of a tapered circular shape using its two end radii and perpendicular height.',
    keywords: ['truncated cone', 'tapered container'], formula: 'V = πh(R² + Rr + r²)/3.',
    inputs: [length('base', 'First end radius'), length('top', 'Second end radius'), length('height', 'Perpendicular height')],
    outputs: [volume], verificationCases: ['Equal 2 m radii and 3 m height give 12π m³.', 'A zero end radius gives cone volume.'],
    solve({base, top, height}) {
      return {outputs: {volume: [Math.PI * height * (base ** 2 + base * top + top ** 2) / 3, 'm3']},
        steps: ['Use the distance between the parallel end faces.', 'Integrate the circular cross-section as the radius changes linearly between ends.']};
    },
  }),
  geometry('Ellipse', {
    id: 'ellipse-eccentricity', title: 'Ellipse eccentricity',
    description: 'Determine how elongated an ellipse is from its two perpendicular semi-axis lengths.',
    limitations: ['Semi-axes within one relative machine epsilon are treated as equal.'],
    keywords: ['ellipticity', 'focal distance ratio'], formula: 'e = √[((a − b)/a)(1 + b/a)], where a ≥ b.',
    inputs: [length('axis1', 'First semi-axis'), length('axis2', 'Second semi-axis')],
    outputs: [sout('eccentricity', 'Eccentricity')], verificationCases: ['Semi-axes 5 and 4 give 0.6.', 'A circle gives zero.'],
    solve({axis1, axis2}) {
      positive(axis1, 'axis1', 'First semi-axis');
      positive(axis2, 'axis2', 'Second semi-axis');
      const a = Math.max(axis1, axis2), b = Math.min(axis1, axis2);
      // Equivalent lengths entered in different units can differ by one rounding step.
      const relativeGap = (a-b)/a;
      const eccentricity = relativeGap <= Number.EPSILON ? 0 : Math.sqrt(relativeGap*(1+b/a));
      return {outputs: {eccentricity: [eccentricity, '1']},
        steps: ['Take the longer semi-axis as a.', 'Divide the centre-to-focus distance by a. Equal axes place the focus at the centre.']};
    },
  }),
  geometry('CircularSegment', {
    id: 'circular-segment-area', title: 'Circular segment area',
    description: 'Find the area between a chord and its arc, including arcs greater than a semicircle.',
    keywords: ['segment of disk', 'chord area'], formula: 'A = R²(θ − sin θ)/2, with θ in radians.',
    inputs: [length('radius', 'Circle radius'), qin('angle', 'Angle swept by the selected arc', D.planeAngle, 'rad', ['rad','deg'], {max:2*Math.PI})],
    outputs: [area], verificationCases: ['A half-turn cuts the disk in half.', 'A tiny positive angle retains a positive area.'],
    solve({radius, angle}) {
      positive(radius, 'radius', 'Circle radius');
      // Direct subtraction loses significant digits near zero.
      const difference = angle < 0.01 ? angle ** 3 * (1/6 - angle ** 2 / 120 + angle ** 4 / 5040) : angle - Math.sin(angle);
      return {outputs: {area: [radius ** 2 * difference / 2, 'm2']},
        steps: ['Convert the arc sweep to radians.', 'Subtract the signed triangle area from the sector area.']};
    },
  }),
];
