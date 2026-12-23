// A1 experimental: deterministic JSON, manifest and RNG primitives.
import type { Manifest } from './contracts.ts';
const fields = ['schemaVersion','catalogVersion','contractsVersion','engineVersion','rulesetId','rulesetVersion','rngVersion','configVersion','calibrationVersion','hashVersion'] as const;
const token = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
export function validateManifest(value: unknown): asserts value is Manifest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('INVALID_MANIFEST');
  const x = value as Record<string, unknown>;
  if (Object.keys(x).length !== fields.length || fields.some(k => !Object.hasOwn(x,k) || typeof x[k] !== 'string' || !token.test(x[k] as string))) throw Error('INVALID_MANIFEST');
}
export function assertSameManifest(a: unknown,b: unknown): void {
  validateManifest(a); validateManifest(b);
  if (fields.some(k=>a[k]!==b[k])) throw Error('MANIFEST_MISMATCH');
}
function stringJSON(s: string): string {
  if (!/[\ud800-\udfff]/.test(s)) return JSON.stringify(s);
  for (let i=0;i<s.length;i++) {
    const c=s.charCodeAt(i);
    if (c>=0xd800 && c<=0xdbff) { const d=s.charCodeAt(++i); if (!(d>=0xdc00 && d<=0xdfff)) throw Error('INVALID_UNICODE'); }
    else if (c>=0xdc00 && c<=0xdfff) throw Error('INVALID_UNICODE');
  }
  return JSON.stringify(s);
}
// Restricted to plain JSON values; rejects silent coercions, holes and cycles.
export function canonicalJSON(value: unknown): string {
  const stack=new Set<object>();
  function visit(v: unknown,depth: number): string {
    if (depth>64) throw Error('JSON_DEPTH');
    if (v===null || typeof v==='boolean') return JSON.stringify(v);
    if (typeof v==='string') return stringJSON(v);
    if (typeof v==='number' && Number.isFinite(v)) return JSON.stringify(v);
    if (!v || typeof v!=='object' || stack.has(v)) throw Error('INVALID_JSON_VALUE');
    stack.add(v);
    try {
      if (Array.isArray(v)) {
        if (Reflect.ownKeys(v).length!==v.length+1) throw Error('INVALID_ARRAY');
        const values:string[]=[];
        for(let i=0;i<v.length;i++){const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d || !('value' in d) || !d.enumerable)throw Error('INVALID_ARRAY');values.push(visit(d.value,depth+1));}
        return '['+values.join(',')+']';
      }
      if (Object.getPrototypeOf(v)!==Object.prototype && Object.getPrototypeOf(v)!==null) throw Error('INVALID_OBJECT');
      const keys=Object.keys(v).sort();
      if(Reflect.ownKeys(v).length!==keys.length)throw Error('INVALID_OBJECT');
      return '{'+keys.map(k=>{const d=Object.getOwnPropertyDescriptor(v,k)!;if(!('value' in d))throw Error('INVALID_OBJECT');return stringJSON(k)+':'+visit(d.value,depth+1);}).join(',')+'}';
    } finally {stack.delete(v);}
  }
  return visit(value,0);
}
// Parse before canonicalizing: JSON.parse alone would silently overwrite duplicates.
export function parseStrictJSON(source: string): unknown {
  if(typeof source!=='string')throw Error('INVALID_JSON');
  if(source.length>2_000_000)throw Error('JSON_SIZE');
  let i=0;
  const ws=()=>{while(i<source.length && /[\x20\x09\x0a\x0d]/.test(source[i]))i++;};
  const take=(c:string)=>{ws();if(source[i]===c){i++;return true;}return false;};
  function str():string {ws();const m=/^"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/.exec(source.slice(i));if(!m)throw Error('INVALID_JSON');i+=m[0].length;const s:string=JSON.parse(m[0]);stringJSON(s);return s;}
  function read(depth:number):unknown {
    if(depth>64)throw Error('JSON_DEPTH');ws();
    if(take('{')){const o:Record<string,unknown>=Object.create(null);if(take('}'))return o;do{const k=str();if(Object.hasOwn(o,k))throw Error('DUPLICATE_KEY');if(!take(':'))throw Error('INVALID_JSON');o[k]=read(depth+1);}while(take(','));if(!take('}'))throw Error('INVALID_JSON');return o;}
    if(take('[')){const a:unknown[]=[];if(take(']'))return a;do{a.push(read(depth+1));}while(take(','));if(!take(']'))throw Error('INVALID_JSON');return a;}
    if(source[i]==='"')return str();
    const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(source.slice(i));if(!m)throw Error('INVALID_JSON');i+=m[0].length;const v:unknown=JSON.parse(m[0]);if(typeof v==='number'&&!Number.isFinite(v))throw Error('INVALID_NUMBER');return v;
  }
  const v=read(0);ws();if(i!==source.length)throw Error('INVALID_JSON');return v;
}
export async function sha256Hex(source:string):Promise<string>{
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function canonicalHash(value:unknown):Promise<string>{
  return sha256Hex(canonicalJSON(value));
}
const rotl=(x:number,k:number)=>((x<<k)|(x>>>(32-k)))>>>0;
export function xoshiro128ss(initial:readonly number[]):()=>number {
  if(!Array.isArray(initial)||initial.length!==4)throw Error('INVALID_RNG_STATE');
  const words:number[]=[];
  for(let i=0;i<4;i++){
    const d=Object.getOwnPropertyDescriptor(initial,String(i));
    if(!d||!('value' in d)||!d.enumerable||!Number.isInteger(d.value)||d.value<0||d.value>0xffffffff)throw Error('INVALID_RNG_STATE');
    words.push(d.value);
  }
  if(words.every(x=>x===0))throw Error('INVALID_RNG_STATE');
  const s=Uint32Array.from(words);
  return ()=>{const r=Math.imul(rotl(Math.imul(s[1],5),7),9)>>>0;const t=s[1]<<9;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rotl(s[3],11);return r;};
}
export async function deriveStream(seed:string,rngVersion:string,universeId:string,subsystem:string,entityId:string,windowId:string,purpose:string):Promise<()=>number>{
  if(typeof seed!=='string'||!/^[0-9a-f]{32}$/.test(seed)||[rngVersion,universeId,subsystem,entityId,windowId,purpose].some(s=>typeof s!=='string'||!token.test(s)))throw Error('INVALID_SEED_SCOPE');
  const hash=await canonicalHash([seed,rngVersion,universeId,subsystem,entityId,windowId,purpose]);
  const words=Array.from({length:4},(_,i)=>Number.parseInt(hash.slice(i*8,i*8+8),16));
  return xoshiro128ss(words.every(x=>x===0)?[1,0,0,0]:words);
}
