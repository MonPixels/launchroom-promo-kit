import { lookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { websiteBriefSchema } from './website-brief.mjs';
export function publicIPv4(ip) {
 const n=ip.split('.').map(Number);if(n.length!==4||n.some(x=>!Number.isInteger(x)||x<0||x>255))return false;
 const [a,b]=n;return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19)||a===192&&b===2||a===198&&b===51||a===203&&b===0);
}
export function publicURL(url) {
 if(typeof url!=='string'||url.length>4000)throw new Error('Enter a public website URL.');
 let u;try{u=new URL(url);}catch{throw new Error('Enter a complete URL, including https://.');}
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port&&!['80','443'].includes(u.port))throw new Error('Only public HTTP(S) URLs on standard ports are allowed.');
 return u;
}
export async function fetchWebsite(url,{resolve=lookup,requestHTTP=httpRequest,requestHTTPS=httpsRequest}={}) {
 const u=publicURL(url);
 const addresses=await resolve(u.hostname,{all:true,family:4});
 if(!addresses.length||addresses.some(a=>!publicIPv4(a.address)))throw new Error('Only public IPv4 destinations are allowed.');
 const address=addresses[0];
 const html=await new Promise((resolve,reject)=>{
  const r=(u.protocol==='https:'?requestHTTPS:requestHTTP)(u,{family:4,lookup:(_hostname,_options,callback)=>callback(null,address.address,4),headers:{'User-Agent':'LaunchroomPromoKit/1.0','Accept':'text/html,text/plain','Accept-Encoding':'identity'}},res=>{
   if(!res.statusCode||res.statusCode<200||res.statusCode>=300){res.resume();reject(new Error('Source returned a redirect or error. Use its final public URL or enter information manually.'));return;}
   if(!/text\/(html|plain)/i.test(res.headers['content-type']||'')){res.resume();reject(new Error('Only HTML and plain text sources are supported.'));return;}
   let size=0;const chunks=[];res.on('data',chunk=>{size+=chunk.length;if(size>2000000){reject(new Error('Source exceeds 2 MB. Try a smaller product or about page.'));res.destroy();}else chunks.push(chunk);});
   res.on('error',reject);res.on('aborted',()=>reject(new Error('Source response was interrupted.')));res.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));
  });r.on('error',reject);r.setTimeout(8000,()=>r.destroy(new Error('Source request timed out.')));const deadline=setTimeout(()=>r.destroy(new Error('Source request timed out.')),10000);r.on('close',()=>clearTimeout(deadline));r.end();
 });
 const body=decodeEntities(html.replace(/<!--[\s\S]*?-->/g,' ').replace(/<script\b[\s\S]*?<\/script>/gi,' ').replace(/<style\b[\s\S]*?<\/style>/gi,' ').replace(/<head\b[\s\S]*?<\/head>/gi,' ').replace(/<title\b[\s\S]*?<\/title>/gi,' ').replace(/<[^>]+>/g,' '));
 const text=[pageMetadata(html),body].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
 return {url:u.toString(),text};
}
const decodeEntities=s=>s.replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;/gi,"'");
function pageMetadata(html) {
 const head=html.slice(0,300000);const parts=[];
 const title=head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);if(title)parts.push(title[1]);
 for(const tag of head.match(/<meta\b[^>]*>/gi)||[]) {
  const key=(tag.match(/\b(?:name|property)\s*=\s*["']([^"']+)["']/i)||[])[1]?.toLowerCase();
  if(!['description','og:title','og:description'].includes(key))continue;
  const content=(tag.match(/\bcontent\s*=\s*"([^"]*)"/i)||tag.match(/\bcontent\s*=\s*'([^']*)'/i)||[])[1];
  if(content)parts.push(content);
 }
 return decodeEntities(parts.join(' ')).replace(/\s+/g,' ').trim();
}
export async function extractWebsiteBrief(url,{fetchPage=fetchWebsite,generate}) {
 const page=await fetchPage(url);
 const text=page.text.slice(0,24000);
 if(text.length<40)throw new Error('This page has too little readable text. Enter information manually or use another page.');
 const raw=await generate({url:page.url,text});
 const data=websiteBriefSchema.parse(typeof raw==='string'?JSON.parse(raw):raw);
 const normalized=s=>s.replace(/\s+/g,' ').trim();
 for(const f of [data.name,data.description,data.audience,...data.features,data.cta,data.ctaUrl]) {
  if(f.value&&(!f.quote.trim()||!normalized(text).includes(normalized(f.quote))))throw new Error('The generated information could not be traced to the website. Please retry.');
 }
 if(data.ctaUrl.value){const target=publicURL(data.ctaUrl.value);if(target.origin!==new URL(page.url).origin)throw new Error('The extracted CTA URL must belong to the source website.');}
 if(![data.name,data.description,data.audience,...data.features,data.cta].some(f=>f.value.trim()))throw new Error('No supported product information was found on this page.');
 return {url:page.url,data};
}
