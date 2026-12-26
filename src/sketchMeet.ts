import type {V,P} from './math.ts'
import {dist,sub3,clamp,lerp,minus,plus,dot,times,round,fmt,seq} from './math.ts'
import {K} from './sketchTools.ts'
import {stations} from './construction.ts'
import type {Mesh,Shop} from './solid.ts'
import {type Step,type Values} from './task.ts'
import {numberedPoints,type NamedPoint} from './notation.ts'
import type {Plot} from './plot.ts'
import type {Trio} from './views.ts'
import {front,plan,side,xy} from './project.ts'
import {circleSections,normalView,transverse,type SectionFamily,type PlaneCut} from './circleSections.ts'
import {seamSections,type SourceBody} from './seamSections.ts'

type Move={p:V,patch:Values}
export type Meeting={
  marks:NamedPoint[], curves:V[][], cuts:PlaneCut[],axis:number,exact:boolean,steps:Step[],
  movable:(id:number)=>boolean, move:(id:number,view:number,q:P)=>Move|undefined
}
const views=[front,plan,side]

// Measure the level parameter along occupied intervals. Do not put a cutting
// plane in the gap between two branches which never meet that plane.
function ranges(spans:P[]){
  const span=spans.reduce((n,[a,b])=>n+b-a,0)
  return {span,at:(x:number)=>{
    for(const [lo,hi] of spans){
      if(x<=hi-lo)return lo+Math.max(0,x)
      x-=hi-lo
    }
    return spans.at(-1)![1]
  }}
}
const uid=(mark:NamedPoint)=>parseInt(mark.name)*100+mark.name.split('′').length-1
function preferredView(pts:V[],axis:number){
  // Number each pair just once in the view where the two projections merge.
  const scores=views.map(view=>pts.reduce((n,p,i)=>n+Number(pts.slice(0,i).some(q=>dist(xy(view(p)),xy(view(q)))<.0001)),0))
  return [0,2,1].filter(i=>i!==normalView[axis]).reduce((a,b)=>scores[b]>scores[a]?b:a)
}

export function meeting(s:Shop,body:Mesh,parts:SourceBody[],v:Values):Meeting|undefined{
  if(parts.length!==2||!body.t.length||!v.meetN)return
  const [first,second]=parts
  const a=first.object.volume(),b=second.object.volume(),op=second.stroke.op
  const common=op===1?a-body.volume:op===2?body.volume:a+b-body.volume
  if(common<1e-7||common>Math.min(a,b)-1e-7)return
  // Two straight-sided solids already have exact corner and edge markers.
  if(parts.every(({stroke:t})=>[K.box,K.rectangle,K.prism,K.pyramid,K.profile].some(k=>k===t.kind)))return
  const analytic=circleSections(first.stroke,second.stroke)
  if(analytic===null)return
  const family=analytic??seamSections(s,body,parts)
  if(!family)return
  return sample(family,v)
}

