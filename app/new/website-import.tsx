'use client';
import { useState } from 'react';
import { applyWebsiteFields, defaultWebsiteSelection, websiteBriefSchema } from '@/lib/website-brief.mjs';
import { selectedModel, recordUsage } from '@/lib/preferences';
import type { Brief, WebsiteResult } from '@/lib/schema';
const labels={name:'Product name',description:'Description',audience:'Audience',features:'Features (append to notes)',cta:'Call to action',ctaUrl:'CTA link'};
type Field=keyof typeof labels;
export type WebsiteSelection=Field|'url';
export type PendingWebsitePreview={result:WebsiteResult;selected:WebsiteSelection[];applied:boolean}|null;
export default function WebsiteImport({brief,onApply,onPreviewChange}:{brief:Brief;onApply:(brief:Brief)=>void;onPreviewChange?:(preview:PendingWebsitePreview)=>void}) {
 const [url,setUrl]=useState(brief.url),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<WebsiteResult|null>(null),[selected,setSelected]=useState<WebsiteSelection[]>([]),[applied,setApplied]=useState(false);
 function syncPreview(nextResult:WebsiteResult|null,nextSelected:WebsiteSelection[],nextApplied:boolean){
  setResult(nextResult);setSelected(nextSelected);setApplied(nextApplied);
  onPreviewChange?.(nextResult?{result:nextResult,selected:nextSelected,applied:nextApplied}:null);
 }
 async function generate(){
  setBusy(true);setError('');syncPreview(null,[],false);
  try {
   let u:URL;try{u=new URL(url);}catch{throw new Error('Enter a complete website URL, including https://.');}
   if(!['https:','http:'].includes(u.protocol))throw new Error('Use a complete HTTP(S) website URL.');
   const response=await fetch('/api/brief/from-website',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:u.toString(),model:selectedModel()})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||'Website generation failed. Please retry.');
   const validated=websiteBriefSchema.safeParse(data.data);if(!validated.success)throw new Error('The AI returned invalid product information. Please retry.');
   const parsed={url:data.url,data:validated.data} as WebsiteResult;
   const initial=defaultWebsiteSelection(brief,parsed) as WebsiteSelection[];
   recordUsage(data._usage?.tokens||0);
   syncPreview(parsed,initial,false);
  }catch(e){setError(e instanceof TypeError?'Could not reach the server. Check the connection and retry.':e instanceof Error?e.message:'Could not generate information. Please retry.');}finally{setBusy(false);}
 }
 function toggle(key:WebsiteSelection,checked:boolean){
  const nextSelected=checked?[...selected,key]:selected.filter(k=>k!==key);
  syncPreview(result,nextSelected,false);
 }
 return <section className="card" aria-label="Generate from website" style={{marginBottom:20}}>
  <h2>Generate from website</h2><p>Paste your product’s public URL to draft product details automatically. Review the source quotes before applying. Your goals, budget, capacity and channels stay unchanged.</p>
  <label htmlFor="website-url">Website URL</label><div className="actions" style={{marginTop:8}}><input id="website-url" type="url" placeholder="https://your-product.com" value={url} disabled={busy} onChange={e=>{setUrl(e.target.value);syncPreview(null,[],false);setError('');}} style={{flex:1,minWidth:200}}/><button className="button primary" disabled={busy||!url.trim()} onClick={generate}>{busy?'Reading website…':error?'Retry generation':'Generate from website'}</button></div>
  <p className="small">Uses your server-side OpenAI key. Single-page text only; blocked, redirected or JavaScript-only pages may need manual entry. Website text is sent to OpenAI for extraction.</p>
  {busy&&<p role="status">Fetching the page and extracting supported facts…</p>}{error&&<div className="notice error" role="alert">{error} You can always fill in the form below instead.</div>}
  {result&&<div aria-label="Website information preview"><h3>Review website information</h3><p className="small">Source: <a href={result.url} target="_blank" rel="noreferrer">{result.url}</a>. Select the fields to apply. Empty form fields are preselected; choosing an existing field explicitly replaces it. Features append to your notes.</p>
   <label className="checks"><input type="checkbox" disabled={applied} checked={selected.includes('url')} onChange={e=>toggle('url',e.target.checked)}/>Source website URL{brief.url?' — replaces existing entry':''}</label>
   {(Object.keys(labels) as Field[]).map(key=>{
    const fields=key==='features'?result.data.features:[result.data[key]];const supported=fields.some(f=>f.value.trim());
    const existing=key==='features'?brief.readme:brief[key];
    return <div key={key} style={{margin:'16px 0'}}><label className="checks"><input type="checkbox" disabled={!supported||applied} checked={selected.includes(key)} onChange={e=>toggle(key,e.target.checked)}/>{labels[key]}{supported&&existing&&key!=='features'?' — replaces existing entry':''}</label>{supported?fields.filter(f=>f.value).map((f,i)=><div key={i}><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{f.value}</p><blockquote className="small" style={{overflowWrap:'anywhere'}}>Source quote: “{f.quote}”</blockquote></div>):<p className="small">Not found on this page — enter manually.</p>}</div>;
   })}
   <div className="actions"><button className="button primary" disabled={applied||!selected.length} onClick={()=>{onApply(applyWebsiteFields(brief,result,selected));syncPreview(result,selected,true);}}>{applied?'Applied to brief':'Apply selected fields'}</button><button className="button ghost" onClick={()=>syncPreview(null,[],false)}>Dismiss preview</button></div>
  </div>}{applied&&<p role="status">Selected information applied. You can edit it in the wizard below.</p>}
 </section>;
}
