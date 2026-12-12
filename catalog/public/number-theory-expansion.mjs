import { CalculationError } from '../../src/calculation-core/index.mjs';
import { equation, sin, sout } from './equation-definition.mjs';

const field = (id,label,min=1,max=1e6) => sin(id,label,'',{min,max,integer:true,allowMagnitudeWords:false});
const number = field('n','Positive integer');
const answer = (id, label) => [sout(id,label)];
function factors(n) {
  const result=[];
  for(let p=2;p*p<=n;p+=p===2?1:2) {
    let exponent=0;
    while(n%p===0) { n/=p; exponent++; }
    if(exponent) result.push([p,exponent]);
  }
  if(n>1) result.push([n,1]);
  return result;
}
function factorText(parts) {
  return parts.map(([p,e])=>e===1?String(p):p+'^'+e).join(' × ') || '1';
}
function modPower(a,k,n) {
  let result=1;
  while(k>0) {
    if(k%2===1) result=result*a%n;
    a=a*a%n; k=Math.floor(k/2);
  }
  return result;
}
function totient(n) {
  let count=n;
  for(const [p] of factors(n)) count-=count/p;
  return count;
}
function result(id,value,steps,representation) {
  return {outputs:{[id]:[value,'1']},steps,representation};
}
function tool(spec) {
  return equation({
    discipline:'Number theory',category:'Integer arithmetic',
    fields:['Mathematics and arithmetic','Education, assessment, and learning'],
    assumptions:['Inputs are exact whole numbers in the displayed range.'],
    exclusions:['Fractional input and arbitrary-precision computation are outside this tool.'],
    limitations:['The supported input bound is one million to keep integer products exact.'],
    citation:'MIT OpenCourseWare, Theory of Numbers, lectures on primes, arithmetic functions, orders and continued fractions.',
    sourceUrl:'https://ocw.mit.edu/courses/18-781-theory-of-numbers-spring-2012/pages/lecture-notes/',
    ...spec,
  });
}
export const numberTheoryExpansion=[
  tool({id:'prime-factorization',title:'Prime factorization',description:'Split an integer into primes and see their multiplicities.',
    keywords:['prime factors','factor tree'],formula:'Repeated division by prime candidates leaves either 1 or a final prime.',
    inputs:[field('n','Integer to factor',2)],outputs:answer('count','Prime factors including repetitions'),
    verificationCases:['360 = 2^3 × 3^2 × 5.','A prime has one factor including multiplicity.'],
    solve({n}) {const parts=factors(n), text=factorText(parts);return result('count',parts.reduce((s,[,e])=>s+e,0),[n+' = '+text],text);}
  }),
  tool({id:'positive-divisor-count',title:'Positive divisor count',description:'Count all positive divisors of a whole number, including one and the number itself.',
    keywords:['number of factors','tau function'],formula:'For prime powers p^e multiply (e+1) across the factorization.',
    inputs:[number],outputs:answer('count','Positive divisors'),verificationCases:['36 has nine divisors.','1 has one divisor.'],
    solve({n}) {const parts=factors(n);return result('count',parts.reduce((s,[,e])=>s*(e+1),1),[n+' = '+factorText(parts),'Each exponent can be chosen from zero through its multiplicity.']);}
  }),
  tool({id:'euler-totient',title:'Euler totient',description:'Count the integers from one through n that are relatively prime to n.',
    keywords:['phi function','coprime count'],formula:'φ(n) = n × product of (1 − 1/p) over distinct prime divisors.',
    inputs:[number],outputs:answer('count','Coprime integers'),verificationCases:['φ(12) = 4.','φ(1) = 1.'],
    solve({n}) {return result('count',totient(n),['Use the distinct primes in '+factorText(factors(n))+'.','Remove the corresponding fractions of multiples in sequence.']);}
  }),
  tool({id:'integer-base-representation',title:'Integer base representation',description:'Write a signed decimal integer in any base from 2 through 36.',
    keywords:['binary','hexadecimal','radix','convert integer'],formula:'Digit d at place k contributes d × base^k. A leading minus sign is separate from the digits.',
    citation:'ECMAScript, Number.prototype.toString(radix).',sourceUrl:'https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-number.prototype.tostring',
    inputs:[field('n','Decimal integer',-1e6),field('base','Output base',2,36)],outputs:answer('digits','Digits excluding sign'),
    verificationCases:['255 is FF in base 16.','Zero uses one digit.'],
    solve({n,base}) {const digits=Math.abs(n).toString(base).toUpperCase();const text=(n<0?'-':'')+digits;return result('digits',digits.length,[n+' in base '+base+' is '+text+'.'],text);}
  }),
  tool({id:'finite-continued-fraction',title:'Finite continued fraction',description:'Expand a nonnegative rational number into its canonical sequence of integer quotients.',
    keywords:['rational continued fraction','euclidean quotients'],formula:'Take the integer quotient. Replace the fraction by denominator/remainder until the remainder vanishes.',
    inputs:[field('a','Numerator',0),field('b','Denominator')],outputs:answer('count','Quotient terms'),
    verificationCases:['43/19 = [2; 3, 1, 4].','8/4 = [2].'],
    solve({a,b}) {const terms=[],steps=[];while(b){const q=Math.floor(a/b),r=a%b;terms.push(q);steps.push(a+' = '+q+' × '+b+' + '+r);a=b;b=r;}
      return result('count',terms.length,steps,'['+terms[0]+(terms.length>1?'; '+terms.slice(1).join(', '):'')+']');}
  }),
  tool({id:'farey-neighbors',title:'Farey neighbors',description:'Find the reduced fractions immediately on either side of an interior fraction at a chosen denominator limit.',
    keywords:['rational approximation','farey sequence'],formula:'Adjacent fractions have determinant one. Choose the largest allowed denominator in each congruence class.',
    citation:'Berkeley Math Circle, Farey Sequence I.',sourceUrl:'https://mathcircle.berkeley.edu/sites/default/files/handouts/2021/Int%20I%20Farey%20I.pdf',
    inputs:[field('a','Reduced numerator'),field('b','Reduced denominator',2),field('n','Maximum denominator',2)],
    outputs:[sout('left','Left denominator'),sout('right','Right denominator')],
    verificationCases:['At order 5 the neighbors of 1/2 are 2/5 and 3/5.','At order 3 the neighbors of 1/3 are 0/1 and 1/2.'],
    solve({a,b,n}) {
      if(a>=b||b>n) throw new CalculationError('OUTSIDE_SEQUENCE','Choose an interior fraction with denominator at most the sequence order.');
      const inverse=modPower(a,totient(b)-1,b);
      if(a*inverse%b!==1) throw new CalculationError('NOT_REDUCED','Reduce the fraction before finding its neighbors.');
      const v=n-(n-inverse)%b, residue=b-inverse, y=n-(n-residue)%b;
      const text=(a*v-1)/b+'/'+v+' < '+a+'/'+b+' < '+(a*y+1)/b+'/'+y;
      return {outputs:{left:[v,'1'],right:[y,'1']},representation:text,steps:[text,'Both adjacent determinants equal one and neither pair has a mediant within the denominator limit.']};
    }
  }),
  tool({id:'multiplicative-order',title:'Multiplicative order',description:'Find the first positive exponent returning a residue to one modulo a chosen integer.',
    keywords:['modular powers','residue cycle'],formula:'The order divides φ(m). Remove prime factors of the candidate exponent while the modular power remains one.',
    inputs:[field('a','Base',0),field('m','Modulus',2)],outputs:answer('order','First returning exponent'),
    verificationCases:['The order of 2 modulo 7 is 3.','The residue 1 has order 1.'],
    solve({a,m}) {let order=totient(m);
      if(modPower(a,order,m)!==1) throw new CalculationError('NO_ORDER','The base and modulus must be coprime.');
      for(const [p] of factors(order)) while(order%p===0 && modPower(a,order/p,m)===1) order/=p;
      return result('order',order,[a+'^'+order+' has remainder 1 modulo '+m+'.','No proper divisor of this exponent returns the residue to one.']);}
  })
];
