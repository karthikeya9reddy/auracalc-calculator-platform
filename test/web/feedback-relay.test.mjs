import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {onRequestGet,onRequestPost} from '../../functions/api/feedback.js';

const env={FEEDBACK_SECRET:'x'.repeat(32),FEEDBACK_SCRIPT_URL:'https://script.google.com/macros/s/preview/exec'};
const report={id:'12bf0000-1234-4321-abcd-123456789012',type:'idea',message:'A test suggestion.'};
const origin='https://preview.example';
function request(data,overrides={}) {
  return new Request(origin+'/api/feedback',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...overrides},body:JSON.stringify(data)});
}
test('disabled relay and rejected feedback never call the mail service',async()=>{
  assert.deepEqual(await onRequestGet({env:{}}).json(),{enabled:false});
  const reject=()=>assert.fail('unexpected outbound request');
  for(const [req,status] of [[request(report,{Origin:'https://external.example'}),403],[request({...report,type:'other'}),400],[request({...report,message:' '.repeat(10000)}),413]]) {
    assert.equal((await onRequestPost({env,request:req},reject)).status,status);
  }
});
test('worker and Apps Script hand off exactly one plain-text message for a retried report',async()=>{
  const properties=new Map([['FEEDBACK_SECRET',env.FEEDBACK_SECRET]]);
  const sent=[];
  const script=readFileSync(new URL('../../integrations/gmail/Code.gs',import.meta.url),'utf8');
  const handler=runInNewContext(script+'\ndoPost',{
    PropertiesService:{getScriptProperties:()=>({getProperty:key=>properties.get(key),setProperty:(k,v)=>properties.set(k,v)})},
    MailApp:{getRemainingDailyQuota:()=>20,sendEmail:(...args)=>sent.push(args)},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:body=>({setMimeType:()=>new Response(body)})}
  });
  const relay=(_,options)=>handler({postData:{contents:options.body}});
  for(let i=0;i<2;i++) assert.equal((await onRequestPost({env,request:request(report)},relay)).status,200);
  assert.equal(sent.length,1);
  assert.equal(sent[0][0],'ammulukarthik9@gmail.com');
  assert.ok(sent[0][2].includes(report.message));
  assert.equal((await onRequestPost({env,request:request({...report,id:crypto.randomUUID()})},relay)).status,429);
  assert.equal((await onRequestPost({env,request:request(report)},()=>Response.json({accepted:true,id:'wrong'}))).status,502);
});
