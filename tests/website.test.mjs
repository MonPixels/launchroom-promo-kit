import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { gzipSync } from 'node:zlib';
import { cleanAPIKey, extractWebsiteBrief, fallbackWebsiteBrief, fetchWebsite, JSON_MODE_REQUIREMENT, publicIPv4, publicURL } from '../lib/website.mjs';
import { applyWebsiteFields } from '../lib/website-brief.mjs';
import { SAMPLE } from '../lib/domain.mjs';

const text='Acme Notes is a collaborative notebook for small teams. Share notebooks. Start free.';
const field=(value='',quote=value)=>({value,quote});
const data=()=>({name:field('Acme Notes'),description:field('A collaborative notebook for small teams.','collaborative notebook for small teams.'),audience:field('small teams'),features:[field('Share notebooks.')],cta:field('Start free.'),ctaUrl:field()});
const page=async()=>({url:'https://example.com/',text});
const extract=(value=data(),fetchPage=page)=>extractWebsiteBrief('https://example.com/',{fetchPage,generate:async()=>value});
function transport({html='<h1>Acme</h1><script>secret()</script><style>hidden</style><p>Notes &amp; more</p>',status=200,type='text/html',headers={},inspect=()=>{}}={}){
 return (_url,options,callback)=>{
  inspect(options);
  const r=new EventEmitter();r.setTimeout=()=>{};r.destroy=e=>{r.emit('error',e);r.emit('close');};r.end=()=>queueMicrotask(()=>{
   const body=Buffer.isBuffer(html)?html:Buffer.from(html);
   const res=Readable.from([body]);res.statusCode=status;res.headers={'content-type':type,...headers};callback(res);res.on('end',()=>r.emit('close'));res.on('close',()=>r.emit('close'));
  });return r;
 };
}
const publicDNS=async()=>[{address:'93.184.216.34',family:4}];

