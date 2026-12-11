'use client';
import { useRouter } from 'next/navigation';
import { ChangeEvent, useState } from 'react';
import { createProject, SAMPLE } from '@/lib/domain.mjs';
import { applyWebsiteFields } from '@/lib/website-brief.mjs';
import { saveProject } from '@/lib/store';
import type { Brief } from '@/lib/schema';
import WebsiteImport, { type PendingWebsitePreview } from './website-import';
const ALL=['X','Instagram','LinkedIn','Reddit','TikTok','YouTube Shorts','Discord'];const empty:Brief={...SAMPLE,name:'',description:'',goal:'',audience:'',cta:'',channels:[...ALL],logo:'',screenshots:[]};
const readFiles=async(e:ChangeEvent<HTMLInputElement>)=>Promise.all([...Array.from(e.target.files||[])].map(f=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(f);})));
export default function NewCampaign(){const router=useRouter();const [saving,setSaving]=useState(false),[b,setB]=useState<Brief>(empty),[err,setErr]=useState(''),[preview,setPreview]=useState<PendingWebsitePreview>(null);const set=(k:keyof Brief,v:unknown)=>{setB(x=>({...x,[k]:v}));if(err)setErr('');};const field=(k:keyof Brief,label:string,area=false,wide=false)=><label className={wide?'wide':''}>{label}{area?<textarea value={b[k] as string} onChange={e=>set(k,e.target.value)}/>:<input value={b[k] as string} onChange={e=>set(k,e.target.value)}/>}</label>;
const valid=(_candidate:Brief=b)=>'';
async function next(){
 let current=b;
 if(preview&&!preview.applied&&preview.selected.length){
  current=applyWebsiteFields(b,preview.result,preview.selected);
  setB(current);
  setPreview({...preview,applied:true});
 }
 const e=valid(current);setErr(e);if(e)return;
 if(!current.startDate)current={...current,startDate:new Date().toISOString().slice(0,10)};
 if(!current.channels.length)current={...current,channels:[...ALL]};
 setSaving(true);
 try{const p=createProject(current);await saveProject(p);router.push(`/c/${p.id}/strategy`);}catch(x){setErr(x instanceof Error?`Could not save the campaign: ${x.message}`:'Could not save the campaign. Please retry.');setSaving(false);}
}
return <main className="shell"><header className="top"><a className="brand" href="/">Launch<i/>room</a></header><div className="page-head" style={{marginTop:32}}><div><h1>New campaign</h1><p>Be specific. The agent only uses facts you provide or approve.</p></div><button className="button ghost" onClick={()=>{setB(SAMPLE);setErr('');}}>Load sample</button></div>{<WebsiteImport brief={b} onApply={next=>{setB(next);setErr('');}} onPreviewChange={setPreview}/>}<section className="card"><div className="form">
<>{field('name','Product name')}{field('url','Public URL (optional)')}{field('description','What is it and who is it for?',true,true)}{field('readme','README or extra notes (optional)',true,true)}<label>Brand colour<input type="color" value={b.color} onChange={e=>set('color',e.target.value)}/></label><label>Logo (optional)<input type="file" accept="image/*" onChange={async e=>set('logo',(await readFiles(e))[0]||'')}/></label><label className="wide">Real product screenshots (optional)<input type="file" accept="image/*" multiple onChange={async e=>set('screenshots',await readFiles(e))}/>{b.screenshots.length>0&&<span className="small">{b.screenshots.length} screenshot(s) attached</span>}</label></>
</div>{err&&<div className="notice error" role="alert" style={{marginTop:16}}>{err}</div>}<div className="actions" style={{marginTop:22}}><button className="button primary" disabled={saving} onClick={next}>{saving?'Starting…':'Generate strategy'}</button></div></section></main>;}
