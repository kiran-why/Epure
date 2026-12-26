import {axisKey} from './views.ts'
import {type P,check,fmt,corners,arc,plus,minus,times,clip} from './math.ts'
import {type Task,field as f,photos} from './task.ts'
import {Plot} from './plot.ts'

export function pointer(g:Plot,a:P,n:P,letter='А',off:P=[-6,0]){
  const start=minus(a,times(n,10/g.k))
  g.line(start,a,'thin');g.arrow(a,start,'main',4.7)
  g.text(plus(start,times(off,1/g.k)),letter,6,'text','middle',0,start)
}
export const shaft:Task={
  id:'09-d1',variant:'09',no:'1',name:'Сечения валика',title:'Валик',scale:1,material:'Металл',
  source:[photos.metal,[218,13,1688,844]],accuracy:'estimate',
  prompt:'Выполнить главный вид, наложенное сечение, вынесенное на продолжении следа плоскости и вынесенное на свободном поле. Нанести размеры.',
  assumption:'В раздатке есть масштаб 1:1, чисел нет. Начальные размеры взяты с рукописного листа. Среднюю ступень 61 мм и шейку 20 мм приняли при общей длине 112 мм. Сверьте их с оригиналом.',
  fields:[f('l','Хвостовик, длина',31),f('w','Хвостовик, ширина',16),f('h','Хвостовик, высота',14),
    f('m','Тело, длина',61),f('d','Тело, диаметр',40),f('n','Паз, ширина',13),f('cut','Паз, глубина',9),
    f('start','Паз от левого уступа',26),f('b','Шейка, длина',20),f('j','Шейка, диаметр',25),
    f('hole','Диаметр отверстия',7),f('end','Ось от торца',10)],
  build({l,w,h,m,d,n,cut,start,b,j,hole,end},s){
    const R=d/2,r=j/2,q=hole/2,H=h/2,W=w/2,B=l+m,L=B+b,P=l+start,Q=P+n,C=L-end,N=(P+Q)/2
    check(Math.hypot(w,h)<d&&j<d,'Прямоугольник хвостовика и шейка должны помещаться в диаметре тела.')
    check(n+start<m&&cut<d&&w<l,'Проверьте размещение паза и длину хвостовика.')
    check(hole<j&&q<end&&q<b-end,'Отверстие должно целиком помещаться на шейке.')
    const main=s.move(s.rot(s.cylinder(R,m),[0,90,0]),[l,0,0])
    const neck=s.move(s.rot(s.cylinder(r,b),[0,90,0]),[B,0,0])
    const tail=s.cube([l,w,h],[0,-W,-H]),tool=s.cube([n,d+2,cut+1],[P,-R-1,R-cut])
    const bore=s.move(s.rot(s.cylinder(q,j+2),[-90,0,0]),[C,-r-1,0])
    const solid=s.cut(s.union(main,neck,tail),tool,bore)
    const body=s.read(solid)
    const sec=[l/2,N,C].map(x=>s.section(solid,0,x))
    return {body,
      metrics:[['Общая длина',fmt(L)+' мм'],['Под пазом',fmt(d-cut)+' мм'],['Объём',fmt(body.volume/1000)+' см³']],
      steps:[
        ['Главный вид','Проведите ось валика. Отложите длины хвостовика, средней ступени и шейки. Покажите паз и отверстие.'],
        ['Наложенное сечение','Поперёк хвостовика наложите прямоугольник. Его контур тонкий, видимые линии валика остаются на месте.'],
        ['На продолжении следа','Вынесите сечение под серединой паза. От нижней точки окружности отложите вверх '+fmt(d-cut)+' мм и проведите хорду. Верхнюю дугу оставьте тонкой. Диаметр Ø'+fmt(d)+' покажите через центр двумя стрелками.'],
        ['На свободном поле','Поставьте А–А. Раствор циркуля для шейки — '+fmt(r)+' мм. От оси вверх и вниз отложите по '+fmt(q)+' мм. Проведите две хорды и заштрихуйте только материал. На главном виде подпишите Ø'+fmt(j)+' и Ø'+fmt(hole)+'.']
      ],
      draw(k){
        const g=new Plot(k),u=1/k,A:P=[l/2,0],M:P=[N,d+46*u],F:P=[L+r+37*u,M[1]]
        const hatch=(i:number,o:P)=>g.hatch(sec[i].map(loop=>loop.map(([y,z]):P=>plus(o,[y,-z]))))
        axisKey(g,[-20*u,M[1]])
        for(const sign of [-1,1]){
          g.grip([0,H*sign],'Хвостовик',(_,dy)=>({h:h+2*dy*sign}))
          g.grip([l,R*sign],'Уступ',(dx,dy)=>({l:l+dx,d:d+2*dy*sign}))
          g.grip([B,R*sign],'Тело',(dx,dy)=>({m:m+dx,d:d+2*dy*sign}))
          g.grip([L,r*sign],'Шейка',(dx,dy)=>({b:b+dx,j:j+2*dy*sign}))
          g.grip([C,sign*q],'Сверление',(dx,dy)=>({hole:hole+2*sign*dy,end:end-dx}))
          g.grip([A[0]+sign*W,-H],'Хвостовик',(dx,dy)=>({w:w+2*sign*dx,h:h-2*dy}))
        }
        g.grip([C,0],'Отверстие',dx=>({end:end-dx}))
        g.grip([P,cut-R],'Начало паза',(dx,dy)=>({start:start+dx,cut:cut+dy}))
        g.grip([Q,cut-R],'Конец паза',(dx,dy)=>({n:n+dx,cut:cut+dy}))
        g.grip([N,M[1]+cut-R],'Дно',(_,dy)=>({cut:cut+dy}))
        g.rect(0,-H,l,h)
        g.path([[l,R],[l,-R],[P,-R],[P,cut-R],[Q,cut-R],[Q,-R],[B,-R],[B,R]],'main',true)
        g.rect(B,-r,b,j);g.circle([C,0],q)
        g.seg(-4*u,0,L+4*u,0,'axis');g.seg(C,-r-3*u,C,r+3*u,'axis')
        g.at(2)
        g.rect(A[0]-W,-H,w,h,'thin');g.seg(A[0],-H-3*u,A[0],H+3*u,'axis');hatch(0,A)
        g.at(3)
        g.seg(N,-R-4*u,N,M[1]+R+4*u,'axis')
        g.seg(N-R-4*u,M[1],N+R+4*u,M[1],'axis')
        const alpha=Math.asin((cut-R)/R)
        g.path(arc(M,R,alpha,Math.PI-alpha),'main',true);hatch(1,M)
        g.at(4)
        for(const sign of [-1,1]){
          const t=r+7*u
          g.seg(C,sign*t,C,sign*(t+9*u),'cut')
          pointer(g,[C,sign*(t+6*u)],[1,0],'А',[-4,sign*3])
        }
        g.axes(F,r)
        g.circle(F,r);hatch(2,F)
        const dx=Math.sqrt(r*r-q*q)
        for(const sign of [-1,1])g.seg(F[0]-dx,F[1]+q*sign,F[0]+dx,F[1]+q*sign)
        g.text([F[0],F[1]-r-10*u],'А–А',6.3,'text')
        g.dy([0,-H],[0,H],-11*u)
        g.dx([A[0]-W,-H],[A[0]+W,-H],-H-11*u)
        g.dx([l,-R],[P,-R],-R-11*u);g.dx([P,-R],[Q,-R],-R-11*u)
        g.dx([0,-H],[l,-R],-R-21*u);g.dx([l,-R],[B,-R],-R-21*u)
        g.dx([C,r+16*u],[L,r],Math.max(R,r+16*u)+10*u)
        g.dx([0,-H],[L,-r],-R-31*u)
        g.dy([L,-r],[L,r],L+12*u,'Ø'+fmt(j))
        g.diameter([C,0],q,[L+24*u,-R-15*u])
        // Complete the removed arc only for dimensioning. The chord and
        // the retained part of the circle are the actual section outline.
        g.path(arc(M,R,Math.PI-alpha,2*Math.PI+alpha),'dim')
        g.diameter(M,R,[N-.75*R-9*u,M[1]-R-9*u])
        g.dy([N+Math.sqrt(cut*(d-cut)),M[1]+cut-R],[N,M[1]+R],N+R+12*u)
        return g
      }
    }
  }
}

