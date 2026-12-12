import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';
import { listPublicCalculators, listPublicConverters } from '../catalog/public/index.mjs';
import { MEASUREMENT_TOOLS } from '../web/measurement-search.mjs';
import * as current from '../web/unified-search.mjs';

const checkout = process.argv[2] || 'ff218719';
const baselineSource = execFileSync('git', ['show', checkout + ':web/unified-search.mjs'], {encoding:'utf8'});
const baseline = await import('data:text/javascript;base64,' + Buffer.from(baselineSource).toString('base64'));
const definitions = [...listPublicCalculators(), ...listPublicConverters(), ...MEASUREMENT_TOOLS];
const queries = [
  ['exact', 'Rectangle area and perimeter', 'rectangle-area'],
  ['exact', 'Hydrostatic gauge pressure', 'hydrostatic-gauge-pressure'],
  ['typo', 'rectangel area', 'rectangle-area'],
  ['typo', 'simultaneous remaindres', 'simultaneous-remainders'],
  ['incomplete', 'rectang', ['rectangle-area', 'rectangular-prism-volume']],
  ['synonym', 'ball volume', 'sphere-volume'],
  ['ambiguous', 'pressure', ['pressure-from-force-area', 'hydrostatic-gauge-pressure']],
  ['ambiguous', 'tile', ['tile-quantity-estimate', 'tile-packages-needed']],
  ['engineering', 'beam bending', 'elastic-beam-bending-stress'],
  ['engineering', 'force over area', 'pressure-from-force-area'],
  ['engineering', 'voltage divided by current', 'ohms-law'],
  ['engineering', 'how much water flows through the pipe per second', 'volumetric-flow-rate'],
  ['engineering', 'the water pressure five metres below the surface', 'hydrostatic-gauge-pressure'],
  ['everyday', 'I want to find how much percentage my salary increased', 'percentage-change'],
  ['everyday', 'How many tiles do I need for my room?', 'tile-quantity-estimate'],
  ['everyday', 'How quickly is this moving?', 'average-speed'],
  ['everyday', 'I need enough paint for two coats on a wall', 'paint-volume-coverage'],
  ['everyday', 'What will this cost after 20 percent off?', 'discount-price'],
  ['everyday', 'how much is a 15 percent tip on the bill', 'tip-calculator'],
  ['everyday', 'find the travelling speed from distance and time', 'average-speed'],
  ['measurement', 'what size is this in my photo', 'photo'],
  ['measurement', 'How fast am I going right now?', 'speed'],
  ['unit', '500 N to lbf', 'convert-newtons-to-pounds-force'],
  ['unit', '12 ft in m', 'convert-feet-to-meters'],
  ['unit', '-40°C to °F', 'convert-degrees-celsius-to-degrees-fahrenheit'],
  ['unit', '5km to metres', 'convert-kilometers-to-meters'],
  ['unit', '8 MB to Mb', 'convert-megabytes-decimal-to-megabits-decimal'],
  ['unit', '8 Mb to MB', 'convert-megabits-decimal-to-megabytes-decimal'],
  ['unit', '20 MW to W', 'convert-megawatts-to-watts'],
  ['unit', 'm^2 → ft^2', 'convert-square-meters-to-square-feet'],
  ['unit typo', 'micorvolts to mV', 'convert-microvolts-to-millivolts'],
  ['incompatible', '10 kg to meters', null],
  ['unsupported', '20 mW to watts', null],
  ['negative control', 'unicorn passport', null],
];

const comparisons = [
  {name:'baseline', api: baseline},
  {name:'current', api: current},
].map(run=>({...run,index:run.api.makeSearchIndex(definitions), timings:[], matched:0}));
for(let iteration=0;iteration<15;iteration++){
  for(const [kind,query,expected] of queries){
    const order = iteration % 2 ? comparisons : [...comparisons].reverse();
    for(const run of order){
      const start=performance.now();
      const first=run.api.searchIndex(run.index,query)[0]?.id ?? null;
      if(iteration>=3) run.timings.push(performance.now()-start);
      if(iteration!==0) continue;
      if ((Array.isArray(expected) ? expected : [expected]).includes(first)) run.matched++;
      else (run.failures ??= []).push({kind,query,expected,returned:first});
    }
  }
}
const result = Object.fromEntries(comparisons.map(({name,timings,matched,failures=[]})=>{
  timings.sort((a,b)=>a-b);
  const quantile = value => +timings[Math.floor(timings.length*value)].toFixed(2);
  return [name,{acceptedFirstResult:matched,medianMs:quantile(.5),p95Ms:quantile(.95),failures}];
}));
console.log(JSON.stringify({
  note:'Warm mixed-index Node timings. The mobile browser, DOM rendering and real-world relevance are outside this benchmark.',
  checkout,definitions:definitions.length,queries:queries.length,...result
},null,2));
