import {lockPatch,follow,relativeSpeed} from './tracker.mjs';
const $=id=>document.getElementById(id);
const video=$('source'), view=$('view'),ctx=view.getContext('2d',{willReadFrequently:true});
let stream, frame, anchor, target, lastTime, callback, generation=0;
const status=text=>{if($('status').textContent!==text) $('status').textContent=text;};
function reset(message) {
  anchor=target=null;lastTime=null;$('speed').textContent='—';status(message);
}
function stop(message='Camera stopped.') {
  generation++;
  if(callback!=null) video.cancelVideoFrameCallback?.(callback);
  stream?.getTracks().forEach(t=>t.stop());
  stream=null;frame=null;video.srcObject=null;callback=null;
  ctx.clearRect(0,0,view.width,view.height);
  $('start').disabled=false;$('stop').disabled=true;reset(message);
}
function select(x,y) {
  if (!frame) return;
  if(target) reset('Select a fixed landmark first.');
  const lock=lockPatch(frame,view.width,view.height,x,y);
  if(!lock) {status('Choose a textured feature farther from the frame edge.');return;}
  if (!anchor) {anchor=lock;status('Now select the moving target.');}
  else if(Math.hypot(x-anchor.x,y-anchor.y)>10) {target=lock;lastTime=null;status('Tracking target relative to landmark.');}
  else status('Choose a target distinct from the landmark.');
}
$('pick').onclick=()=>{const x=$('x').valueAsNumber,y=$('y').valueAsNumber;if(Number.isFinite(x)&&Number.isFinite(y))select(x,y);};
view.onclick=e=>{const box=view.getBoundingClientRect();select((e.clientX-box.left)*view.width/box.width,(e.clientY-box.top)*view.height/box.height);};
$('reset').onclick=()=>reset('Select a fixed landmark first.');
$('stop').onclick=()=>stop();
$('start').onclick=async()=>{
  stop(); const token=generation;
  if(!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !video.requestVideoFrameCallback) {
    status('Camera tracking requires a secure connection and browser support for video frame timestamps.');return;
  }
  $('start').disabled=true;$('stop').disabled=false;status('Requesting the camera…');
  try {
    const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    if(token!==generation){acquired.getTracks().forEach(t=>t.stop());return;}
    stream=acquired;video.srcObject=stream;await video.play();if(token!==generation)return;
    view.width=320;view.height=Math.max(1,Math.round(320*video.videoHeight/video.videoWidth));
    status('Select a textured fixed landmark.');
    const draw=(_,meta)=>{
      if(token!==generation)return;
      ctx.drawImage(video,0,0,view.width,view.height);
      const rgba=ctx.getImageData(0,0,view.width,view.height).data;
      frame=new Uint8Array(view.width*view.height);
      for(let i=0;i<frame.length;i++)frame[i]=(rgba[4*i]+2*rgba[4*i+1]+rgba[4*i+2])/4;
      if(anchor){
        const previous={anchor,target};
        anchor=follow(frame,view.width,view.height,anchor);
        if(target)target=follow(frame,view.width,view.height,target);
        if(!anchor || (previous.target && !target))reset('Tracking lost. Select the landmark and target again.');
        else if(target && lastTime!==null){
          const speed=relativeSpeed(previous,{anchor,target},meta.mediaTime-lastTime);
          if(speed===null)reset('Frame gap. Select points again.');
          else $('speed').textContent=speed.toFixed(1)+' px/s';
        }
        for(const [point,color] of [[anchor,'#fff'],[target,'#ffc34a']])if(point){
          ctx.strokeStyle=color;ctx.strokeRect(point.x-5,point.y-5,10,10);
        }
      }
      lastTime=meta.mediaTime;
      callback=video.requestVideoFrameCallback(draw);
    };
    callback=video.requestVideoFrameCallback(draw);
  }catch{if(token===generation)stop('Camera unavailable. Check permission and device support.');}
};
window.addEventListener('pagehide',()=>stop());
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
