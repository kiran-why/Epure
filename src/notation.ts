import {type P,type V,round} from './math.ts'
import type {Place} from './views.ts'

// Plane indices in the album are π₁ (plan), π₂ (front), π₃ (left).
// The prime belongs to a spatial point and survives a change of view.
export const suffix=['₂','₁','₃'] as const
export type NamedPoint={p:V,name:string,uid?:number,paired?:boolean,collapsedOn?:number}
export const pointName=({name,paired,collapsedOn=0}:NamedPoint,i:number,indexed=true)=>
  (paired&&i===collapsedOn?name.replace(/′+$/,''):name)+(indexed?suffix[i]:'')
const key=(p:P)=>p.map(x=>round(x,4)).join(',')

export function numberedPoints(pts:V[],collapsedOn=0,first=1):NamedPoint[]{
  const axis=[1,2,0][collapsedOn],forward=axis===0?-1:1
  const groups=new Map<string,V[]>()
  for(const p of pts){
    const k=key([p[(axis+1)%3],p[(axis+2)%3]])
    const group=groups.get(k)??[]
    group.push(p);groups.set(k,group)
  }
  const points=new Map<V,NamedPoint>()
  for(const [i,row] of [...groups.values()].entries()){
    row.sort((a,b)=>forward*(b[axis]-a[axis])).forEach((p,j)=>points.set(p,{p,name:String(i+first)+'′'.repeat(j),paired:row.length>1,...(collapsedOn?{collapsedOn}:{})}))
  }
  return pts.map(p=>points.get(p)!)
}

// The point closest to the observer is named first. A hidden, coinciding
// point is put in parentheses. A collapsed symmetric pair gets one name.
export function projectedNames(points:NamedPoint[],view:Place,i:number,indexed=true):[P,string][]{
  const groups=new Map<string,{pos:P,names:{name:string,depth:number}[]}>()
  for(const point of points){
    const pos=view.pt(point.p),k=key(pos)
    const group=groups.get(k)??{pos,names:[]}
    group.names.push({name:pointName(point,i,indexed),depth:view.view(point.p)[2]})
    groups.set(k,group)
  }
  return [...groups.values()].map(({pos,names})=>{
    const [first,...behind]=new Set(names.sort((a,b)=>b.depth-a.depth).map(x=>x.name))
    return [pos,first+(behind.length?'('+behind.join(',')+')':'')]
  })
}
