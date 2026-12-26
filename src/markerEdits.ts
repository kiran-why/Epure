import {type P,type V,check,clamp,sub3,minus,mix,dot,dist,seq} from './math.ts'
import {field,numberOf,type Values,type Field,type Result} from './task.ts'
import {type Mesh} from './solid.ts'
import {type NamedPoint} from './notation.ts'
import {type RoundShape} from './traceViews.ts'
import {refineRim} from './sketchAux.ts'
import {front,plan,side,pickingRay} from './project.ts'

export type Station=NamedPoint&{uid:number}
export type Hit={view:number,q:P,branch:number,p:V}
type Change={id:number,view:number,u:number,v:number,branch:number}
const views=[front,plan,side]
const limit=128
const prefix=(i:number)=>'pin'+i+'_'
export function markerFields(v:Values){
  const n=numberOf(v,'pins',0,0,limit)
  const fs:Field[]=[{...field('pins','Точки',0,0,limit,''),internal:true,integer:true}]
  for(let i=0;i<n;i++){
    for(const [key,min,max] of [['id',-100000,100000],['view',-1,2],['u',-30000,30000],['v',-30000,30000],['branch',-1,5000]] as const){
      fs.push({...field(prefix(i)+key,'Точка',0,min,max,''),internal:true,integer:key!=='u'&&key!=='v'})
    }
  }
  return fs
}
function read(v:Values):Change[]{
  return seq(v.pins||0,i=>{
    const k=prefix(i)
    return {id:v[k+'id'],view:v[k+'view'],u:v[k+'u'],v:v[k+'v'],branch:v[k+'branch']}
  })
}
function write(v:Values,changes:Change[]){
  check(changes.length<=limit,'В одном эскизе можно изменить до 128 точек. Удалите ненужные точки.')
  const out:Values={...v,pins:changes.length}
  for(const key of Object.keys(out))if(/^pin\d+_/.test(key))delete out[key]
  for(const [i,change] of changes.entries())for(const [key,x] of Object.entries(change))out[prefix(i)+key]=x
  return out
}
export function resetMarkers(v:Values){return write(v,[])}
export function removeMarker(v:Values,uid:number){
  const changes=read(v).filter(c=>c.id!==uid)
  if(uid>0)changes.push({id:uid,view:-1,u:0,v:0,branch:0})
  return write(v,changes)
}
const toEdit=(hit:Hit,id:number):Change=>({id,view:hit.view,u:hit.q[0],v:hit.q[1],branch:hit.branch})
export function dropMarkers(v:Values,hits:Hit[],uid?:number){
  const changes=read(v).filter(c=>c.id!==uid)
  const first=Math.floor(Math.max(0,...changes.map(c=>-c.id))/100)+1
  for(const [i,h] of hits.entries())changes.push(toEdit(h,uid??-(first*100+i)))
  return write(v,changes)
}
const rays=new WeakMap<Mesh,Map<number,ReturnType<typeof pickingRay>>>()
function hits(body:Mesh,shape:RoundShape|undefined,view:number,q:P):Hit[]{
  let map=rays.get(body)
  if(!map){map=new Map();rays.set(body,map)}
  let ray=map.get(view)
  if(!ray){ray=pickingRay(body,views[view]);map.set(view,ray)}
  const picked=ray(q)
  return picked.map((p,i)=>({p:refineRim(p,[1,2,0][view],shape),q,view,branch:i&&i===picked.length-1?-1:i}))
}
// The requested projection defines a line of sight. Snapping uses true model
// strokes, including hidden edges, and never a triangle's internal diagonal.
export function pickSurface(r:Result,view:number,p:P,tolerance=0){
  let best=tolerance,point=p
  for(const {a,b} of r.projections?.[view]??[]){
    const u=minus(b,a),t=clamp(dot(minus(p,a),u)/(dot(u,u)||1),0,1)
    const q=mix(a,b,t),d=dist(q,p)
    if(d<best){point=q;best=d}
  }
  const shape=r.grid?.shape
  const found=hits(r.body,shape,view,point)
  return found.length||point===p?found:hits(r.body,shape,view,p)
}
export const sameStation=(p:V,q:V)=>Math.hypot(...sub3(p,q))<.0001
export function editedMarkers(v:Values,body:Mesh,base:NamedPoint[],shape:RoundShape|undefined,warnings:string[]):Station[]{
  if(!body.t.length||v.labels===3)return []
  const changes=read(v),result:Station[]=[]
  const highest=Math.max(0,...base.map(m=>parseInt(m.name)))
  const add=(original:Station,entry?:Change)=>{
    if(entry&&entry.view<0)return
    let m=original
    if(entry){
      const matches=hits(body,shape,entry.view,[entry.u,entry.v])
      const hit=matches.at(entry.branch)
      if(hit)m={...original,p:hit.p,collapsedOn:entry.view}
      else{
        if(!warnings.includes(missing))warnings.push(missing)
        if(entry.id<0)return
      }
    }
    if(result.every(o=>!sameStation(o.p,m.p)))result.push(m)
  }
  const missing='Точка вне изменённой детали. Проверьте её положение или верните автоматические точки.'
  for(const point of base){
    const uid=parseInt(point.name)*100+point.name.split('′').length-1
    add({...point,uid},changes.find(c=>c.id===uid))
  }
  for(const change of changes)if(change.id<0){
    const n=-change.id,name=String(highest+Math.floor(n/100))+'′'.repeat(n%100)
    add({uid:change.id,name,p:[0,0,0]},change)
  }
  if(changes.length){
    for(const point of result){
      const view=views[point.collapsedOn??0],a=view(point.p)
      point.paired=result.some(q=>q!==point&&parseInt(q.name)===parseInt(point.name)&&
        (point.collapsedOn??0)===(q.collapsedOn??0)&&Math.hypot(a[0]-view(q.p)[0],a[1]-view(q.p)[1])<1e-5)
    }
  }
  return result
}
