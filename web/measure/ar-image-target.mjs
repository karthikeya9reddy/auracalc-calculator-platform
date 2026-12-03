import { distance3d } from './ar-core.mjs';

// Both poses must come from this frame and the same local reference space.
export function trackedImageRange(frame, localSpace) {
  if (typeof frame.getImageTrackingResults !== 'function') return null;
  const target=Array.from(frame.getImageTrackingResults()).find(item=>item.index===0 && item.trackingState==='tracked');
  if (!target) return null;
  const viewer=frame.getViewerPose(localSpace);
  const marker=frame.getPose(target.imageSpace,localSpace);
  if (!viewer || viewer.emulatedPosition || !marker || marker.emulatedPosition) return null;
  const a=viewer.transform.position, b=marker.transform.position;
  if (![a.x,a.y,a.z,b.x,b.y,b.z].every(Number.isFinite)) return null;
  return distance3d(a,b);
}

export function setupImageTarget({file,width,button,message}) {
  let bitmap=null, version=0, busy=false;
  const metres=()=>width.valueAsNumber/100;
  function update() {
    button.disabled=busy || !bitmap || !width.validity.valid || !(metres()>0);
    file.disabled=width.disabled=busy;
  }
  file.addEventListener('change',async()=>{
    const current=++version;
    bitmap?.close(); bitmap=null; update();
    const image=file.files?.[0];
    if (!image) {message.textContent='Choose the same image that appears on the physical object.';return;}
    if (!['image/jpeg','image/png'].includes(image.type) || image.size>8*1024*1024) {
      message.textContent='Choose a PNG or JPEG up to 8 MB.';return;
    }
    let decoded;
    try {
      decoded=await createImageBitmap(image);
      if (current!==version) {decoded.close();return;}
      if (Math.min(decoded.width,decoded.height)<64 || decoded.width*decoded.height>16000000) {
        decoded.close();message.textContent='Use a clear target image between 64 pixels per side and 16 megapixels.';return;
      }
      bitmap=decoded;message.textContent='Image ready. Enter its measured physical width before starting.';
    } catch {if(current===version) message.textContent='This browser could not decode the target image.';}
    update();
  });
  width.addEventListener('input',update);
  update();
  return {
    settings:()=>bitmap && width.validity.valid && metres()>0 ? {image:bitmap,widthInMeters:metres()} : null,
    setBusy(value){busy=value;update();},
    release(){version++;bitmap?.close();bitmap=null;file.value='';message.textContent='Choose the target image again to track it.';update();},
  };
}
