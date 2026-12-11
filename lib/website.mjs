import { lookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { gunzipSync, inflateSync } from 'node:zlib';
import { websiteBriefSchema } from './website-brief.mjs';
export const JSON_MODE_REQUIREMENT='Return JSON.';
export function cleanAPIKey(value) {
 return String(value??'').trim().replace(/^["']|["']$/g,'').trim();
}
export function publicIPv4(ip) {
 const n=ip.split('.').map(Number);if(n.length!==4||n.some(x=>!Number.isInteger(x)||x<0||x>255))return false;
 const [a,b]=n;return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19)||a===192&&b===2||a===198&&b===51||a===203&&b===0);
}
export function publicURL(url) {
 if(typeof url!=='string'||url.length>4000)throw new Error('Enter a public website URL.');
 let u;try{u=new URL(url);}catch{throw new Error('Enter a complete URL, including https://.');}
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port&&!['80','443','8080'].includes(u.port))throw new Error('Only public HTTP(S) URLs on standard ports are allowed.');
 return u;
}
function decodeEntities(s){return s.replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;/gi,"'");}
export function pageMetadata(html) {
 const head=html.slice(0,500000);const parts=[];
 const title=head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);if(title)parts.push(title[1]);
 for(const tag of head.match(/<meta\b[^>]*>/gi)||[]) {
  const key=(tag.match(/\b(?:name|property)\s*=\s*["']([^"']+)["']/i)||[])[1]?.toLowerCase();
  if(!['description','og:title','og:description','keywords'].includes(key))continue;
  const content=(tag.match(/\bcontent\s*=\s*"([^"]*)"/i)||tag.match(/\bcontent\s*=\s*'([^']*)'/i)||[])[1];
  if(content)parts.push(content);
 }
 return decodeEntities(parts.join(' ')).replace(/\s+/g,' ').trim();
}
function decodeBody(buf, encoding='') {
 const enc=encoding.toLowerCase();
 if(enc.includes('gzip'))return gunzipSync(buf).toString('utf8');
 if(enc.includes('deflate'))return inflateSync(buf).toString('utf8');
 return buf.toString('utf8');
}
function requestWithRedirects(url, {resolve=lookup,requestHTTP=httpRequest,requestHTTPS=httpsRequest}={}, depth=0) {
 return new Promise((resolvePromise,reject)=>{
  const u=publicURL(url);
  resolve(u.hostname,{all:true,family:4}).then(addresses=>{
   if(!addresses.length||addresses.some(a=>!publicIPv4(a.address)))throw new Error('Only public IPv4 destinations are allowed.');
   const address=addresses[0].address;
   const r=(u.protocol==='https:'?requestHTTPS:requestHTTP)(u,{family:4,lookup:(_hostname,_options,callback)=>callback(null,address,4),headers:{'User-Agent':'LaunchroomPromoKit/1.0','Accept':'text/html,text/plain','Accept-Encoding':'gzip, deflate, identity'}},res=>{
    if(res.statusCode&&res.statusCode>=300&&res.statusCode<400&&res.headers?.location){
     res.resume?.();
     if(depth>=5){reject(new Error('Too many redirects. Use the final public URL.'));return;}
     const target=new URL(res.headers.location,u).toString();
     requestWithRedirects(target,{resolve,requestHTTP,requestHTTPS},depth+1).then(resolvePromise,reject);return;
    }
    if(!res.statusCode||res.statusCode<200||res.statusCode>=300){res.resume?.();reject(new Error('Source returned a redirect or error. Use its final public URL or enter information manually.'));return;}
    if(!/text\/(html|plain)/i.test(res.headers?.['content-type']||'')){res.resume?.();reject(new Error('Only HTML and plain text sources are supported.'));return;}
    const chunks=[];res.on('data',chunk=>chunks.push(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk)));
    res.on('error',reject);res.on('aborted',()=>reject(new Error('Source response was interrupted.')));
    res.on('end',()=>{try{resolvePromise({url:u.toString(),html:decodeBody(Buffer.concat(chunks),res.headers?.['content-encoding'])});}catch(e){reject(e);}});
   });
   r.on('error',reject);r.setTimeout(15000,()=>r.destroy(new Error('Source request timed out.')));const deadline=setTimeout(()=>r.destroy(new Error('Source request timed out.')),20000);r.on('close',()=>clearTimeout(deadline));r.end();
  }).catch(reject);
 });
}
export async function fetchWebsite(url,{resolve=lookup,requestHTTP=httpRequest,requestHTTPS=httpsRequest}={}) {
 const {url:finalUrl,html}=await requestWithRedirects(url,{resolve,requestHTTP,requestHTTPS},0);
 const body=decodeEntities(html.replace(/<!--[\s\S]*?-->/g,' ').replace(/<script\b[\s\S]*?<\/script>/gi,' ').replace(/<style\b[\s\S]*?<\/style>/gi,' ').replace(/<head\b[\s\S]*?<\/head>/gi,' ').replace(/<title\b[\s\S]*?<\/title>/gi,' ').replace(/<[^>]+>/g,' '));
 const text=[pageMetadata(html),body].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
 return {url:finalUrl,text,html};
}
function sentence(value,limit=240){const s=String(value??'').replace(/\s+/g,' ').trim();return s.length>limit?s.slice(0,limit).replace(/\s+\S*$/,''):s;}
export function fallbackWebsiteBrief(page) {
 const html=page.html??'';const text=page.text??'';const words=text.split(/\s+/).filter(Boolean);
 const title=sentence(pageMetadata(html),100);
 const first=sentence(text,220);
 const name=title&&title.length<80?title:(words.slice(0,8).join(' ')||'');
 const description=sentence(text,220);
 const audienceMatch=text.match(/\b(?:for|built for|made for)\s+([^.,;:!?]{3,80})/i);
 const audience=audienceMatch?sentence(audienceMatch[1],100):'';
 const sentences=text.split(/(?<=[.!?])\s+/).map(s=>s.trim()).filter(s=>s.length>20&&s.length<220);
 const features=sentences.slice(1,6).map(value=>({value,quote:value}));
 const ctaMatch=text.match(/\b(?:Start|Try|Get|Join|Buy|Download|Sign up|Book|Subscribe|Contact|Learn more)\b[^.!?]{0,80}[.!?]?/i);
 const cta=ctaMatch?sentence(ctaMatch[0],120):'';
 return websiteBriefSchema.parse({name:{value:name,quote:name||first},description:{value:description,quote:description||first},audience:{value:audience,quote:audience||first},features,cta:{value:cta,quote:cta||first},ctaUrl:{value:'',quote:''}});
}
export async function extractWebsiteBrief(url,options={}) {
 const {fetchPage=fetchWebsite,generate,fallback}=options;
 const page=await fetchPage(url);
 const text=page.text.slice(0,24000);
 if(text.length<40)throw new Error('This page has too little readable text. Enter information manually or use another page.');
 const source={url:page.url,text};
 const normalized=s=>s.replace(/\s+/g,' ').trim();
 const validate=value=>{
  const data=websiteBriefSchema.parse(value);
  for(const f of [data.name,data.description,data.audience,...data.features,data.cta,data.ctaUrl]) {
   if(f.value&&(!f.quote.trim()||!normalized(text).includes(normalized(f.quote))))throw new Error('The generated information could not be traced to the website. Please retry.');
  }
  if(data.ctaUrl.value){const target=publicURL(data.ctaUrl.value);if(target.origin!==new URL(page.url).origin)throw new Error('The extracted CTA URL must belong to the source website.');}
  if(![data.name,data.description,data.audience,...data.features,data.cta].some(f=>f.value.trim()))throw new Error('No supported product information was found on this page.');
  return data;
 };
 let data;
 if(generate) {
  try {
   const raw=await generate(source);
   data=validate(typeof raw==='string'?JSON.parse(raw):raw);
  } catch(error) {
   if(!fallback)throw error;
   data=validate(fallback(source));
  }
 } else {
  data=validate((fallback??fallbackWebsiteBrief)(source));
 }
 return {url:page.url,data};
}
