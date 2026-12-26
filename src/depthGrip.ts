import type {Shop,Solid} from './solid.ts'
import type {StrokeInfo} from './sketch.ts'
import type {Values} from './task.ts'
import {type V,type P,minus,plus,times,dist,dot,clamp,round} from './math.ts'
import {planeKeys} from './sketchTools.ts'
import {front,plan,side,project,xy,type Stroke} from './project.ts'
import {mongeViews,planeIndex} from './epureGrid.ts'

export type Component={axis:number,center:V,lines:string[],behind?:Stroke[][],low:V,high:V}
export type DepthGrip={plane:number,p:P,dir:P,axis:number}
export function component(s:Shop,part:Solid,stroke:StrokeInfo,smooth:Map<number,number>,multiple:boolean,rest?:Solid):Component{
  const axis=planeKeys[stroke.plane][2]
  const {min,max}=part.boundingBox()
  const center=min.map((a,i)=>(a+max[i])*(i===0?-.5:.5)) as V
  // The Boolean solid alone can hide a component inside the stock. Provide
  // a separate outline for editing, never included in print or STL.
  const m=multiple?s.read(s.keep(part.mirror([1,0,0])),smooth):undefined
  const lines=[front,plan,side].map((view,i)=>m&&planeIndex[i]!==stroke.plane?
    project(m,view,.13).filter(q=>!q.hidden).map(q=>'M'+q.a.join(' ')+'L'+q.b.join(' ')).join(''):'')
  const stock=rest?s.read(s.keep(rest.mirror([1,0,0])),smooth):undefined
  const behind=stock?[front,plan,side].map(view=>project(stock,view,.13)):undefined
  return {axis,center,lines,behind,low:min as V,high:max as V}
}
export function depthGrips(active:Component,shift:V,origin:P,pixel:number){
  const {axis,center}=active
  const basis:V=[0,0,0]
  basis[axis]=axis===0?-1:1
  const grips:DepthGrip[]=[]
  for(const [j,view] of mongeViews(shift).entries()){
    const dir=xy(view.view(basis))
    if(!dir[0]&&!dir[1])continue
    const p=plus(origin,times(view.pt(center),pixel))
    grips.push({p,dir,plane:planeIndex[j],axis})
  }
  return grips
}
export function depthChange(values:Values,d:DepthGrip,from:P,to:P,px:number,fine:boolean){
  const step=fine?.1:values.snap
  const delta=Math.round(dot(minus(to,from),d.dir)/(px*step))*step
  const key='s'+values.current+'_level'
  return {...values,[key]:round(clamp(values[key]+delta,-3000,3000),6)}
}
export const gripAt=(grips:DepthGrip[],p:P)=>grips.find(g=>dist(g.p,p)<=10)
export function depthArrows(grips:DepthGrip[],highlight?:DepthGrip){
  return grips.map(({plane,p,dir})=>{
    const hi=!!highlight
    const ink=hi?'#111':'#ccc'
    return `<g data-depth-plane="${plane}" transform="translate(${p.join(' ')}) rotate(${dir[0]?0:90})"><circle r="10" fill="${hi?'#eee':'#0d0d0d'}" stroke="${hi?'white':'#777'}"/><path d="M-6 0H6M-3 -3L-6 0L-3 3M3 -3L6 0L3 3" stroke="${ink}" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`
  }).join('')
}
