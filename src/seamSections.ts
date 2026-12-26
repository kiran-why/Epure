import {type V,type P,sub3,mix3,clamp,seq,dot3} from './math.ts'
import type {Mesh,Solid,Shop} from './solid.ts'
import type {StrokeInfo} from './sketch.ts'
import {K,planeKeys} from './sketchTools.ts'
import {trace} from './crossings.ts'
import {mirrorX,transverse,type PlaneCut,type SectionFamily} from './circleSections.ts'

export type SourceBody={stroke:StrokeInfo,object:Solid}

// Fallback for crossing axes and faceted parts. Owner ids survive a Boolean
// and tell a real line of intersection from the edges of the source solids.
export function seamSections(s:Shop,m:Mesh,parts:SourceBody[]):SectionFamily|undefined{
  if(!m.owners)return
  const caps=new Map<number,number>()
  for(const {object,stroke:t} of parts){
    if([K.sphere,K.ellipsoid,K.torus,K.revolve].some(k=>t.kind===k))continue
    caps.set(object.originalID(),planeKeys[t.plane][2])
  }
  const flat=(face:number)=>{
    const k=caps.get(m.owners![face])
    return k!==undefined&&Math.abs(m.normals[face][k])>1-1e-8
  }
  const curves=trace(m,({a,b})=>b>=0&&m.owners![a]!==m.owners![b]&&
    !flat(a)&&!flat(b)&&dot3(m.normals[a],m.normals[b])<1-1e-8)
    .filter(line=>line.length>=2)
  if(!curves.length)return
  const ranges=seq(3,k=>{
    const spans:P[]=[]
    const boxes=curves.map(line=>line.reduce<P>(([lo,hi],p)=>[Math.min(lo,p[k]),Math.max(hi,p[k])],[Infinity,-Infinity]))
    for(const [lo,hi] of boxes.sort((a,b)=>a[0]-b[0])){
      if(hi-lo<.00001)continue
      const prev=spans.at(-1)
      if(prev&&prev[1]+.0001>=lo)prev[1]=Math.max(prev[1],hi)
      else spans.push([lo,hi])
    }
    return {spans,length:spans.reduce((n,[a,b])=>n+b-a,0)}
  })
  const axis=[2,1,0].reduce((a,b)=>ranges[b].length>ranges[a].length+.001?b:a) as 0|1|2
  const {spans,length}=ranges[axis]
  if(length<.0001)return
  const [u,w]=transverse(axis)
  // Samples are plain arrays. Slice all geometry before Shop releases the
  // solids. Only the already constructed paths are kept in the finished result.
  const section=(level:number):PlaneCut=>{
    const paths=parts.flatMap(({object})=>s.section(object,axis,axis===0?-level:level).map(path=>path.map(([a,b])=>{
      const p:V=[0,0,0];p[u]=a;p[w]=b;p[axis]=axis===0?-level:level
      return mirrorX(p)
    })))
    const points:V[]=[]
    for(const line of curves)for(let j=1;j<line.length;j++){
      const p=line[j-1],q=line[j],d=q[axis]-p[axis]
      if(Math.abs(d)<1e-9)continue
      const t=(level-p[axis])/d
      if(t< -1e-7||t>1+1e-7)continue
      const at=mix3(p,q,clamp(t,0,1))
      if(points.every(r=>Math.hypot(...sub3(r,at))>.005))points.push(at)
    }
    return {level,paths,points,circles:[]}
  }
  return {axis,spans,section,curves,exact:false}
}
