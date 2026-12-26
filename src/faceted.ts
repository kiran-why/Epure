import {type Task, type Step, type Values, field as f, photos} from './task.ts'
import {type V,type P, check,fmt,corners,clip} from './math.ts'
import {type Shop,type Solid} from './solid.ts'
import {prismSeed} from './sketchSeed.ts'
import {polyViews} from './views.ts'
import {type Trio} from './views.ts'
import type {Plot} from './plot.ts'
import {type NamedPoint,suffix,pointName} from './notation.ts'

// The five stations follow the profile from the high end of the incline to
// the top of the vertical wall. Their depths come from the rhombus edges.
export function groovePoints(v:Values){
  const {w,d,h,bridge,cut,shelf}=v,u=w*(1-bridge/d)/2
  const x=-u+shelf, floor=h-cut
  const corner=floor+cut*Math.max(0,-x)/(u-x)
  const pair=(name:string,x:number,z:number,paired=true):NamedPoint[]=>{
    const y=d/2*(1-2*Math.abs(x)/w)
    return [{p:[x,y,z],name,paired},{p:[x,-y,z],name:name+'′',paired}]
  }
  const vertices:NamedPoint[]=[
    ...pair('1',u,h),...pair('2',0,corner),...pair('3',x,floor),...pair('4',-u,floor),...pair('5',-u,h),
    {p:[-w/2,0,h],name:'A'},{p:[w/2,0,h],name:'A′'},
    {p:[-w/2,0,0],name:'B'},{p:[w/2,0,0],name:'B′'},...pair('D',0,0,false)
  ]
  return vertices
}
function prismConstruction(g:Plot,views:Trio,v:Values){
  // Upper corners of the uncut prism. Thin extensions locate the removed
  // portions of the generators before the new profile is traced.
  const [F,T,S]=views,{d,h}=v
  const points=groovePoints(v),corner=points[2].p
  g.at(2,'aux')
  const crown:V=[0,d/2,h]
  g.line(F.pt(crown),F.pt(corner),'aux')
  const label=(p:P,t:string)=>g.text(p,t,4.15,'aux','middle',0,p)
  label(F.pt(crown),'C₂(C′₂)')
  for(const sign of [-1,1]){
    const top:V=[0,sign*d/2,h]
    const base:V=[0,sign*d/2,corner[2]]
    g.line(S.pt(top),S.pt(base),'aux')
    g.line(F.pt(top),S.pt(top),'aux')
    g.line(T.pt(top),[S.pt(top)[0],T.pt(top)[1]],'aux')
    label(S.pt(top),sign<0?'C′₃':'C₃')
  }
  // Take the shoulder and web sizes directly from their true-size views.
  const at=(i:number)=>points[i].p,left=-v.w/2-12/g.k
  g.at(4)
  g.dy(F.pt(at(8)),F.pt(at(6)),left)
  g.dx(F.pt(at(6)),F.pt(at(4)),9/g.k)
  g.dy(T.pt(at(6)),T.pt(at(7)),left)
}

