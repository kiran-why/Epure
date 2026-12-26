import {type Field,type Result,type Task,type Values,numberOf,field as f,pick,count} from './task.ts'
import {type P,type V,fmt,bounds,check,corners} from './math.ts'
import {type Plot} from './plot.ts'
import {group,applyCut,cutFields,regular,profileFields,readProfile,validateProfile} from './contours.ts'
import {type Shop,type Solid} from './solid.ts'
import {meshBox,polyViews,type Trio} from './views.ts'
import {type FeatureEdit,facetEdit,featureHandles,outlineEdit} from './shapeHandles.ts'

const forms=['Призма','Пирамида','Усечённая пирамида']
const bases=['Прямоугольник','Треугольник','Ромб','Правильное n-угольное','Свой контур']
function basicFields(a:Values={}){
  const shape=numberOf(a,'base',1,0,4)
  const fs=[pick('kind','Тело',forms),pick('base','Основание',bases,1),f('h','Высота',50)]
  if(shape<3)fs.push(f('w','Ширина',48),f('d','Глубина',36))
  if(shape===3)fs.push(count('sides','Число сторон',6,3,32),f('r','Радиус до вершины',24),f('phi','Поворот',90,-360,360,'°'))
  if(shape===4)fs.push(...profileFields(a,'baseP',[[-25,-20],[26,-20],[30,9],[5,27],[-30,12]],'XY'))
  if(a.kind===2)fs.push(f('ratio','Верх к основанию',50,1,300,'%'))
  fs.push(f('shiftX','Сдвиг верха по X',0,-1000,1000),f('shiftY','Сдвиг верха по Y',0,-1000,1000))
  return [...group('Гранное тело',fs,'X вправо, Y вниз на плане, Z вверх. Центр основания в начале координат.'),
    ...cutFields(a,2)]
}
function report(s:Shop,v:Values,blank:Solid,title:string,description:string,edit:FeatureEdit,note?:string,controls?:(g:Plot,trio:Trio)=>void):Result{
  const {min,max}=blank.boundingBox()
  const body=s.read(applyCut(v,s,blank))
  const [x,X,y,Y,z,Z]=meshBox(body)
  return {body,title,draw:polyViews(body,true,v.cutShape===4,(g,views,pts)=>{
      featureHandles(g,views,pts,v,edit,min[1],max[1])
      controls?.(g,views)
      g.at(1)
      if(v.cutShape>0&&v.cutShape<5)g.grip([v.cutX,-v.cutZ],'Вырез',(dx,dy)=>({cutX:v.cutX+dx,cutZ:v.cutZ-dy}))
      if(v.cutShape===5)readProfile(v,'void').forEach(([x,z],i)=>g.grip([x,-z],String(i+1),(dx,dy)=>({['void0_'+i]:x+dx,['void1_'+i]:z-dy})))
    }),note,
    table:[['Ширина','Глубина','Высота'],[fmt(X-x),fmt(Y-y),fmt(Z-z)]],
    metrics:[['Габариты',[X-x,Y-y,Z-z].map(n=>fmt(n)).join(' × ')+' мм'],['Объём',fmt(body.volume/1000)+' см³'],['Площадь',fmt(body.area/100)+' см²']],
    steps:[
      ['Два вида',description+(v.cutShape?' Нанесите контур выреза на главный вид и определите его рёбра на плане.':'')],
      ['Глубины и высоты','Из точек плана проведите горизонтали до линии под 45°. Через точки поворота проведите вертикали. Высоты перенесите с главного вида.'],
      ['Третья проекция','На виде слева Y направлена вправо, Z вверх. Соедините вершины одной грани. Закрытые материалом участки показаны штрихами.'],
      ['Проверка','Сверьте профиль с моделью в 3D. Ширина на главном виде и плане совпадает. На плане и профиле совпадает глубина.']
    ]}
}
export const facetedTask:Task={
  id:'facets',variant:'own',no:'3',name:'Призма или пирамида',accuracy:'input',assumption:'',scale:2,
  prompt:'Задайте основание, высоту и, если нужно, вырез.',
  fields:basicFields(),schema:basicFields,
  build(v,s){
    const {w,d,h,kind,base,shiftX,shiftY}=v
    const contour:P[]=base===0?corners(-w/2,-d/2,w,d):
      base===1?[[-w/2,-d/3],[w/2,-d/3],[0,2*d/3]]:
      base===2?[[0,-d/2],[w/2,0],[0,d/2],[-w/2,0]]:
      base===3?regular(v.sides,v.r,v.phi):validateProfile(readProfile(v,'baseP'),'Контур основания',kind===1)
    let blank:Solid
    if(kind===1)blank=s.hull([...contour.map(([x,y]):V=>[x,y,0]),[shiftX,shiftY,h]])
    else{
      blank=s.prism(contour,h,0,kind===2?v.ratio/100:1)
      if(shiftX||shiftY)blank=s.warp(blank,p=>{p[0]+=p[2]*shiftX/h;p[1]+=p[2]*shiftY/h})
    }
    return report(s,v,blank,forms[kind]+(v.cutShape?'|с вырезом':''),'На плане задайте многоугольник. Отметьте на виде спереди высоту '+fmt(h)+' мм. Соедините одноимённые вершины двух оснований или проведите рёбра к вершине.',facetEdit(v,contour),undefined,(g,[F,T,S])=>{
      g.at(1)
      const change=facetEdit(v,contour)
      for(const [i,[x,y]] of contour.entries()){
        const p:V=[x,y,0]
        g.grip(T.pt(p),String.fromCharCode(65+i)+'₁',(dx,dy)=>change(p)!(dx,dy,0))
      }
      const f=kind===2?v.ratio/100:kind===1?0:1
      for(const [x,y] of kind===1?[[0,0]]:contour){
        const tip:V=[x*f+shiftX,y*f+shiftY,h]
        g.grip(F.pt(tip),'Верх₂',(dx,dy)=>change(tip)!(dx,0,-dy))
        if(kind===1||shiftX||shiftY||kind===2)g.grip(T.pt(tip),'Верх₁',(dx,dy)=>change(tip)!(dx,dy,0))
        g.at(3)
        g.grip(S.pt(tip),'Верх₃',(dx,dy)=>change(tip)!(0,dx,-dy))
        g.at(1)
      }
    })
  }
}
function outlineFields(v:Values={}){
  return [
    ...group('Вид спереди · XZ',profileFields(v,'front',[[0,0],[60,0],[60,22],[40,22],[40,45],[0,45]]),
      'Обойдите внешний контур по порядку. X вправо, Z вверх. Первую точку повторять не нужно.'),
    ...group('Вид сверху · XY',profileFields(v,'plan',[[0,0],[60,0],[60,20],[30,42],[0,30]],'XY'),
      'X совпадает с главным видом. Отложите Y вниз от задней границы.'),
    pick('fitX','Ширина плана',['Как задано','По главному виду']),
    ...cutFields(v)
  ]
}
export const outlinesTask:Task={
  id:'views',variant:'own',no:'2',name:'Третий вид по двум',accuracy:'input',assumption:'',scale:2,
  prompt:'Введите вершины двух контуров в миллиметрах. Получите вид слева и модель.',
  fields:outlineFields(),schema:outlineFields,
  build(v,s){
    const F=validateProfile(readProfile(v,'front'),'Главный вид')
    let T=validateProfile(readProfile(v,'plan'),'План')
    const [x,z,X,Z]=bounds(F),[u,y,U,Y]=bounds(T)
    if(v.fitX)T=T.map(([a,b]):P=>[x+(a-u)*(X-x)/(U-u),b])
    else check(Math.abs(x-u)<1e-5&&Math.abs(X-U)<1e-5,'Крайние X двух видов должны совпадать. Исправьте координаты или выберите ширину плана «По главному виду».')
    const blank=s.intersect(s.tunnel(F,y-1,Y+1),s.prism(T,Z-z+2,z-1))
    return report(s,v,blank,'Третий вид|по двум проекциям',
      'Вытяните главный контур по глубине, а контур плана по высоте. Оставьте только их общий объём.',outlineEdit(v,F,T,v.fitX?(U-u)/(X-x):1),
      'По двум внешним контурам тело может определяться неоднозначно. Здесь взят наибольший совместимый объём. Если нужен паз или отверстие, укажите его отдельно.'+(v.fitX?' Ширина плана приведена к '+fmt(X-x)+' мм.':''),(g,[f,t])=>{
        g.at(1)
        const point=(id:string,i:number,x:number,y:number):P=>id==='front'?f.pt([x,0,y]):t.pt([x,y,0])
        for(const [id,arr] of [['front',F],['plan',T]] as const)arr.forEach(([x,y],i)=>{
          g.grip(point(id,i,x,y),String.fromCharCode(65+i)+(id==='front'?'₂':'₁'),(dx,dy)=>{
            const patch:Values={[''+id+'0_'+i]:x+dx,[id+'1_'+i]:y+(id==='front'?-dy:dy)}
            if(v.fitX&&id==='plan')patch[id+'0_'+i]=u+(x+dx-F.reduce((m,p)=>Math.min(m,p[0]),Infinity))*(U-u)/(X-F.reduce((m,p)=>Math.min(m,p[0]),Infinity))
            if(!v.fitX){
              const all=[...F,...T].map(p=>p[0])
              if(x===Math.min(...all)||x===Math.max(...all))for(const [name,list] of [['front',F],['plan',T]] as const)
                list.forEach((p,j)=>{if(p[0]===x)patch[name+'0_'+j]=x+dx})
            }
            return patch
          })
        })
      })
  }
}

