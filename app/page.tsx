'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { listProjects, saveProject, removeProject } from '@/lib/store';
import { validateBackup } from '@/lib/domain.mjs';
import type { Project } from '@/lib/schema';

export default function Home() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => listProjects().then(setProjects);
  useEffect(() => { refresh(); fetch('/api/health').then(r => r.json()).then(d => setConfigured(d.configured)).catch(() => setConfigured(false)); }, []);
  async function importBackup(f?: File) {
    if (!f) return;
    try { const p = validateBackup(JSON.parse(await f.text())); await saveProject(p); setMsg('Imported ' + p.brief.name); refresh(); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Import failed.'); }
  }
  return <main className="shell">
    <header className="top"><div className="brand">Launch<i />room</div><span className="tag">Agentic promo kit</span></header>
    {configured === false && <div className="notice error" role="alert">OPENAI_API_KEY is not configured. Add it in Vercel (Project → Settings → Environment Variables) or in .env.local, then redeploy.</div>}
    <section className="hero"><div className="kicker">Plan the launch, not just the posts</div><h1>From product brief to a 30-day promo kit.</h1><p>Describe your product. The agent builds a sourced strategy, platform plan, calendar, posts, graphics and a launch checklist. You approve every stage and post yourself.</p><div className="actions"><Link className="button primary" href="/new">New campaign</Link><button className="button ghost" onClick={() => file.current?.click()}>Import backup</button><input ref={file} hidden type="file" accept="application/json" onChange={e => importBackup(e.target.files?.[0])} /></div></section>
    {msg && <div className="notice success" role="status">{msg}</div>}
    <div className="dash-head"><h2>Your campaigns</h2><span className="tag">Stored in this browser</span></div>
    {projects.length === 0 ? <div className="card empty"><h3>No campaigns yet</h3><p>Start with the sample or your own product.</p></div> :
      <div className="grid">{projects.map(p => <article className="card" key={p.id}><h3>{p.brief.name}</h3><p>{p.brief.goal}</p><div className="meta">Updated {new Date(p.updatedAt).toLocaleString()}</div><div className="actions" style={{ marginTop: 14 }}><Link className="button" href={`/c/${p.id}/strategy`}>Open</Link><button className="button danger" onClick={async () => { if (confirm('Delete this campaign from this browser?')) { await removeProject(p.id); refresh(); } }}>Delete</button></div></article>)}</div>}
    <p className="footer">Launchroom never posts for you, never claims guaranteed results, and uses only facts you approve.</p>
  </main>;
}
