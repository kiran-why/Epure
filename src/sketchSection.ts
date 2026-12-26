import {lang} from './language.ts'
import {K,planeKeys} from './sketchTools.ts'
import {type V,type P,seq,TAU,add3,sub3,dot3,cross3,scale3,norm3,bounds,check,dist,edges,fmt,norm,plus,minus,times} from './math.ts'
import {type Shop,type Solid,type Mesh} from './solid.ts'
import {type StrokeInfo} from './sketch.ts'
import {type Trio,annotate,guides} from './views.ts'
import {numberedPoints,projectedNames} from './notation.ts'
import {front,plan,side,projectRims,strokes} from './project.ts'
import {type Plot} from './plot.ts'
import {pointer} from './shaft.ts'

// A line in the chosen view defines a plane perpendicular to that view.
// Work before the X mirror. The normal always means "left as seen on the
// grid when going from point 1 to point 2", on all three sketch planes.
export function sliceFrame(t:StrokeInfo){
  const [a,b]=t.pts
  check(!!a&&!!b&&dist(a,b)>.001,'Задайте секущую двумя разными точками.')
  const u=norm3(sub3(t.place(b),t.place(a)))
  const sx=t.plane===2?1:-1,sy=t.plane===0?1:-1
  const [du,dv]=norm(minus(b,a))
  const n=sub3(t.place([sx*sy*dv,-sx*sy*du]),t.place([0,0]))
  const v=cross3(n,u)
  const offset=dot3(t.place(a),n)
  return {u,v,n,offset}
}
type SliceFrame=ReturnType<typeof sliceFrame>
export function trimToLine(s:Shop,solid:Solid,frame:SliceFrame,keep:number){
  if(!keep)return solid
  const sign=keep===1?1:-1
  const piece=s.trim(solid,scale3(frame.n,sign),frame.offset*sign)
  check(!piece.isEmpty(),'Секущая удаляет всю деталь. Смените сторону или передвиньте линию.')
  return piece
}

// Analytic sphere and circular tube sections keep their exact dimensions
// independent of the polygon resolution used by the 3D renderer.
function roundSection(stroke:StrokeInfo,frame:SliceFrame,sign:number){
  if(stroke.lean.some(Boolean))return
  const {u,v,n,offset}=frame
  const base=stroke.place(stroke.pts[0]),r=stroke.radius
  const distance=offset-dot3(base,n)
  let center=base,ratio=1,radii=[r]
  if(stroke.kind===K.sphere){
    if(Math.abs(distance)>=r)return
    radii=[Math.sqrt(r*r-distance*distance)]
  }else if(stroke.kind===K.cylinder||stroke.kind===K.tube||stroke.kind===K.circle){
    const axis=planeKeys[stroke.plane][2],cos=n[axis]
    if(Math.abs(cos)<1e-7){
      if(Math.abs(distance)>=r)return
      const a=dot3(base,u),b=-sign*dot3(base,v),h=-sign*v[axis]*stroke.depth
      const R=Math.sqrt(r*r-distance*distance),inner=stroke.kind===K.tube?r-stroke.minor:0
      const r0=Math.sqrt(Math.max(0,inner*inner-distance*distance))
      const spans=r0>1e-7?[[-R,-r0],[r0,R]]:[[-R,R]]
      const flat=spans.map(([x,X]):P[]=>[[a+x,b],[a+X,b],[a+X,b+h],[a+x,b+h]])
      const area=2*(R-r0)*Math.abs(h)
      const length=4*(R-r0)+2*spans.length*Math.abs(h)
      return {flat,area,length}
    }
    const z=distance/cos,tilt=r*Math.sqrt(Math.max(0,1-cos*cos))/Math.abs(cos)
    if(z-tilt<Math.min(0,stroke.depth)-1e-7||z+tilt>Math.max(0,stroke.depth)+1e-7)return
    center=stroke.place(stroke.pts[0],z)
    ratio=1/Math.abs(cos)
    if(stroke.kind===K.tube)radii.push(r-stroke.minor)
  }else return
  const a=dot3(center,u),b=-sign*dot3(center,v)
  const flat=radii.map(radius=>seq(192,(i):P=>{
    const angle=i*TAU/192
    return [a+ratio*radius*Math.cos(angle),b+radius*Math.sin(angle)]
  }))
  const area=Math.PI*ratio*(radii[0]**2-(radii[1]||0)**2)
  let circumference=0
  for(let i=0;i<1024;i++){
    const angle=(i+.5)*TAU/1024
    circumference+=Math.hypot(ratio*Math.sin(angle),Math.cos(angle))*TAU/1024
  }
  return {flat,area,length:circumference*(radii[0]+(radii[1]||0))}
}
export function sectionOf(s:Shop,solid:Solid,t:StrokeInfo,index:number,primitive?:StrokeInfo){
  const {u,v,n,offset}=sliceFrame(t)
  // Orthogonal change of basis preserves all distances in the cutting plane.
  const aligned=s.keep(solid.transform([
    u[0],v[0],n[0],0, u[1],v[1],n[1],0, u[2],v[2],n[2],0, 0,0,0,1
  ]))
  const box=aligned.boundingBox()
  const message='Секущая должна пересечь материал. Переместите точки 1 и 2 на выбранном виде.'
  check(offset>box.min[2]+1e-6&&offset<box.max[2]-1e-6,message)
  const section=s.keep(s.keep(aligned.slice(offset)).simplify(.00001))
  const sign=t.keep===2?-1:1
  const exact=primitive&&roundSection(primitive,{u,v,n,offset},sign)
  const area=exact?.area??section.area()
  check(area>1e-7,message)
  const flat=exact?.flat??section.toPolygons().map(path=>path.map(([x,y]):P=>[x,-y*sign]))
  const point=([a,b]:P):V=>{
    const [x,y,z]=add3(add3(scale3(u,a),scale3(v,-sign*b)),scale3(n,offset))
    return [-x,y,z]
  }
  const rims=flat.map(loop=>loop.map(point))
  const name=(lang==='en'?'ABCDEFGHIJKLMNOP':'АБВГДЕЖЗИКЛМНОПР')[index]
  const plane=[1,0,2][t.plane]
  const length=exact?.length??flat.reduce((sum,p)=>sum+edges(p).reduce((l,[a,b])=>l+dist(a,b),0),0)
  const box2=bounds(flat.flat())
  return {name,plane,sign,rims,flat,area,length,box:box2,point,t}
}
export type PlaneSection=ReturnType<typeof sectionOf>

