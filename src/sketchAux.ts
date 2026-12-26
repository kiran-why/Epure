import {type V,type P,dist,mix3,round,lerp,plus} from './math.ts'
import {type NamedPoint} from './notation.ts'
import {type Plot} from './plot.ts'
import {type Trio} from './views.ts'
import {type RoundShape,OUTLINE,THROUGH} from './traceViews.ts'
import {K,planeKeys} from './sketchTools.ts'
import type {StrokeInfo} from './sketch.ts'

export function roundShape(items:StrokeInfo[],assembled?:RoundShape){
  const solids=items.filter(t=>t.volume&&t.op!==THROUGH&&t.op!==OUTLINE)
  if(!solids.length)return assembled
  if(solids.length>1||items.some(t=>t.op===OUTLINE))return
  const t=solids[0],r=t.radius
  const shape:RoundShape={axis:planeKeys[t.plane][2],base:t.place(t.pts[0]),top:t.place(plus(t.pts[0],t.lean),t.depth),r,end:r}
  switch(t.kind){
    case K.sphere:case K.hemisphere:shape.sphere=true;shape.top=shape.base;break
    case K.cone:shape.end=0;break
    case K.frustum:shape.end=t.top;break
    case K.tube:shape.inner=r-t.minor;break
    case K.circle:case K.cylinder:break
    default:return
  }
  return shape
}
const mirror=([x,y,z]:V):V=>[-x,y,z]
const index=[2,0,1] // axis normal to left, front and top, in X/Y/Z order
const other=(k:number)=>[0,1,2].filter(i=>i!==k)
function section(shape:RoundShape,axis:number,height:number){
  if(shape.sphere){
    const center:V=[...shape.base]
    center[axis]=height
    return {center,r:Math.sqrt(Math.max(0,shape.r**2-(height-shape.base[axis])**2))}
  }
  const f=(height-shape.base[axis])/(shape.top[axis]-shape.base[axis])
  return {center:mix3(shape.base,shape.top,f),r:lerp(shape.r,shape.end,f)}
}

// The mesh locates the right wall of a bore. For a known round blank,
// finish the depth construction on its analytic circle of latitude.
export function refineRim(p:V,depth:number,shape?:RoundShape){
  if(!shape||!shape.sphere&&depth===shape.axis)return p
  const point=mirror(p),axis=shape.sphere?(depth===2?1:2):shape.axis
  const {center,r}=section(shape,axis,point[axis])
  const span=3-axis-depth,offset=point[span]-center[span]
  const candidates=[r,...(shape.inner?[shape.inner]:[])].flatMap(radius=>{
    if(Math.abs(offset)>radius+1e-6)return []
    const delta=Math.sqrt(Math.max(0,radius*radius-offset*offset))
    return [center[depth]-delta,center[depth]+delta]
  })
  if(!candidates.length)return p
  const guess=point[depth],exact=candidates.reduce((x,y)=>Math.abs(x-guess)<Math.abs(y-guess)?x:y)
  if(Math.abs(exact-guess)<Math.max(.025,shape.r*.012))point[depth]=exact
  return mirror(point)
}

export function roundGuides(g:Plot,views:Trio,shape:RoundShape,markers:NamedPoint[],derived:boolean){
  const normal=shape.axis
  if(derived){
    g.at(1)
    for(const [i,view] of views.entries()){
      const a=view.pt(mirror(shape.base)),b=view.pt(mirror(shape.top))
      if(shape.sphere||i===index[normal])g.axes(a,shape.r)
      else if(dist(a,b)>.001)g.line(a,b,'axis')
    }
  }
  g.at(2)
  const seen=new Set<string>(),rings=new Set<string>()
  for(const point of markers){
    const depth=[1,2,0][point.collapsedOn??0]
    const axis=shape.sphere?(depth===2?1:2):normal
    if(depth===axis)continue
    const level=mirror(point.p)[axis],id=axis+'-'+round(level,3)
    if(seen.has(id))continue
    seen.add(id)
    const {center,r}=section(shape,axis,level)
    if(r<.001)continue
    const at=views[index[axis]].pt(mirror(center))
    const ring=[axis,...at.map(n=>round(n,3)),round(r,3)].join()
    if(Math.abs(r-shape.r)>.001&&!rings.has(ring)){
      rings.add(ring);g.circle(at,r,'aux')
    }
    for(const j of other(axis)){
      const dir=3-j-axis,view=views[index[j]]
      const edge=(d:number):P=>{
        const q:V=[...center];q[dir]+=d
        return view.pt(mirror(q))
      }
      g.line(edge(-r),edge(r),'aux')
    }
  }
}
