const types = new Set(['idea','usability','calculation','accessibility']);
const response = (status, data) => Response.json(data, {status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Strict-Transport-Security':'max-age=86400'}});
function configured(env) {
  return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(env.FEEDBACK_SCRIPT_URL ?? '') &&
    typeof env.FEEDBACK_SECRET === 'string' && env.FEEDBACK_SECRET.length >= 32;
}
export function onRequestGet({env}) { return response(200,{enabled:configured(env)}); }
export async function onRequestPost({request,env}, relay=fetch) {
  if (!configured(env)) return response(503,{accepted:false});
  if (request.headers.get('Origin') !== new URL(request.url).origin) return response(403,{accepted:false});
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return response(415,{accepted:false});
  const reader=request.body?.getReader();
  if (!reader) return response(400,{accepted:false});
  const decoder=new TextDecoder();
  let text='', size=0;
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if(done) break;
      size+=value.length;
      if(size>8192) {await reader.cancel();return response(413,{accepted:false});}
      text+=decoder.decode(value,{stream:true});
    }
    text+=decoder.decode();
  } catch { return response(400,{accepted:false}); }
  let data;
  try { data=JSON.parse(text); } catch { return response(400,{accepted:false}); }
  if (!types.has(data?.type) || typeof data.message!=='string' ||
      !data.message.trim() || data.message.length>1200 ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data.id))
    return response(400,{accepted:false});
  try {
    const res=await relay(env.FEEDBACK_SCRIPT_URL,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id:data.id,type:data.type,message:data.message.trim(),secret:env.FEEDBACK_SECRET}),
      signal:AbortSignal.timeout(12000)});
    if (!res.ok) return response(502,{accepted:false});
    const receipt=await res.json();
    if(receipt.busy) return response(429,{accepted:false});
    if(receipt.accepted!==true || receipt.id!==data.id) return response(502,{accepted:false});
    return response(200,{accepted:true,id:data.id});
  } catch {return response(502,{accepted:false});}
}