function keyPoints(flat:P[][]){
  // Use polygon vertices, or the true extrema and intermediate points
  // of curved contours. Never transfer every tessellation edge.
  const points:P[]=[]
  for(const loop of flat){
    if(loop.length<=8){points.push(...loop);continue}
    const directions=flat.length===1?8:4
    const picked=new Set<P>()
    for(let i=0;i<directions;i++){
      const a=i*2*Math.PI/directions
      const value=([x,y]:P)=>x*Math.cos(a)+y*Math.sin(a)
      picked.add(loop.reduce((p,q)=>value(p)>value(q)?p:q))
    }
    points.push(...loop.filter(p=>picked.has(p)))
  }
  return points.length<=12?points:Array.from({length:12},(_,i)=>points[Math.floor(points.length*i/12)])
}

export function sectionDrawing(section:PlaneSection,body:Mesh,active:boolean){
  const {plane,sign,t,name,flat,rims,box:[x,y,X,Y],point}=section
  const projected=[front,plan,side].map((view,i)=>i===plane?[]:projectRims(body,view,rims))
  const sample=keyPoints(flat)
  const selected=numberedPoints(sample.map(point),plane)
  const label=name+'–'+name
  const metrics=[
    ['Площадь '+label,fmt(section.area)+' мм²'],
    ['Периметр '+label,fmt(section.length)+' мм'],
    ['Габариты '+label,fmt(X-x)+' × '+fmt(Y-y)+' мм']
  ]
  // Leave a gap after the three principal projections. The section uses the
  // same scale as the views and is dimensioned in true lengths.
  const draw=(g:Plot,views:Trio)=>{
    const m=1/g.k,q=views[plane]
    const a=q.pt(t.onSheet(t.pts[0])),b=q.pt(t.onSheet(t.pts[1]))
    const d=norm(minus(b,a)),look:P=[sign*d[1],-sign*d[0]]
    const first=q.pt(point([x,0])),last=q.pt(point([X,0]))
    g.at(1)
    g.line(first,last,'axis')
    for(const [i,p] of [first,last].entries()){
      const out=times(d,i?1:-1)
      g.line(plus(p,times(out,3*m)),plus(p,times(out,12*m)),'cut')
      pointer(g,plus(p,times(out,9*m)),look,name,times(out,5))
    }
    g.at(2)
    if(active)guides(g,views,selected.map(s=>s.p))
    for(const [i,view] of views.entries()){
      g.at(i===plane?2:3)
      if(i!==plane)strokes(g,projected[i],view.o,'answer')
      if(active)annotate(g,projectedNames(selected,view,i))
    }
    g.at(4)
    const [,top,right,bottom]=g.box
    const shift:P=[(right+28)*m-x,(top+bottom)*m/2-(y+Y)/2]
    const local=(p:P)=>plus(p,shift)
    const loops=flat.map(loop=>loop.map(local))
    g.hatch(loops)
    for(const loop of loops)g.path(loop,'answer',true)
    g.text(local([(x+X)/2,y-12*m]),label,6.5,'text')
    if(active)annotate(g,sample.map((p,j)=>[local(p),selected[j].name]))
    const corners=flat.flat()
    const end=(axis:number,mm:number)=>local(corners.find(p=>Math.abs(p[axis]-mm)<1e-6)!)
    g.dx(end(0,x),end(0,X),shift[1]+Y+12*m)
    g.dy(end(1,y),end(1,Y),shift[0]+X+13*m)
  }
  return {metrics,draw}
}
