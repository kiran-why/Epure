import {type P,type V,check,fmt,arc,dir,plus,minus,times,corners} from './math.ts'
import {type Task,field as f,photos} from './task.ts'
import {type Shop} from './solid.ts'
import {Plot} from './plot.ts'
import {axisKey} from './views.ts'
import {side,project,strokes} from './project.ts'
import {pointer} from './shaft.ts'

const pi=Math.PI
function roundPlan(x:number,w:number,d:number,r:number,n=20):P[]{
  return [[x+w-r,d-r],[x+r,d-r],[x+r,r-d],[x+w-r,r-d]].flatMap(([u,v],i)=>
    arc([u,v],r,i*pi/2,(i+1)*pi/2,n))
}
// Horizontal sections of a rounded hood shrink continuously into the top
// face. The inside and outside have separate widths, heights and radii.
function hood(s:Shop,x:number,w:number,d:number,r:number,h:number,z=0){
  const points:V[]=roundPlan(x,w,d,r,16).map(([x,y])=>[x,y,z])
  for(let i=0;i<16;i++){
    const [a,b]=dir(pi*i/32,r),inset=r-a
    for(const [u,v] of roundPlan(x+inset,w-2*inset,d-inset,a,16))points.push([u,v,h-r+b])
  }
  for(const u of [x+r,x+w-r])for(const v of [r-d,d-r])points.push([u,v,h])
  return s.hull(points)
}

