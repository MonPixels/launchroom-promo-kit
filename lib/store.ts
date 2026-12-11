import { get, set, del, keys } from 'idb-keyval';
import type { Project } from './schema';
const key=(id:string)=>'campaign:'+id;
export async function saveProject(p:Project){await set(key(p.id),p);}
export async function loadProject(id:string):Promise<Project|undefined>{return get(key(id));}
export async function removeProject(id:string){await del(key(id));}
export async function listProjects():Promise<Project[]>{const all=await keys();const out:Project[]=[];for(const k of all){if(typeof k==='string'&&k.startsWith('campaign:')){const p=await get(k);if(p) out.push(p);}}return out.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));}
