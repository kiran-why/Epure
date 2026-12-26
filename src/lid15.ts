import {type P,arc,plus,check,fmt} from './math.ts'
import {type Task,field as f,photos} from './task.ts'
import {Plot} from './plot.ts'
import {axisKey} from './views.ts'
import {front,side,plan,project,strokes} from './project.ts'
import {halfSection} from './base.ts'

export const lid15:Task={
  id:'15-d2',variant:'15',no:'2',name:'Крышка с аркой',title:'Крышка',material:'Пресспорошок',scale:1,
  source:[photos.metal15,[56,558,796,670]],accuracy:'estimate',
  prompt:'Построить три вида крышки. На главном виде и виде слева совместить половину вида с половиной соответствующего разреза. Нанести размеры.',
  assumption:'Размеры оценены по образцу. Квадратное окно доходит до арки. По углам четыре сквозных отверстия, у окна два глухих с плоским дном.',
  fields:[
    f('l','Длина',80),f('d','Глубина',40),f('h','Высота',32),f('arch','Радиус арки',25),
    f('square','Сторона окна',30),f('pad','Высота лапок',14),f('u','Длина выемки',11),f('v','Ширина выемки',11),
    f('round','Скругление выемки',7),f('span','Между лапками вдоль',70),f('pair','Между лапками поперёк',30),
    f('hole','Сквозные отверстия, Ø',6),f('spacing','Между глухими отверстиями',47),
    f('blind','Глухие отверстия, Ø',6),f('depth','Глубина сверления',7)
  ],
  build({l,d,h,arch:R,square,pad,u,v,round:r,span,pair,hole,spacing,blind,depth},s){
    const L=l/2,D=d/2,a=square/2,p=span/2,q=pair/2,j=hole/2,b=spacing/2,t=blind/2
    const x=L-u,y=D-v,rx=x+r,ry=y+r
    check(a<Math.min(R,D)&&R<h&&R<x&&pad<h&&v<D&&r<=Math.min(u,v),'Проверьте радиус арки, окно и высоту лапок.')
    check(p+j<L&&q+j<D&&p-j>x&&q-j>y&&Math.hypot(Math.max(rx-p,0),Math.max(ry-q,0))+j<r,
      'Сквозные отверстия должны целиком лежать на лапках.')
    check(b-t>a&&b+t<L&&t<y&&depth<h&&Math.hypot(b-t,h-depth)>R,
      'Глухие отверстия не должны выходить в окно или в арку.')
    const quadrant:P[]=[[L+1,D+1],[x,D+1],...arc([rx,ry],r,Math.PI,1.5*Math.PI,32),[L+1,y]]
    const cutters=[s.tunnel([...arc([0,0],R,0,Math.PI,128),[-R,-1],[R,-1]],-D-1,D+1),
      s.cube([square,square,h+2],[-a,-a,-1])]
    for(const i of [-1,1]){
      cutters.push(s.cylinder(t,depth+1,[i*b,0,h-depth]))
      for(const k of [-1,1])cutters.push(s.prism(quadrant.map(([x,y]):P=>[x*i,y*k]),h-pad+1,pad),
        s.cylinder(j,pad+2,[i*p,k*q,-1]))
    }
    const solid=s.cut(s.cube([l,d,h],[-L,-D,0]),...cutters),body=s.read(solid)
    const F=halfSection(s,solid,body,front),S=halfSection(s,solid,body,side),T=project(body,plan,.14)
    return {body,
      metrics:[['Габариты',[l,d,h].map(x=>fmt(x)).join(' × ')+' мм'],['Над аркой',fmt(h-R)+' мм'],['Глубина сверления',fmt(depth)+' мм']],
      steps:[
        ['Вид сверху','Начертите габаритный прямоугольник и квадрат в центре. Разметьте лапки и проведите сопряжения. Нанесите четыре отверстия по углам и два по продольной оси.'],
        ['Главный вид','Из середины нижней кромки проведите полуокружность. Справа от оси откройте квадратное окно до арки. Глухое отверстие закончите на заданной глубине.'],
        ['Вид слева','Перенесите ширину крышки, лапок и окна с плана. В профильной плоскости через центр материал останется только над сводом у края окна.'],
        ['Проверка отверстий','Поставьте размеры отдельно для двух глухих и четырёх сквозных отверстий. Штрихуйте только материал в плоскости разреза.']
      ],
      draw(k){
        const g=new Plot(k),m=1/k,X=L+D+63*m,Y=D+48*m
        axisKey(g,[X,Y+D+12*m]);strokes(g,T,[0,Y])
        g.seg(-L-3*m,Y,L+3*m,Y,'axis')
        g.seg(0,Y-D-4*m,0,Y+D+4*m,'axis')
        for(const i of [-1,1]){
          g.seg(i*b,Y-t-3*m,i*b,Y+t+3*m,'axis')
          g.grip([i*b,Y],'Ось сверления',dx=>({spacing:spacing+2*i*dx}))
          g.grip([i*b,Y-t],'Глухие отверстия, Ø',(_,dy)=>({blind:blind-2*dy}))
          for(const sign of [-1,1]){
            const at:P=[p*i,Y+q*sign]
            g.axes(at,j)
            g.grip(at,'Лапка',(dx,dy)=>({span:span+2*i*dx,pair:pair+2*sign*dy}))
            g.grip([x*i,Y+D*sign],'Выемка',dx=>({u:u-i*dx}))
            g.grip([L*i,Y+sign*y],'Выемка',(_,dy)=>({v:v-sign*dy}))
          }
        }
        g.grip([L,Y+D],'Габариты',(dx,dy)=>({l:l+2*dx,d:d+2*dy}))
        g.grip([a,Y-a],'Окно',dx=>({square:square+2*dx}))
        for(const [i,view] of [F,S].entries()){
          const x=i?X:0
          g.at(i+2);strokes(g,view.lines,[x,0])
          g.seg(x,-h-4*m,x,4*m,'axis')
          g.at(4)
          g.hatch(view.loops.map(loop=>loop.map(pt=>plus(pt,[x,0]))),true,3.2)
        }
        g.at(2)
        g.seg(b,-h-3*m,b,-h+depth+3*m,'axis')
        for(const x of [-L,-a,0,a,b,L])g.seg(x,4*m,x,Y-D-4*m,'guide')
        g.grip([0,-R],'Арка',(_,dy)=>({arch:R-dy}))
        g.grip([L,-pad],'Лапка',(_,dy)=>({pad:pad-dy}))
        g.grip([b,-h+depth],'Дно',(_,dy)=>({depth:depth+dy}))
        g.grip([x,-h],'Высота',(_,dy)=>({h:h-dy}))
        g.at(3)
        for(const z of [0,pad,h,R])g.seg(L,-z,X-D,-z,'guide')
        for(const v of [0,y,a,D])g.path([[L,Y+v],[X+v,Y+v],[X+v,0]],'guide')
        g.seg(X,Y,X+D,Y+D,'aux')
        g.at(4)
        g.dy([-L,0],[-L,-pad],-L-11*m)
        g.dy([L,0],[L,-h],L+21*m)
        g.dy([b+t,-h+depth],[L,-h],L+11*m,undefined,'before')
        g.radius([0,0],R,[-16*m,11*m],true)
        g.dx([-L,Y-D],[-x,Y-D],Y-D-11*m,undefined,'preferBefore')
        g.dy([-L,Y-D],[-L,Y-y],-L-12*m)
        g.dx([-a,Y-a],[a,Y-a],Y-D-11*m,'□'+fmt(square))
        g.dx([-b,Y],[b,Y],Y+D+11*m)
        g.dx([-p,Y+q],[p,Y+q],Y+D+21*m)
        g.dx([-L,Y+D],[L,Y+D],Y+D+31*m)
        g.dy([p,Y-q],[p,Y+q],L+12*m)
        g.dy([L,Y-D],[L,Y+D],L+22*m)
        g.radius([-rx,Y-ry],r,[-L-19*m,Y-D-6*m],true)
        g.diameter([b,Y],t,[x+3*m,Y-D-13*m],2)
        g.diameter([-p,Y+q],j,[-L-14*m,Y+D+10*m],4)
        return g
      }
    }
  }
}
