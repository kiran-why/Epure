import {lang} from './language.ts'
export type V = [number,number,number]
export type P = [number,number]
export type Box = [number,number,number,number]
export const TAU = Math.PI*2, RAD = Math.PI/180, EPS = 1e-7
export const seq = <T>(n:number, f:(i:number)=>T):T[] => Array.from({length:n},(_,i)=>f(i))
export const range = (n:number) => seq(n,i=>i)
export const clamp = (x:number,a:number,b:number)=>Math.max(a,Math.min(x,b))
export const lerp = (a:number,b:number,t:number)=>a+(b-a)*t
export const round = (x:number,n=3)=>+x.toFixed(n)
export const fmt = (x:number,n=2)=>lang==='ru'?String(round(x,n)).replace('.',','):String(round(x,n))
export const deg = (r:number)=>r/RAD
export const sq = (x:number)=>x*x
export const plus = (a:P,b:P):P=>[a[0]+b[0],a[1]+b[1]]
export const minus = (a:P,b:P):P=>[a[0]-b[0],a[1]-b[1]]
export const times = (a:P,k:number):P=>[a[0]*k,a[1]*k]
export const mix = (a:P,b:P,t=.5):P=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)]
export const dot = (a:P,b:P)=>a[0]*b[0]+a[1]*b[1]
export const cross = (a:P,b:P)=>a[0]*b[1]-a[1]*b[0]
export const len = (p:P)=>Math.hypot(...p)
export const dist = (a:P,b:P)=>len(minus(a,b))
export const norm = (a:P):P=>times(a,1/(len(a)||1))
export const dir = (t:number,r=1):P=>[r*Math.cos(t),r*Math.sin(t)]
export const polar = (o:P,t:number,r:number):P=>plus(o,dir(t,r))
export const arc = (o:P,r:number,t0=0,t1=TAU,n=Math.ceil(Math.abs(t1-t0)*28))=>
  seq(n+1,i=>polar(o,lerp(t0,t1,i/(n||1)),r))
export const corners = (x:number,y:number,w:number,h:number):P[]=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
export function bounds(pts:P[]):Box{
  let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity
  for (const [a,b] of pts){ x=Math.min(x,a); X=Math.max(X,a); y=Math.min(y,b); Y=Math.max(Y,b) }
  return [x,y,X,Y]
}
export const add3 = (a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const sub3 = (a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const scale3 = (a:V,k:number):V=>[a[0]*k,a[1]*k,a[2]*k]
export const mix3 = (a:V,b:V,t=.5)=>add3(a,scale3(sub3(b,a),t))
export const dot3 = (a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross3 = (a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const norm3 = (v:V):V=>scale3(v,1/(Math.hypot(...v)||1))
export const det = (a:V,b:V,c:V)=>dot3(a,cross3(b,c))
export const unique = (xs:number[],eps=EPS)=>xs.sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>eps)
export const check = (x:unknown,msg:string)=>{ if(!x) throw Error(msg) }
export const letter = (i:number)=>String.fromCharCode(65+i)
export const edges = <T>(p:T[]):[T,T][]=>p.map((x,i)=>[x,p[(i+1)%p.length]])
export const triple = (v:V)=>v.map(x=>fmt(x)).join(' / ')

// Parametric clipping of a convex polygon with a half-plane.
export function clip(poly:P[], f:(p:P)=>number):P[]{
  const pts:P[]=[]
  for(const [a,b] of edges(poly)){
    const fa=f(a),fb=f(b)
    if(fa>=0) pts.push(a)
    if((fa<0)!=(fb<0)) pts.push(mix(a,b,fa/(fa-fb)))
  }
  return pts
}
export function inside([x,y]:P,poly:P[]){
  let odd=false
  for(const [[u,v],[U,V]] of edges(poly))
    if((y>v)!=(y>V) && x<(y-v)*(U-u)/(V-v)+u) odd=!odd
  return odd
}
export function simplify(points:P[],error=.018):P[]{
  const n=points.length
  if(n<3) return points
  const a=points[0],b=points[n-1],ab=minus(b,a),l=dot(ab,ab)
  let far=0,j=1
  for(let i=1;i<n-1;i++){
    const p=points[i], d=dist(p,mix(a,b,l?clamp(dot(minus(p,a),ab)/l,0,1):0))
    if(d>far){j=i;far=d}
  }
  if(far<=error)return [a,b]
  return [...simplify(points.slice(0,j+1),error).slice(0,-1),...simplify(points.slice(j),error)]
}

