import test from 'node:test';
import assert from 'node:assert/strict';
import { executeCalculation } from '../../src/calculation-core/index.mjs';
import { reforgePlanning } from '../../catalog/public/reforge-planning.mjs';
function run(i,...values) {
  const tool=reforgePlanning[i];
  return executeCalculation(tool,Object.fromEntries(tool.inputs.map((field,j)=>[field.id,{value:values[j],unit:field.canonicalUnit}])));
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,[a,b].join(' vs '));
test('board plan agrees with sequential cuts, including exact ends and partial final kerfs',()=>{
  for(let stock=1;stock<=25;stock++) for(let piece=1;piece<=8;piece++) for(let kerf=0;kerf<=3;kerf++) {
    let left=stock,pieces=0,cuts=0;
    while(left>=piece){left-=piece;pieces++;if(left){cuts++;left=Math.max(0,left-kerf);}}
    const value=run(0,stock,piece,kerf).outputs;
    assert.deepEqual([value.pieces.value,value.cuts.value,value.offcut.value],[pieces,cuts,left]);
  }
  near(run(0,0.3,0.1,0).outputs.pieces.value,3);
});
test('garden rows agree with enumerated grid centres including narrow beds',()=>{
  for(const width of [.3,1,1.5,3]) for(const depth of [.4,Math.sqrt(3),4]) {
    let count=0, occupied=0;
    for(let row=0;row*Math.sqrt(3)/2<=depth;row++){
      let inRow=0;
      for(let x=row%2/2;x<=width;x++) inRow++;
      count+=inRow;if(inRow)occupied++;
    }
    const values=run(1,width,depth,1).outputs;
    assert.deepEqual([values.plants.value,values.rows.value],[count,occupied]);
  }
  assert.throws(()=>run(1,10000,10000,.000001));
});
test('folded booklet spreads cover each page once and put consecutive pages across the fold',()=>{
  for(let n=1;n<=25;n++){
    const pages=[];
    for(let sheet=1;sheet<=Math.ceil(n/4);sheet++){
      const result=run(2,n,sheet);
      const labels=result.intermediates.representation.match(/blank|\d+/g);
      pages.push(...labels.filter(p=>p!=='blank').map(Number));
      if(sheet===1)assert.equal(labels[1],'1');
      if(labels[2]!=='blank')assert.equal(Number(labels[2]),Number(labels[1])+1);
    }
    assert.deepEqual(pages.sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i+1));
    assert.throws(()=>run(2,n,Math.ceil(n/4)+1));
  }
});
test('fabric panel starts preserve the motif and the last panel needs no extra repeat',()=>{
  near(run(3,2.1,.5,3).outputs.total.value,7.1);
  for(const repeat of [0,.2,.5]) for(const cut of [1,1.1,2.3]) for(const panels of [1,3,7]){
    let end=cut;
    for(let p=1;p<panels;p++){let start=end;if(repeat){let mark=0;while(mark+1e-9<end)mark+=repeat;start=mark;}end=start+cut;}
    const result=run(3,cut,repeat,panels).outputs;
    near(end,result.total.value);near(end-panels*cut,result.waste.value);
  }
});
test('shelf openings reconstruct the cabinet width and fence spans obey the maximum',()=>{
  for(let bays=1;bays<=10;bays++){
    const {opening,dividers}=run(4,2,bays,.02).outputs;
    near(bays*opening.value+dividers.value*.02,2);
  }
  assert.throws(()=>run(4,1,5,.25));
  for(let length=1;length<=16;length++){
    const {posts,spacing}=run(5,length,3).outputs;
    near((posts.value-1)*spacing.value,length);
    assert.ok(spacing.value<=3 && (posts.value-2)*3<length);
  }
});

test('equal rises reconstruct the floor height with the smallest permitted number',()=>{
  for(const rise of [0.1,1.8,2.8,3.1]) for(const maximum of [.12,.18,.2]){
    const {risers,actual,treads}=run(6,rise,maximum).outputs;
    near(risers.value*actual.value,rise);
    near(treads.value,risers.value-1);
    assert.ok(actual.value<=maximum+1e-12 && (risers.value-1)*maximum<rise);
  }
});
test('box orientation recovers an exact tiling and reports a reproducible grid for other containers',()=>{
  for(const edges of [[1,2,3],[2,3,1],[3,1,2]]) {
    const {boxes,across,deep,layers}=run(7,6,4,3,...edges).outputs;
    assert.equal(boxes.value,12);
    assert.equal(across.value*deep.value*layers.value,12);
  }
  assert.equal(run(7,2,2,2,3,1,1).outputs.boxes.value,0);
  assert.throws(()=>run(7,10000,10000,10000,.000001,.000001,.000001));
});
