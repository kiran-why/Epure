import {type P,type V,arc,corners,check,polar,seq,TAU,RAD} from './math.ts'
import {type Field,count,field,pick} from './task.ts'
import {type Shop,type Solid} from './solid.ts'
import {type StrokeInfo} from './sketch.ts'
import {validateProfile} from './contours.ts'

// The numeric ids are stored in v1 project files. Keep the first four stable.
export const K={
  profile:0,rectangle:1,circle:2,line:3,sphere:4,hemisphere:5,cylinder:6,cone:7,
  frustum:8,prism:9,pyramid:10,torus:11,box:12,ellipsoid:13,tube:14,
  ellipse:15,arc:16,revolve:17,section:18
} as const
export const sketchKinds=['Контур','Прямоугольник','Окружность','Ломаная',
  'Сфера','Полусфера','Цилиндр','Конус','Усечённый конус','Призма','Пирамида','Тор',
  'Параллелепипед','Эллипсоид','Труба','Эллипс','Дуга','Тело вращения','Сечение']
export const planeKeys=[[0,1,2],[0,2,1],[1,2,0]]
export const limit=(kind:number)=>kind===K.profile||kind===K.line||kind===K.revolve?40:2
export const rectangular=(kind:number)=>kind===K.rectangle||kind===K.box
export const radial=(kind:number)=>limit(kind)===2&&!rectangular(kind)&&kind!==K.section
export const polygonal=(kind:number)=>kind===K.pyramid||kind===K.prism
export const elliptic=(kind:number)=>kind===K.ellipse||kind===K.ellipsoid
export const isBody=(kind:number)=>kind>=K.sphere&&kind<=K.tube||kind===K.revolve
export const openCurve=(kind:number)=>kind===K.line||kind===K.arc||kind===K.section
export const canLean=(kind:number)=>kind===K.cone||kind===K.cylinder||kind===K.frustum
export const usesHeight=(kind:number)=>!openCurve(kind)&&kind!==K.sphere&&kind!==K.hemisphere&&kind!==K.torus&&kind!==K.revolve
export function toolFields(kind:number,p:string){
  const fs:Field[]=[]
  if(kind===K.section)fs.push(pick(p+'keep','Результат',['Только сечение','Оставить слева','Оставить справа']))
  if(kind===K.hemisphere)fs.push(pick(p+'reverse','Направление',['По оси','Против оси']))
  if(canLean(kind))fs.push(field(p+'leanU','Сдвиг верха по первой оси',0,-3000,3000),field(p+'leanV','Сдвиг верха по второй оси',0,-3000,3000))
  if(kind===K.frustum)fs.push(field(p+'top','Верхний радиус',12,0,3000))
  if(polygonal(kind))fs.push(count(p+'sides','Сторон основания',6,3,24))
  if(kind===K.torus||kind===K.tube||elliptic(kind)){
    const label=kind===K.tube?'Толщина стенки':kind===K.torus?'Радиус сечения':'Вторая полуось'
    fs.push(field(p+'minor',label,elliptic(kind)?15:kind===K.torus?6:3,.05,3000))
  }
  if(kind===K.arc)fs.push(field(p+'sweep','Угол дуги',90,-360,360,'°'))
  if(kind===K.revolve)fs.push(field(p+'axis','Смещение оси',0,-3000,3000))
  return fs
}

export function outline(kind:number,pts:P[],r:number,theta:number,minor:number,sides:number,sweep:number):P[]{
  if(pts.length!==2||limit(kind)!==2||kind===K.section)return pts
  const [a,b]=pts
  if(rectangular(kind))return corners(a[0],a[1],b[0]-a[0],b[1]-a[1])
  if(kind===K.arc)return arc(a,r,theta,theta+sweep*RAD,Math.max(2,Math.ceil(Math.abs(sweep)/3)))
  if(polygonal(kind))return seq(sides,i=>polar(a,theta+i*TAU/sides,r))
  if(elliptic(kind)){
    const c=Math.cos(theta),s=Math.sin(theta)
    return seq(128,(i):P=>{
      const u=r*Math.cos(TAU*i/128),v=minor*Math.sin(TAU*i/128)
      return [a[0]+c*u-s*v,a[1]+s*u+c*v]
    })
  }
  return arc(a,r+(kind===K.torus?minor:0),0,TAU,112).slice(0,-1)
}

