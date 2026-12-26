import {type V,type P,EPS,unique,lerp,clamp,mix3} from './math.ts'
import type {RoundShape} from './traceViews.ts'
import {type StrokeInfo} from './sketch.ts'
import {K} from './sketchTools.ts'
import {roundShape} from './sketchAux.ts'

export const mirrorX=([x,y,z]:V):V=>[x?-x:0,y,z]
export const normalView=[2,0,1]
export const transverse=(axis:number)=>[0,1,2].filter(i=>i!==axis)
export type CircleCut={c:V,r:number}
export type PlaneCut={level:number,circles:CircleCut[],points:V[],paths?:V[][]}
export type SectionFamily={axis:number,spans:P[],section:(level:number)=>PlaneCut,curves:V[][],exact:boolean}

// Isolate all real roots of a polynomial of degree at most four on [0,1].
// Its critical points divide it into monotone pieces, including tiny bands
// close to tangency which a uniform sweep of the height can miss.
function roots(c:number[]):number[]{
  const m=Math.max(...c.map(Math.abs))
  if(!m)return []
  const p=c.map(a=>a/m)
  while(p.length&&Math.abs(p.at(-1)!)<1e-13)p.pop()
  if(p.length<2)return []
  if(p.length===2){
    const u=-p[0]/p[1]
    return u>=0&&u<=1?[u]:[]
  }
  const at=(x:number)=>p.reduceRight((a,b)=>a*x+b,0)
  const knots=[0,...roots(p.slice(1).map((a,i)=>a*(i+1))),1]
  const zero=knots.filter(t=>Math.abs(at(t))<1e-12)
  for(let i=1;i<knots.length;i++){
    let a=knots[i-1],b=knots[i]
    const fa=at(a)
    if(fa*at(b)>=0)continue
    for(let j=0;j<55;j++){
      const t=(a+b)/2
      if(at(t)*fa>0)a=t
      else b=t
    }
    zero.push((a+b)/2)
  }
  return unique(zero,1e-9)
}
function product(a:number[],b:number[]){
  const c=Array<number>(a.length+b.length-1).fill(0)
  a.forEach((x,i)=>b.forEach((y,j)=>c[i+j]+=x*y))
  return c
}
const quadratic=(f:(u:number)=>number)=>{
  const a=f(0),b=f(.5),c=f(1)
  return [a,4*b-3*a-c,2*(a+c-2*b)]
}
function bounds(t:StrokeInfo,s:RoundShape,k:number):P{
  if(t.kind===K.hemisphere)return [s.base[k]-(t.reverse?s.r:0),s.base[k]+(t.reverse?0:s.r)]
  if(s.sphere)return [s.base[k]-s.r,s.base[k]+s.r]
  return [Math.min(s.base[k],s.top[k]),Math.max(s.base[k],s.top[k])]
}
function circle(s:RoundShape,k:number,z:number):CircleCut{
  if(s.sphere){
    const c:V=[...s.base]
    c[k]=z
    return {c:mirrorX(c),r:Math.sqrt(Math.max(0,s.r*s.r-(z-s.base[k])**2))}
  }
  const f=clamp((z-s.base[k])/(s.top[k]-s.base[k]),0,1)
  return {c:mirrorX(mix3(s.base,s.top,f)),r:lerp(s.r,s.end,f)}
}
export function circleSections(first:StrokeInfo,second:StrokeInfo):SectionFamily|null|undefined{
  const a=roundShape([first]),b=roundShape([second])
  if(!a||!b||a.inner||b.inner)return
  const isBall=(t:StrokeInfo)=>t.kind===K.sphere
  if(!isBall(first)&&!isBall(second)&&a.axis!==b.axis)return
  const k=!isBall(first)?a.axis:!isBall(second)?b.axis:
    [2,1,0].reduce((u,v)=>Math.abs(a.base[v]-b.base[v])<Math.abs(a.base[u]-b.base[u])?v:u)
  const [x,y]=transverse(k)
  const [l,L]=bounds(first,a,k),[h,H]=bounds(second,b,k)
  const lo=Math.max(l,h),hi=Math.min(L,H)
  if(hi-lo<EPS)return
  const circles=(z:number)=>[circle(a,k,z),circle(b,k,z)]
  const d2=({c:p}:CircleCut,{c:q}:CircleCut)=>(q[x]-p[x])**2+(q[y]-p[y])**2
  // For moving circles the two squared radii and the squared separation are
  // quadratic in height. The squared common chord vanishes at each tangency.
  const sides=(u:number)=>circles(lerp(lo,hi,u))
  const R=quadratic(u=>sides(u)[0].r**2),S=quadratic(u=>sides(u)[1].r**2)
  const D=quadratic(u=>{const [p,q]=sides(u);return d2(p,q)})
  // Concentric sections coincide along entire rims. Preserve the normal
  // rim points instead of inventing isolated points by slicing sideways.
  if(D.every(c=>Math.abs(c)<EPS*EPS))return null
  const sum=R.map((r,i)=>r+S[i]-D[i])
  const rhs=product(sum,sum),cross=product(R,S).map((v,i)=>4*v-rhs[i])
  const breaks=unique([0,...roots(cross),1],1e-8)
  const spans:P[]=[]
  for(let i=1;i<breaks.length;i++){
    const u=breaks[i-1],v=breaks[i],[p,q]=sides((u+v)/2)
    const d=Math.sqrt(d2(p,q))
    if(d<=EPS||d>=p.r+q.r||d<=Math.abs(p.r-q.r))continue
    const z0=lerp(lo,hi,u),z1=lerp(lo,hi,v)
    if(z1-z0>1e-6)spans.push([z0,z1])
  }
  if(!spans.length)return
  const section=(level:number):PlaneCut=>{
    const pair=circles(level),[p,q]=pair,d=Math.sqrt(d2(p,q))
    const empty={level,circles:pair,points:[]}
    if(d<EPS||d>p.r+q.r+1e-6||d<Math.abs(p.r-q.r)-1e-6)return empty
    const u=(p.r*p.r-q.r*q.r+d*d)/(2*d)
    const offset=Math.abs(p.r-Math.abs(u))<1e-8?0:Math.sqrt(Math.max(0,p.r*p.r-u*u))
    const dx=(q.c[x]-p.c[x])/d,dy=(q.c[y]-p.c[y])/d
    const points=(offset>1e-6?[offset,-offset]:[0]).map(v=>{
      const at:V=[...p.c]
      at[x]+=u*dx-v*dy;at[y]+=u*dy+v*dx;at[k]=level
      return at
    })
    return {level,circles:pair,points}
  }
  const curves:V[][]=[]
  for(const [start,end] of spans){
    const branch:V[][]=[[],[]]
    for(let i=0;i<=192;i++){
      const {points:[p,q]}=section(lerp(start,end,(1-Math.cos(Math.PI*i/192))/2))
      // Intersecting axes with equal radii have an entire common parallel.
      // Mesh tracing handles that case and coincident axis portions.
      if(!p)return
      branch[0].push(p);branch[1].push(q||p)
    }
    curves.push(...branch)
  }
  return {axis:k,spans,section,curves,exact:true}
}
