import { CalculationError } from '../../src/calculation-core/index.mjs';
import { equation, sin, sout } from './equation-definition.mjs';

const common = {
  discipline: 'Number theory', category: 'Integer arithmetic', fields: ['Mathematics and arithmetic','Education, assessment, and learning'],
  citation: 'MIT OpenCourseWare, Theory of Numbers, lectures 2 and 5.',
  sourceUrl: 'https://ocw.mit.edu/courses/18-781-theory-of-numbers-spring-2012/pages/lecture-notes/',
  assumptions: ['Inputs are whole numbers. Moduli are positive.'],
  limitations: ['Inputs are bounded to one million to keep all intermediate integers exactly representable.'],
  exclusions: ['Fractions and approximate measurements are outside the model.'],
};
function integer(id, label, min = 0) {
  return sin(id, label, '', { min, max: 1_000_000, integer: true, allowMagnitudeWords: false });
}
function euclid(a, b) {
  let r = a, next = b, coefficient = 1, nextCoefficient = 0;
  while (next !== 0) {
    const q = Math.floor(r / next);
    [r, next] = [next, r - q * next];
    [coefficient, nextCoefficient] = [nextCoefficient, coefficient - q * nextCoefficient];
  }
  return { gcd: r, coefficient };
}
const mod = (a, m) => ((a % m) + m) % m;
export const integerArithmetic = [
  equation({
    ...common, id: 'greatest-common-divisor', title: 'Greatest common divisor',
    description: 'Find the largest equal group size that divides two counts exactly.',
    keywords: ['gcd','gcf','highest common factor','equal groups'],
    formula: 'gcd(a,b) = gcd(b, a mod b). Stop when the remainder is zero.',
    inputs: [integer('a','First count'), integer('b','Second count')], outputs: [sout('factor','Largest common factor')],
    verificationCases: ['48 and 18 give 6.', '0 and 17 give 17.'],
    solve({a,b}) {
      if (!a && !b) throw new CalculationError('UNBOUNDED_FACTOR','Every positive integer divides zero. Enter at least one nonzero count.');
      const {gcd} = euclid(a,b);
      return {outputs:{factor:[gcd,'1']}, steps:[`Divide both counts into groups of ${gcd}.`,`The counts contain ${a/gcd} and ${b/gcd} whole groups.`]};
    },
  }),
  equation({
    ...common, id:'modular-multiplicative-inverse', title:'Modular multiplicative inverse',
    description:'Find the multiplier that leaves remainder one after modular multiplication.',
    keywords:['inverse mod','modular arithmetic','multiplicative inverse'],
    formula:'Find an integer x with ax ≡ 1 (mod m) using the extended Euclidean algorithm.',
    inputs:[integer('a','Integer',-1_000_000),integer('m','Modulus',2)], outputs:[sout('inverse','Least nonnegative inverse')],
    verificationCases:['3 modulo 11 has inverse 4.', '6 modulo 9 has no inverse.'],
    solve({a,m}) {
      const {gcd,coefficient}=euclid(mod(a,m),m);
      if(gcd!==1) throw new CalculationError('NO_INVERSE',`The greatest common divisor is ${gcd}. An inverse requires coprime inputs.`);
      const x=mod(coefficient,m);
      return {outputs:{inverse:[x,'1']},steps:[`Reduce ${a} modulo ${m} to ${mod(a,m)}.`,`Check: ${a} × ${x} has remainder 1 modulo ${m}.`]};
    },
  }),
  equation({
    ...common, fields:['Mathematics and arithmetic','Project management and operations research'], id:'simultaneous-remainders', title:'Simultaneous remainder solver',
    description:'Find when two repeating cycles first coincide, including cycles that share factors.',
    keywords:['Chinese remainder theorem','crt','periodic schedules','congruences'],
    formula:'For x = a + mk, solve mk ≡ b − a (mod n). A solution exists exactly when gcd(m,n) divides b − a.',
    inputs:[integer('a','First offset',-1_000_000),integer('m','First period',1),integer('b','Second offset',-1_000_000),integer('n','Second period',1)],
    outputs:[sout('first','First nonnegative coincidence'),sout('period','Repeat interval')],
    verificationCases:['2 modulo 3 and 3 modulo 5 coincide at 8 and repeat every 15.', '2 modulo 6 and 8 modulo 12 coincide at 8 and repeat every 12.'],
    solve({a,m,b,n}) {
      const {gcd,coefficient}=euclid(m,n);
      if ((b-a)%gcd!==0) throw new CalculationError('NO_COINCIDENCE',`Offsets differ by ${b-a}, which is not divisible by the shared factor ${gcd}.`);
      const k=mod((b-a)/gcd*coefficient,n/gcd);
      const period=m*(n/gcd), first=mod(a+m*k,period);
      return {outputs:{first:[first,'1'],period:[period,'1']},steps:[`The periods share factor ${gcd}.`,`The first coincidence is ${first}: its remainders are ${mod(first,m)} and ${mod(first,n)}.`,`Add multiples of ${period} to find later coincidences.`]};
    },
  }),
];