function sample(f:SectionFamily,v:Values):Meeting|undefined{
  const {axis,exact,section,spans,curves}=f
  const {span,at}=ranges(spans)
  const n=v.meetN
  const levels=stations(v,n,0,span)
  const head=exact?0:1
  const cuts=levels.map((level,i)=>i<head||i>n-head?undefined:section(at(level))).filter((c):c is PlaneCut=>!!c)
  const points:V[]=[],source=new Map<V,{i:number,branch:number}>()
  for(const [j,cut] of cuts.entries()){
    // Decimate only for crowded, many-branch sections. Keep the plane and
    // complete curve, independent of which point numbers fit the sheet.
    const limit=exact?2:Math.max(2,Math.floor(24/cuts.length))
    const row=cut.points.length>limit?seq(limit,i=>cut.points[Math.floor(i*cut.points.length/limit)]):cut.points
    row.forEach((p,branch)=>{
      if(points.some(q=>Math.hypot(...sub3(q,p))<1e-5))return
      points.push(p);source.set(p,{i:j+head,branch})
    })
  }
  if(!points.length)return
  const collapsed=preferredView(points,axis)
  const all=numberedPoints(points,collapsed)
  const marks=v.labels===3?[]:v.labels!==1?all:all.filter(m=>{
    const j=source.get(m.p)!.i
    return j===head||j===n-head||j===Math.round(n/2)
  })
  // For exact curves an intermediate station is constrained to its branch.
  // Dragging either side updates the one level shared by the pair.
  const byId=new Map(all.map(m=>[uid(m),m]))
  const movable=(id:number)=>{
    const mark=byId.get(id)
    if(!exact||spans.length!==1||!mark)return false
    const {i}=source.get(mark.p)!
    return i>0&&i<n
  }
  const move=(id:number,view:number,q:P):Move|undefined=>{
    if(!movable(id))return
    const mark=byId.get(id)!
    const {i,branch}=source.get(mark.p)!
    const lo=levels[i-1]+Math.min(span*.0015,(levels[i]-levels[i-1])*.25)
    const hi=levels[i+1]-Math.min(span*.0015,(levels[i+1]-levels[i])*.25)
    const line=curves[branch]
    let level=levels[i],best=Infinity
    const [a,b]=spans[0]
    for(let j=1;j<line.length;j++){
      const p=xy(views[view](line[j-1])),end=xy(views[view](line[j])),d=minus(end,p)
      const u=clamp(dot(minus(q,p),d)/(dot(d,d)||1),0,1)
      const z=lerp(line[j-1][axis],line[j][axis],u)-a
      const score=dist(q,plus(p,times(d,u)))+1e-6*Math.abs(z-levels[i])/(b-a)
      if(score<best){best=score;level=z}
    }
    if(dist(q,xy(views[view](mark.p)))<1e-7)level=levels[i]
    level=clamp(level,lo,hi)
    const found=section(at(level)).points
    const p=found[branch]??found[0]
    if(!p)return
    return {p,patch:{['station'+i]:clamp(round(level/span*100,6),.01,99.99)}}
  }
  const axisName='XYZ'[axis]
  const values=cuts.map(c=>fmt(c.level*(axis===0?-1:1))).join(', ')
  return {marks,curves,cuts,axis,exact,movable,move,
    steps:[
      ['Две поверхности','Проведите оси тел. На виде основания обведите контуры и перенесите крайние образующие на соседние виды.'],
      ['Плоскости-посредники','Перпендикулярно оси '+axisName+' проведите сечения на отметках '+values+' мм. '+(exact?'Найдите центр каждого сечения на оси тела. Возьмите циркулем радиус от центра до образующей.':'На виде, параллельном секущей плоскости, постройте контуры обоих сечений.')],
      ['Общие точки',exact?'На каждом уровне пересеките две окружности. При касании получится одна точка. Перенесите их по линиям связи на остальные виды.':'Отметьте пересечения контуров одного уровня и перенесите их на два других вида.'],
      ['Линия пересечения','Соединяйте соседние точки одной ветви. В местах выхода на очерк проверьте видимость. Закрытый участок проведите штриховой линией.']
    ]}
}

// Draw the same auxiliary geometry on the model grid and the printable epure.
export function meetingGuides(g:Plot,trio:Trio,meeting:Meeting){
  const {cuts,axis}=meeting,face=trio[normalView[axis]]
  const seen=new Set<string>()
  g.at(2)
  for(const {circles,paths,level} of cuts){
    const projected:V[]=[]
    for(const {c,r} of circles){
      if(r<1e-6)continue
      const at=face.pt(c),key=[...at,r].map(n=>round(n,5)).join('/')
      if(!seen.has(key)){
        g.circle(at,r,'aux')
        seen.add(key)
      }
      for(const k of transverse(axis))for(const sign of [-1,1]){
        const p:V=[...c];p[k]+=r*sign;projected.push(p)
      }
    }
    for(const path of paths??[]){
      if(path.length<2)continue
      g.path(path.map(face.pt),'aux',true)
      projected.push(...path)
    }
    for(const k of transverse(axis)){
      if(!projected.length)continue
      const v=trio[normalView[3-axis-k]]
      const p:V=[0,0,0],q:V=[0,0,0]
      p[axis]=q[axis]=level
      p[k]=projected.reduce((n,t)=>Math.min(n,t[k]),Infinity)
      q[k]=projected.reduce((n,t)=>Math.max(n,t[k]),-Infinity)
      g.line(v.pt(p),v.pt(q),'aux')
    }
  }
}
export function meetingGrips(g:Plot,trio:Trio,meet:Meeting,marks:NamedPoint[]){
  if(!meet.exact)return
  g.at(3)
  for(const [i,view] of trio.entries())for(const m of marks){
    if(!m.uid||m.uid<0)continue
    const p=view.pt(m.p),q=minus(p,view.o)
    if(!meet.movable(m.uid))continue
    g.grip(p,m.name,(dx,dy)=>meet.move(m.uid!,i,plus(q,[dx,dy]))?.patch??{})
  }
}