function handles(v:Values,variant:string){
  const {w,d,h}=v
  return (g:Plot,views:Trio,pts:NamedPoint[])=>{
    if(variant==='09')prismConstruction(g,views,v)
    const near=(x:number,y:number)=>Math.abs(x-y)<.0001
    for(const [i,view] of views.entries()){
      const tip=variant==='15'?[0,v.vertex,h] as V:[0,0,h] as V
      const diamond=variant==='09'||variant==='21'
      const md=diamond?d/2:d
      const change=([x,y,z]:V,dx:number,dy:number,dz:number):Values=>{
        const update:Values={}
        const sx=Math.sign(x),sy=Math.sign(y)
        if(variant==='09'){
          const u=w*(1-v.bridge/d)/2
          const shelf=near(x,-u+v.shelf)
          if(near(Math.abs(x),w/2))return {w:w+2*sx*dx,...(z>0?{h:h+dz}:{})}
          if(near(z,0))return {d:d+2*sy*dy}
          if(near(Math.abs(y),v.bridge/2)&&dy)update.bridge=v.bridge+2*sy*dy
          if(near(Math.abs(y),d/2)&&dy)update.d=d+2*sy*dy
          if(shelf){
            update.shelf=v.shelf+dx
            if(!dx&&!near(Math.abs(y),v.bridge/2)&&dy)update.shelf=v.shelf-sx*sy*dy*w/d
          }else if(near(Math.abs(x),u)&&dx)update.bridge=v.bridge-2*sx*dx*d/w
          if(near(z,h))update.h=h+dz
          else if(near(z,h-v.cut))update.cut=v.cut-dz
          else if(dz&&z<h)update.cut=v.cut-dz*(2*u-v.shelf)/u
        }else if(variant==='21'){
          const side=Math.sign(x-v.xc),vertical=Math.sign(z-v.zc)
          if(near(Math.abs(x-v.xc),v.u/2)){
            if(dx)update.u=v.u+2*side*dx
            if(!dx&&dy&&sx)update.u=v.u-2*side*sx*sy*dy*w/d
          }else if(near(Math.abs(x),w/2))update.w=w+2*sx*dx
          else if(near(Math.abs(y),d/2))update.d=d+2*sy*dy
          if(near(Math.abs(z-v.zc),v.v/2))update.v=v.v+2*vertical*dz
          if(near(z,h))update.h=h+dz
        }else if(variant==='15'){
          if(x)update.slot=v.slot+2*sx*dx
          if(near(y,v.stop))update.stop=v.stop+dy
          if(near(z,v.floor))update.floor=v.floor+dz
          else if(dz)update.stop=d*(1-(update.slot??v.slot)/w)-(z+dz)*(d-v.vertex)/h
          if(!x&&dy)update.floor=v.floor-dy*h/(d-v.vertex)
        }else if(variant==='24'){
          if(near(Math.abs(x-v.xc),v.u/2)){
            const direction=Math.sign(x-v.xc)
            update.u=v.u+2*direction*dx
            if(y&&dy&&!dx)update.u=v.u-dy*w/d*direction*sx
            update.zc=v.zc+dz
          }else{
            update.xc=v.xc+dx
            if(y&&dy&&!dx)update.d=d+dy*d/y
            update.v=v.v+2*Math.sign(z-v.zc)*dz
          }
        }else{
          const f=(x+w/2)/w
          if(near(y,v.step))update.step=v.step+dy
          else if(near(y,v.knee))update.knee=v.knee+dy
          else update.d=d+dy
          if(near(Math.abs(x),w/2))update.w=w+2*sx*dx
          if(near(y,v.step)&&dx)update.back=v.back+2*sx*dx/(1-v.step/v.knee)
          if(x<=0)update.left=v.left+dz/(1-f)
          else update.right=v.right+dz/f
        }
        return update
      }
      g.at(i===2?3:1)
      for(const pt of pts)g.grip(view.pt(pt.p),pointName(pt,i),(dx,dy)=>
        change(pt.p,i===2?0:dx,i===1?dy:i===2?dx:0,i===1?0:-dy))
      if(i!==2)for(const sign of [-1,1]){
        const y=variant==='extra'?v.knee:0
        g.grip(view.pt([sign*w/2,y,0]),'Ширина'+suffix[i],dx=>({w:w+sign*dx*2}))
      }
      if(i!==0)g.grip(view.pt([0,md,0]),'Глубина'+suffix[i],(dx,dy)=>({d:d+(i===1?dy:dx)*(diamond?2:1)}))
      if(i!==1)g.grip(view.pt(tip),'Высота'+suffix[i],(dx,dy)=>({h:h-dy}))
      if(i===1&&variant==='15')g.grip(view.pt(tip),'Вершина',(_,dy)=>({vertex:v.vertex+dy}))
    }
  }
}
type Shape=Pick<Task,'variant'|'name'|'source'|'assumption'|'fields'|'scale'>&{
  make:(a:Values,s:Shop)=>Solid,detail:string
}
function shape({make,detail,...spec}:Shape):Task{
  return {...spec,id:spec.variant+'-2',no:'2',accuracy:'estimate',
    prompt:'Построить комплексный чертёж гранного тела по заданным проекциям.',
    build(a,s){
      const body=s.read(make(a,s))
      const steps:Step[]=[
        ['Заданные виды',detail],
        ['Перенос глубины','От вершин плана проведите горизонтали до прямой под 45°. Поверните линии связи вверх. Из вида спереди перенесите высоты вправо.'],
        ['Профиль','Соедините точки, лежащие на одной грани. На виде слева ближе к наблюдателю левая часть детали. Остальные рёбра за ней показаны штрихами.'],
        ['Проверка','На смежных видах должны совпасть ширина, высота и глубина. Вращайте модель для проверки выреза.']
      ]
      return {body,seed:prismSeed(spec.variant,a),draw:polyViews(body,spec.variant==='09'?groovePoints(a):true,false,handles(a,spec.variant),{extraDimensions:spec.variant==='09'}),steps,
        metrics:[['Объём',fmt(body.volume)+' мм³'],['Площадь',fmt(body.area)+' мм²']],
        table:spec.variant==='09'
          ?[['Ширина','Глубина','Высота','Перемычка','Глубина паза','Площадка'],[a.w,a.d,a.h,a.bridge,a.cut,a.shelf].map(n=>fmt(n))]
          :[['Ширина','Глубина','Высота'],[fmt(a.w),fmt(a.d),fmt(a.h)]]}
    }
  }
}
export const faceted:Task[]=[
  shape({variant:'09',name:'Призма с пазами',source:[photos.v9,[216,700,1450,540]],scale:4,
    assumption:'По пометкам на фото взяты диагонали 17, высота 23, глубина паза 14 и площадка 3 мм. По виду сверху оставлена перемычка 5 мм. Её ширину можно уточнить.',
    fields:[f('w','Ширина',17),f('d','Глубина',17),f('h','Высота',23),f('bridge','Ширина перемычки',5),f('cut','Глубина паза',14),f('shelf','Длина площадки',3)],
    detail:'Начертите ромб. Отложите от его горизонтальной диагонали в обе стороны половину ширины перемычки. Проведите две параллели до сторон ромба. Из концов полученных отрезков поднимите линии связи на вид спереди. От верхней грани отложите глубину паза, проведите площадку и наклонный срез.',
    make({w,d,h,bridge,cut,shelf},s){
      const u=w*(1-bridge/d)/2
      check(bridge<d&&cut<h&&shelf<2*u,'Для пазов нужны перемычка уже основания, срез ниже высоты и площадка короче наклонного участка вместе с полкой.')
      const base:P[]=[[-w/2,0],[0,-d/2],[w/2,0],[0,d/2]]
      const tool:P[]=[[-u,h-cut],[-u+shelf,h-cut],[u,h],[u,h+1],[-u,h+1]]
      return s.cut(s.prism(base,h),s.tunnel(tool,bridge/2,d),s.tunnel(tool,-d,-bridge/2))
    }
  }),
  shape({variant:'15',name:'Пирамида с пазом',source:[photos.v15,[0,920,1650,540]],scale:2,
    assumption:'Принята треугольная пирамида с пазом со стороны переднего ребра. Положение стенки и дополнительные рёбра паза на исходных видах неоднозначны.',
    fields:[f('w','Ширина',40),f('d','Глубина',30),f('h','Высота',40),f('vertex','Вершина от тыла',15),f('slot','Ширина паза',10),f('floor','Высота дна',14),f('stop','Стенка от тыла',15)],
    detail:'Соедините вершину с углами треугольника в плане. Пересеките две передние грани с вертикальными плоскостями паза и горизонтальной плоскостью дна.',
    make({w,d,h,vertex,slot,floor,stop},s){
      check(vertex<d&&stop>=vertex&&stop<d&&slot<w&&floor<h,'Стенка паза должна находиться между вершиной и передним углом. Проверьте габариты паза.')
      check(w*(1-stop/d-floor/h*(1-vertex/d))>slot,'Слишком широкое или высокое дно паза. Оно должно помещаться между рёбрами.')
      const base=s.hull([[-w/2,0,0],[w/2,0,0],[0,d,0],[0,vertex,h]])
      return s.cut(base,s.cube([slot,d+1,h+1],[-slot/2,stop,floor]))
    }
  }),
  shape({variant:'21',name:'Призма с прямоугольным отверстием',source:[photos.v21,[85,272,817,213]],scale:2.5,
    assumption:'На плане видны ромб и две скрытые стенки. Отверстие принято сквозным. Размеры и смещение оценены по пропорциям фото.',
    fields:[f('w','Ширина',28),f('d','Глубина',28),f('h','Высота',32),f('u','Ширина отверстия',14),f('v','Высота отверстия',18),
      f('xc','Центр по X',-2.5,-500,500),f('zc','Центр по Z',18,-500,500)],
    detail:'Соедините концы диагоналей основания. На виде спереди постройте прямоугольник. Опустите линии связи из углов до сторон ромба и отметьте пересечения с передними и задними гранями.',
    make({w,d,h,u,v,xc,zc},s){
      check(u+2*Math.abs(xc)<w&&zc-v/2>0&&zc+v/2<h,'Прямоугольник должен помещаться внутри главного вида.')
      const prism=s.prism([[-w/2,0],[0,-d/2],[w/2,0],[0,d/2]],h)
      return s.cut(prism,s.cube([u,2*d,v],[xc-u/2,-d,zc-v/2]))
    }
  }),
  shape({variant:'24',name:'Ромбический вырез',source:[photos.v24,[10,145,891,337]],scale:2,
    assumption:'На плане читаются треугольное основание и скрытые границы. Ромб принят за сквозное призматическое отверстие. Размеры оценены по пропорциям.',
    fields:[f('w','Ширина',36),f('d','Глубина',30),f('h','Высота',40),f('u','Ширина ромба',24),f('v','Высота ромба',20),f('zc','Высота центра',20),f('xc','Центр по X',0,-500,500)],
    detail:'Постройте прямую треугольную призму и ромб на главном виде. Левый и правый углы ромба лежат на наклонных в плане гранях.',
    make({w,d,h,u,v,zc,xc},s){
      check(u+2*Math.abs(xc)<w&&zc-v/2>0&&zc+v/2<h,'Ромб должен целиком помещаться внутри главного вида.')
      return s.cut(s.prism([[-w/2,0],[w/2,0],[0,d]],h),s.tunnel([[xc-u/2,zc],[xc,zc-v/2],[xc+u/2,zc],[xc,zc+v/2]],-1,d+1))
    }
  }),
  shape({variant:'extra',name:'Пятигранная призма',source:[photos.penta,[0,0,1280,480]],scale:1,
    assumption:'Номер варианта отсутствует. Поперечное ребро отделяет высокую заднюю часть от наклонной передней площадки. Числа заданы по пропорциям фотографии.',
    fields:[f('w','Ширина',40),f('d','Глубина',40),f('h','Высота',50),f('back','Ширина тыла',20),f('knee','Глубина углов',25),f('step','Глубина уступа',15),f('left','Высота слева',10),f('right','Высота справа',34)],
    detail:'На плане выделите пятиугольник и поперечный уступ. Задняя часть имеет полную высоту. Впереди уступа высота меняется линейно слева направо.',
    make({w,d,h,back,knee,step,left,right},s){
      check(back<w&&step<knee&&knee<d&&Math.max(left,right)<h,'Проверьте ширину тыла и высоты. Глубина уступа должна быть меньше глубины углов, а та меньше полной глубины.')
      const base:P[]=[[-back/2,0],[back/2,0],[w/2,knee],[0,d],[-w/2,knee]]
      const cutter:P[]=[[-w/2,left],[w/2,right],[w/2,h+1],[-w/2,h+1]]
      return s.cut(s.prism(base,h),s.tunnel(cutter,step,d+1))
    }
  })
]

