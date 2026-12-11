'use client';
export const MODELS = ['gpt-4.1-mini', 'gpt-4.1'];
export function selectedModel() { return localStorage.getItem('launchroom:model') || MODELS[0]; }
export function usage() { try { return JSON.parse(sessionStorage.getItem('launchroom:usage') || '{"calls":0,"tokens":0}'); } catch { return {calls:0,tokens:0}; } }
export function recordUsage(tokens:number) { const u=usage(); sessionStorage.setItem('launchroom:usage',JSON.stringify({calls:u.calls+1,tokens:u.tokens+tokens})); }
