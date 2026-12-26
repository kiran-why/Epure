import {axisKey} from './views.ts'
import {type Task,field as f,photos} from './task.ts'
import {type P,fmt,check,arc,plus,minus,times,norm,dist,polar,corners,sq,clip} from './math.ts'
import {Plot} from './plot.ts'
import {side,project,strokes} from './project.ts'
import {pointer} from './shaft.ts'

const pi=Math.PI
const oval=(a:number,b:number,r:number):P[]=>[...arc([b,0],r,-pi/2,pi/2,80),...arc([a,0],r,pi/2,1.5*pi,80)]
export const bracket:Task={
  id:'09-d3',variant:'09',no:'3',name:'Ломано-ступенчатый разрез',short:'Разрез А–А',title:'Основание',material:'Металл',
  source:[photos.bracket,[210,50,1590,1900]],scale:1,accuracy:'estimate',
  prompt:'Построить три вида основания. На главном виде выполнить предложенный сложный фронтальный ломано-ступенчатый разрез А–А и нанести размеры.',
  assumption:'Числа оценены по фото. Угловые дуги справа и отверстия имеют общие центры. При расстоянии между правыми осями 24 мм радиус R10 даёт ширину прямой части 44 мм. Для ширины 46 мм потребуется R11.',
  fields:[f('l','Между парами осей',92),f('e','Левые оси от середины',22),f('b','Правые оси от середины',12),
    f('r','Радиус проушины',12),f('large','Левые отверстия, Ø',15),f('small','Правые отверстия, Ø',10),
    f('t','Толщина основания',12),f('h','Высота бобышки',20),f('a','Начало паза от оси',23),f('c','Между центрами паза',28),
    f('outer','Бобышка, радиус',14),f('inner','Паз, радиус',8.5),f('rib','Толщина ребра',6),f('run','Вылет ребра',10)],
  build({l,e,b,r,large,small,t,h,a,c,outer:R,inner:q,rib,run},s){
    const j=large/2,u=small/2,f=e-b,A=a,B=a+c,E=B+R+run,H=t+h
    const len=Math.hypot(a,e),L=a-len,F=L-r,X=l+f
    check(e>b&&f>u&&b>u&&r>j&&l>Math.sqrt(3)*r,'Проверьте расстояния между осями и диаметры отверстий в проушинах.')
    check(R<e&&q<R&&R+j<len&&A-R>-r&&rib/2<R&&E<l-u,'Бобышка, продолговатый паз или ребро выходят за контур либо пересекаются с отверстиями.')
    check(a/len>=.5,'Чтобы наклонная секущая вышла на дугу проушины, увеличьте расстояние до паза.')
    // Tangential transition between the left lug and the straight side of the plate.
    const half:P[]=[...arc([0,e],r,pi,pi/6,64),...arc([Math.sqrt(3)*r,e+r],r,7*pi/6,1.5*pi,25),...arc([l,b],f,pi/2,0,32)]
    const profile:P[]=[...half,...half.toReversed().map(([x,y]):P=>[x,-y])]
    const boss=oval(A,B,R),slot=oval(A,B,q)
    const start=B+Math.sqrt(R*R-rib*rib/4)
    const web=s.tunnel([[start,t],[E,t],[B+R,H],[start,H]],-rib/2,rib/2)
    const plate=s.prism(profile,t),pad=s.prism(boss,h,t),blank=s.union(plate,pad,web)
    const holes=[-1,1].flatMap(y=>[s.cylinder(j,t+2,[0,y*e,-1]),s.cylinder(u,t+2,[l,y*b,-1])])
    const solid=s.cut(blank,s.prism(slot,H+2,-1),...holes),body=s.read(solid)
    const S=project(body,side,.13)
    const stepX=(E+l-u)/2
    return {body,reference:true,metrics:[['Длина',fmt(X+r)+' мм'],['Ширина',fmt(2*(e+r))+' мм'],['Высота',fmt(H)+' мм'],
      ['Ширина прямой части',fmt(2*e)+' мм'],['Скругление справа','R'+fmt(f)],
      ['Поворот',fmt(Math.atan2(e,a)*180/pi)+'°'],['После поворота',fmt(len)+' мм'],['Смещение влево',fmt(len-a)+' мм']],
      steps:[
        ['Вид сверху','Проведите оси монтажных отверстий, овального паза и бобышки. Дуги проушин плавно сопрягаются с боковыми сторонами.'],
        ['Секущие плоскости','Первый участок идёт от левой нижней проушины к центру паза. Средний проходит по продольной оси, последний — по оси правого нижнего отверстия.'],
        ['Совмещение А–А','Из левого центра паза проведите дугу через центр нижнего левого отверстия до продольной оси слева. Поднимите проекцию оттуда. На разрезе ось сместится влево на '+fmt(len-a)+' мм. Ступень не обводите.'],
        ['Профиль и размеры','На виде слева покажите отверстия штриховыми линиями. Ребро жёсткости в продольном разрезе не штрихуйте. Размеры расположения отверстий задайте на плане.']
      ],
      draw(k){
        const g=new Plot(k),m=1/k,Y=e+r+50*m,O:P=[0,Y],Z=X+e+r+44*m
        const move=(p:P)=>plus(p,O)
        axisKey(g,[Z,Y+e+r+13*m])
        g.grip([X,-t],'Толщина',(_,dy)=>({t:t-dy}))
        g.grip([B+R,-H],'Бобышка',(dx,dy)=>({outer:R+dx,h:h-dy}))
        g.grip([E,-t],'Ребро',(dx,dy)=>({run:run+dx,t:t-dy}))
        g.grip([E,Y+rib/2],'Ребро',(dx,dy)=>({run:run+dx,rib:rib+2*dy}))
        g.grip([A,Y],'Начало паза',dx=>({a:a+dx}))
        g.grip([B,Y],'Конец паза',dx=>({c:c+dx}))
        for(const sign of [-1,1]){
          g.grip([B,Y+sign*q],'Паз',(_,dy)=>({inner:q+sign*dy}))
          g.grip([B,Y+sign*R],'Бобышка',(_,dy)=>({outer:R+sign*dy}))
          g.grip([0,Y+sign*e],'Левая ось',(_,dy)=>({e:e+sign*dy}))
          g.grip([l,Y+sign*b],'Правая ось',(dx,dy)=>({l:l+dx,b:b+sign*dy}))
          g.grip([-r,Y+sign*e],'Проушина',dx=>({r:r-dx}))
          g.grip([j,Y+sign*e],'Левое отверстие',dx=>({large:large+2*dx}))
          g.grip([l+u,Y+sign*b],'Правое отверстие',dx=>({small:small+2*dx}))
        }
        g.path(profile.map(move),'main',true)
        g.path(slot.map(move),'main',true)
        g.path(boss.map(move),'main',true)
        g.path([[start,Y-rib/2],[E,Y-rib/2],[E,Y+rib/2],[start,Y+rib/2]])
        for(const sign of [-1,1]){
          const p:P=[0,Y+sign*e],v:P=[l,Y+sign*b]
          g.circle(p,j);g.circle(v,u);g.axes(v,u)
          for(const v of [[a,-sign*e],[sign*e,a]] as P[]){
            const slope=norm(v),a1=times(slope,j+3*m)
            g.line(minus(p,a1),plus(p,a1),'axis')
          }
        }
        g.seg(-r-3*m,Y,E+3*m,Y,'axis')
        for(const x of [A,B])g.seg(x,Y-R-4*m,x,Y+R+4*m,'axis')
        g.at(2)
        const direction=norm([-a,e]),J:P=[a,Y]
        const d1=plus(J,times(direction,len+r+3*m)),d2=plus(d1,times(direction,10*m))
        g.line(d1,d2,'cut')
        pointer(g,plus(d2,times(direction,-3*m)),norm([-e,-a]),'А',[-6,3])
        g.path([plus(J,times(direction,8*m)),J,plus(J,[8*m,0])],'cut')
        g.path([[E,Y],[stepX,Y],[stepX,Y+b],[l-u-1*m,Y+b]],'cut')
        g.seg(X+16*m,Y+b,X+26*m,Y+b,'cut');pointer(g,[X+23*m,Y+b],[0,-1],'А',[5,6])
        g.at(2,'guide')
        g.line(J,move([0,e]),'guide')
        g.line(J,[F,Y],'guide')
        for(const radius of [len-r,len-j,len,len+j,len+r]){
          g.path(arc(J,radius,pi-Math.atan2(e,a),pi),'guide')
          g.seg(A-radius,Y,A-radius,0,'guide')
        }
        for(const x of [A-q,A+0,B,B+q,E,l,X])g.seg(x,Y-b,x,0,'guide')
        g.at(3)
        const wall1:P[]=[[L+j,0],[A-q,0],[A-q,-H],[A-R,-H],[A-R,-t],[L+j,-t]]
        const wall2:P[]=[[B+q,0],[l-u,0],[l-u,-t],[B+R,-t],[B+R,-H],[B+q,-H]]
        const pieces=[corners(F,-t,r-j,t),wall1,wall2,corners(l+u,-t,X-l-u,t)]
        for(const p of pieces)g.path(p,'main',true)
        g.hatch(pieces)
        // The rib is cut lengthwise. It remains unhatched. The far inner lip is visible beyond the slot.
        g.seg(B+R,-H,E,-t)
        for(const [x1,x2,height] of [[L-j,L+j,t],[A-q,B+q,H],[l-u,l+u,t]]){
          g.seg(x1,-height,x2,-height);g.seg(x1,0,x2,0)
        }
        for(const x of [A,B])g.seg(x,-H-3*m,x,3*m,'axis')
        for(const x of [L,l])g.seg(x,-t-3*m,x,4*m,'axis')
        g.text([Math.min((F+X)/2,B+R-15*m),-H-11*m],'А–А',6.6,'text')
        g.at(4)
        strokes(g,S,[Z,0])
        g.seg(Z,-H-4*m,Z,4*m,'axis')
        for(const y of [-e,-b,b,e])g.seg(Z+y,-t-3*m,Z+y,3*m,'axis')
        for(const y of [e+r,e,R,b,-R,-e])g.path([[X+16*m,Y+y],[Z+y,Y+y],[Z+y,0]],'guide')
        for(const z of [0,-t,-H])g.seg(X,z,Z-e-r,z,'guide')
        g.seg(Z-e-r,Y-e-r,Z+e+r,Y+e+r,'aux')
        g.dy([Z+e+r,0],[Z+e+r,-t],Z+e+r+12*m)
        g.dx([Z-e-r,0],[Z+e+r,0],13*m,fmt(2*(e+r))+'*')
        g.dy([X,0],[B+R,-H],X+12*m)
        g.dx([B+R,-H],[E,-t],-H-12*m)
        g.dx([0,Y-e],[A,Y-R],Y-e-r-11*m)
        g.dx([A,Y-R],[B,Y-R],Y-e-r-11*m)
        g.dx([0,Y+e],[l,Y+b],Y+e+r+24*m)
        g.dy([0,Y-e],[0,Y+e],-r-42*m)
        g.dy([l,Y-b],[l,Y+b],X+11*m)
        const tight=run<5*m,dimX=run>=7*m?E-Math.min(run*.5,Math.max(1.4*m,run-6*m)):E+2.5*m
        g.dy([E,Y-rib/2],[E,Y+rib/2],dimX,undefined,tight?{before:Y-e-r-12*m}:'before')
        g.diameter([0,Y-e],j,[-r-17*m,Y-e+12*m],2)
        g.diameter([l,Y-b],u,[X+7*m,Y-e-r-8*m],2)
        g.radius([B,Y],q,[B+(tight?1.8:6)*m,Y-R-11*m])
        g.radius([B,Y],R,[B+Math.min(.52*R,9*m),Y+e+r+10*m])
        g.radius([0,Y-e],r,[-r-6*m,Y-e-r-6*m])
        g.radius([Math.sqrt(3)*r,Y+e+r],r,[Math.sqrt(3)*r+(tight?3:7)*m,Y+e+r+(tight?4:10)*m],true)
        g.radius([l,Y+b],f,[X+3*m,Y+e+r+10*m])
        return g
      }
    }
  }
}

