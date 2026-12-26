import {type V,type P,bounds,check,plus,minus,times,cross} from './math.ts'
import {type Shop,type Solid} from './solid.ts'
import {K,planeKeys,elliptic} from './sketchTools.ts'
import type {StrokeInfo} from './sketch.ts'
import {validateProfile} from './contours.ts'
import {operations} from './primitives.ts'

export const THROUGH=3,OUTLINE=4
export const profileOperations=[...operations,'Вырез насквозь','Контур вида']
export const viewNames=['Сверху','Спереди','Слева']
export const cutTypes=['Насквозь','Со стороны вида','С обратной стороны','Два паза с перемычкой']
export const outlineTool=(k:number)=>[K.profile,K.rectangle,K.circle,K.ellipse,K.prism,K.cylinder,K.box].some(id=>id===k)
const circular=(t:StrokeInfo)=>t.kind===K.circle||t.kind===K.cylinder
export const isMask=(t:StrokeInfo)=>t.op===THROUGH||t.op===OUTLINE
export const coordinate=(plane:number,[a,b]:P,h:number)=>{
  const [i,j,k]=planeKeys[plane],v:V=[0,0,0]
  v[i]=a;v[j]=b;v[k]=h
  return v
}

// A through profile spans the actual bounds of its target, including parts
// behind the sketch plane. A fixed, guessed cut depth fails on such models.
export function sweep(s:Shop,plane:number,points:P[],low:number,high:number){
  const margin=Math.max(1,(high-low)*.02)
  return sliceTool(s,plane,points,low-margin,high+margin)
}
function sliceTool(s:Shop,plane:number,points:P[],lo:number,hi:number){
  if(plane===0)return s.prism(points,hi-lo,lo)
  if(plane===1)return s.tunnel(points,lo,hi)
  return s.rot(s.tunnel(points,-hi,-lo),[0,0,90])
}
export function through(s:Shop,solid:Solid,t:StrokeInfo,smooth:Map<number,number>){
  const axis=planeKeys[t.plane][2],box=solid.boundingBox()
  const lo=box.min[axis],hi=box.max[axis],span=hi-lo,mid=(lo+hi)/2
  const points=validateProfile(t.polygon),margin=Math.max(1,span*.02)
  const tool=(start:number,end:number)=>sliceTool(s,t.plane,points,start,end)
  // Before mirroring, the observer looks from the high end of X, Y or Z.
  // A paired recess leaves a centred web, even on a tapered or round body.
  if(t.cutMode)check(t.reach<span-.00001,t.cutMode===3?'Перемычка должна быть уже детали.':'Глубина должна быть меньше размера детали вдоль выреза.')
  const cutter=t.cutMode===1?tool(hi-t.reach,hi+margin):
    t.cutMode===2?tool(lo-margin,lo+t.reach):
    t.cutMode===3?s.union(tool(lo-margin,mid-t.reach/2),tool(mid+t.reach/2,hi+margin)):
    tool(lo-margin,hi+margin)
  const mask=s.tag(cutter)
  if(circular(t)||elliptic(t.kind))smooth.set(mask.originalID(),axis)
  const next=s.cut(solid,mask)
  // Three vertices may still be the beginning of a notch outside the
  // material. Preserve the input and retry it on the next model change.
  if(next.isEmpty())return {reason:'Вырез удаляет всю деталь. Уменьшите контур или передвиньте его.'}
  if(solid.volume()-next.volume()<=1e-7)return {reason:'Вырез пока вне детали. Продолжите контур или передвиньте его.'}
  return {solid:next,owner:mask.originalID()}
}

export type RoundShape={axis:number,base:V,top:V,r:number,end:number,sphere?:boolean,inner?:number}
type Profile={t:StrokeInfo,points:P[],axes:number[],map:(p:P)=>P,inverse:(p:P)=>P}
export function registerViews(items:StrokeInfo[],strict:boolean){
  const dimensions:(P|undefined)[]=[],profiles:Profile[]=[]
  let aligned=false
  for(const t of items){
    const raw=validateProfile(t.polygon)
    const rect=bounds(raw),axes=planeKeys[t.plane]
    const factor:P=[1,1],origin:P=[0,0]
    for(const j of [0,1]){
      const ref=dimensions[axes[j]]
      if(!ref)continue
      if(Math.abs(rect[j]-ref[0])<1e-5&&Math.abs(rect[j+2]-ref[1])<1e-5)continue
      check(!strict,'Диапазоны общей координаты не совпадают. Исправьте контур или выберите совмещение по первому виду.')
      factor[j]=(ref[1]-ref[0])/(rect[j+2]-rect[j])
      origin[j]=ref[0]-rect[j]*factor[j]
      aligned=true
    }
    // A measured circle stays a circle when it is fitted to one shared axis.
    if(circular(t)){
      for(const j of [0,1])if(!dimensions[axes[j]]){
        factor[j]=factor[1-j]
        origin[j]=t.pts[0][j]*(1-factor[j])
      }
    }
    const map=([a,b]:P):P=>[factor[0]*a+origin[0],factor[1]*b+origin[1]]
    const inverse=([a,b]:P):P=>[(a-origin[0])/factor[0],(b-origin[1])/factor[1]]
    const points=raw.map(map),box=bounds(points)
    for(const j of [0,1])dimensions[axes[j]]=[box[j],box[j+2]]
    profiles.push({t,points,axes,map,inverse})
  }
  return {profiles,dimensions,aligned}
}

