import {roundPairSeed,capSeed} from './sketchSeed.ts'
import {numberedPoints,pointName,projectedNames} from './notation.ts'
import {coordinateRows,stationFields,stations,stationGrip,suffix} from './construction.ts'
import {type V,type P,seq,check,fmt,lerp,sq,mix,TAU,EPS,inside,edges,arc,clamp} from './math.ts'
import {type Task,type Values,type Result,field as f,pick,photos,count} from './task.ts'
import {type Shop} from './solid.ts'
import {Plot,type Pen} from './plot.ts'
import {type Place,trio,guides,annotate,viewsTitle} from './views.ts'
import {line3,spatial,zRing,ease,span} from './curves.ts'
import {type View,front,plan,side} from './project.ts'

type Round={cx:number,shift:number,h:number,r:number,top:number}
const section=(b:Round,z:number):P=>[b.cx+b.shift*z/b.h,lerp(b.r,b.top,z/b.h)]
// Interval where the two moving horizontal circles meet. All three constraints are affine in z.
export function levels(a:Round,b:Round):P{
  let lo=0,hi=Math.min(a.h,b.h)
  const gap=(z:number)=>{
    const [x,r]=section(a,z),[X,R]=section(b,z),d=Math.abs(X-x)
    return [r+R-d,r-R+d,R-r+d]
  }
  const H=hi
  for(let i=0;i<3;i++){
    const u=gap(0)[i],v=gap(H)[i]
    if(u<0&&v<0)throw Error('Поверхности не пересекаются. Измените расстояние между осями или радиусы.')
    if(u<0)lo=Math.max(lo,H*u/(u-v))
    if(v<0)hi=Math.min(hi,H*u/(u-v))
  }
  check(hi-lo>1e-4,'Нет протяжённой линии пересечения. Измените смещение или высоты.')
  return [lo,hi]
}
export function meet(a:Round,b:Round,z:number,sign=1):V{
  const [x,R]=section(a,z),[X,r]=section(b,z),dx=X-x
  const u=(R*R-r*r+dx*dx)/(2*dx)
  return [x+u,sign*Math.sqrt(Math.max(0,R*R-u*u)),z]
}
// A ray above p may re-enter an oblique cone. Minimize its quadratic implicit equation.
function blocked(b:Round,[x,y,z]:V,q:View){
  if(z<-.0001||z>b.h+.0001)return false
  const [c,r]=section(b,z),tol=.00008*Math.max(1,b.r)
  if(q===front){
    const t=r*r-(x-c)**2
    return t>EPS&&Math.sqrt(t)>y+tol
  }
  if(q===side){
    const t=r*r-y*y
    return t>EPS&&c-Math.sqrt(t)<x-tol
  }
  if(z>=b.h-tol)return false
  const d=x-b.cx,dr=b.top-b.r,A=b.shift*b.shift-dr*dr,B=-2*(d*b.shift+b.r*dr)
  const f=(t:number)=>sq(d-b.shift*t)+y*y-sq(b.r+dr*t)
  const lo=Math.min(1,z/b.h+.0001)
  return Math.min(f(1),f(lo),A>0?f(clamp(-B/(2*A),lo,1)):Infinity)<-tol*b.r*.1
}
function outline(g:Plot,b:Round,other:Round,q:Place){
  const {r,cx:x,h,shift,top}=b
  const pt=q.pt
  const show=(p:V)=>blocked(other,p,q.view)?0:1
  if(q.view===plan){
    g.axes([x,q.o[1]],r)
    spatial(g,zRing([x,0,0],r),q,show,'main')
    if(shift&&Math.abs(shift)>r){
      const u=r*r/shift,y=Math.sqrt(sq(r)-sq(u))
      for(const sign of [-1,1])spatial(g,line3([x+u,y*sign,0],[x+shift,0,h]),q,show,'main')
      g.point(pt([x+shift,0,h]),'',[0,0],'main')
    }
    if(shift)g.line(pt([x,0,0]),pt([x+shift,0,h]),'axis')
  }else{
    const hor=(z:number,d:number):V=>q.view===front?[x+shift*z/h+d,0,z]:[x+shift*z/h,d,z]
    g.line(pt(hor(-3/g.k,0)),pt(hor(h+3/g.k,0)),'axis')
    for(const sign of [-1,1])spatial(g,line3(hor(0,r*sign),hor(h,top*sign),500),q,show,'main')
    for(const [z,rr] of [[0,r],[h,top]])if(rr)g.line(pt(hor(z,-rr)),pt(hor(z,rr)),'main')
  }
}
function twoRounds(v:Values,s:Shop,oblique:boolean):Result{
  const A:Round={r:v.r,h:v.h,shift:0,top:0,cx:0}
  const B:Round={r:v.r2,h:v.h2,shift:oblique?v.move:0,top:oblique?0:v.r2,cx:oblique?v.d:-v.d}
  check(Math.abs(B.cx)>.01&&B.cx*(B.cx+B.shift)>0,'Оси в этом построении не должны совпадать или менять порядок. Измените смещение.')
  const [lo,hi]=levels(A,B)
  const curves=[1,-1].map(side=>seq(801,i=>meet(A,B,lerp(lo,hi,ease(i,800)),side)))
  function solid(b:Round){
    const m=s.cylinder(b.r,b.h,[b.cx,0,0],b.top,192)
    return b.shift?s.warp(m,v=>{v[0]+=b.shift*v[2]/b.h}):m
  }
  const body=s.read(s.union(solid(A),solid(B)))
  const n=Math.round(v.n)
  const zs=stations(v,n,lo,hi)
  const marks=zs.map(z=>meet(A,B,z))
  const x=Math.min(-A.r,B.cx-B.r,B.cx+B.shift),X=Math.max(A.r,B.cx+B.r,B.cx+B.shift)
  const R=Math.max(A.r,B.r),H=Math.max(A.h,B.h)
  const box:[number,number,number,number,number,number]=[x,X,-R,R,0,H]
  return {body,curves,seed:roundPairSeed(v,oblique),metrics:[['Нижний уровень',fmt(lo)+' мм'],['Верхний уровень',fmt(hi)+' мм'],
    ...marks.map(([x,y,z],i)=>[String(i+1),[fmt(x),'±'+fmt(y),fmt(z)].join(' / ')])],
    table:coordinateRows(marks,true),
    steps:[
      ['Поверхности','Проведите общую линию оснований. Отложите на ней центры и радиусы. На плане опишите из этих центров окружности. '+(oblique?'Вершина второго конуса смещена относительно его основания.':'Оси конуса и цилиндра параллельны.')],
      ['Плоскости-посредники','Возьмите горизонтальные уровни от '+fmt(lo)+' до '+fmt(hi)+' мм. Проведите горизонтали. Возьмите циркулем расстояние от оси до очерка каждого тела. Проведите на плане две окружности. '+(oblique?'Центр второй окружности движется по наклонной оси.':'Радиус цилиндра постоянен.')],
      ['Общие точки','На плане найдите точки пересечения окружностей каждого уровня. Из-за симметрии точки с противоположными Y на фронтальной проекции совпадают. На плане поставьте штрих у точки с отрицательной глубиной. Перенесите его на вид слева.'],
      ['Линия пересечения','Соедините точки плавно по уровням. Проведите обе ветви на профильном виде, проверьте видимость. На плане общая линия может совпадать с очерком цилиндра.']
    ],
    draw(k){
      const g=new Plot(k),views=trio(k,box,34),[F,T,S]=views
      viewsTitle(g,views,box)
      for(const q of views){outline(g,A,B,q);outline(g,B,A,q)}
      g.at(2)
      for(const p of marks){
        const z=p[2]
        for(const b of [A,B]){
          const [x,r]=section(b,z)
          if(b.top!==b.r)g.circle([x,T.o[1]],r,'aux')
          g.seg(x-r,-z,x+r,-z,'aux')
        }
        g.seg(S.o[0]-R,-z,S.o[0]+R,-z,'aux')
      }
      g.at(3)
      guides(g,views,marks.flatMap(([x,y,z]):V[]=>[[x,y,z],[x,-y,z]]))
      for(const [i,q] of views.entries()){
        const named:[P,string][]=[]
        for(const sign of [1,-1]){
          const path=seq(181,j=>q.pt(meet(A,B,lerp(lo,hi,j/180),sign)))
          for(const [j,[x,y,z]] of marks.entries()){
            if(sign<0&&(!i||y<1e-5))continue
            const at=q.pt([x,sign*y,z]),name=String(j+1)+(sign<0?'′':'')
            named.push([at,name])
            if(j>0&&j<n)g.grip(at,name,stationGrip(path,lo,hi,zs,j))
            else if(j===0)g.grip(at,name,(dx,dy)=>({d:v.d+(oblique?1:-1)*(i===2?dy:dx)}))
            else g.grip(at,name,(dx,dy)=>{
              const k=Math.max(.01,1-(i===1?dx:dy)/hi)
              return {h:A.h*k,h2:B.h*k}
            })
          }
        }
        annotate(g,named)
        if(i!==2)for(const sign of [1,-1]){
          g.grip(q.pt([sign*A.r,0,0]),'R'+suffix[i],dx=>({r:A.r+sign*dx}))
          g.grip(q.pt([B.cx+sign*B.r,0,0]),'r'+suffix[i],dx=>({r2:B.r+sign*dx}))
        }
      }
      g.grip([0,-A.h],'H',(_,dy)=>({h:A.h-dy}))
      g.grip([B.cx+B.shift,-B.h],'Высота',(dx,dy):Values=>oblique?{h2:B.h-dy,move:B.shift+dx}:{h2:B.h-dy})
      g.grip([B.cx,T.o[1]],'Центр',dx=>({d:v.d+(oblique?dx:-dx)}))
      g.at(4)
      for(const q of views)for(const path of curves)spatial(g,path,q,p=>Number(!blocked(A,p,q.view)&&!blocked(B,p,q.view)))
      g.dy([x,0],[0,-A.h],x-11/k)
      g.dx([-A.r,0],[A.r,0],11/k,'Ø'+fmt(2*A.r))
      return g
    }
  }
}

