import {type V,type P,check,corners,seq,RAD,arc,TAU} from './math.ts'
import {type Field,type Values,numberOf,pick,count,field as f} from './task.ts'
import {group,profileFields,regular,validateProfile,readProfile} from './contours.ts'
import {type Shop,type Solid} from './solid.ts'

export const shapes=['Параллелепипед','Цилиндр','Конус','Сфера','Полусфера','Усечённый конус','Призма','Пирамида','Свой контур','Тело по профилю','Эллипсоид','Продольный паз']
export const operations=['Добавить','Вычесть','Оставить пересечение']
export const orientations=['Вдоль Z','Вдоль Y','Вдоль X','Под углом']
type Seed={shape:number,center:V,axis?:number,r?:number,w?:number,d?:number,h?:number,op?:number}
export function primitiveFields(v:Values,key:string,title:string,seed:Seed,join=false){
  const kind=numberOf(v,key+'shape',seed.shape,0,shapes.length-1)
  const fs:Field[]=join?[pick(key+'op','Действие',operations,seed.op??1)]:[]
  fs.push(pick(key+'shape','Форма',shapes,seed.shape))
  const size=(id:string,label:string,value:number)=>fs.push(f(key+id,label,value,.05,1500))
  if(kind===0||kind===11){
    size('w',kind===11?'Длина паза':'Длина по X',seed.w||50)
    size('d',kind===11?'Ширина паза':'Ширина по Y',seed.d||36)
  }else if(kind===8)fs.push(...profileFields(v,key+'p',[[-20,-12],[20,-12],[17,14],[-15,20]],'XY',16))
  else if(kind===9)fs.push(...profileFields(v,key+'p',[[0,0],[26,0],[26,12],[15,12],[15,34],[0,34]],'RZ',16))
  else if(kind===10){
    for(let i=0;i<3;i++)size('r'+i,'Полуось '+'XYZ'[i],[30,20,15][i])
  }else size('r',kind===6||kind===7?'Радиус до вершины':kind===5?'Радиус снизу':'Радиус',seed.r||20)
  if(kind===5)size('top','Радиус сверху',10)
  if(kind===6||kind===7)fs.push(count(key+'sides','Число сторон',5,3,32))
  if(![3,4,9,10].includes(kind))size('h','Высота вдоль оси',seed.h||40)
  if([1,2,5,6,7,8].includes(kind))fs.push(f(key+'skew','Сдвиг верха по X',0,-1000,1000))
  for(let i=0;i<3;i++)fs.push(f(key+'xyz'[i],'XYZ'[i]+' центра',seed.center[i],-3000,3000))
  if(kind!==3){
    fs.push(pick(key+'axis','Ось',orientations,seed.axis??0))
    if(numberOf(v,key+'axis',seed.axis??0,0,3)===3){
      fs.push(f(key+'tilt','Наклон от Z',35,-360,360,'°'),f(key+'az','Азимут от X',0,-360,360,'°'))
    }
    if([0,6,7,8,10,11].includes(kind))fs.push(f(key+'twist','Поворот вокруг оси',0,-360,360,'°'))
  }
  const note=kind===9?'Обведите профиль в плоскости RZ. Радиус отложите от оси наружу. Центр задаёт начало координат.':
    kind===3||kind===10?'Укажите центр тела.':'Центр отсчитывается по нижнему основанию. Поворот и наклон выполняются вокруг него.'
  return group(title,fs,note)
}
export type Part={solid:Solid,axis:V,caps:boolean,kind:number}
export function primitive(s:Shop,input:Values,key:string,quality=96):Part{
  const v=(id:string)=>input[key+id],kind=v('shape')
  const r=v('r'),h=v('h'),w=v('w'),d=v('d'),n=v('sides'),o:V=[0,0,0]
  let solid:Solid
  if(kind===0)solid=s.cube([w,d,h],[-w/2,-d/2,0])
  else if([1,2,5].includes(kind))solid=s.cylinder(r,h,o,kind===1?r:kind===2?0:v('top'),quality)
  else if(kind===3||kind===4){
    solid=s.sphere(r,o,quality)
    if(kind===4)solid=s.trim(solid,[0,0,1],0)
  }else if(kind===6||kind===7){
    const base=regular(n,r)
    solid=kind===6?s.prism(base,h):s.hull([...base.map(([x,y]):V=>[x,y,0]),[0,0,h]])
  }else if(kind===8)solid=s.prism(validateProfile(readProfile(input,key+'p'),'Основание'),h)
  else if(kind===9){
    const poly=validateProfile(readProfile(input,key+'p'),'Продольный профиль')
    check(poly.every(([r])=>r>=0),'Радиус в профиле вращения не может быть отрицательным.')
    solid=s.lathe(poly,quality)
  }else if(kind===10){
    solid=s.warp(s.sphere(1,o,quality),p=>{for(let i=0;i<3;i++)p[i]*=v('r'+i)})
  }else{
    check(w>d,'Длина продольного паза должна быть больше его ширины.')
    const a=(w-d)/2,q=Math.PI/2
    const loop=[...arc([a,0],d/2,-q,q,quality/2),...arc([-a,0],d/2,q,3*q,quality/2)]
    solid=s.prism(loop,h)
  }
  if(v('skew'))solid=s.warp(solid,p=>{p[0]+=p[2]*v('skew')/h})
  if(v('twist'))solid=s.rot(solid,[0,0,v('twist')])
  const axis=v('axis'),tilt=axis===3?v('tilt'):axis===1||axis===2?90:0,az=axis===3?v('az'):axis===1?90:0
  if(axis===1)solid=s.rot(solid,[-90,0,0])
  else {
    if(tilt)solid=s.rot(solid,[0,tilt,0])
    if(az)solid=s.rot(solid,[0,0,az])
  }
  solid=s.move(solid,[v('x'),v('y'),v('z')])
  const u=Math.sin(tilt*RAD)
  return {solid,axis:[u*Math.cos(az*RAD),u*Math.sin(az*RAD),Math.cos(tilt*RAD)],caps:![0,3,9,10].includes(kind),kind}
}

