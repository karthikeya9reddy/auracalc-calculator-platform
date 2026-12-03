import { CalculationError } from '../../src/calculation-core/index.mjs';
import { D, equation, qin, qout, sin, sout } from './equation-definition.mjs';

const length = (id,label,allowZero=false) => qin(id,label,D.length,'m',['m','cm','mm','ft','in'],{min:allowZero?0:0.000001,max:10000});
const distance = (id,label) => qout(id,label,D.length,'m',['m','cm','mm','ft','in']);
const integer = (id,label) => sin(id,label,'',{integer:true,min:1,max:100000,allowMagnitudeWords:false});
const units = n => [n,'1'];
const metres = n => [n,'m'];
function boundary(x) {
  const nearest=Math.round(x);
  return Math.abs(nearest-x)<=4*Number.EPSILON*Math.max(1,Math.abs(x)) ? nearest : x;
}
function safeCount(n) {
  if (!Number.isSafeInteger(n)) throw new CalculationError('COUNT_RANGE','The count exceeds the exact whole-number range.');
  return units(n);
}
function plan(spec) {
  return equation({discipline:'Practical mathematics',fields:['Mathematics and arithmetic'],
    category:'Practical planning',exclusions:['Site preparation, tolerances and installation allowances are outside the calculation.'],
    limitations:['Ideal dimensions are used. Check actual material sizes before ordering.'],
    citation:'ECMAScript Language Specification, Math.ceil and Math.floor, integer rounding semantics.',
    sourceUrl:'https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-math.ceil',...spec});
}
export const reforgePlanning = [
  plan({id:'board-cut-yield',fields:['Mathematics and arithmetic','Skilled trades'],title:'Identical board cuts with kerf',
    description:'Plan the number of equal pieces obtainable from one board, including the material lost to the blade.',
    keywords:['wood cutting list','saw blade width','offcut'],formula:'An exact end fit uses one fewer separating cut. A final trim may consume the entire remaining offcut.',
    citation:'Woodworker’s Journal, What’s in a Word? Kerf is the width of a cut.',sourceUrl:'https://www.woodworkersjournal.com/whats-in-a-word/',
    assumptions:['Stock ends are usable, pieces have equal lengths and cuts are perpendicular. A blade may overhang the far end.'],
    inputs:[length('stock','Usable board length'),length('piece','Finished piece length'),length('kerf','Blade kerf',true)],
    outputs:[sout('pieces','Finished pieces'),sout('cuts','Cuts'),distance('offcut','Usable offcut')],
    verificationCases:['A 10 m board yields three 3 m pieces at 0.5 m kerf using two cuts.','A piece longer than the board gives zero pieces.'],
    solve({stock,piece,kerf}) {
      const pieces=Math.floor(boundary((stock+kerf)/(piece+kerf)));
      const tail=stock-pieces*piece-Math.max(0,pieces-1)*kerf;
      const exact=Math.abs(tail)<=4*Number.EPSILON*stock;
      const cuts=pieces && exact ? pieces-1 : pieces;
      return {outputs:{pieces:units(pieces),cuts:units(cuts),offcut:metres(Math.max(0,stock-pieces*piece-cuts*kerf))},
        steps:[pieces+' pieces fit using '+cuts+' cuts.',exact?'The last piece ends at the stock edge.':'Allow for the final trim when separating the last piece.']};
    }}),
  plan({id:'staggered-planting-grid',fields:['Mathematics and arithmetic','Agriculture and crop science'],title:'Staggered planting grid',
    description:'Count planting positions row by row inside a rectangular bed with alternating half-spacing offsets.',
    keywords:['triangular planting layout','garden row spacing'],formula:'Row pitch is √3/2 times the within-row spacing. Alternate rows start half a spacing farther along.',
    assumptions:['Enter the usable distances between centre limits, after subtracting border margins. Begin at the lower-left corner.'],
    citation:'Virginia Cooperative Extension, Intensive Gardening Methods, equidistant plant spacing.',
    sourceUrl:'https://www.soiltest.vt.edu/content/pubs_ext_vt_edu/en/426/426-335/426-335.html',
    inputs:[length('width','Usable row length'),length('depth','Usable bed depth'),length('spacing','Plant centre spacing')],
    outputs:[sout('plants','Plant positions'),sout('rows','Occupied rows'),distance('pitch','Row pitch')],
    verificationCases:['At unit spacing, a 2 by 1 bed holds 3 + 2 positions.','A narrow bed can have empty offset rows.'],
    solve({width,depth,spacing}) {
      const pitch=spacing*Math.sqrt(3)/2;
      const rows=1+Math.floor(boundary(depth/pitch));
      const full=1+Math.floor(boundary(width/spacing)), offset=1+Math.floor(boundary(width/spacing-.5));
      const evenRows=Math.ceil(rows/2),oddRows=Math.floor(rows/2);
      return {outputs:{plants:safeCount(evenRows*full+oddRows*offset),rows:units(evenRows+(offset?oddRows:0)),pitch:metres(pitch)},
        steps:['Starting rows hold '+full+' plants; offset rows hold '+offset+'.','Count centres on both usable boundaries.']};
    }}),
  plan({id:'booklet-sheet-imposition',fields:['Mathematics and arithmetic','Manufacturing and industrial engineering'],title:'Folded booklet sheet layout',
    description:'Find the front and back page pairs on any sheet of a folded booklet, including blank pages.',
    keywords:['saddle stitch','booklet imposition','printers spreads'],formula:'Round logical pages up to a multiple of four and pair outermost with innermost page numbers.',
    assumptions:['One left-bound, two-up saddle-stitched signature. Count sheets from the outside. Blank pages follow the content.'],
    citation:'Adobe InDesign, Booklet types: 2-up saddle stitch.',sourceUrl:'https://helpx.adobe.com/indesign/desktop/print/print-booklets/booklet-types.html',
    inputs:[integer('pages','Content pages'),integer('sheet','Sheet to inspect (outside = 1)')],outputs:[sout('sheets','Sheets'),sout('blanks','Blank pages')],
    verificationCases:['16 pages, outer sheet: front 16 and 1, back 2 and 15.','One content page needs three blanks.'],
    solve({pages,sheet}) {
      const sheets=Math.ceil(pages/4), padded=sheets*4;
      if(sheet>sheets) throw new CalculationError('SHEET_RANGE','Choose a sheet from 1 to '+sheets+'.',{fieldId:'sheet'});
      const low=2*sheet-1, high=padded-low+1, label=n=>n>pages?'blank':String(n);
      const front=[high,low].map(label).join(' | '), back=[low+1,high-1].map(label).join(' | ');
      return {outputs:{sheets:units(sheets),blanks:units(padded-pages)},representation:'Front '+front+' · Back '+back,
        steps:['Folded sheets hold four pages each.','Sheet '+sheet+' from outside: front '+front+'; back '+back+'.']};
    }}),
  plan({id:'matched-fabric-panels',fields:['Mathematics and arithmetic','Skilled trades'],title:'Pattern-matched fabric length',
    description:'Find the continuous roll length for successive panels that start at the same vertical pattern position.',
    keywords:['drapery fabric repeat','curtain panel yardage'],formula:'Use the next whole repeat between starts; the final panel needs only its actual cut length.',
    assumptions:['The roll starts on the desired motif. Use identical panels one across, with hems already included. A zero repeat means plain fabric.'],
    citation:'Workroom Tech, Calculating Yardage, vertical repeats and adjusted cut length.',sourceUrl:'https://www.workroomtech.com/post/30-minutes-with-workroom-tech-episode-41-calculating-yardage',
    inputs:[length('cut','Cut length per panel'),length('repeat','Vertical pattern repeat',true),integer('panels','Panel count')],
    outputs:[distance('total','Minimum roll length'),distance('waste','Pattern alignment waste')],
    verificationCases:['Three 2.1 m cuts on a 0.5 m repeat need 7.1 m.','One panel needs no alignment gap.'],
    solve({cut,repeat,panels}) {
      const stride=repeat?Math.ceil(boundary(cut/repeat))*repeat:cut;
      const waste=(panels-1)*Math.max(0,stride-cut);
      return {outputs:{total:metres(cut*panels+waste),waste:metres(waste)},steps:['Panel starts are spaced '+stride+' m apart.','The last cut ends at its finished cut length.']};
    }}),
  plan({id:'equal-shelf-bays',fields:['Mathematics and arithmetic','Everyday conversions, cooking, and household projects'],title:'Equal shelf bay spacing',
    description:'Divide an interior width into equal openings and locate the first divider face.',
    keywords:['cabinet partitions','shelf divider layout'],formula:'Opening = (clear inside width − divider thickness × (bay count − 1)) / bay count.',
    assumptions:['The entered width is between the two outside walls. Only the internal dividers use this allowance.'],
    citation:'Metandum, equal compartments with divider thickness.',sourceUrl:'https://metandum.com/guides/equal-compartments-thickness/',
    inputs:[length('width','Clear inside width'),integer('bays','Number of bays'),length('thickness','Divider thickness')],
    outputs:[distance('opening','Clear bay width'),sout('dividers','Internal dividers')],
    verificationCases:['1 m and four bays with 0.02 m dividers gives 0.235 m openings.','One bay has no dividers.'],
    solve({width,bays,thickness}) {
      const clear=width-(bays-1)*thickness;
      if(clear<=0) throw new CalculationError('NO_OPENING','The dividers leave no usable opening.');
      return {outputs:{opening:metres(clear/bays),dividers:units(bays-1)},steps:['Subtract the internal divider widths, then divide the remaining space equally.']};
    }}),
  plan({id:'open-fence-post-layout',fields:['Mathematics and arithmetic','Construction estimating and quantity surveying'],title:'Fence posts on an open run',
    description:'Count end and intermediate posts, then find the actual spacing for a straight fence run.',
    keywords:['fence panels','post spacing','fence post count'],formula:'Spans = ceiling(run / maximum spacing); posts = spans + 1.',
    assumptions:['One straight open run with a post at each end, no gates, turns or shared posts. Choose the allowable spacing independently.'],
    inputs:[length('run','Run length'),length('maximum','Maximum post spacing')],outputs:[sout('posts','Posts'),distance('spacing','Equal spacing')],
    verificationCases:['A 10 m run with at most 3 m spacing has five posts at 2.5 m.','One span uses two end posts.'],
    solve({run,maximum}) {
      const spans=Math.ceil(boundary(run/maximum));
      return {outputs:{posts:units(spans+1),spacing:metres(run/spans)},steps:['Round the span count up, then add one post to close the open run.']};
    }}),
  plan({id:'equal-stair-riser-layout',fields:['Mathematics and arithmetic','Architecture and building design'],title:'Equal stair riser layout',
    description:'Divide a measured floor-to-floor rise into equal risers using your chosen maximum height.',
    keywords:['number of steps','floor to floor rise'],formula:'Risers = ceiling(total rise / chosen maximum); actual rise = total rise / risers.',
    assumptions:['One straight flight with the upper floor serving as the last landing. Enter a maximum obtained for your own project.'],
    limitations:['Layout arithmetic only. Headroom, tread depth, landings, accessibility, structural design and local requirements need separate checks.'],
    inputs:[length('rise','Floor-to-floor rise'),length('maximum','Chosen maximum riser height')],
    outputs:[sout('risers','Risers'),distance('actual','Equal riser height'),sout('treads','Intermediate treads')],
    verificationCases:['A 2.8 m rise with a 0.18 m limit gives 16 equal rises of 0.175 m.','One rise has no intermediate tread.'],
    solve({rise,maximum}) {
      const risers=Math.ceil(boundary(rise/maximum));
      return {outputs:{risers:units(risers),actual:metres(rise/risers),treads:units(risers-1)},
        steps:['Round up to keep each rise within the entered maximum.', 'Use the upper floor as the landing after the last riser.']};
    }}),
  plan({id:'uniform-box-packing',fields:['Mathematics and arithmetic','Logistics and supply chain'],title:'Box packing by orientation',
    description:'Compare six ways to orient identical rectangular boxes inside a larger container.',
    keywords:['carton fit','moving box packing','rectangular packing'],formula:'For each orientation, multiply the three whole box counts. Choose the largest product.',
    assumptions:['Container dimensions are internal. All boxes share one axis-aligned orientation and can be rotated freely.'],
    limitations:['Mixed orientations, nesting, weight, clearance and load stability are outside this layout.'],
    inputs:[length('width','Container width'),length('depth','Container depth'),length('height','Container height'),
      length('a','Box side A'),length('b','Box side B'),length('c','Box side C')],
    outputs:[sout('boxes','Boxes fitting'),sout('across','Across'),sout('deep','Deep'),sout('layers','Layers')],
    verificationCases:['A 6 × 4 × 3 container fits twelve 1 × 2 × 3 boxes.','If any box direction is too long in every orientation the count is zero.'],
    solve({width,depth,height,a,b,c}) {
      const sides={A:a,B:b,C:c};
      let best=-1, counts, order;
      for(const permutation of ['ABC','ACB','BAC','BCA','CAB','CBA']){
        const grid=[width,depth,height].map((edge,i)=>Math.floor(boundary(edge/sides[permutation[i]])));
        const count=grid.reduce((n,value)=>n*value,1);
        if(count>best){best=count;counts=grid;order=permutation;}
      }
      return {outputs:{boxes:safeCount(best),across:units(counts[0]),deep:units(counts[1]),layers:units(counts[2])},
        steps:['Best uniform orientation across width, depth and height: '+order.split('').join(', ')+'.',counts.join(' × ')+' = '+best+' boxes.']};
    }}),
];
