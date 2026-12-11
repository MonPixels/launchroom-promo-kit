import type { Brief, Item } from './schema';
export const FORMATS = { card: [1200,630], banner: [1500,500], thumbnail: [1280,720], story: [1080,1920] } as const;
export type AssetFormat = keyof typeof FORMATS;
function image(src:string):Promise<HTMLImageElement> {return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('An uploaded image could not be read.'));i.src=src;});}
export async function renderAsset(brief:Brief,item:Item,format:AssetFormat):Promise<Blob> {
 const [w,h]=FORMATS[format]; const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(!c)throw new Error('Canvas is unavailable.');
 const pad=w*.06; c.fillStyle='#16201d';c.fillRect(0,0,w,h);c.fillStyle=/^#[0-9a-f]{6}$/i.test(brief.color)?brief.color:'#d6f56c';c.fillRect(0,0,w,18);
 if(brief.screenshots[0]) {const img=await image(brief.screenshots[0]);const box={x:w*.51,y:h*.16,w:w*.43,h:h*.64};const scale=Math.min(box.w/img.width,box.h/img.height);c.drawImage(img,box.x+(box.w-img.width*scale)/2,box.y+(box.h-img.height*scale)/2,img.width*scale,img.height*scale);}
 if(brief.logo){const img=await image(brief.logo);const s=Math.min(100/img.width,70/img.height);c.drawImage(img,pad,h*.07,img.width*s,img.height*s);}
 c.fillStyle='#d6f56c';c.font=`600 ${Math.round(w*.025)}px Arial`;c.fillText(brief.name.slice(0,45),pad,h*.24,w*.85);
 c.fillStyle='#fff';c.font=`700 ${Math.round(w*.047)}px Arial`;const maxWidth=brief.screenshots[0]?w*.39:w*.84;let line='',y=h*.37;const lineHeight=w*.059;let count=0;
 for(const word of item.title.split(/\s+/)){const next=line?line+' '+word:word;if(c.measureText(next).width>maxWidth&&line){c.fillText(line,pad,y,maxWidth);y+=lineHeight;line=word;if(++count===5)break;}else line=next;}
 c.fillText(line,pad,y,maxWidth);c.fillStyle='#d6f56c';c.font=`600 ${Math.round(w*.026)}px Arial`;c.fillText(brief.cta,pad,h*.9,w*.86);
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG export failed.')),'image/png'));
}
