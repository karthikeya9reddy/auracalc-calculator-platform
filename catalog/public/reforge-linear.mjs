import { CalculationError } from '../../src/calculation-core/index.mjs';
import { equation, sin, sout } from './equation-definition.mjs';

const entry = (id, label) => sin(id, label, '', {min:-1e100, max:1e100});
const matrix = [entry('a','First row, first coefficient'), entry('b','First row, second coefficient'),
  entry('c','Second row, first coefficient'), entry('d','Second row, second coefficient')];
const unit = value => [value, '1'];
const tolerance = 32 * Number.EPSILON;

function normalized(a,b,c,d) {
  const scale = Math.max(Math.abs(a),Math.abs(b),Math.abs(c),Math.abs(d));
  if (!scale) throw new CalculationError('ZERO_MATRIX','Enter a nonzero matrix.');
  return {scale, a:a/scale, b:b/scale, c:c/scale, d:d/scale};
}
function rejectSingular() {
  throw new CalculationError('NUMERICAL_RANK','The matrix is singular or too close to singular for a reliable answer.');
}
function linear(method,spec) {
  return equation({
    discipline:'Mathematics', fields:['Mathematics and arithmetic'], category:'Linear algebra',
    assumptions:['Entries are dimensionless real numbers.'],
    limitations:['Two rows and two columns. Near-singular systems may be rejected at working precision.'],
    exclusions:['Complex matrices and symbolic algebra are outside this method.'],
    sourceUrl:'https://numpy.org/doc/stable/reference/generated/numpy.linalg.'+method+'.html',
    citation:'NumPy linear algebra reference, '+method,...spec
  });
}
export const reforgeLinear = [
  linear('solve',{
    id:'pivoted-two-equation-system',title:'Two-equation system with pivoting',
    description:'Solve two simultaneous linear equations and check the residual in the original equations.',
    keywords:['simultaneous equations','partial pivoting','linear system'],
    formula:'Swap the rows when necessary, eliminate the first unknown and back-substitute.',
    inputs:[...matrix,entry('u','First right-hand side'),entry('v','Second right-hand side')],
    outputs:[sout('x','First unknown'),sout('y','Second unknown'),sout('residual','Largest absolute residual')],
    verificationCases:['A zero first pivot is resolved by exchanging the two equations.'],
    solve(input) {
      let {a,b,c,d,scale}=normalized(input.a,input.b,input.c,input.d);
      let u=input.u/scale, v=input.v/scale;
      const swap=Math.abs(c)>Math.abs(a);
      if (swap) { [a,c]=[c,a]; [b,d]=[d,b]; [u,v]=[v,u]; }
      if (Math.abs(a)<=tolerance) rejectSingular();
      const multiplier=c/a, pivot=d-multiplier*b;
      if (Math.abs(pivot)<=tolerance) rejectSingular();
      const y=(v-multiplier*u)/pivot, x=(u-b*y)/a;
      const residual=Math.max(Math.abs(input.a*x+input.b*y-input.u),Math.abs(input.c*x+input.d*y-input.v));
      return {outputs:{x:unit(x),y:unit(y),residual:unit(residual)},steps:[
        swap?'Exchanged rows to use the larger first pivot.':'Retained row order using the larger first pivot.',
        'Substitute both values into the original equations to check the residual.']};
    }
  }),
  linear('cond',{
    id:'matrix-infinity-condition',title:'Matrix sensitivity in the infinity norm',
    description:'Estimate sensitivity to input errors using the largest absolute row sum of a matrix and its inverse.',
    keywords:['condition number','matrix perturbation','ill conditioned'],
    formula:'κ∞(A) = ‖A‖∞ × ‖A⁻¹‖∞.',
    inputs:matrix,outputs:[sout('condition','Infinity-norm condition number'),sout('reciprocal','Reciprocal condition')],
    verificationCases:['Any nonzero multiple of the identity has condition number one.'],
    solve(input) {
      const {a,b,c,d}=normalized(input.a,input.b,input.c,input.d);
      const norm=Math.max(Math.abs(a)+Math.abs(b),Math.abs(c)+Math.abs(d));
      const adjointNorm=Math.max(Math.abs(d)+Math.abs(b),Math.abs(c)+Math.abs(a));
      const reciprocal=Math.abs(a*d-b*c)/(norm*adjointNorm);
      if (reciprocal<=tolerance) rejectSingular();
      return {outputs:{condition:unit(1/reciprocal),reciprocal:unit(reciprocal)},steps:[
        'Use absolute row sums for both the original and inverse matrices.',
        'Larger condition numbers allow greater amplification of relative input errors.']};
    }
  }),
  linear('cholesky',{
    id:'symmetric-cholesky-factor',title:'Cholesky factor of a symmetric matrix',
    description:'Recover the three entries of a lower triangular factor for a real positive definite matrix.',
    keywords:['square root matrix','Cholesky decomposition','positive definite'],
    formula:'A = LLᵀ, with positive diagonal entries in L.',
    inputs:[entry('a','Top-left entry'),entry('b','Shared off-diagonal entry'),entry('d','Bottom-right entry')],
    outputs:[sout('first','Upper-left factor entry'),sout('cross','Lower-left factor entry'),sout('last','Lower-right factor entry')],
    verificationCases:['The matrix with rows (4,2) and (2,10) gives factor entries 2, 1 and 3.'],
    solve(input) {
      const {a,b,d,scale}=normalized(input.a,input.b,input.b,input.d);
      if (a<=0 || d<=0) throw new CalculationError('POSITIVE_DEFINITE','Both diagonal entries must be positive.');
      const first=Math.sqrt(a), cross=b/first, remainder=d-cross*cross;
      if (remainder<=tolerance*d) throw new CalculationError('POSITIVE_DEFINITE','A reliable positive second pivot is required.');
      const rootScale=Math.sqrt(scale);
      return {outputs:{first:unit(rootScale*first),cross:unit(rootScale*cross),last:unit(rootScale*Math.sqrt(remainder))},
        steps:['The upper-right factor entry is zero.','Multiply the lower triangular factor by its transpose to recover the input.']};
    }
  })
];
