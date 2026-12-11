import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { extractWebsiteBrief, fetchWebsite, publicIPv4, publicURL } from '../lib/website.mjs';
import { applyWebsiteFields } from '../lib/website-brief.mjs';
import { SAMPLE } from '../lib/domain.mjs';

const text='Acme Notes is a collaborative notebook for small teams. Share notebooks. Start free.';
const field=(value='',quote=value)=>({value,quote});
const data=()=>({name:field('Acme Notes'),description:field('A collaborative notebook for small teams.','collaborative notebook for small teams.'),audience:field('small teams'),features:[field('Share notebooks.')],cta:field('Start free.'),ctaUrl:field()});
const page=async()=>({url:'https://example.com/',text});
const extract=(value=data(),fetchPage=page)=>extractWebsiteBrief('https://example.com/',{fetchPage,generate:async()=>value});
function transport({html='<h1>Acme</h1><script>secret()</script><style>hidden</style><p>Notes &amp; more</p>',status=200,type='text/html',inspect=()=>{}}={}){
 return (_url,options,callback)=>{
  inspect(options);
  const r=new EventEmitter();r.setTimeout=()=>{};r.destroy=e=>{r.emit('error',e);r.emit('close');};r.end=()=>queueMicrotask(()=>{
   const res=Readable.from([Buffer.from(html)]);res.statusCode=status;res.headers={'content-type':type};callback(res);res.on('end',()=>r.emit('close'));res.on('close',()=>r.emit('close'));
  });return r;
 };
}
const publicDNS=async()=>[{address:'93.184.216.34',family:4}];

test('website extraction returns supported fields and source quotes',async()=>{
 const result=await extract();assert.equal(result.data.name.value,'Acme Notes');assert.equal(result.url,'https://example.com/');assert.equal(result.data.audience.quote,'small teams');
});
test('unsupported fields may stay blank; incomplete pages do not invent fields',async()=>{
 const value={...data(),audience:field(),cta:field(),features:[]};const result=await extract(value);assert.equal(result.data.audience.value,'');assert.deepEqual(result.data.features,[]);
 await assert.rejects(extract(data(),async()=>({url:'https://example.com/',text:'Loading…'})),/too little readable text/);
 await assert.rejects(extract({name:field(),description:field(),audience:field(),features:[],cta:field(),ctaUrl:field()}),/No supported product/);
});
test('malformed AI output, fake citations and unrelated CTA URLs are rejected',async()=>{
 await assert.rejects(extract('not json'),SyntaxError);await assert.rejects(extract({name:'wrong'}));
 await assert.rejects(extract({...data(),audience:field('everyone','invented quote')}),/could not be traced/);
 await assert.rejects(extract({...data(),ctaUrl:field('https://evil.example/','Start free.')}),/source website/);
});
test('fetch and provider errors propagate without applying fields',async()=>{
 await assert.rejects(extract(data(),async()=>{throw new Error('Source request timed out.');}),/timed out/);
 await assert.rejects(extractWebsiteBrief('https://example.com/',{fetchPage:page,generate:async()=>{throw new Error('provider unavailable');}}),/provider unavailable/);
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
test('oversize abort preserves the actionable size error',async()=>{
 const requestHTTPS=(_url,_options,callback)=>{
  const r=new EventEmitter();r.setTimeout=()=>{};r.end=()=>queueMicrotask(()=>{
   const res=new EventEmitter();res.statusCode=200;res.headers={'content-type':'text/html'};
   res.destroy=()=>{res.emit('aborted');r.emit('close');};callback(res);
   res.emit('data',Buffer.alloc(2000001));
  });return r;
 };
 await assert.rejects(fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS}),/Source exceeds 2 MB/);
});

test('fetch accepts pages above the old cap and at the 2 MB boundary',async()=>{
 for(const bytes of [500001,2000000]) {
  const html='<p>'+text+'</p>'+' '.repeat(bytes-Buffer.byteLength('<p>'+text+'</p>'));
  const result=await extractWebsiteBrief('https://example.com/',{fetchPage:url=>fetchWebsite(url,{resolve:publicDNS,requestHTTPS:transport({html})}),generate:async()=>data()});
  assert.equal(result.data.name.value,'Acme Notes');
 }
});
test('safe fetch rejects redirects, error responses, non-text and oversized pages',async()=>{
 for(const status of [301,302,404,500])await assert.rejects(fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:transport({status})}),/redirect or error/);
 await assert.rejects(fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:transport({type:'application/pdf'})}),/HTML and plain text/);
 await assert.rejects(fetchWebsite('https://example.com/',{resolve:publicDNS,requestHTTPS:transport({html:'x'.repeat(2000001)})}),/2 MB/);
});
