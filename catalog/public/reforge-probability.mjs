import { CalculationError } from '../../src/calculation-core/index.mjs';
import { equation, sin, sout, qin, qout, D } from './equation-definition.mjs';

const count = (id,label,min=0,max=2000) => sin(id,label,'',{integer:true,min,max,allowMagnitudeWords:false});
const scalar = (id,label,max=1) => sin(id,label,'',{min:0,max});
const prob = (id,label) => sout(id,label);
const unit = value => [value,'1'];
const probability = value => unit(Math.min(1,Math.max(0,value)));
function reject(message, fieldId) {
  throw new CalculationError('PROBABILITY_DOMAIN',message,{fieldId});
}
function logChoose(n,k) {
  let logarithm=0;
  for(let i=1;i<=Math.min(k,n-k);i++) logarithm+=Math.log((n-i+1)/i);
  return logarithm;
}
function distribution(reference,spec) {
  return equation({
    discipline:'Probability and statistics',fields:['Statistics and data analysis','Mathematics and arithmetic'],
    category:'Probability', assumptions:['Use the sampling model and the event described below.'],
    limitations:['Probabilities are returned as fractions from 0 to 1. Extremely small probabilities can round to zero.'],
    exclusions:['Parameters are supplied by the user; fitting a model to observations is outside this calculation.'],
    citation:'R statistical computing documentation: '+reference,
    sourceUrl:'https://stat.ethz.ch/R-manual/R-devel/library/stats/html/'+reference+'.html',...spec,
  });
}

