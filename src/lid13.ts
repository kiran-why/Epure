import {type Task,field as f,photos} from './task.ts'
import {type P,check,fmt,plus} from './math.ts'
import {halfSection} from './base.ts'
import {front,plan,side,project,strokes} from './project.ts'
import {axisKey} from './views.ts'
import {Plot} from './plot.ts'

export const lid13:Task={
  id:'13-d2',variant:'13',no:'2',name:'Крышка переключателя',title:'Крышка|переключателя',material:'Пресс-порошок',scale:1,
  source:[photos.lid13,[68,672,753,608],-90],accuracy:'estimate',
  prompt:'Построить три вида крышки. Совместить половины главного вида и вида слева с фронтальным и профильным полуразрезами.',
  assumption:'По фото приняты основание R35, втулка Ø20 и два выступа Ø15 высотой 20 мм. Расстояния между осями, расточки и отверстия сверяйте по своему листу.',
  fields:[
    f('r','Радиус основания',35),f('chord','Ширина среза',40),f('floor','Толщина крышки',5),
    f('boss','Втулка, Ø',20),f('lift','Высота над плитой',7),f('center','Отверстие втулки, Ø',14),
    f('span','Между выступами',66),f('outer','Диаметр выступов',15),f('h','Высота выступов',20),
    f('bore','Сверления, Ø',5),f('seat','Расточка, Ø',8),f('depth','Глубина расточки',7),
    f('pair','Между отверстиями',40),f('hole','Отверстия в плите, Ø',10)
  ],
  build({r,chord,floor,boss,lift,center,span,outer,h,bore,seat,depth,pair,hole},s){
    const a=span/2,c=chord/2,e=outer/2,b=boss/2,q=pair/2,u=hole/2,H=floor+lift
    check(c<r,'Ширина прямого среза должна быть меньше диаметра основания.')
    const d=Math.sqrt(r*r-c*c)
    check(h>floor&&e<d&&a-e<r&&a-e>b&&a+e>r,'Разместите выступы на краю крышки, выше плиты и вне втулки.')
    check(bore<seat&&seat<outer&&depth<h&&center<boss,'Проверьте диаметры втулки, сверления и расточки, а также глубину расточки.')
    check(b+u<q&&q+u<d,'Отверстия в плите должны лежать между втулкой и прямыми срезами.')
    const disk=s.intersect(s.cylinder(r,floor,[0,0,0],r,192),s.cube([2*r+2,2*d,floor+2],[-r-1,-d,-1]))
    const cylinder=(x:number,y:number,z:number,r:number,height:number)=>s.cylinder(r,height,[x,y,z],r,96)
    const blank=s.union(disk,cylinder(0,0,0,b,H),...[-a,a].map(x=>cylinder(x,0,0,e,h)))
    const solid=s.cut(blank,cylinder(0,0,-1,center/2,H+2),
      ...[-a,a].flatMap(x=>[cylinder(x,0,-1,bore/2,h+2),cylinder(x,0,h-depth,seat/2,depth+1)]),
      ...[-q,q].map(y=>cylinder(0,y,-1,u,floor+2)))
    const body=s.read(solid)
    const F=halfSection(s,solid,body,front),S=halfSection(s,solid,body,side),T=project(body,plan,.16)
    const L=a+e
    return {body,metrics:[['Габариты',[2*L,2*d,Math.max(h,H)].map(n=>fmt(n)).join(' × ')+' мм'],['Объём',fmt(body.volume/1000)+' см³']],
      steps:[
        ['Основание крышки','Проведите окружность основания. Отложите хорду среза и проведите симметричную вторую хорду. На горизонтальной оси разместите два выступа.'],
        ['Фронтальный полуразрез','Поднимите линии связи из плана. Слева от оси оставьте наружный вид, справа раскройте втулку и ступенчатое сверление выступа.'],
        ['Профильный полуразрез','Перенесите глубины с плана. В профильном сечении покажите отверстие в плите и центральную втулку. Выступ за секущей не штрихуйте.'],
        ['Штриховка и размеры','Покажите пресс-порошок перекрёстной штриховкой. Нанесите высоты, межосевые расстояния и диаметры. Проверьте глубину расточек.']
      ],
      draw(k){
        const g=new Plot(k),m=1/k,Y=d+42*m,X=L+d+72*m,high=Math.max(h,H)
        axisKey(g,[X,Y+d+12*m])
        strokes(g,T,[0,Y])
        g.seg(-L-5*m,Y,L+5*m,Y,'axis')
        g.seg(0,Y-d-5*m,0,Y+d+5*m,'axis')
        for(const p of [-1,1]){
          g.seg(p*a,Y-e-3*m,p*a,Y+e+3*m,'axis')
          g.seg(-u-3*m,Y+p*q,u+3*m,Y+p*q,'axis')
          g.grip([p*a,Y],'Между выступами',dx=>({span:span+2*dx*p}))
          g.grip([p*a,Y+e],'Диаметр выступов',(_,dy)=>({outer:outer+2*dy}))
          g.grip([0,Y+p*q],'Между отверстиями',(_,dy)=>({pair:pair+2*dy*p}))
          g.grip([u,Y+p*q],'Ø',dx=>({hole:hole+2*dx}))
        }
        g.grip([b,Y],'Втулка, Ø',dx=>({boss:boss+2*dx}))
        g.grip([0,Y-center/2],'Ø',(_,dy)=>({center:center-2*dy}))
        g.grip([c,Y+d],'Ширина среза',dx=>({chord:chord+2*dx}))
        for(const [i,o] of [0,X].entries()){
          const view=i?S:F
          g.at(i+2)
          strokes(g,view.lines,[o,0])
          g.seg(o,-high-4*m,o,4*m,'axis')
          for(const x of i?[-q,q]:[-a,a]){
            g.seg(o+x,-(i?floor:h)-3*m,o+x,3*m,'axis')
            if(!i)g.seg(x,4*m,x,Y-e-4*m,'guide')
          }
          g.at(4)
          g.hatch(view.loops.map(loop=>loop.map(p=>plus(p,[o,0]))),true,2.9)
        }
        g.at(3)
        for(const z of [0,floor,H,h])g.seg(L,-z,X-d,-z,'guide')
        for(const p of [-d,-q,q,d])g.path([[L,Y+p],[X+p,Y+p],[X+p,0]],'guide')
        g.at(4)
        g.grip([L,-h],'Высота выступов',(_,dy)=>({h:h-dy}))
        g.grip([b,-H],'Высота над плитой',(_,dy)=>({lift:lift-dy}))
        g.grip([X+d,-floor],'Толщина крышки',(_,dy)=>({floor:floor-dy}))
        g.grip([a+seat/2,depth-h],'Расточка, Ø',(dx,dy)=>({seat:seat+2*dx,depth:depth+dy}))
        g.dx([-a,Y],[a,Y],Y+d+26*m)
        g.dx([-a-e,-h],[-a+e,-h],-high-10*m,'Ø'+fmt(outer))
        g.dx([-b,-H],[b,-H],-high-10*m,'Ø'+fmt(boss))
        g.dy([-L,0],[-L,-h],-L-12*m)
        g.dy([L,-h],[a+seat/2,depth-h],L+11*m)
        g.dy([X+d,0],[X+d,-floor],X+d+12*m)
        g.dy([X+b,-H],[X+b,-floor],X+d+26*m)
        g.dx([-c,Y+d],[c,Y+d],Y+d+13*m)
        g.dy([0,Y-q],[0,Y+q],-L-17*m)
        g.diameter([0,Y],center/2,[L+12*m,Y-d-4*m])
        g.diameter([0,Y+q],u,[L+12*m,Y+d+4*m],2)
        g.diameter([a,Y],seat/2,[L+12*m,Y-12*m],2)
        g.diameter([a,Y],bore/2,[L+12*m,Y+14*m],2)
        g.radius([0,Y],r,[-L-8*m,Y+d+10*m])
        return g
      }
    }
  }
}
