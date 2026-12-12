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

const coordinate = (id, label) => qin(id, label, D.length, 'm', ['m', 'cm', 'ft'], {min:-1e12, max:1e12});
const lengthResult = (id,label) => qout(id,label,D.length,'m',['m','cm','ft']);
const point = (id,label) => [coordinate(id+'x',label+' x'), coordinate(id+'y',label+' y')];

function segmentArea(radius, angle) {
  // Use the series for θ − sin θ to retain precision near external tangency.
  const difference = angle < 0.01 ? angle ** 3 * (1/6 - angle ** 2 / 120 + angle ** 4 / 5040) : angle - Math.sin(angle);
  return radius ** 2 * difference / 2;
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
      return {outputs: {area: [segmentArea(radius, angle), 'm2']},
        steps: ['Convert the arc sweep to radians.', 'Subtract the signed triangle area from the sector area.']};
    },
  }),
  geometry('Inradius', {
    id:'triangle-inradius', title:'Triangle inradius from three sides',
    description:'Fit a circle tangent to all three sides of a triangle.',
    keywords:['incircle radius','inscribed circle'], formula:'r = area / semiperimeter, using the three side lengths.',
    inputs:[length('a','First side'),length('b','Second side'),length('c','Third side')],
    outputs:[lengthResult('radius','Incircle radius')], verificationCases:['A 3–4–5 triangle has inradius 1.','Collinear sides have no interior.'],
    solve(values) {
      const [a,b,c] = [values.a,values.b,values.c].sort((u,v)=>v-u);
      const gap = c-(a-b);
      if (gap <= 0) throw new CalculationError('INVALID_TRIANGLE','The two shorter sides must together exceed the longest side.');
      // Factor the area before taking roots to retain the small term in a thin triangle.
      const radius = 0.5*Math.sqrt(gap)*Math.sqrt(c+(a-b))*Math.sqrt((a+(b-c))/(a+(b+c)));
      return {outputs:{radius:[radius,'m']},steps:['Check the triangle inequality.', 'Divide the triangle area by half its perimeter.']};
    },
  }),
  geometry('Circumcenter', {
    id:'triangle-circumcenter', title:'Triangle circumcenter and radius',
    description:'Locate the centre of the circle through three points on a flat coordinate grid.',
    keywords:['perpendicular bisector intersection','circumcircle'], formula:'Solve two perpendicular-bisector equations in coordinates relative to A.',
    inputs:[...point('a','Vertex A'),...point('b','Vertex B'),...point('c','Vertex C')],
    outputs:[lengthResult('x','Centre x'),lengthResult('y','Centre y'),lengthResult('radius','Circumradius')],
    limitations:['Repeated vertices or a normalized determinant within 32 machine epsilons of zero give an unreliable centre.'],
    verificationCases:['A right triangle has its circumcenter at the midpoint of its hypotenuse.','Collinear vertices are rejected.'],
    solve({ax,ay,bx,by,cx,cy}) {
      const scale = Math.max(Math.abs(bx-ax),Math.abs(by-ay),Math.abs(cx-ax),Math.abs(cy-ay));
      if (!scale) throw new CalculationError('COINCIDENT_VERTICES','Enter three distinct vertices.');
      const u=(bx-ax)/scale, v=(by-ay)/scale, w=(cx-ax)/scale, z=(cy-ay)/scale;
      const cross = u*z-v*w;
      if (Math.abs(cross)<=32*Number.EPSILON) throw new CalculationError('COLLINEAR_VERTICES','The vertices are collinear or too close to collinear for a reliable centre.');
      const first=u*u+v*v, second=w*w+z*z;
      const dx=scale*(first*z-second*v)/(2*cross), dy=scale*(u*second-w*first)/(2*cross);
      return {outputs:{x:[ax+dx,'m'],y:[ay+dy,'m'],radius:[Math.hypot(dx,dy),'m']},
        steps:['Move the origin to vertex A and normalize the side vectors.', 'Intersect the perpendicular bisectors, then measure the distance back to A.']};
    },
  }),
  geometry('Point-LineDistance2-Dimensional', {
    id:'point-to-segment-distance', title:'Nearest point on a line segment',
    description:'Measure the shortest distance from a point to a finite segment and locate the nearest point.',
    keywords:['point to segment distance','clamped projection'], formula:'Project P onto AB and clamp the distance along AB to the endpoints.',
    inputs:[...point('p','Query point'),...point('a','Start A'),...point('b','End B')],
    outputs:[lengthResult('distance','Shortest distance'),lengthResult('x','Nearest x'),lengthResult('y','Nearest y')],
    verificationCases:['Above a horizontal segment, an interior projection gives the perpendicular distance.','Coincident endpoints define one point.'],
    solve({px,py,ax,ay,bx,by}) {
      const dx=bx-ax, dy=by-ay, span=Math.hypot(dx,dy);
      const ux=span ? dx/span : 0, uy=span ? dy/span : 0;
      const along=Math.min(span,Math.max(0,(px-ax)*ux+(py-ay)*uy));
      const x=along===span ? bx : ax+along*ux, y=along===span ? by : ay+along*uy;
      return {outputs:{distance:[Math.hypot(px-x,py-y),'m'],x:[x,'m'],y:[y,'m']},
        steps:[!span ? 'Both endpoints coincide.' : along===0 || along===span ? 'The nearest point is an endpoint.' : 'The perpendicular projection lies inside the segment.']};
    },
  }),
  geometry('Circle-CircleIntersection', {
    id:'two-disk-overlap',title:'Overlap area of two disks',
    description:'Find the area shared by two circles from their radii and centre spacing.',
    keywords:['circle intersection area','lens area'],formula:'Add the circular segment areas on each side of their shared chord.',
    inputs:[length('r','First radius'),length('s','Second radius'),length('d','Centre spacing')],
    outputs:[qout('overlap','Shared area',L2,'m2',['m2','ft2'])],
    verificationCases:['Concentric disks share the entire smaller disk.','Touching disks share zero area.'],
    solve({r,s,d}) {
      const large=Math.max(r,s), small=Math.min(r,s);
      let overlap, step;
      // Subtract similarly sized values first to preserve the internal tangency margin.
      const internalGap = small >= large/2 ? d-(large-small) : small+(d-large);
      if (d === 0 || internalGap <= 0) {
        overlap=Math.PI*small**2; step='The smaller disk is contained in the larger one.';
      } else if (d-large >= small) {
        overlap=0; step='The disks are separate or touch at a single point.';
      } else {
        const gap=small-(d-large);
        const sweep=(radius, height)=>4*Math.asin(Math.sqrt(Math.min(1,Math.max(0,height/(2*radius)))));
        const hLarge=gap*(internalGap/d)/2;
        const hSmall=gap*((d+(large-small))/d)/2;
        overlap=segmentArea(large,sweep(large,hLarge))+segmentArea(small,sweep(small,hSmall));
        step='Compute the two segment heights from the common chord, then add their areas.';
      }
      return {outputs:{overlap:[overlap,'m2']},steps:[step]};
    },
  }),
];