export const reforgeProbability = [
  distribution('Hypergeometric',{
    id:'hypergeometric-exact-count',title:'Sampling without replacement',
    description:'Find the probability of exactly k marked items in a uniformly drawn sample.',
    keywords:['hypergeometric','draw without replacement','marked items'],formula:'P(X=k) = C(M,k) C(N−M,n−k) / C(N,n).',
    inputs:[count('population','Population size',1),count('marked','Marked items'),count('draws','Items drawn'),count('hits','Requested marked items')],
    outputs:[prob('probability','Exact-count probability')],verificationCases:['Two draws from three marked and two unmarked yield exactly one marked with probability 0.6.'],
    solve({population,marked,draws,hits}) {
      if(marked>population) reject('Marked items exceed the population.','marked');
      if(draws>population) reject('The sample cannot exceed the population.','draws');
      const low=Math.max(0,draws-(population-marked)), high=Math.min(draws,marked);
      const p=hits<low || hits>high ? 0 : Math.exp(logChoose(marked,hits)+logChoose(population-marked,draws-hits)-logChoose(population,draws));
      return {outputs:{probability:probability(p)},steps:['Possible marked counts run from '+low+' to '+high+'.','Divide matching samples by all samples of the selected size.']};
    }}),
  distribution('Poisson',{
    id:'poisson-arrival-range',title:'Poisson arrivals in a count range',
    description:'Find the probability that the arrival count falls between two inclusive limits.',
    keywords:['Poisson interval','event count probability'],formula:'Sum exp(−λ) λᵏ/k! from the lower through the upper count.',
    assumptions:['Independent arrivals at constant mean rate in the chosen interval.'],
    inputs:[scalar('mean','Expected count in the interval',2000),count('low','Minimum count'),count('high','Maximum count')],
    outputs:[prob('probability','Inclusive probability')],verificationCases:['A zero mean gives count zero with certainty.','At mean one the chance of zero arrivals is 1/e.'],
    solve({mean,low,high}) {
      if(low>high) reject('Maximum count must be at least the minimum.','high');
      if(mean===0) return {outputs:{probability:unit(low===0?1:0)},steps:['Zero mean puts all probability at zero arrivals.']};
      const peak=Math.min(high,Math.max(low,Math.floor(mean)));
      let logMass=-mean;
      for(let i=1;i<=peak;i++) logMass+=Math.log(mean/i);
      let relative=1, term=1;
      for(let k=peak;k>low;k--){term*=k/mean;relative+=term;}
      term=1;
      for(let k=peak;k<high;k++){term*=mean/(k+1);relative+=term;}
      return {outputs:{probability:probability(Math.exp(logMass+Math.log(relative)))},steps:['Sum the masses for counts '+low+' through '+high+' around the largest mass in this interval.']};
    }}),
  distribution('Geometric',{
    id:'first-success-by-trial',title:'First success by a trial deadline',
    description:'Compare the chance of first succeeding on the last trial with the chance of succeeding by then.',
    keywords:['geometric waiting','first success'],formula:'P(T=n)=(1−p)ⁿ⁻¹p; P(T≤n)=1−(1−p)ⁿ.',
    assumptions:['Trials are independent with the same success probability p. Trials are numbered from one.'],
    inputs:[scalar('p','Success probability per trial'),count('n','Trial number',1,100000)],
    outputs:[prob('by','Success by deadline'),prob('on','First success on final trial')],
    verificationCases:['With p=0.5 and n=3 the two probabilities are 0.875 and 0.125.'],
    solve({p,n}) {
      const by=p===1?1:-Math.expm1(n*Math.log1p(-p));
      const on=n===1?p:p*Math.exp((n-1)*Math.log1p(-p));
      return {outputs:{by:probability(by),on:probability(on)},steps:['Take the complement of failing every trial for the deadline probability.']};
    }}),
  distribution('NegBinomial',{
    id:'trials-to-rth-success',title:'Trial of the rth success',
    description:'Find the probability that the rth success occurs on exactly the selected trial.',
    keywords:['negative binomial trials','Pascal distribution'],formula:'P(T=n)=C(n−1,r−1)pʳ(1−p)ⁿ⁻ʳ.',
    assumptions:['Independent trials use constant success probability; the final trial must succeed.'],
    inputs:[count('r','Required successes',1),count('n','Trial number',1),scalar('p','Success probability per trial')],
    outputs:[prob('on','Probability on this trial')],verificationCases:['Two successes ending on trial three for a fair coin have probability 0.25.'],
    solve({r,n,p}) {
      let value=0;
      if(r<=n && p===1) value=Number(r===n);
      else if(r<=n && p>0) value=Math.exp(logChoose(n-1,r-1)+r*Math.log(p)+(n-r)*Math.log1p(-p));
      return {outputs:{on:probability(value)},steps:['Require the first '+(n-1)+' trials to contain '+(r-1)+' successes and the final trial to succeed.']};
    }}),
  distribution('Bayes',{
    id:'bayes-odds-update',title:'Bayesian odds update',
    description:'Update finite prior odds with a supplied likelihood ratio and recover the posterior probability.',
    keywords:['Bayes posterior odds','likelihood ratio'],formula:'Posterior odds = prior odds × likelihood ratio; probability = odds/(1+odds).',
    citation:'Stanford Encyclopedia of Philosophy, Bayes’ Theorem, ratio form.',sourceUrl:'https://plato.stanford.edu/entries/bayes-theorem/',
    assumptions:['Odds and likelihood ratio refer to the same hypothesis against the same alternative. Both must be finite.'],
    inputs:[scalar('prior','Prior odds in favour (x to 1)',1e12),scalar('lr','Likelihood ratio',1e12)],
    outputs:[prob('posterior','Posterior probability'),sout('odds','Posterior odds in favour')],
    verificationCases:['Prior odds 1:4 and likelihood ratio 4 yield probability 0.5.'],
    solve({prior,lr}){const odds=prior*lr;return {outputs:{posterior:probability(odds/(1+odds)),odds:unit(odds)},steps:['Multiply prior odds by the evidence likelihood ratio, then convert odds to probability.']};}
  }),
  distribution('birthday',{
    id:'birthday-collision-probability',title:'Shared birthday probability',
    description:'Find the chance of at least one matching pair among independent draws from equally likely days or labels.',
    keywords:['birthday problem','collision probability'],formula:'P(match) = 1 − product from j=0 to n−1 of (1−j/d).',
    inputs:[count('n','People or draws',0,100000),count('d','Equally likely labels',1,100000)],
    outputs:[prob('match','At least one match')],verificationCases:['23 people and 365 equally likely days give about 0.5073.'],
    solve({n,d}) {
      let logDistinct=0;
      if(n<=d) for(let j=1;j<n;j++) logDistinct+=Math.log1p(-j/d);
      return {outputs:{match:probability(n>d?1:-Math.expm1(logDistinct))},steps:['Compute the chance that all draws are distinct and take its complement.']};
    }}),
  distribution('CouponCollector',{
    id:'coupon-collector-remaining',title:'Expected draws to complete a collection',
    description:'Estimate how many additional independent draws are needed to see every type given the types already collected.',
    keywords:['coupon collector','collect all types'],formula:'Expected remaining draws = d × H(d−k).',
    citation:'MIT Mathematics for Computer Science, expectation and the coupon collector.',sourceUrl:'https://courses.csail.mit.edu/6.042/spring18/mcs.pdf',
    assumptions:['Each draw returns exactly one uniformly chosen type. Already collected types can appear again.'],
    inputs:[count('types','Distinct types',1,100000),count('held','Types already held',0,100000)],
    outputs:[sout('draws','Expected additional draws')],verificationCases:['Two types, starting empty, need three draws on average.'],
    solve({types,held}){
      if(held>types) reject('Held types cannot exceed the collection size.','held');
      let draws=0;for(let missing=1;missing<=types-held;missing++) draws+=types/missing;
      return {outputs:{draws:unit(draws)},steps:['With m types missing, the expected wait for the next new type is '+types+'/m draws. Sum those waits.']};
    }}),
  distribution('Conditional',{
    id:'conditional-event-table',title:'Conditional probabilities from a two-way table',
    description:'Compare P(A given B) with P(B given A) from observed joint and exclusive counts.',
    keywords:['contingency table','conditional probability','joint probability'],formula:'P(A|B)=both/(both+B only); P(B|A)=both/(both+A only).',
    citation:'OpenStax Introductory Statistics 2e, Contingency Tables.',sourceUrl:'https://openstax.org/books/introductory-statistics-2e/pages/3-4-contingency-tables',
    inputs:[count('both','Both A and B',0,1e6),count('a','A only',0,1e6),count('b','B only',0,1e6),count('neither','Neither event',0,1e6)],
    outputs:[prob('agivenb','A given B'),prob('bgivena','B given A'),prob('joint','Joint probability')],
    verificationCases:['Counts 2, 3, 6, 9 give 0.25, 0.4 and 0.1.'],
    solve({both,a,b,neither}){
      if(!both && (!a || !b)) reject('Each conditioning event must have at least one observation.','both');
      return {outputs:{agivenb:probability(both/(both+b)),bgivena:probability(both/(both+a)),joint:probability(both/(both+a+b+neither))},
        steps:['Use the B total for A given B, the A total for B given A, and the full sample for the joint probability.']};
    }}),
  distribution('Exponential',{
    id:'exponential-waiting-quantile',title:'Exponential waiting-time quantile',
    description:'Find the time by which a chosen fraction of exponential waits will have ended.',
    keywords:['waiting time percentile','constant arrival rate'],formula:'t = −mean × ln(1−q).',
    inputs:[qin('mean','Mean waiting time',D.time,'s',['s','min','h'],{min:1e-9,max:1e12}),scalar('q','Desired cumulative probability')],
    outputs:[qout('time','Waiting-time quantile',D.time,'s',['s','min','h'])],verificationCases:['The median is the mean multiplied by ln 2.'],
    solve({mean,q}){
      if(q===1) reject('Choose a probability below 1; the upper endpoint is infinite.','q');
      return {outputs:{time:[-mean*Math.log1p(-q),'s']},steps:['Invert the exponential cumulative probability using the entered mean time.']};
    }}),
  distribution('Dice',{
    id:'two-dice-target-sum',title:'Target sum on two dice',
    description:'Count ordered face pairs giving a target total for two fair dice, including dice with different side counts.',
    keywords:['dice sum distribution','ordered pairs'],formula:'Count first-die faces a between max(1,t−bSides) and min(aSides,t−1).',
    citation:'OpenStax Introductory Statistics 2e, Probability Topics, sample spaces.',sourceUrl:'https://openstax.org/books/introductory-statistics-2e/pages/3-1-terminology',
    assumptions:['Independent fair dice have consecutive integer face labels starting at one.'],
    inputs:[count('a','First die faces',1,100000),count('b','Second die faces',1,100000),count('target','Target sum',0,200000)],
    outputs:[prob('probability','Probability of target'),sout('pairs','Matching face pairs')],
    verificationCases:['Two six-sided dice sum to seven in six of 36 outcomes.'],
    solve({a,b,target}){
      const lo=Math.max(1,target-b),hi=Math.min(a,target-1),pairs=Math.max(0,hi-lo+1);
      return {outputs:{probability:probability(pairs/(a*b)),pairs:unit(pairs)},steps:[pairs?'First-die faces '+lo+' through '+hi+' each give one matching second face.':'The target lies outside the dice support.']};
    }}),
  distribution('Weibull',{
    id:'weibull-lifetime-probability',title:'Weibull lifetime at a chosen age',
    description:'Compare the fraction expected to survive to a given age with the fraction expected to fail by then.',
    keywords:['reliability','time to failure','survival function'],
    formula:'S(t) = exp(−(t/scale)^shape), F(t) = 1 − S(t).',
    assumptions:['Lifetimes follow a two-parameter Weibull model starting at age zero. Shape and scale are known.'],
    inputs:[qin('age','Age',D.time,'s',['s','min','h'],{max:1e12}),
      qin('scale','Characteristic lifetime',D.time,'s',['s','min','h'],{min:1e-9,max:1e12}),
      sin('shape','Shape parameter','',{min:0.001,max:1000})],
    outputs:[prob('survival','Survival probability'),prob('failure','Failure probability')],
    verificationCases:['At the characteristic lifetime the survival probability is 1/e for every positive shape.'],
    solve({age,scale,shape}){
      const hazard=(age/scale)**shape;
      return {outputs:{survival:unit(Math.exp(-hazard)),failure:unit(-Math.expm1(-hazard))},
        steps:[shape===1?'The failure rate is constant.':shape<1?'The failure rate decreases with age.':'The failure rate increases with age.']};
    }}),
  distribution('Logistic',{
    id:'logistic-percentile-cutoff',title:'Logistic distribution percentile cutoff',
    description:'Find the cutoff below which a specified fraction of a logistic population falls.',
    keywords:['logit','quantile','logistic distribution'],
    formula:'x = location + scale × [ln(p) − ln(1−p)].',
    assumptions:['Observations follow a logistic distribution with the supplied location and positive scale.'],
    limitations:['The cutoff is on the same numerical scale as the location. Endpoint probabilities have no finite cutoff.'],
    inputs:[sin('location','Location','',{min:-1e12,max:1e12}),sin('scale','Scale','',{min:1e-12,max:1e12}),scalar('p','Fraction below cutoff')],
    outputs:[sout('cutoff','Cutoff')],verificationCases:['The median equals location. At p = 0.75 the cutoff exceeds the location by scale × ln(3).'],
    solve({location,scale,p}){
      if(p<=0 || p>=1) reject('Use a fraction strictly between zero and one.','p');
      const offset=scale*(Math.log(p)-Math.log1p(-p));
      return {outputs:{cutoff:unit(location+offset)},steps:['Start at the median '+location+' and add the scaled log odds of the selected fraction.']};
    }}),
];
