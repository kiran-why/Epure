
import {type P,check,fmt,arc,corners,plus} from './math.ts'
import {type Task,field as f,photos} from './task.ts'
import {Plot} from './plot.ts'
import {axisKey} from './views.ts'
import {pointer} from './shaft.ts'

export const shaft13:Task={
  id:'13-d1',variant:'13',no:'1',name:'Валик с лысками',title:'Валик',material:'Сталь 20 ГОСТ 1050-88',scale:1,
  source:[photos.shaft13,[108,106,700,573],90],example:[photos.lid13,[49,246,841,429],-90],accuracy:'estimate',
  prompt:'Построить главный вид валика, наложенное сечение по лыскам и два вынесенных сечения через паз и сверление.',
  assumption:'Длина 109 мм. На снимке нет привязки малого отверстия к торцу. По умолчанию оно расположено посередине квадратного конца.',
  fields:[
    f('l','Общая длина',109),f('tail','Длина хвостовика',50),f('d','Диаметр хвостовика',30),
    f('flat','Между лысками',25),f('body','Средняя ступень, Ø',45),f('edge','До начала паза',12),
    f('slot','Ширина паза',10),f('gap','Высота паза',12),f('neck','Длина шейки',25),
    f('width','Сторона квадрата',25),f('hole','Сверление, Ø',8),f('end','Ось от торца',12.5)
  ],
  build({l,tail,d,flat,body:D,edge,slot,gap,neck,width,hole,end},s){
    const B=l-neck,P=tail+edge,Q=P+slot,N=(P+Q)/2,C=l-end
    const R=D/2,r=d/2,w=width/2,h=flat/2,b=gap/2,q=hole/2
    check(h<r&&d<D&&w*Math.SQRT2<R,'Лыски должны срезать цилиндр. Хвостовик и весь квадрат шейки должны помещаться в средней ступени.')
    check(Q<B&&gap<D&&tail>d,'Паз должен находиться на средней ступени. Для наложенного сечения удлините хвостовик.')
    check(q<Math.min(end,neck-end,w),'Сверление должно помещаться внутри шейки.')
    const axial=(x:number,length:number,radius:number)=>s.move(s.rot(s.cylinder(radius,length),[0,90,0]),[x,0,0])
    const a=s.intersect(axial(0,tail,r),s.cube([tail,d,flat],[0,-r,-h]))
    const blank=s.union(a,axial(tail,B-tail,R),s.cube([neck,width,width],[B,-w,-w]))
    const cutter=s.cube([slot,D+2,gap],[P,-R-1,-b])
    const drill=s.move(s.rot(s.cylinder(q,width+2),[-90,0,0]),[C,-w-1,0])
    const solid=s.cut(blank,cutter,drill)
    const sections=[tail/2,N,C].map(x=>s.section(solid,0,x))
    return {body:s.read(solid),
      metrics:[['Средняя ступень',fmt(B-tail)+' мм'],['Глубина каждой лыски',fmt(r-h)+' мм'],['Ось паза',fmt(N)+' мм']],
      steps:[
        ['Главный вид','Проведите ось. Отложите общую длину, длины хвостовика и шейки. На средней ступени начертите прямоугольное сквозное окно, на шейке — окружность.'],
        ['Наложенное сечение','На оси хвостовика начертите тонкую окружность его диаметра. Сверху и снизу срежьте её по лыскам. Заштрихуйте оставшуюся часть.'],
        ['Через паз','Опустите ось от середины окна. Постройте окружность средней ступени и перенесите высоту окна. Оставьте две отдельные части круга.'],
        ['Сечение А–А','Через сверление поставьте следы секущей и стрелки. На свободном поле постройте квадрат, перенесите границы отверстия и заштрихуйте металл.']
      ],
      draw(k){
        const g=new Plot(k),m=1/k,A:P=[tail/2,0],M:P=[N,D+37*m],F:P=[l+w+49*m,0]
        const hatch=(i:number,o:P)=>g.hatch(sections[i].map(loop=>loop.map(([y,z]):P=>plus(o,[y,-z]))))
        axisKey(g,[-20*m,M[1]])
        g.seg(-4*m,0,l+4*m,0,'axis')
        g.rect(0,-h,tail,flat);g.rect(tail,-R,B-tail,D);g.rect(B,-w,neck,width)
        g.rect(P,-b,slot,gap);g.circle([C,0],q)
        g.seg(C,-w-3*m,C,w+3*m,'axis')
        g.grip([0,h],'Лыски',(_,dy)=>({flat:flat+2*dy}))
        g.grip([tail,-R],'Уступ',(dx,dy)=>({tail:tail+dx,body:D-2*dy}))
        g.grip([B,R],'Средняя ступень',(dx,dy)=>({neck:neck-dx,body:D+2*dy}))
        g.grip([P,-b],'Начало паза',(dx,dy)=>({edge:edge+dx,gap:gap-2*dy}))
        g.grip([Q,b],'Конец паза',(dx,dy)=>({slot:slot+dx,gap:gap+2*dy}))
        g.grip([l,w],'Шейка',(dx,dy)=>({l:l+dx,width:width+2*dy}))
        g.grip([C,0],'Отверстие',dx=>({end:end-dx}))
        g.grip([C,-q],'Сверление',(_,dy)=>({hole:hole-2*dy}))
        g.at(2)
        const phi=Math.asin(h/r)
        for(const t of [0,Math.PI])g.path(arc(A,r,t-phi,t+phi),'thin')
        g.seg(A[0],-h-4*m,A[0],h+4*m,'axis')
        hatch(0,A)
        g.grip([A[0]+r,0],'Хвостовик',dx=>({d:d+2*dx}))
        g.at(3)
        g.seg(N,-R-4*m,N,M[1]+R+4*m,'axis')
        g.seg(N-R-3*m,M[1],N+R+3*m,M[1],'axis')
        const alpha=Math.asin(b/R)
        for(const a of [0,Math.PI])g.path(arc(M,R,a+alpha,a+Math.PI-alpha),'main',true)
        hatch(1,M)
        g.grip([N,M[1]-R],'Средняя ступень',(_,dy)=>({body:D-2*dy}))
        g.grip([N,M[1]+b],'Паз',(_,dy)=>({gap:gap+2*dy}))
        g.at(4)
        for(const sign of [-1,1]){
          const y=w+6*m
          g.seg(C,sign*y,C,sign*(y+9*m),'cut')
          pointer(g,[C,sign*(y+6*m)],[-1,0],'А',[-6,sign*4.5])
          g.seg(F[0]-w,F[1]+q*sign,F[0]+w,F[1]+q*sign)
        }
        g.axes(F,w);g.rect(F[0]-w,F[1]-w,width,width);hatch(2,F)
        g.text([F[0],F[1]-w-9*m],'А–А',6.3,'text')
        g.dx([0,-h],[tail,-R],-R-13*m)
        g.dx([tail,-R],[P,-b],-R-13*m)
        g.dx([P,-b],[Q,-b],-R-13*m)
        g.dx([B,-R],[l,-w],-R-24*m)
        g.dx([0,-h],[l,-w],-R-35*m)
        g.dx([C,w],[l,w],R+16*m)
        g.dy([0,-h],[0,h],-12*m)
        const chordX=N+Math.sqrt(R*R-b*b)
        g.dy([chordX,M[1]-b],[chordX,M[1]+b],N+R+12*m)
        g.dx([F[0]-w,F[1]+w],[F[0]+w,F[1]+w],F[1]+w+11*m,'□'+fmt(width))
        g.dy([F[0]+w,F[1]-q],[F[0]+w,F[1]+q],F[0]+w+12*m,'Ø'+fmt(hole))
        for(const a of [0,Math.PI])g.path(arc(M,R,a-alpha,a+alpha),'dim')
        g.diameter(M,R,[N-R-10*m,M[1]+R+5*m])
        g.diameter(A,r,[A[0]+r+9*m,h+6*m])
        return g
      }
    }
  }
}
