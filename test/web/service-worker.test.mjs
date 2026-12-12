import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('offline cache installs a small shell, bypasses APIs and bounds visited resources',async()=>{
  const events=new Map(),stores=new Map(),fetched=[];let downloaded=[],online=true;
  const normalize = request => {
    const { pathname, search } = new URL(typeof request === 'string' ? request : request.url, 'https://test.local');
    return pathname + search;
  };
  const caches={async open(name){if(!stores.has(name))stores.set(name,new Map());const data=stores.get(name);return {async addAll(routes){downloaded=[...routes];for(const route of routes)data.set(route,new Response(route));},async put(r,v){data.set(normalize(r),v);},async keys(){return [...data.keys()];},async delete(r){return data.delete(normalize(r));}};},async keys(){return [...stores.keys()];},async delete(name){return stores.delete(name);},async match(r,{cacheName}={}){const key=normalize(r);if(cacheName)return stores.get(cacheName)?.get(key);return [...stores.values()].find(store=>store.has(key))?.get(key);}};
  vm.runInNewContext(await readFile(new URL('../../web/sw.js',import.meta.url),'utf8'),{URL,Response,caches,fetch:async r=>{fetched.push(normalize(r));if(!online)throw new Error('Offline');const path=normalize(r);const type=path.endsWith('.mjs') && path!=='/html-error.mjs'?'text/javascript':'text/html';return new Response('live',{headers:{'Content-Type':type}});},self:{location:{origin:'https://test.local'},addEventListener:(n,f)=>events.set(n,f),skipWaiting:async()=>{},clients:{claim:async()=>{}}}});
  let done;events.get('install')({waitUntil:p=>done=p});await done;
  assert.ok(downloaded.length<100,`Installed ${downloaded.length} resources`);
  await caches.open('auracalc-shell-v1');
  await caches.open('auracalc-runtime-v1');
  await caches.open('unrelated-cache');
  events.get('activate')({waitUntil:task=>done=task});
  await done;
  assert.equal(stores.has('auracalc-shell-v1'), false);
  assert.equal(stores.has('auracalc-runtime-v1'), false);
  assert.equal(stores.has('unrelated-cache'), true);
  assert.ok(downloaded.includes('/builder/studio.mjs'));
  assert.ok(downloaded.includes('/src/calculation-core/rectangle-projection.mjs'));
  assert.ok(!downloaded.some(r=>r.startsWith('/calculators/')||r.startsWith('/converters/')&&r!=='/converters/'));
  let intercepted=false;
  events.get('fetch')({request:{url:'https://test.local/api/vision/status',method:'GET'},respondWith:()=>intercepted=true});assert.equal(intercepted,false);
  async function request(path,mode='navigate'){let result,work;events.get('fetch')({request:{url:'https://test.local'+path,method:'GET',mode},respondWith:p=>result=p,waitUntil:p=>work=p});await work;return result;}
  for(let i=0;i<185;i++)await request('/tool-'+i);
  const runtime = [...stores.entries()].find(([name])=>name.startsWith('auracalc-runtime-'))[1];
  assert.equal(runtime.size,180);
  const modeLink = '/measure/?mode=speed&locale=en-US';
  assert.equal(await (await request(modeLink)).text(),'live');
  assert.equal(fetched.at(-1),'/measure/');
  assert.equal(runtime.has(modeLink),false);
  assert.equal(await request('/measure/?mode=speed&example=private'),undefined);
  assert.equal(await request('/measure/?mode=speed&mode=ar'),undefined);
  assert.equal(await request('/measure/?mode=speed','cors'),undefined);
  async function warm(path, assets, origin = 'https://test.local') {
    let pending;
    events.get('message')({
      source:{url:origin + path,type:'window'},
      data:{type:'cache-visited-workspace',assets},
      waitUntil:task=>pending=task,
    });
    await pending;
  }
  const beforeWarm = fetched.length;
  await warm('/calculators/average-speed/', [
    '/catalog/example.mjs','/html-error.mjs','/api/private.mjs','/queued.mjs?secret=one',
    '//third-party.example/example.mjs','/catalog/../other.mjs',
  ]);
  assert.deepEqual(fetched.slice(beforeWarm), [
    '/calculators/average-speed/','/catalog/example.mjs','/html-error.mjs',
  ]);
  assert.equal(runtime.has('/html-error.mjs'),false);
  assert.equal(runtime.has('/calculators/average-speed/'),true);
  assert.equal(runtime.has('/catalog/example.mjs'),true);
  assert.equal(runtime.size,180);
  const afterWarm = fetched.length;
  await warm('/measure/?private=example', ['/no-cache.mjs']);
  await warm('/measure/', ['/no-cache.mjs'], 'https://third-party.example');
  await warm('/privately-authored-tool/', ['/no-cache.mjs']);
  assert.equal(fetched.length,afterWarm);
  online=false;assert.equal(await (await request('/not-yet-visited')).text(),'/offline.html');
  assert.equal(await (await request('/tool-184')).text(),'live');
  assert.equal(await (await request(modeLink)).text(),'live');
  assert.equal(await (await request('/?feedback=calculation&calculator=ohms-law')).text(),'/');
});