function cap(v:Values,s:Shop):Result{
  const {r,w,d,h,shape}=v
  check(h>r,'Высота призмы должна быть больше радиуса полусферы.')
  const poly:P[]=shape===0?[[-w/2,-d/3],[w/2,-d/3],[0,2*d/3]]:
    shape===1?[[0,-d/2],[w/2,0],[0,d/2],[-w/2,0]]:
    shape===2?[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]:
    arc([0,0],1,0,TAU,128).slice(0,-1).map(([x,y])=>[x*w/2,y*d/2])
  check(poly.every(([x,y])=>Math.hypot(x,y)<r),'Вершины основания должны находиться внутри окружности полусферы. Уменьшите габариты или увеличьте R.')
  const cap=s.trim(s.sphere(r,[0,0,0],144),[0,0,1],0)
  const body=s.read(s.union(cap,s.prism(poly,h)))
  const lift=([x,y]:P):V=>[x,y,Math.sqrt(Math.max(0,r*r-x*x-y*y))]
  const curves=edges(poly).map(([a,b])=>seq(shape===3?3:257,i=>lift(mix(a,b,i/(shape===3?2:256)))))
  const div=v.divisions||3
  const pts=(shape===3?seq(4*div,i=>poly[Math.round(i*poly.length/(4*div))]):
    edges(poly).flatMap(([a,b])=>seq(div,i=>mix(a,b,i/div)))).map(lift)
  const box:[number,number,number,number,number,number]=[-r,r,-r,r,0,h]
  function show(p:V,v:View){
    const [x,y,z]=p
    if(v===plan)return 1
    const a=v===front
    const m=span(poly,a?0:1,a?x:y)
    return +((a?y:-x)>=-.001&&(!m||(a?y>=m[1]-.001:x<=m[0]+.001)))
  }
  const points=numberedPoints(pts),names=points.map(pt=>pt.name)
  const description=['Треугольная призма','Ромбическая призма','Прямоугольная призма','Эллиптический цилиндр'][shape]
  return {body,curves,seed:capSeed(v,poly),note:description+' и полусфера. Это одна из возможных реконструкций.',
    steps:[
      ['Принятая форма','Виден полуокружный очерк и три вертикали. Здесь выбраны полусфера и вертикальное тело. Измените форму основания в параметрах, чтобы проверить другую трактовку.'],
      ['Образующие','На плане возьмите вершины и промежуточные точки контура. Через них проведите вертикальные образующие.'],
      ['Высоты точек','На плане проведите из центра дугу через точку до горизонтальной оси. Поднимите оттуда перпендикуляр до очерка полусферы. Горизонталь от этой засечки даст высоту точки на её образующей. Перенесите высоту вправо.'],
      ['Видимость','Соедините точки по граням. На каждой плоской грани получится дуга окружности, в проекции она может стать эллиптической. На плане кривая совпадает с контуром основания.']
    ],
    table:coordinateRows(pts,false,names),
    metrics:pts.map(([x,y,z],i)=>[names[i],[x,y,z].map(n=>fmt(n)).join(' / ')]),
    draw(k){
      const g=new Plot(k),views=trio(k,box,35),[F,T,S]=views
      viewsTitle(g,views,box)
      g.circle(T.o,r);g.axes(T.o,r)
      g.path(poly.map(p=>T.pt([p[0],p[1],0])),'main',true)
      for(const q of [F,S]){
        const f=q===F,c=q.o[0]
        const outer=poly.map(p=>p[f?0:1]),min=Math.min(...outer),max=Math.max(...outer)
        g.seg(c,-h-3/k,c,3/k,'axis')
        g.seg(c+min,-h,c+max,-h)
        g.seg(c-r,0,c+r,0)
        const rim=seq(601,(i):V=>{const u=r*Math.cos(i*Math.PI/600),z=r*Math.sin(i*Math.PI/600);return f?[u,0,z]:[0,-u,z]})
        spatial(g,rim,q,p=>inside([p[0],p[1]],poly)?0:1,'main')
        for(const p of poly){
          const at=p[f?0:1]
          if(shape===3&&at>min+EPS&&at<max-EPS)continue
          const v=lift(p)
          const frontmost=show(v,q.view)||Math.abs(at-min)<EPS||Math.abs(at-max)<EPS
          g.line(q.pt(v),q.pt([p[0],p[1],h]),frontmost?'main':'hidden')
        }
      }
      g.at(2)
      guides(g,views,pts)
      const radii=new Set<number>()
      for(const [x,y,z] of pts){
        const rad=Math.hypot(x,y),key=Math.round(rad*1000)
        if(radii.has(key))continue
        radii.add(key)
        g.circle(T.o,rad,'aux')
        g.seg(-rad,T.o[1],-rad,-z,'guide')
        g.seg(-rad,-z,rad,-z,'aux')
      }
      g.at(3)
      for(const [i,q] of views.entries()){
        annotate(g,projectedNames(points,q,i,false))
        for(const [j,[x,y,z]] of pts.entries()){
          const at=q.pt(pts[j]),label=pointName(points[j],i,false)
          g.grip(at,label,(dx,dy)=>{
            const dx1=x+(i===2?0:dx),dy1=y+(i===1?dy:i===2?dx:0)
            return {
              w:i!==2&&Math.abs(x)>.0001?Math.abs(w*dx1/x):w,
              d:i!==0&&Math.abs(y)>.0001?Math.abs(d*dy1/y):d,
              r:i!==1?Math.hypot(dx1,dy1,z-dy):r
            }
          })
        }
      }
      g.grip([0,-h],'H',(_,dy)=>({h:h-dy}))
      g.grip([-r,0],'R',dx=>({r:r-dx}))
      g.at(4)
      for(const q of views)for(const path of curves)spatial(g,path,q,p=>show(p,q.view))
      g.dy([-r,0],[-w/2,-h],-r-11/k)
      g.dx([-r,0],[r,0],11/k,'Ø'+fmt(2*r))
      return g
    }
  }
}
const n=count('n','Промежутки',6,3,11)
const prompt='Построить линию пересечения поверхностей с помощью вспомогательных секущих плоскостей.'
const definitions:Task[]=[
  {id:'09-4',variant:'09',no:'4',name:'Конус и цилиндр',title:'Пересечение|конуса и цилиндра',prompt,
    accuracy:'estimate',assumption:'Заданы общая плоскость оснований и смещение цилиндра влево. По рисунку приняты касание у основания и близкое к касанию положение вверху.',
    scale:1,source:[photos.v9,[154,1641,1556,767]],build:(a,s)=>twoRounds(a,s,false),
    fields:[f('r','Радиус конуса',40),f('h','Высота конуса',64),f('r2','Радиус цилиндра',25),f('h2','Высота цилиндра',48),f('d','Смещение влево',15),n]},
  {id:'15-4',variant:'15',no:'4',name:'Пересечение с полусферой',title:'Пересечение|с полусферой',prompt,
    accuracy:'partial',assumption:'Низ фото обрезан. Вид сверху неизвестен. Дуга принята за полусферу, вертикали за рёбра призмы. Размеры и основание условны.',
    scale:1,source:[photos.v15,[0,2110,1450,450]],build:cap,
    fields:[pick('shape','Основание',['Треугольник','Ромб','Прямоугольник','Эллипс']),f('r','Радиус полусферы',34),f('w','Ширина',50),f('d','Глубина',42),f('h','Высота',70),count('divisions','Число делений',3,2,4)]},
  {id:'24-4',variant:'24',no:'4',name:'Два конуса',title:'Пересечение|двух конусов',prompt,
    accuracy:'estimate',assumption:'Слева прямой круговой конус, справа наклонный. По плану центры оснований на общей горизонтали. Наклон лежит во фронтальной плоскости.',
    scale:2,source:[photos.v24,[0,784,890,496]],build:(a,s)=>twoRounds(a,s,true),
    fields:[f('r','Левый радиус',15),f('h','Левая высота',45),f('r2','Правый радиус',23),f('h2','Правая высота',50),f('d','Расстояние осей внизу',15),f('move','Сдвиг вершины',29,-300),{...n,value:4}]},
  {id:'21-4',variant:'21',no:'4',name:'Конус и цилиндр с касанием',title:'Пересечение|конуса и цилиндра',prompt,
    accuracy:'estimate',assumption:'На плане заданы диаметры 50 и 25 мм. Окружности касаются слева. Общая высота 40 мм оценена по пропорциям. При необходимости измените её.',
    scale:2,source:[photos.v21,[56,741,831,277]],build:(v,s)=>twoRounds(v,s,false),
    fields:[f('r','Радиус конуса',25),f('h','Высота конуса',40),f('r2','Радиус цилиндра',12.5),f('h2','Высота цилиндра',40),f('d','Смещение влево',12.5),n]}
]