export const housing:Task={
  id:'housing',variant:'own',no:'20',name:'Корпус с полостью',title:'Корпус',scale:1,material:'Пресспорошок',
  source:[photos.housing,[0,142,1926,2140]],accuracy:'estimate',
  prompt:'Построить три вида корпуса. Совместить наклонную секущую с фронтальной и провести ступень через правое отверстие.',
  assumption:'Размеры восстановлены по образцу без номера варианта. Полость открыта снизу. Проверьте толщину крыши, ширину полости и положение проушин.',
  fields:[
    f('R','Радиус основания',33),f('t','Высота основания',15),f('ear','Толщина лапок',8),
    f('reach','До оси левой лапки',43),f('left','Между левыми осями',61),f('lug','Левая лапка, R',8),
    f('length','До правых осей',78.5),f('right','Между правыми осями',34),f('corner','Правая лапка, R',9),
    f('bore','Диаметр отверстия',8),f('pitch','Между центрами паза',15),f('slot','Паз, радиус',8),
    f('rib','Толщина ребра',5),f('run','Вылет ребра',14),
    f('width','Наружная ширина свода',38.5),f('h','Общая высота',30),f('round','Наружная дуга, R',10),
    f('open','Ширина полости',29),f('depth','Глубина полости',25),f('inside','Внутренняя дуга, R',5)
  ],
  build({R,t,ear,reach:L,left,lug:r,length:X,right,corner:f,bore,pitch,slot:q,rib,run,width:w,h:H,round:c,open,depth,inside:i},s){
    const e=left/2,b=right/2,j=bore/2,a=pitch/2,P=a+q,A=P+run,E=A+w,K=(A+E)/2
    const wall=(w-open)/2,U=A+wall,V=E-wall,innerD=R-wall
    check(r>j&&f>j&&L>R+j&&L>e&&e>r&&e<L*.96&&b>f&&b+f<R&&X>E+j,
      'Проверьте вылеты лапок, радиусы и межосевые расстояния.')
    check(ear<t&&t<H-c&&P<R&&rib<2*q&&rib/2<R-c&&run>0,'Оставьте место между пазом, ребром и сводом.')
    check(c<Math.min(w/2,R)&&wall>0&&i<Math.min(open/2,innerD,depth)&&depth>t&&depth<H,
      'Проверьте полость и радиусы свода. Под крышей должна остаться стенка.')
    const cornerGap=Math.hypot(Math.max(0,c-i-wall),Math.max(0,c-i-wall),Math.max(0,c-i-H+depth))
    check(c>i?cornerGap<c-i:true,'Внутреннее скругление выходит наружу. Уменьшите полость.')
    const x=-Math.sqrt(L*L-e*e),u=-x/L,v=e/L,outline:P[]=[...arc([0,0],R,pi/2,1.5*pi,112),[A+c,-R],[A+c,R]]
    const opening:P[]=[...arc([-a,0],q,pi/2,1.5*pi,64),...arc([a,0],q,-pi/2,pi/2,64)]
    const pieces=[s.prism(outline,t),hood(s,A,w,R,c,H)],cutters=[s.prism(opening,t+1.5,-1),hood(s,U,open,innerD,i,depth,-1)]
    for(const sign of [-1,1]){
      const p:P=[x,e*sign],n:P=[v*sign*r,u*r]
      pieces.push(s.prism([n,plus(p,n),minus(p,n),times(n,-1)],ear),s.cylinder(r,ear,[x,e*sign,0]),
        s.cube([X-K,2*f,ear],[K,b*sign-f,0]),s.cylinder(f,ear,[X,b*sign,0]))
      for(const [x,y] of [p,[X,b*sign]])cutters.push(s.cylinder(j,ear+2,[x,y,-1]))
    }
    // The upper edge of the unhatched rib is tangent to the outer fillet.
    const centre:P=[A+c,H-c],delta:P=[P-centre[0],t-centre[1]],sq=delta[0]**2+delta[1]**2
    const tangent=plus(centre,plus(times(delta,c*c/sq),times([delta[1],-delta[0]],c*Math.sqrt(sq-c*c)/sq)))
    pieces.push(s.tunnel([[P,t],tangent,[tangent[0],t]],-rib/2,rib/2))
    const solid=s.cut(s.union(...pieces),...cutters),body=s.read(solid),profile=project(body,side,.17)
    // Along the inclined cut the slot is reached either on the straight
    // side or on the semicircular end. Its apparent length is not its pitch.
    const stop=q*u<=a*v?q/v:a*u+Math.sqrt(q*q-a*a*v*v)
    const outer=roundPlan(A,w,R,c),inner=roundPlan(U,open,innerD,i)
    const upper:P[]=[...arc([A+c,c-H],c,pi,1.5*pi),...arc([E-c,c-H],c,1.5*pi,2*pi)]
    const lower:P[]=[...arc([V-i,i-depth],i,0,-pi/2),...arc([U+i,i-depth],i,-pi/2,-pi)]
    const section:P[][]=[corners(-L-r,-ear,r-j,ear),
      [[-L+j,0],[-stop,0],[-stop,-t],[-R,-t],[-R,-ear],[-L+j,-ear]],
      [[P,0],[P,-t],[A,-t],...upper,[E,-ear],[X-j,-ear],[X-j,0],[V,0],...lower,[U,0]],
      corners(X+j,-ear,f-j,ear)]
    return {body,
      metrics:[['Ширина корпуса',fmt(2*R)+' мм'],['Боковая стенка',fmt(wall)+' мм'],['Крыша',fmt(H-depth)+' мм'],['После поворота',fmt(L)+' мм']],
      steps:[
        ['План корпуса','Постройте полукруглое основание и овальный паз. Начертите контур свода и штриховой контур полости. Разместите две пары лапок.'],
        ['Ломаная секущая','Соедините левое нижнее отверстие с центром основания. Поверните его на продольную ось. Справа сделайте ступень внутри полости к оси нижней лапки.'],
        ['Разрез А–А','Снимите расстояние до кромки паза вдоль наклонной секущей. Проведите обе дуги свода. Продольное ребро оставьте белым.'],
        ['Вид слева','Перенесите края лапок и контур свода. Проверьте, что полость открыта снизу, а её верхняя кромка находится ниже наружной.']
      ],
      draw(k){
        const g=new Plot(k),m=1/k,Y=H+R+44*m,Z=X+f+Math.max(e+r,R)+49*m,O:P=[0,Y],move=(pt:P)=>plus(pt,O)
        const M=Math.max(e+r,R),top=Y-M,low=Y+M
        axisKey(g,[Z,low+6*m])
        g.path(outline.slice(0,-1).map(move));g.seg(0,Y+R,A+c,Y+R)
        g.path(opening.map(move),'main',true);g.path(outer.map(move),'main',true);g.path(inner.map(move),'hidden',true)
        g.seg(-R-4*m,Y,X+f+4*m,Y,'axis')
        for(const x of [-a,a])g.seg(x,Y-q-3*m,x,Y+q+3*m,'axis')
        const mid=a+Math.sqrt(q*q-rib*rib/4)
        for(const sign of [-1,1]){
          const p:P=[x,Y+sign*e],o:P=[X,Y+sign*b],d:P=[-u,sign*v],n:P=[sign*v,u],tilt=Math.atan2(d[1],d[0])
          for(const side of [-1,1])g.line(plus(p,times(n,r*side)),plus(plus(O,times(d,Math.sqrt(R*R-r*r))),times(n,r*side)))
          g.path(arc(p,r,tilt-pi/2,tilt+pi/2))
          g.circle(p,j)
          for(const z of [d,n])g.line(minus(p,times(z,r+2*m)),plus(p,times(z,r+2*m)),'axis')
          g.circle(o,j);g.axes(o,j)
          g.path(arc(o,f,-pi/2,pi/2))
          for(const s of [-1,1]){
            const y=sign*b+s*f,dy=Math.max(Math.abs(y)-R+c,0)
            g.seg(E-c+Math.sqrt(c*c-dy*dy),Y+y,X,Y+y)
          }
          g.seg(mid,Y+sign*rib/2,A,Y+sign*rib/2)
          g.grip(p,'Левая лапка',(dx,dy)=>({reach:Math.hypot(x+dx,sign*e+dy),left:left+2*sign*dy}))
          g.grip(o,'Правая лапка',(dx,dy)=>({length:X+dx,right:right+2*sign*dy}))
          g.grip([a,Y+sign*q],'Паз',(_,dy)=>({slot:q+sign*dy}))
          g.grip([K,Y+sign*R],'Основание',(_,dy)=>({R:R+sign*dy}))
        }
        g.grip([E,Y],'Свод',dx=>({width:w+dx}))
        g.at(2)
        const n:P=[-u,v],p1=plus(O,times(n,L+r+3*m)),p2=plus(O,times(n,L+r+13*m))
        g.line(p1,p2,'cut');pointer(g,plus(p1,times(n,7*m)),[-v,-u],'А',[-5,5])
        g.path([plus(O,times(n,6*m)),O,[6*m,Y]],'cut')
        g.path([[K-6*m,Y],[K,Y],[K,Y+b],[K+6*m,Y+b]],'cut')
        g.seg(X+f+15*m,Y+b,X+f+25*m,Y+b,'cut')
        pointer(g,[X+f+22*m,Y+b],[0,-1],'А',[5,6])
        g.line(O,[x,Y+e],'guide')
        g.line(O,[-L-r,Y],'guide')
        for(const distance of [L,L-r,L+r,stop]){
          g.path(arc(O,distance,Math.atan2(v,-u),pi),'guide')
          g.seg(-distance,Y,-distance,0,'guide')
        }
        for(const x of [P,A,U,V,E,X])g.seg(x,Y,x,0,'guide')
        g.at(3)
        for(const loop of section)g.path(loop,'main',true)
        g.hatch(section,true,3.3)
        g.seg(P,-t,tangent[0],-tangent[1])
        for(const [l,r,h] of [[-L-j,-L+j,ear],[-stop,P,t],[X-j,X+j,ear]]){
          g.seg(l,0,r,0);g.seg(l,-h,r,-h)
        }
        for(const x of [-L,X])g.seg(x,4*m,x,-ear-4*m,'axis')
        g.text([Math.min((X-L)/2,A-35*m),-H-12*m],'А–А',6.3)
        g.grip([K,-H],'Крыша',(_,dy)=>({h:H-dy}))
        g.grip([K,-depth],'Полость',(_,dy)=>({depth:depth-dy}))
        g.grip([P,-t],'Основание',(_,dy)=>({t:t-dy}))
        g.at(4)
        strokes(g,profile,[Z,0])
        g.seg(Z,-H-4*m,Z,4*m,'axis')
        for(const z of [0,ear,t,depth,H])g.seg(X+f,-z,Z-M,-z,'guide')
        for(const y of [e,b,R,0])g.path([[X+f+6*m,Y+y],[Z+y,Y+y],[Z+y,0]],'guide')
        g.seg(Z,Y,Z+M,Y+M,'aux')
        g.dy([-L-r,0],[-L-r,-ear],-L-r-11*m)
        g.dy([-R,-t],[-L-r,0],-L-r-21*m)
        g.dx([P,0],[A,-t],10*m,undefined,'preferBefore')
        g.dx([U,0],[V,0],10*m)
        g.dx([A,-t],[E,-ear],20*m)
        g.radius([A+c,c-H],c,[A-8*m,-H-10*m])
        g.radius([V-i,i-depth],i,[E+7*m,-H-10*m])
        g.dy([Z+M,0],[Z+R-c,-H],Z+M+21*m)
        g.dy([Z+M,0],[Z+innerD-i,-depth],Z+M+11*m)
        g.dx([0,Y],[X,Y-b],top-19*m)
        g.dx([-a,Y-q],[a,Y-q],top-10*m,undefined,'after')
        g.dy([x,Y-e],[x,Y+e],x-r-28*m)
        g.dy([X,Y-b],[X,Y+b],X+f+10*m)
        g.aligned([x,Y+e],O,R+10*m)
        g.dy([A,Y-rib/2],[A,Y+rib/2],P+run*.6,undefined,'before')
        g.radius(O,R,[-R*.56,top-8*m])
        g.radius([-a,Y],q,[-R-6*m,Y+9*m])
        g.radius([x,Y-e],r,[x-r-6*m,top-8*m])
        g.radius([X,Y-b],f,[X+f+4*m,top-8*m])
        g.diameter([x,Y-e],j,[x-r-6*m,Y-e+9*m],4)
        return g
      }
    }
  }
}
