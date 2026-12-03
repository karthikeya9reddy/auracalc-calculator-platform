// Connected colour selection for bounded, reasonably uniform subjects.
// A frame-edge component may be clipped or may be the background: withhold its width.
export function horizontalSpan({data,width,height},x,y) {
  if (!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||
      width*height>320*320||data.length!==width*height*4) throw new Error('Invalid analysis image.');
  x=Math.floor(x); y=Math.floor(y);
  if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=width||y<0||y>=height)
    throw new Error('Choose a point inside the image.');
  const seed=y*width+x;
  const rgb=data.slice(seed*4,seed*4+3);
  const visited=new Uint8Array(width*height);
  const queue=new Int32Array(width*height);
  let head=0,tail=0,left=x,right=x,top=y,bottom=y;
  function enqueue(i) {
    if(visited[i]) return;
    visited[i]=1;
    const offset=i*4;
    if(data[offset+3]<240 || rgb.some((v,c)=>Math.abs(v-data[offset+c])>28)) return;
    queue[tail++]=i;
  }
  enqueue(seed);
  while(head<tail) {
    const i=queue[head++], px=i%width, py=Math.floor(i/width);
    if(px===0||py===0||px===width-1||py===height-1)
      throw new Error('This colour reaches the frame edge. Choose a distinct subject or mark its endpoints manually.');
    left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
    enqueue(i-1);enqueue(i+1);enqueue(i-width);enqueue(i+width);
  }
  if(tail<20 || right-left<4) throw new Error('Too little consistent colour. Try another point or mark the endpoints manually.');
  return {left,right:right+1,top,bottom:bottom+1};
}
export function suggestImageSpan(image,point) {
  const scale=Math.min(1,320/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(scale*image.naturalWidth));
  canvas.height=Math.max(1,Math.round(scale*image.naturalHeight));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const sx=image.naturalWidth/canvas.width, sy=image.naturalHeight/canvas.height;
  const box=horizontalSpan(ctx.getImageData(0,0,canvas.width,canvas.height),point.x/sx,point.y/sy);
  return [{x:box.left*sx,y:point.y},{x:box.right*sx,y:point.y}];
}
