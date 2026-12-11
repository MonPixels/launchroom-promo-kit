'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { listProjects, removeProject } from '@/lib/store';
import { MODELS, selectedModel, usage } from '@/lib/preferences';
export default function Settings() {
 const [model,setModel]=useState(MODELS[0]); const [meter,setMeter]=useState({calls:0,tokens:0}); const [message,setMessage]=useState('');
 useEffect(()=>{setModel(selectedModel());setMeter(usage());},[]);
 async function clear() {if(!confirm('Delete all campaigns saved in this browser? Download backups first.'))return; try {for(const p of await listProjects())await removeProject(p.id);setMessage('Local campaigns cleared.');}catch{setMessage('Could not clear local campaigns.');}}
 return <main className="shell"><header className="top"><Link className="brand" href="/">Launchroom</Link><span className="tag">Settings</span></header><h1>Settings</h1><section className="card"><label>Generation model<select value={model} onChange={e=>{setModel(e.target.value);localStorage.setItem('launchroom:model',e.target.value);}}>{MODELS.map(m=><option key={m}>{m}</option>)}</select></label><p>The mini model is the lower-cost default. Your API key stays on the server.</p><h3>This tab’s usage</h3><p>{meter.calls} successful calls · {meter.tokens.toLocaleString()} reported tokens</p><p>This is not a billing limit. Set an OpenAI project budget and keep your Vercel deployment protected.</p><h3>Local data</h3><p>Campaigns live in this browser, not in the cloud. Export JSON backups before switching devices or clearing storage.</p><button className="button danger" onClick={clear}>Clear local campaigns</button>{message&&<p role="status">{message}</p>}</section></main>;
}
