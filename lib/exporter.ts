import JSZip from 'jszip';
import { csv, calendarICS, safeCell, STAGES } from './domain.mjs';
import { FORMATS, renderAsset, type AssetFormat } from './assets';
import type { Project, Item } from './schema';
export function postText(i:Item){return [i.hook,i.body,i.cta,i.hashtags].filter(Boolean).join('\n');}
function filename(s:string){return s.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,80)||'item';}
export async function buildZip(p:Project){
 const zip=new JSZip();
 const md=STAGES.filter(s=>p.data[s]).map(s=>`# ${s}\n\n${p.data[s].summary}\n\n${p.data[s].items.filter(i=>i.enabled!==false).map(i=>`## ${i.title}\n\n${postText(i)}\n\n${i.source?'Source: '+i.source:''}\n${i.variant?'Alternative: '+i.variant:''}\n${i.shotList?'Shot list: '+i.shotList:''}`).join('\n')}`).join('\n\n');
 zip.file('campaign.md',`# ${p.brief.name}\n\n${md}`);zip.file('backup.json',JSON.stringify(p,null,2));
 const missing=STAGES.filter(s=>!p.approvals[s]||p.stale[s]);zip.file('completeness.txt',missing.length?'Draft export. Unapproved or stale stages: '+missing.join(', '):'All stages approved. Review content and platform rules before publishing.');
 const cal=p.data.calendar?.items||[];
 zip.file('calendar.csv',csv([['date','time','timezone','platform','title','body'],...cal.map(i=>[i.date,i.time,p.brief.timezone,i.platform,i.title,i.body].map(safeCell))]));
 zip.file('calendar.ics',calendarICS(cal,p.brief.timezone));
 for(const i of p.data.posts?.items||[])zip.file(`posts/${filename(i.platform||'general')}/${filename(i.id)}.txt`,[postText(i),i.variant?'Alternative:\n'+i.variant:'',i.shotList?'Shot list:\n'+i.shotList:''].filter(Boolean).join('\n\n'));
 for(const [index,i] of (p.data.assets?.items||[]).entries()) {
  const format=Object.keys(FORMATS)[index%4] as AssetFormat;
  zip.file(`assets/${filename(i.id)}-${format}.png`,await renderAsset(p.brief,i,format));
 }
 return zip.generateAsync({type:'blob'});
}
