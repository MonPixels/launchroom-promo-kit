'use client';
import { useRouter } from 'next/navigation';
import { ChangeEvent, useState } from 'react';
import { createProject, SAMPLE } from '@/lib/domain.mjs';
import { applyWebsiteFields } from '@/lib/website-brief.mjs';
import { saveProject } from '@/lib/store';
import type { Brief } from '@/lib/schema';
import WebsiteImport, { type PendingWebsitePreview } from './website-import';
const ALL=['X','Instagram','LinkedIn','Reddit','TikTok','YouTube Shorts','Discord'];const empty:Brief={...SAMPLE,name:'',description:'',goal:'',audience:'',cta:'',channels:[],logo:'',screenshots:[]};const steps=['Product','Goal','Audience','Capacity'];
const readFiles=async(e:ChangeEvent<HTMLInputElement>)=>Promise.all([...Array.from(e.target.files||[])].map(f=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(f);})));
export default function NewCampaign(){const router=useRouter();const [step,setStep]=useState(0),[b,setB]=useState<Brief>(empty),[err,setErr]=useState(''),[preview,setPreview]=useState<PendingWebsitePreview>(null);const set=(k:keyof Brief,v:unknown)=>{setB(x=>({...x,[k]:v}));if(err)setErr('');};const field=(k:keyof Brief,label:string,area=false,wide=false)=><label className={wide?'wide':''}>{label}{area?<textarea value={b[k] as string} onChange={e=>set(k,e.target.value)}/>:<input value={b[k] as string} onChange={e=>set(k,e.target.value)}/>}</label>;
const valid=(_candidate:Brief=b)=>'';
async function next(){
 let current=b;
 if(step===0&&preview&&!preview.applied&&preview.selected.length){
  current=applyWebsiteFields(b,preview.result,preview.selected);
  setB(current);
  setPreview({...preview,applied:true});
 }
 const e=valid(current);setErr(e);if(e)return;
 if(step<3)return setStep(step+1);
 const p=createProject(current);await saveProject(p);router.push(`/c/${p.id}/strategy`);
}
return <main className="shell"><header className="top"><a className="brand" href="/">Launch<i/>room</a><span className="tag">Step {step+1} of 4 · {steps[step]}</span></header><div className="page-head" style={{marginTop:32}}><div><h1>New campaign</h1><p>Be specific. The agent only uses facts you provide or approve.</p></div><button className="button ghost" onClick={()=>{setB(SAMPLE);setErr('');}}>Load sample</button></div>{step===0&&<WebsiteImport brief={b} onApply={next=>{setB(next);setErr('');}} onPreviewChange={setPreview}/>}<section className="card"><div className="form">
{step===0&&<>{field('name','Product name')}{field('url','Public URL (optional)')}{field('description','What is it and who is it for?',true,true)}{field('readme','README or extra notes (optional)',true,true)}<label>Brand colour<input type="color" value={b.color} onChange={e=>set('color',e.target.value)}/></label><label>Logo (optional)<input type="file" accept="image/*" onChange={async e=>set('logo',(await readFiles(e))[0]||'')}/></label><label className="wide">Real product screenshots (optional)<input type="file" accept="image/*" multiple onChange={async e=>set('screenshots',await readFiles(e))}/>{b.screenshots.length>0&&<span className="small">{b.screenshots.length} screenshot(s) attached</span>}</label></>}
{step===1&&<>{field('goal','Campaign objective')}{field('launchStage','Launch stage')}{field('cta','Call to action')}{field('ctaUrl','CTA link (optional)')}<label>Campaign start date<input type="date" value={b.startDate} onChange={e=>set('startDate',e.target.value)}/></label>{field('deadline','Launch date or deadline (optional)')}</>}
{step===2&&<>{field('audience','Audience',true,true)}{field('language','Language')}{field('region','Region')}{field('timezone','Timezone')}</>}
{step===3&&<><div className="wide"><b>Channels you can use</b><div className="checks" style={{marginTop:9}}>{ALL.map(c=><label key={c}><input type="checkbox" checked={b.channels.includes(c)} onChange={e=>set('channels',e.target.checked?[...b.channels,c]:b.channels.filter(x=>x!==c))}/>{c}</label>)}</div></div>{field('budget','Budget')}{field('capacity','Time per week')}<label className="checks" style={{border:0}}><input type="checkbox" checked={b.video} onChange={e=>set('video',e.target.checked)}/>I can record video</label></>}
</div>{err&&<div className="notice error" role="alert" style={{marginTop:16}}>{err}</div>}<div className="actions" style={{marginTop:22}}>{step>0&&<button className="button ghost" onClick={()=>{setErr('');setStep(step-1);}}>Back</button>}<button className="button primary" onClick={next}>{step===3?'Create campaign':'Continue'}</button></div></section></main>;}
