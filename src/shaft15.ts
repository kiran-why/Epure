import {type P,check,fmt,arc,plus} from './math.ts'
import {type Task,field as f,photos} from './task.ts'
import {Plot} from './plot.ts'
import {axisKey} from './views.ts'
import {pointer} from './shaft.ts'

export const shaft15:Task={
  id:'15-d1',variant:'15',no:'1',name:'Валик с четырьмя фасками',short:'Валик с фасками',title:'Валик',material:'Металл',scale:1,
  source:[photos.metal15,[56,106,798,452]],accuracy:'estimate',
  prompt:'Выполнить главный вид, наложенное сечение хвостовика, вынесенное сечение головки и сечение А–А через лыску. Нанести размеры.',
  assumption:'Размеры сняты с рукописного образца. Уточните длины ступеней, ширину головки и размер по лыске. Четыре фаски идут вдоль квадратного хвостовика.',
  fields:[
    f('length','Общая длина',121),f('tail','Длина хвостовика',38),f('square','Сторона квадрата',22),
    f('bevel','Фаска под 45°',4),f('body','Тело, длина',38),f('d','Тело, диаметр',35),
    f('start','Лыска от уступа',10),f('width','Ширина лыски вдоль оси',6),f('remain','Размер по лыске',30.5),
    f('head','Ширина головки',18.5),f('height','Высота головки',60),f('r','Радиус свода',30)
  ],
  build({length:L,tail:T,square,bevel,body,d,start,width,remain,head,height,r},s){
    const a=square/2,b=a-bevel,R=d/2,w=head/2,D=T+body,U=T+start,V=U+width,C=(U+V)/2
    check(T>square&&b>0&&Math.hypot(a,b)<R,'Проверьте размер квадрата, фаски и длину хвостовика.')
    check(D<L&&V<D&&remain>R&&remain<d,'Лыска должна находиться между уступами и не доходить до оси.')
    check(w<r&&w<R&&height>r+R&&Math.hypot(w,R)<r,'Проверьте высоту, радиус и ширину головки.')
    const low=height-r,h=Math.sqrt(r*r-w*w),flat=remain-R,q=Math.sqrt(R*R-flat*flat)
    const tail:P[]=[[-b,-a],[b,-a],[a,-b],[a,b],[b,a],[-b,a],[-a,b],[-a,-b]]
    const phi=Math.asin(w/r)
    const crown:P[]=[[-w,-low],[w,-low],...arc([0,0],r,Math.PI/2-phi,Math.PI/2+phi,48)]
    const along=(points:P[],x:number,l:number)=>s.move(s.rot(s.prism(points,l),[90,0,90]),[x,0,0])
    const shaft=s.move(s.rot(s.cylinder(R,body,[0,0,0],R,192),[0,90,0]),[T,0,0])
    const stock=s.union(along(tail,0,T),shaft,along(crown,D,L-D))
    const solid=s.cut(stock,s.cube([width,R-flat+1,d+2],[U,flat,-R-1]))
    const sections=[T/2,(D+L)/2,C].map(x=>s.section(solid,0,x))
    return {body:s.read(solid),
      metrics:[['Головка, длина',fmt(L-D)+' мм'],['Глубина лыски',fmt(d-remain)+' мм'],['Высота хорды',fmt(2*q)+' мм']],
      steps:[
        ['Главный вид','Проведите общую ось. Отметьте границы трёх ступеней. На головке покажите вершину дуги и ребро чуть ниже.'],
        ['Наложенное сечение','На хвостовике постройте тонкий квадрат. От каждого угла отложите катеты фаски, срежьте углы под 45°. Заштрихуйте восьмиугольник.'],
        ['Головка','На продолжении оси сечения отложите ширину головки симметрично. Из центра засеките верхнюю дугу. Полную высоту отложите от вершины дуги вниз.'],
        ['Сечение А–А','Через середину лыски проведите секущую. Вынесите окружность. От крайней левой точки вправо отложите размер по лыске и проведите вертикальную хорду. Правая часть срезана.']
      ],
      draw(k){
        const g=new Plot(k),m=1/k,A:P=[T/2,0],M:P=[(D+L)/2,low+r+32*m],F:P=[L+R+34*m,M[1]]
        const hatch=(index:number,o:P)=>g.hatch(sections[index].map(loop=>loop.map(([y,z]):P=>plus(o,[y,-z]))))
        axisKey(g,[0,M[1]])
        g.seg(-4*m,0,L+4*m,0,'axis')
        g.rect(0,-a,T,square)
        for(const sign of [-1,1])g.seg(0,sign*b,T,sign*b)
        g.rect(T,-R,body,d);g.rect(U,-q,width,2*q)
        g.rect(D,-r,L-D,height);g.seg(D,-h,L,-h)
        g.grip([T,-R],'Уступ',(dx,dy)=>({tail:T+dx,d:d-2*dy}))
        g.grip([D,-r],'Головка',(dx,dy)=>({body:body+dx,r:r-dy,height:height-dy}))
        g.grip([L,low],'Габариты',(dx,dy)=>({length:L+dx,height:height+dy}))
        g.grip([U,0],'Начало лыски',dx=>({start:start+dx}))
        g.grip([V,0],'Конец лыски',dx=>({width:width+dx}))
        g.at(2)
        g.seg(T/2,-a-3*m,T/2,a+3*m,'axis')
        g.path(tail.map(([y,z]):P=>[A[0]+y,-z]),'thin',true);hatch(0,A)
        g.grip([A[0]+a,b],'Хвостовик',dx=>({square:square+2*dx}))
        g.grip([A[0]-b,a],'Фаска',dx=>({bevel:bevel+dx}))
        g.at(3)
        g.seg(M[0],-r-3*m,M[0],M[1]+low+4*m,'axis')
        g.seg(M[0]-w-4*m,M[1],M[0]+w+4*m,M[1],'axis')
        g.path(crown.map(([y,z]):P=>plus(M,[y,-z])),'main',true);hatch(1,M)
        g.grip(plus(M,[w,0]),'Головка',dx=>({head:head+2*dx}))
        g.at(4)
        for(const sign of [-1,1]){
          g.seg(C,sign*(R+5*m),C,sign*(R+14*m),'cut')
          pointer(g,[C,sign*(R+11*m)],[1,0],'А',[-5,sign*3])
        }
        const angle=Math.acos(flat/R)
        g.axes(F,R)
        g.path(arc(F,R,angle,Math.PI*2-angle),'main',true)
        g.path(arc(F,R,-angle,angle),'dim')
        hatch(2,F)
        g.grip(plus(F,[flat,0]),'Лыска',dx=>({remain:remain+dx}))
        g.text([F[0],F[1]-R-10*m],'А–А',6.3)
        g.dx([0,-a],[T,-R],-r-14*m)
        g.dx([T,-R],[D,-r],-r-14*m)
        g.dx([0,-a],[L,-r],-r-25*m)
        g.dx([T,R],[U,q],R+25*m,undefined,'preferBefore')
        g.dx([U,q],[V,q],R+35*m,undefined,'after')
        g.dx([A[0]-a,b],[A[0]+a,b],a+20*m,'□'+fmt(square),'preferBefore')
        g.leader([A[0]-a+bevel/2,a-bevel/2],[A[0]-a-9*m,a+9*m],fmt(bevel)+'×45°',true,'4 фаски')
        g.radius(M,r,[M[0]-.72*w,M[1]-r-8*m])
        g.dy([M[0],M[1]-r],[M[0]+w,M[1]+low],M[0]+w+12*m)
        g.dx(plus(M,[-w,low]),plus(M,[w,low]),M[1]+low+11*m)
        g.diameter(F,R,plus(F,[R+10*m,R+15*m]))
        g.dx(plus(F,[-R,0]),plus(F,[flat,q]),F[1]+R+12*m)
        return g
      }
    }
  }
}