export const intersections:Task[]=definitions.map(t=>{
  if(t.id==='15-4')return t
  const countField=t.fields.find(f=>f.id==='n')!
  const schema=(v:Values)=>[...t.fields,...stationFields(numberOf(v,'n',countField.value,n.min,n.max))]
  return {...t,schema,fields:schema({})}
})
import {crossing,crossingFields} from './crossings.ts'
import {numberOf} from './task.ts'
const pairs=['Любые два тела','Конус и цилиндр','Два конуса','Полусфера и призма']
function pairFields(v:Values={}){
  const mode=numberOf(v,'pair',0,0,3)
  const choice=[intersections[0],intersections[2],intersections[1]][mode-1]
  const setup=mode?(choice.schema?.(v)??choice.fields):crossingFields(v)
  return [pick('pair','Метод',pairs),...setup]
}
export const intersectionTask:Task={
  id:'intersection',variant:'own',no:'5',name:'Пересечение поверхностей',accuracy:'input',assumption:'',scale:1,
  prompt:'Задайте форму и положение двух тел. Для классических пар доступны отдельные расчёты по сечениям.',
  fields:pairFields(),schema:pairFields,
  build(v,s){
    if(!v.pair)return crossing(v,s)
    const r=v.pair===3?cap(v,s):twoRounds(v,s,v.pair===2)
    return {...r,note:v.pair===3?'Верхняя половина сферы пересекается с вертикальным телом.':undefined,
      title:v.pair===3?'Пересечение|с полусферой':pairs[v.pair]}
  }
}

