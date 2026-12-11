import { NextRequest, NextResponse } from 'next/server';
import { fetchWebsite } from '@/lib/website.mjs';
export const runtime='nodejs';
export async function POST(req:NextRequest) {
 try {
  const body=await req.text();if(body.length>5000)throw new Error('Request too large.');
  return NextResponse.json(await fetchWebsite(JSON.parse(body).url));
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Could not fetch page.'},{status:400});}
}
