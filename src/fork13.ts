
import {type Task,field as f,photos,pick} from './task.ts'
import {type P,check,fmt,arc,dir,deg,plus,minus,mix,times,norm,RAD,corners} from './math.ts'
import {Plot} from './plot.ts'
import {project,side,plan,strokes} from './project.ts'
import {axisKey} from './views.ts'
import {pointer} from './shaft.ts'

const pi=Math.PI
export const fork13:Task={
  id:'13-d3',variant:'13',no:'3',name:'Вилка с двумя щеками',title:'Вилка',material:'Сталь 20 ГОСТ 1050-88',scale:1,
  source:[photos.fork13,[118,174,822,651],-90],example:[photos.fork13b,[35,269,842,690],-90],accuracy:'estimate',
  prompt:'По плану вилки выполнить сложный разрез А–А с поворотом левой секущей и ступенью до нижнего отверстия. Построить вид слева.',
  assumption:'В длине на фото есть расхождение. При угле 30° и 62 мм между осями габарит равен 119,69 мм. Можно задать габарит 125 мм и пересчитать межосевое расстояние.',
  fields:[
    pick('control','Задать длину',['Между осями','Общий габарит']),f('length','Между осями',62),f('overall','Общий габарит',125),
    f('angle','Угол плеча',30,5,70,'°'),f('r','Радиус проушины',12),f('eye','Левое отверстие, Ø',12),
    f('body','Диаметр ступицы',46),f('bore','Центральное отверстие, Ø',34),
    f('l','Вылет вилки',54),f('corner','Углы вилки, R',12),f('x','До правых осей',42),f('spacing','Между правыми осями',23),
    f('hole','Крайние отверстия, Ø',12),f('h','Толщина вилки',23),f('t','Толщина плеча',9),
    f('gap','Зазор между щеками',8),f('start','Начало прорези',23),f('rib','Толщина ребра',6),f('run','Длина ребра',14)
  ],
  schema(v){return this.fields.filter(field=>field.id!==(v.control?'length':'overall'))},
  build({control,length,overall,angle,r,eye,body:D,bore,l,corner:c,x,spacing,hole,h,t,gap,start,rib,run},s){
    const a=angle*RAD,L=control?(overall-l-r)/Math.cos(a):length
    const q=eye/2,R=D/2,b=bore/2,d=hole/2,f=spacing/2,H=h/2,u=t/2,p=gap/2
    check(H>Math.max(u,p)&&q<r&&b<R&&r<R&&c<=R&&c<l-R,'Проверьте радиусы, толщины щёк и проушины.')
    check(L>r+R+run&&rib/2<Math.min(r,R-b)&&R-r<L*Math.cos(a),'Между проушиной и ступицей должно оставаться место для ребра.')
    check(start>=R&&start<x-d&&x+d<l&&d<f&&f+d<R&&Math.hypot(Math.max(x-l+c,0),Math.max(f-R+c,0))+d<c,
      'Прорезь должна начинаться за ступицей. Оставьте металл вокруг отверстий в обеих щеках.')
    const A=dir(pi+a,L),E:P=[0,0],plate:P[]=[[0,-R],...arc([l-c,c-R],c,-pi/2,0,36),...arc([l-c,R-c],c,0,pi/2,36),[0,R]]
    const main=s.union(s.cylinder(R,h,[0,0,-H]),s.prism(plate,h,-H))
    // Common external tangents, with straight flanks between two unequal circles.
    const delta=Math.acos((R-r)/L),n1=dir(pi+a-delta),n2=dir(pi+a+delta)
    const web=s.prism([times(n1,R),plus(A,times(n1,r)),plus(A,times(n2,r)),times(n2,R)],t,-u)
    const root=Math.sqrt(R*R-rib*rib/4)
    const ribSolid=s.tunnel([[-R-run,-u],[-R,-H],[-root,-H],[-root,H],[-R,H],[-R-run,u]],-rib/2,rib/2)
    const join=s.union(main,s.cylinder(r,t,[...A,-u]),web,s.rot(ribSolid,[0,0,angle]))
    const drill=(p:P,r:number)=>s.cylinder(r,h+2,[...p,-H-1])
    const solid=s.cut(join,drill(E,b),drill(A,q),drill([x,-f],d),drill([x,f],d),
      s.cube([l-start+1,D+2,gap],[start,-R-1,-p]))
    const body=s.read(solid),view=project(body,plan,.14),profile=project(body,side,.14)
    const xmin=A[0]-r,ymin=Math.min(A[1]-r,-R),ymax=R
    const shift=(newL:number,newAngle:number):Record<string,number>=>control?{overall:newL*Math.cos(newAngle*RAD)+r+l}:{length:newL}
    return {body,metrics:[['Габариты',[l-xmin,ymax-ymin,h].map(n=>fmt(n)).join(' × ')],['Между осями',fmt(L)+' мм'],
      ['После поворота',fmt(L+r+l)+' мм'],['Толщина щеки',fmt(H-p)+' мм']],
      steps:[
        ['Вид сверху','Проведите продольную ось и наклонный луч. Отложите на нём центр проушины. Начертите окружности, соедините их наружными касательными. Разметьте отверстия в щеках.'],
        ['Секущая А–А','Первый участок проходит через центры проушины и ступицы. Справа от ступицы сместите след поперёк вилки до оси нижней пары отверстий.'],
        ['Поворот и разрез','Засеките циркулем расстояние между осями. Поверните наклонный след вокруг ступицы до горизонтали. На разрезе покажите прорезь между щеками и сквозные отверстия. Продольные рёбра оставьте без штриховки.'],
        ['Вид слева','Перенесите глубины с плана, высоты возьмите с разреза. Закрытые кромки сверлений проведите штрихами. Габарит длины снимайте с плана до поворота.']
      ],
      draw(k){
        const g=new Plot(k),m=1/k,Y=H-ymin+38*m,Z=l-ymin+61*m,O:P=[0,Y],U=plus(O,A)
        const dirA=dir(pi+a),normal=dir(pi/2+a),p1:P=[x,Y-f],p2:P=[x,Y+f]
        axisKey(g,[Z+(ymin+ymax)/2,Y+R+18*m])
        strokes(g,view,O)
        g.seg(-R-5*m,Y,l+4*m,Y,'axis');g.seg(0,Y-R-4*m,0,Y+R+4*m,'axis')
        g.line(plus(U,times(dirA,r+4*m)),O,'axis')
        g.line(plus(U,times(normal,r+3*m)),minus(U,times(normal,r+3*m)),'axis')
        g.axes(p1,d);g.axes(p2,d)
        g.grip(U,'Проушина',(dx,dy)=>{
          const B=plus(A,[dx,dy]),angle=deg(Math.atan2(-B[1],-B[0]))
          return {...shift(Math.hypot(...B),angle),angle}
        })
        g.grip([0,Y-R],'Ступица',(_,dy)=>({body:D-2*dy}))
        g.grip([b,Y],'Центральное отверстие',dx=>({bore:bore+2*dx}))
        g.grip([U[0]-q,U[1]],'Левое отверстие',dx=>({eye:eye-2*dx}))
        for(const sgn of [-1,1]){
          g.grip([x,Y+sgn*f],'Правая ось',(dx,dy)=>({x:x+dx,spacing:spacing+2*dy*sgn}))
          g.grip([x+d,Y+sgn*f],'Сверление',dx=>({hole:hole+2*dx}))
        }
        g.at(2)
        const cutStart=plus(U,times(dirA,r+3*m)),cutEnd=plus(cutStart,times(dirA,10*m))
        g.line(cutStart,cutEnd,'cut')
        pointer(g,plus(cutStart,times(dirA,7*m)),times(normal,-1),'А',[2,4])
        const step=(start+x-d)/2
        g.path([plus(O,times(dirA,7*m)),O,[7*m,Y]],'cut')
        g.path([[step-6*m,Y],[step,Y],[step,Y+f],[x-d-m,Y+f]],'cut')
        g.seg(l+2*m,Y+f,l+12*m,Y+f,'cut')
        pointer(g,[l+9*m,Y+f],[0,-1],'А',[5,6])
        g.path(arc(O,L,pi+a,pi),'guide');g.seg(-L,Y,-L,0,'guide')
        for(const v of [-R,-b,0,b,R,start,x,l])g.seg(v,Y,v,0,'guide')
        g.at(3)
        const pieces:P[][]=[
          corners(-L-r,-u,r-q,t),
          [[-L+q,-u],[-R,-u],[-R,-H],[-b,-H],[-b,H],[-R,H],[-R,u],[-L+q,u]],
          [[b,-H],[x-d,-H],[x-d,-p],[start,-p],[start,p],[x-d,p],[x-d,H],[b,H]],
          corners(x+d,-H,l-x-d,H-p),corners(x+d,p,l-x-d,H-p)
        ]
        for(const pts of pieces)g.path(pts,'main',true)
        g.hatch(pieces)
        for(const sgn of [-1,1]){
          g.seg(-R-run,u*sgn,-R,H*sgn)
          // Far edges remain visible across through bores.
          g.seg(-L-q,u*sgn,-L+q,u*sgn);g.seg(-b,H*sgn,b,H*sgn)
          g.seg(x-d,H*sgn,x+d,H*sgn);g.seg(x-d,p*sgn,x+d,p*sgn)
          g.grip([start,p*sgn],'Прорезь',(dx,dy)=>({start:start+dx,gap:gap+2*dy*sgn}))
        }
        g.grip([-R-run,-u],'Ребро',(dx,dy)=>({run:run-dx,t:t-2*dy}))
        g.grip([l,H],'Габариты',(dx,dy)=>({l:l+dx,h:h+2*dy}))
        g.seg(-L-r-3*m,0,l+3*m,0,'axis')
        for(const [ab,ht] of [[-L,u],[0,H],[x,H]])g.seg(ab,-ht-3*m,ab,ht+3*m,'axis')
        g.text([(-L-r-R)/2,-H-28*m],'А–А',6.4)
        g.at(4)
        strokes(g,profile,[Z,0]);g.seg(Z+ymin-3*m,0,Z+ymax+3*m,0,'axis')
        for(const v of [A[1],0,-f,f])g.seg(Z+v,-H-3*m,Z+v,H+3*m,'axis')
        for(const y of [ymin,-R,-f,0,f,R])g.path([[l,Y+y],[Z+y,Y+y],[Z+y,0]],'guide')
        g.seg(Z+ymin,Y+ymin,Z+ymax,Y+ymax,'aux')
        g.dx([Z+ymin,-u],[Z+ymax,-H],-H-13*m)
        g.dy([-L-r,-u],[-L-r,u],-L-r-12*m)
        g.dx([-R,-H],[R,-H],-H-24*m,'Ø'+fmt(D))
        g.dx([-b,-H],[b,-H],-H-13*m,'Ø'+fmt(bore))
        g.dx([-R-run,-u],[-R,-H],-H-12*m)
        g.dy([l,-p],[l,p],l+12*m)
        g.dy([l,-H],[l,H],l+23*m)
        g.dx([start,p],[l,H],H+11*m)
        g.dx([0,Y+R],[x,Y+f],Y+R+11*m)
        g.dx([0,Y+R],[l,Y+R-c],Y+R+21*m)
        g.dx([xmin,U[1]],[l,Y+R-c],Y+R+31*m)
        g.dy(p1,p2,l+20*m);g.dy([l-c,Y-R],[l-c,Y+R],l+31*m)
        g.diameter(p1,d,[l+7*m,Y-R-9*m],4)
        g.radius([l-c,Y+R-c],c,[l+7*m,Y+R+17*m])
        g.diameter(U,q,[xmin-27*m,U[1]+r+5*m])
        g.radius(U,r,[xmin-9*m,U[1]-r-6*m])
        const ribPt=minus(plus(O,times(dirA,R+run*.65)),times(normal,rib/2))
        g.leader(ribPt,[-R-2*m,Y+ymin-3*m],fmt(rib))
        const radius=L+r+11*m
        g.seg(-radius-2*m,Y,-R,Y,'thin')
        const arcPoints=arc(O,radius,pi,pi+a)
        g.path(arcPoints,'dim');g.arrow(arcPoints[0],arcPoints[1]);g.arrow(arcPoints.at(-1)!,arcPoints.at(-2)!)
        g.text(plus(O,dir(pi+a/2,radius+7*m)),fmt(angle)+'°',4.7,'dim')
        const dimension=times(normal,-(R+13*m)),first=plus(U,dimension),last=plus(O,dimension)
        g.line(U,first,'dim');g.line(O,last,'dim')
        g.line(first,last,'dim');g.arrow(first,last);g.arrow(last,first)
        g.text(plus(mix(first,last),[0,-5*m]),fmt(L),4.7,'dim')
        return g
      }
    }
  }
}
