import { z } from 'zod';
const field=z.object({value:z.string().max(4000),quote:z.string().max(2000)});
export const websiteBriefSchema=z.object({name:field,description:field,audience:field,features:z.array(field).max(15),cta:field,ctaUrl:field});
export function defaultWebsiteSelection(brief,result) {
 const selected=[];
 if(!brief.url?.trim()&&result?.url)selected.push('url');
 for(const key of ['name','description','audience','cta','ctaUrl'])if(!brief[key]?.trim()&&result?.data?.[key]?.value?.trim())selected.push(key);
 if(!brief.readme?.trim()&&result?.data?.features?.some(f=>f.value?.trim()))selected.push('features');
 return selected;
}
export function applyWebsiteFields(brief,result,selected) {
 const next={...brief};
 for(const key of ['name','description','audience','cta','ctaUrl'])if(selected.includes(key)&&result.data[key]?.value)next[key]=result.data[key].value;
 if(selected.includes('features')&&result.data.features.length){const notes=`Website source: ${result.url}\nFeatures:\n${result.data.features.map(f=>'- '+f.value).join('\n')}`;next.readme=[brief.readme,notes].filter(Boolean).join('\n\n');}
 if(selected.includes('url'))next.url=result.url;
 return next;
}