// Positive extrusion is always along the omitted world axis, even on XZ.
// A proper rotation preserves the solid's orientation for every boolean.
function align(s:Shop,a:Solid,plane:number){
  if(plane===1)return s.rot(a,[90,0,0])
  if(plane===2)return s.rot(s.rot(a,[90,0,0]),[0,0,90])
  return a
}
function revolve(s:Shop,t:StrokeInfo){
  const side=t.pts.some(([u])=>u>t.axis)?1:-1
  const profile=t.pts.map(([u,v]):P=>[(u-t.axis)*side,v])
  check(profile.every(p=>p[0]>=0),'Профиль должен лежать по одну сторону от оси вращения.')
  const part=s.lathe(validateProfile(profile),112)
  const rotated=t.plane===0?s.rot(part,[-90,0,0]):t.plane===2?s.rot(part,[0,0,90]):part
  return s.move(rotated,t.place([t.axis,0]))
}

export function makePart(s:Shop,t:StrokeInfo):Solid{
  const {kind,plane,depth,place,pts:[center],radius:r,angle,minor,top}=t
  if(kind===K.revolve)return revolve(s,t)
  const origin=place(center)
  if(kind===K.sphere||kind===K.hemisphere){
    const ball=s.sphere(r,origin,144)
    if(kind===K.sphere)return ball
    const n:V=[0,0,0],sign=t.reverse?-1:1
    n[planeKeys[plane][2]]=sign
    return s.trim(ball,n,t.level*sign)
  }
  if(kind===K.torus){
    check(minor<r,'Радиус сечения тора должен быть меньше радиуса кольца.')
    const profile=arc([r,0],minor,0,TAU,64).slice(0,-1)
    return s.move(align(s,s.lathe(profile,96),plane),origin)
  }
  const h=Math.abs(depth)
  check(h>.001,'Задайте ненулевую высоту тела.')
  if(kind===K.ellipsoid){
    const ellipsoid=s.warp(s.sphere(1,[0,0,0],112),p=>{p[0]*=r;p[1]*=minor;p[2]*=h})
    return s.move(align(s,s.rot(ellipsoid,[0,0,angle/RAD]),plane),origin)
  }
  if(kind===K.pyramid){
    return s.hull([...t.polygon.map(p=>place(p)),place(center,depth)])
  }
  const base=plane===1?Math.max(0,depth):Math.min(0,depth)
  if(kind===K.cone||kind===K.frustum||kind===K.cylinder||kind===K.tube){
    if(kind===K.tube)check(minor<r,'Толщина стенки должна быть меньше радиуса трубы.')
    const hi=kind===K.cone?0:kind===K.frustum?top:r
    let part=s.cylinder(r,h,[0,0,0],hi,192)
    if(kind===K.tube)part=s.cut(part,s.cylinder(r-minor,h+2,[0,0,-1],r-minor,192))
    if((depth<0)!==(plane===1))part=s.rot(part,[180,0,0])
    const body=s.move(align(s,part,plane),origin)
    if(!t.lean[0]&&!t.lean[1])return body
    const [u,v,n]=planeKeys[plane]
    return s.warp(body,p=>{
      const f=(p[n]-origin[n])/depth
      p[u]+=f*t.lean[0]
      p[v]+=f*t.lean[1]
    })
  }
  const profile=validateProfile(t.polygon,'Контур '+(t.i+1))
  return s.move(align(s,s.prism(profile,h),plane),place([0,0],base))
}