function boxProfile(p:Profile){
  const b=bounds(p.points)
  return p.points.length===4&&p.points.every(([u,v])=>(u===b[0]||u===b[2])&&(v===b[1]||v===b[3]))
}

// In two views a circle paired with a triangle describes a cone. For a
// polygonal footprint the same construction joins its corners to the apex.
function tapered(s:Shop,profile:Profile,base:Profile){
  const {points:P,axes}=profile
  // A hull would fill a concave base. Keep its recesses in the common-volume path.
  const signs=base.points.map((p,i,arr)=>cross(minus(arr[(i+1)%arr.length],p),minus(arr[(i+2)%arr.length],arr[(i+1)%arr.length])))
  if(signs.some(x=>x>1e-6)&&signs.some(x=>x< -1e-6))return
  if(P.length!==3&&P.length!==4)return
  const j=axes.indexOf(base.axes[2]),i=1-j
  const levels=[Math.min(...P.map(p=>p[j])),Math.max(...P.map(p=>p[j]))]
  if(P.some(p=>levels.every(h=>Math.abs(p[j]-h)>1e-6)))return
  const ends=levels.map(h=>P.filter(p=>Math.abs(p[j]-h)<1e-6).map(p=>p[i]))
  const widths=ends.map(xs=>Math.max(...xs)-Math.min(...xs))
  const first=widths[0]>widths[1]?0:1
  if(Math.abs(widths[0]-widths[1])<1e-5||ends[first].length!==2)return
  const f=widths[1-first]/widths[first]
  const b=bounds(base.points),horizontal=base.axes.indexOf(axes[i])
  if(Math.abs(b[horizontal+2]-b[horizontal]-widths[first])>.0001)return
  const mid:P=[(b[0]+b[2])/2,(b[1]+b[3])/2]
  const top:P=[...mid]
  top[horizontal]=(Math.min(...ends[1-first])+Math.max(...ends[1-first]))/2
  const root=base.points.map(p=>coordinate(base.t.plane,p,levels[first]))
  const cap=base.points.map(p=>coordinate(base.t.plane,plus(top,times(minus(p,mid),f)),levels[1-first]))
  const r=(b[2]-b[0])/2
  const round:RoundShape|undefined=circular(base.t)&&Math.abs(b[3]-b[1]-2*r)<.0001?
    {axis:base.axes[2],base:coordinate(base.t.plane,mid,levels[first]),top:coordinate(base.t.plane,top,levels[1-first]),r,end:f*r}:undefined
  return {solid:s.hull(root.concat(f?cap:[cap[0]])),round}
}
export function fromViews(s:Shop,items:StrokeInfo[],method:number,strict:boolean,smooth:Map<number,number>){
  check(new Set(items.map(t=>t.plane)).size===items.length,'На одном виде нужен один внешний контур. Для отверстия выберите «Вырез насквозь».')
  const {profiles,dimensions,aligned}=registerViews(items,strict)
  const [a,b]=profiles
  let solid:Solid|undefined,description='',round:RoundShape|undefined
  if(method===0&&profiles.every(p=>circular(p.t))){
    const center=dimensions.map(pair=>(pair![1]+pair![0])/2) as V
    const r=dimensions[0]![1]-center[0]
    if(dimensions.every((pair,i)=>Math.abs(pair![1]-center[i]-r)<.0001)){
      solid=s.tag(s.sphere(r,center,144))
      round={axis:2,base:center,top:center,r,end:r,sphere:true}
      smooth.set(solid.originalID(),-1)
      description='По круговым видам построена сфера.'
    }
  }
  // A polygon in plan and a rectangular elevation normally indicate a
  // vertical prism. Either tracing order must give the same solid.
  const planPrism=profiles.some(p=>p.t.plane===0&&p.points.length<=4)&&profiles.some(p=>p.t.plane!==0&&boxProfile(p))
  if(!solid&&method===0&&profiles.length===2&&!planPrism){
    const elevation=tapered(s,a,b)
    const base=elevation?b:a
    const taper=elevation||tapered(s,b,a)
    if(taper){
      solid=s.tag(taper.solid);round=taper.round
      if(circular(base.t)||elliptic(base.t.kind))smooth.set(solid.originalID(),base.axes[2])
      description='Основание и верх соединены прямыми образующими. Смещение в невидимом направлении принято нулевым.'
    }
  }
  if(!solid){
    const tools=profiles.map(({t,points,axes})=>{
      const tool=s.tag(sweep(s,t.plane,points,...dimensions[axes[2]]!))
      if(circular(t)||elliptic(t.kind))smooth.set(tool.originalID(),axes[2])
      return tool
    })
    solid=s.intersect(...tools)
    const base=profiles.find(p=>circular(p.t))
    if(base&&profiles.every(p=>p===base||boxProfile(p))){
      const axis=base.axes[2],box=bounds(base.points),r=(box[2]-box[0])/2
      const mid:P=[box[0]+r,(box[1]+box[3])/2]
      if(Math.abs(box[3]-box[1]-2*r)<.0001)round={axis,r,end:r,base:coordinate(base.t.plane,mid,dimensions[axis]![0]),top:coordinate(base.t.plane,mid,dimensions[axis]![1])}
    }
    description='Оставлен общий объём заданных видов. Скрытые полости можно добавить сквозным вырезом.'
  }
  check(!solid.isEmpty(),'Эти виды не дают общего объёма. Проверьте направления и положение контуров.')
  return {solid,profiles,aligned,description,round}
}