test('website extraction returns supported fields and source quotes',async()=>{
 const result=await extract();assert.equal(result.data.name.value,'Acme Notes');assert.equal(result.url,'https://example.com/');assert.equal(result.data.audience.quote,'small teams');
});
test('cleanAPIKey trims whitespace and surrounding quotes and JSON_MODE_REQUIREMENT includes json',()=>{
 assert.equal(cleanAPIKey('  "sk-test-123" \n'),'sk-test-123');
 assert.equal(cleanAPIKey(" 'sk-test-456' "),'sk-test-456');
 assert.match(JSON_MODE_REQUIREMENT,/json/i);
});
test('unsupported fields may stay blank; incomplete pages do not invent fields',async()=>{
 const value={...data(),audience:field(),cta:field(),features:[]};const result=await extract(value);assert.equal(result.data.audience.value,'');assert.deepEqual(result.data.features,[]);
 await assert.rejects(extract(data(),async()=>({url:'https://example.com/',text:'Loading…'})),/too little readable text/);
 await assert.rejects(extract({name:field(),description:field(),audience:field(),features:[],cta:field(),ctaUrl:field()}),/No supported product/);
});
test('malformed AI output, fake citations and unrelated CTA URLs are rejected when no fallback is configured',async()=>{
 await assert.rejects(extract('not json'),SyntaxError);await assert.rejects(extract({name:'wrong'}));
 await assert.rejects(extract({...data(),audience:field('everyone','invented quote')}),/could not be traced/);
 await assert.rejects(extract({...data(),ctaUrl:field('https://evil.example/','Start free.')}),/source website/);
});
test('fetch and provider errors propagate without applying fields unless fallback is enabled',async()=>{
 await assert.rejects(extract(data(),async()=>{throw new Error('Source request timed out.');}),/timed out/);
 await assert.rejects(extractWebsiteBrief('https://example.com/',{fetchPage:page,generate:async()=>{throw new Error('provider unavailable');}}),/provider unavailable/);
 const fallbackResult=await extractWebsiteBrief('https://example.com/',{fetchPage:page,fallback:fallbackWebsiteBrief,generate:async()=>{throw new Error('provider unavailable');}});
 assert.ok(fallbackResult.data.description.value.includes('Acme Notes'));
});
test('invalid AI citations recover to a source-backed fallback preview',async()=>{
 const result=await extractWebsiteBrief('https://example.com/',{fetchPage:page,fallback:fallbackWebsiteBrief,generate:async()=>({...data(),audience:field('everyone','invented quote')})});
 assert.ok(result.data.description.value.includes('Acme Notes'));
 for(const f of [result.data.name,result.data.description,result.data.audience,...result.data.features,result.data.cta])if(f.value)assert.ok(text.includes(f.quote));
});
test('fallback ignores metadata and quotes beyond the AI source excerpt',async()=>{
 const source=(text+' ').repeat(310)+' Join the exclusive late-page club.';
 let fallbackText;
 const result=await extractWebsiteBrief('https://example.com/',{fetchPage:async()=>({url:'https://example.com/',text:source,html:'<title>Unseen metadata</title>'}),generate:async()=>{throw new Error('provider unavailable');},fallback:p=>{fallbackText=p.text;return fallbackWebsiteBrief(p);}});
 assert.equal(fallbackText,source.slice(0,24000));
 for(const f of [result.data.name,result.data.description,result.data.audience,...result.data.features,result.data.cta])if(f.value)assert.ok(source.slice(0,24000).includes(f.quote));
});
test('fabricated fallback citations are still rejected',async()=>{
 await assert.rejects(extractWebsiteBrief('https://example.com/',{fetchPage:page,generate:async()=>{throw new Error('provider unavailable');},fallback:()=>({...data(),name:field('Invented','invented quote')})}),/could not be traced/);
});
test('apply selects only approved fields and appends notes without changing user constraints',async()=>{
 const result=await extract();const original={...SAMPLE,name:'Keep me',description:'My description',readme:'My notes',goal:'My goal',channels:['Discord']};
 const next=applyWebsiteFields(original,result,['description','features']);assert.equal(next.name,'Keep me');assert.equal(next.description,result.data.description.value);assert.equal(next.goal,'My goal');assert.equal(next.budget,original.budget);assert.equal(next.capacity,original.capacity);assert.deepEqual(next.channels,['Discord']);assert.match(next.readme,/My notes\n\nWebsite source:/);assert.equal(original.description,'My description');
 assert.equal(applyWebsiteFields(original,result,[]).url,original.url);
 assert.equal(applyWebsiteFields(original,result,['url']).url,result.url);
 assert.equal(applyWebsiteFields(original,result,['name']).name,'Acme Notes');
 assert.equal(applyWebsiteFields(original,{...result,data:{...result.data,cta:field()}},['cta']).cta,original.cta);
});
test('rejects private, link-local, reserved IPs, unsafe schemes, credentials and ports',async()=>{
 for(const ip of ['127.0.0.1','10.0.0.1','172.16.1.2','192.168.1.1','169.254.169.254','100.64.0.1','0.0.0.0','224.0.0.1','::1'])assert.equal(publicIPv4(ip),false,ip);
 for(const url of ['file:///etc/passwd','https://user:pass@example.com','https://example.com:3000','bad'])assert.throws(()=>publicURL(url));
 await assert.rejects(fetchWebsite('https://example.com/',{resolve:async()=>[{address:'127.0.0.1',family:4}]}),/public IPv4/);
 await assert.rejects(fetchWebsite('https://example.com/',{resolve:async()=>[{address:'93.184.216.34',family:4},{address:'10.0.0.1',family:4}]}),/public IPv4/);
});
test('safe fetch pins resolved IPv4 and strips scripts/styles while preserving text',async()=>{
 const result=await fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:transport({inspect:options=>options.lookup('example.com',{},(_e,address,family)=>{assert.equal(address,'93.184.216.34');assert.equal(family,4);})})});
 assert.equal(result.text,'Acme Notes & more');
});
test('page metadata is included in the extracted text',async()=>{
 const html='<html><head><title>Acme &amp; Co</title><meta name="description" content="Notes for teams"><meta property="og:description" content=\'Share it\'></head><body><p>Body</p></body></html>';
 const result=await fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:transport({html})});
 assert.equal(result.text,'Acme & Co Notes for teams Share it Body');
});
test('fetch supports large pages without artificial size caps, redirects, and gzip responses',async()=>{
 for(const bytes of [500001,2500000]) {
  const html='<p>'+text+'</p>'+' '.repeat(bytes-Buffer.byteLength('<p>'+text+'</p>'));
  const result=await extractWebsiteBrief('https://example.com/',{fetchPage:url=>fetchWebsite(url,{resolve:publicDNS,requestHTTPS:transport({html})}),generate:async()=>data()});
  assert.equal(result.data.name.value,'Acme Notes');
 }
 const compressed=gzipSync(Buffer.from('<html><head><title>Acme Notes</title></head><body><p>'+text+'</p></body></html>'));
 const gzResult=await fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:transport({html:compressed,headers:{'content-encoding':'gzip'}})});
 assert.match(gzResult.text,/Acme Notes/);
 let calls=0;
 const redirecting=(url,options,callback)=>{
  calls++;
  if(calls===1)return transport({status:301,headers:{location:'https://example.com/about'}})(url,options,callback);
  return transport({html:'<p>'+text+'</p>'})(url,options,callback);
 };
 const redirected=await fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:redirecting});
 assert.equal(redirected.url,'https://example.com/about');
});
test('safe fetch rejects error responses, redirect loops, and non-text responses',async()=>{
 for(const status of [301,302,404,500])await assert.rejects(fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:transport({status})}),/redirect or error/);
 await assert.rejects(fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:transport({status:302,headers:{location:'https://example.com/loop'}})}),/Too many redirects/);
 await assert.rejects(fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:transport({type:'application/pdf'})}),/HTML and plain text/);
});
