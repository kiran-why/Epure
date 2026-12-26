import {type Field,type Values,count,field as f,numberOf,pick} from './task.ts'
import {type P,check,seq,edges,cross,minus,dist,mix,arc,TAU,RAD,polar,plus,corners,letter} from './math.ts'
import {type Shop,type Solid} from './solid.ts'

export function group(title:string,fields:Field[],hint=''){
  if(fields[0])fields[0]={...fields[0],section:title,hint}
  return fields
}
export function coordinates2(id:string,points:P[],axes='XZ',first='A',minimum=3,max=20){
  const rows:Field[]=[]
  for(const [i,p] of points.entries()){
    const row=letter(i+first.charCodeAt(0)-65)
    for(const j of [0,1]){
      const axis=axes[j]
      rows.push({...f(id+j+'_'+i,row+' · '+axis,p[j],-2000,2000),row,axis})
    }
  }
  return rows
}
export function profileFields(v:Values,prefix:string,seed:P[],axes='XZ',max=20){
  const n=numberOf(v,prefix+'Count',seed.length,3,max)
  const points=seq(n,i=>seed[i]??[0,0] as P)
  return [count(prefix+'Count','Вершины',seed.length,3,max),...coordinates2(prefix,points,axes)]
}
export function readProfile(a:Values,id:string,n=a[id+'Count']):P[]{
  return seq(n,i=>[a[id+'0_'+i],a[id+'1_'+i]])
}
function crosses(a:P,b:P,c:P,d:P){
  const orient=(p:P,q:P,r:P)=>cross(minus(q,p),minus(r,p))
  return orient(a,b,c)*orient(a,b,d)<=1e-8&&orient(c,d,a)*orient(c,d,b)<=1e-8&&
    [0,1].every(j=>Math.max(Math.min(a[j],b[j]),Math.min(c[j],d[j]))<=Math.min(Math.max(a[j],b[j]),Math.max(c[j],d[j]))+1e-7)
}
export function validateProfile(points:P[],name='Контур',convex=false){
  check(points.length>=3,name+' должен содержать хотя бы три вершины.')
  const e=edges(points),n=e.length
  for(const [i,[a,b]] of e.entries()){
    check(dist(a,b)>.001,name+' содержит совпадающие соседние точки. Последнюю точку с первой соединяем автоматически.')
    for(let j=i+2;j<n;j++){
      if(!i&&j===n-1)continue
      check(!crosses(a,b,...e[j]),name+' пересекает сам себя. Введите вершины последовательно вдоль границы.')
    }
  }
  const area=e.reduce((sum,[a,b])=>sum+cross(a,b),0)/2
  check(Math.abs(area)>.001,name+' вырождается в линию.')
  if(convex)check(e.every(([p,q],i)=>Math.sign(area)*cross(minus(q,p),minus(points[(i+2)%n],q))>=-1e-6),
    name+' должен быть выпуклым. Проверьте порядок обхода точек.')
  return points
}
export function regular(n:number,r:number,angle=90){
  return seq(n,i=>polar([0,0],angle*RAD+i*TAU/n,r))
}
export const cutNames=['Без выреза','Прямоугольник','Ромб','Треугольник','Круг','Свой контур']
export function cutFields(v:Values,defaultCut=0){
  const cut=numberOf(v,'cutShape',defaultCut,0,5)
  const fields=[pick('cutShape','Форма',cutNames,defaultCut)]
  if(!cut)return group('Фронтальный вырез',fields)
  if(cut===5)fields.push(...profileFields(v,'void',[[-12,10],[15,10],[7,34],[-7,34]]))
  else{
    fields.push(f('cutX','Центр по X',0,-1500,1500),f('cutZ','Центр по Z',20,-1500,1500))
    if(cut===4)fields.push(f('cutR','Радиус выреза',9))
    else fields.push(f('cutW','Ширина выреза',20),f('cutH','Высота выреза',16))
  }
  fields.push(pick('depthMode','Направление',['Сквозной','Спереди','Сзади']))
  if(v.depthMode)fields.push(f('cutD','Глубина выреза',12))
  return group('Фронтальный вырез',fields,'Координаты выреза задаются на виде спереди. Вырез направлен вдоль Y.')
}
export function cutProfile(v:Values):P[]{
  const {cutShape:type,cutX:x,cutZ:z,cutW:w,cutH:h}=v
  if(type===5)return validateProfile(readProfile(v,'void'),'Вырез')
  if(type===4)return arc([x,z],v.cutR,0,TAU,112).slice(0,-1)
  if(type===1)return corners(x-w/2,z-h/2,w,h)
  if(type===2)return [[x-w/2,z],[x,z-h/2],[x+w/2,z],[x,z+h/2]]
  return [[x-w/2,z-h/2],[x+w/2,z-h/2],[x,z+h/2]]
}
export function applyCut(v:Values,s:Shop,blank:Solid){
  if(!v.cutShape)return blank
  const {min,max}=blank.boundingBox()
  const back=v.depthMode===1?max[1]-v.cutD:min[1]-1
  const front=v.depthMode===2?min[1]+v.cutD:max[1]+1
  const cutter=s.tunnel(cutProfile(v),back,front)
  const obj=s.cut(blank,cutter)
  check(obj.volume()>1e-6,'Вырез удалил всё тело. Уменьшите его размеры.')
  check(blank.volume()-obj.volume()>1e-6,'Вырез не задевает тело. Сместите его центр или измените глубину.')
  return obj
}

