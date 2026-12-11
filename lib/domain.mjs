export const STAGES = ['strategy','platforms','calendar','posts','assets','launch'];
export const LIMITS = {X:280, Instagram:2200, LinkedIn:3000, Reddit:40000, Discord:2000, TikTok:2200, 'YouTube Shorts':5000};
export const PLATFORM_LINKS = {
 X:'https://business.x.com/en',
 Instagram:'https://business.instagram.com/',
 LinkedIn:'https://business.linkedin.com/marketing-solutions',
 Reddit:'https://www.redditforbusiness.com/',
 TikTok:'https://www.tiktok.com/business/',
 'YouTube Shorts':'https://www.youtube.com/creators/shorts/',
 Discord:'https://discord.com/community',
 Facebook:'https://www.facebook.com/business',
 Pinterest:'https://business.pinterest.com/',
 'Product Hunt':'https://www.producthunt.com/launch'
};
export const RULES = {
 X: 'Concise observations, progress and conversations. 280 characters including CTA. Avoid hashtag stuffing.',
 Instagram: 'Carousels, real screenshots and Reels. Caption under 2200 characters. Provide accessible alt text.',
 LinkedIn: 'Useful lessons and founder narratives, not generic hype. Caption under 3000 characters.',
 Reddit: 'Check each community’s rules first. Value-first discussion, disclose affiliation, no unsolicited promotion or mass posting.',
 Discord: 'Use your own server or an explicitly permitted showcase channel. Never unsolicited DMs.',
 Facebook: 'Groups and Page posts with visuals; follow each group\'s promotion rules.',
 Pinterest: 'Vertical pins linking to the product; strong for visual, lifestyle and how-to products.',
 'Product Hunt': 'One-day launch for software and tools; prepare tagline, gallery and maker comment.',
 TikTok: 'Vertical video script with a strong opening, real demo shots and captions. Not a finished video.',
 'YouTube Shorts': 'Vertical educational or demo script, clear first second and real footage. Not a finished video.'
};
export function createProject(brief, id = crypto.randomUUID()) {
 return {version:1,id,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),brief,data:{},approvals:{},locks:{},stale:{},history:[]};
}
export function validateBackup(p) {
 if(!p || p.version!==1 || typeof p.id!=='string' || !/^[a-zA-Z0-9-]{1,80}$/.test(p.id) || !p.brief || typeof p.brief.name!=='string' || !p.data || typeof p.data!=='object' || Array.isArray(p.data)) throw new Error('Unsupported or invalid backup. Expected a version 1 campaign.');
 for(const stage of STAGES) {if(p.data[stage] && (!Array.isArray(p.data[stage].items) || !p.data[stage].items.every(i=>i && typeof i.id==='string' && typeof i.title==='string' && typeof i.body==='string'))) throw new Error('Invalid stage data.');}
 return {...p,approvals:p.approvals||{},locks:p.locks||{},stale:p.stale||{},history:Array.isArray(p.history)?p.history.slice(-12):[]};
}
export function updateStage(project, stage, content) {
 const p=structuredClone(project); const index=STAGES.indexOf(stage);
 if(index<0) throw new Error('Unknown stage');
 if(p.data[stage]) p.history=[...p.history,{stage,data:p.data[stage],at:new Date().toISOString()}].slice(-12);
 const previous=p.data[stage]?.items||[];
 const locked=previous.filter(i=>p.locks[stage+':'+i.id]);
 p.data[stage]={...content,items:[...content.items.filter(i=>!locked.some(l=>l.id===i.id)),...locked]};
 p.approvals[stage]=false; p.stale[stage]=false;
 for(const later of STAGES.slice(index+1)) {if(p.data[later]) p.stale[later]=true; p.approvals[later]=false;}
 p.updatedAt=new Date().toISOString(); return p;
}
export function editItem(project, stage, id, patch) {
 const current = project.data[stage];
 if (!current || !current.items.some(i => i.id === id)) throw new Error('Item not found');
 const key = stage + ':' + id;
 const p = updateStage({...project, locks: {...project.locks, [key]: false}}, stage,
  {...current, items: current.items.map(i => i.id === id ? {...i, ...patch, id} : i)});
 p.locks[key] = true;
 return p;
}
export function stageReady(p, stage) {const i=STAGES.indexOf(stage); return i>=0 && (i===0 || STAGES.slice(0,i).every(s=>p.approvals[s]&&!p.stale[s]));}
export function csv(rows) {return rows.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');}
export function safeCell(v) {const s=String(v??''); return /^[=+@\-\t\r]/.test(s)?"'"+s:s;}
function icsEscape(s) {return String(s||'').replaceAll('\\','\\\\').replaceAll('\r\n','\n').replaceAll('\n','\\n').replaceAll(',','\\,').replaceAll(';','\\;');}
function icsFold(line) {
 const out=[]; let buf='';
 for(const ch of line) {if(Buffer.byteLength(buf+ch,'utf8')>73){out.push(buf);buf=' '+ch;}else buf+=ch;}
 if(buf) out.push(buf);
 return out;
}
export function calendarICS(items, tz = 'UTC') {
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Launchroom//Promo Kit//EN','CALSCALE:GREGORIAN'];
 for(const item of items) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(item.date||'')) continue;
  const date=item.date.replaceAll('-','');
  const start=/^\d{2}:\d{2}$/.test(item.time||'')?`DTSTART;TZID=${icsEscape(tz)}:${date}T${item.time.replace(':','')}00`:`DTSTART;VALUE=DATE:${date}`;
  lines.push('BEGIN:VEVENT',`UID:${item.id}@launchroom`,'DTSTAMP:20260101T000000Z',start,`SUMMARY:${icsEscape(item.title)}`,`DESCRIPTION:${icsEscape(item.body)}`,'END:VEVENT');
 }
 return [...lines,'END:VCALENDAR'].flatMap(icsFold).join('\r\n')+'\r\n';
}
export function audit(stage, data, facts=[]) {
 const issues=[];const ids=new Set();
 for(const i of data.items) {
 if(ids.has(i.id)) issues.push('Duplicate item ID: '+i.id); ids.add(i.id);
 if(/guarantee[ds]? (sales|reach|viral|virality)/i.test(i.body)) issues.push(i.title+': remove guaranteed outcome.');
 if(stage==='posts') {const length=[i.hook,i.body,i.cta,i.hashtags].filter(Boolean).join('\n').length; if(LIMITS[i.platform]&&length>LIMITS[i.platform]) issues.push(i.title+': exceeds platform character limit.');if(!i.cta) issues.push(i.title+': missing CTA.');}
 if(facts.length && i.evidence?.some(id=>!facts.some(f=>f.id===id))) issues.push(i.title+': unknown evidence reference.');
 if(stage==='platforms' && !/https?:\/\//.test(i.source||'')) issues.push(i.title+': source link required.');
 if(stage==='calendar' && !/^\d{4}-\d{2}-\d{2}$/.test(i.date||'')) issues.push(i.title+': valid date required.');
 }
 if(stage==='platforms' && data.items.length>3) issues.push('Platforms: rank at most three networks.');
 return issues;
}
export const SAMPLE = {name:'Beach Club Tycoon',description:'A single-player browser tycoon concept: start with a juice stand and grow toward a beach club. This is a planning sample, not a claim that the game is released.',url:'',readme:'',goal:'Build an early-access interest list',audience:'Players who enjoy relaxed browser management games',language:'English',region:'Global',timezone:'UTC',launchStage:'Pre-launch',cta:'Join the interest list',ctaUrl:'',budget:'Organic only',capacity:'4 hours per week',channels:['X','Reddit','Instagram'],video:false,startDate:'',color:'#d6f56c',logo:'',screenshots:[],deadline:''};
