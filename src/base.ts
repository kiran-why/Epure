import {axisKey} from './views.ts'
import {type Task,field as f,photos} from './task.ts'
import {type P,type V,check,fmt,arc,clip,plus,mix,seq,corners} from './math.ts'
import {Plot} from './plot.ts'
import {project,front,side,plan,type Stroke,strokes} from './project.ts'
import {type Mesh,type Shop,type Solid} from './solid.ts'

export function half(lines:Stroke[],dir:number){
  const out:Stroke[]=[]
  for(let {a,b,hidden} of lines){
    if(hidden||Math.max(a[0]*dir,b[0]*dir)<.0001)continue
    if(a[0]*dir<0)a=mix(a,b,-a[0]/(b[0]-a[0]))
    if(b[0]*dir<0)b=mix(a,b,-a[0]/(b[0]-a[0]))
    out.push({a,b,hidden})
  }
  return out
}
// Keep the uncut projection on the left and the actual cut solid on the
// right. Only material intersecting the symmetry plane receives hatching.
export function halfSection(s:Shop,solid:Solid,body:Mesh,view:typeof front){
  const axis=view===side?0:1,normal:V=axis===0?[1,0,0]:[0,-1,0]
  const part=s.read(s.trim(solid,normal,0))
  const lines=[...half(project(body,view,.16),-1),...half(project(part,view,.16),1)]
  const loops=s.section(solid,axis,0).map(loop=>clip(loop.map(([x,z]):P=>[x,-z]),p=>p[0])).filter(p=>p.length>=3)
  return {lines,loops}
}

function roundedPocket(w:number,z:number,r:number):P[]{
  return [[-w,-1],[w,-1],...arc([w-r,z-r],r,0,Math.PI/2,14),...arc([-w+r,z-r],r,Math.PI/2,Math.PI,14)]
}
export const base:Task={
  id:'09-d2',variant:'09',no:'2',name:'Полуразрезы основания',title:'Основание',material:'Пресспорошок',scale:1,
  source:[photos.metal,[258,840,1620,1517]],accuracy:'estimate',
  prompt:'Построить три вида. Совместить половину главного вида с фронтальным разрезом, а половину вида слева с профильным. Нанести размеры.',
  assumption:'Размеры оценены по снимку. Приняты две симметричные стенки, полость снизу, три ступенчатых и два простых отверстия. Направления расточек восстановлены по штриховым линиям.',
  fields:[
    f('l','Длина',80),f('d','Глубина',46),f('h','Высота',54),f('floor','Толщина плиты',21),
    f('wall','Толщина стенок',10),f('slot','Верхний паз',16),f('bottom','Дно паза от низа',31),f('fillet','Радиус паза',5),
    f('lip','Стенка под пазом',5),f('p','До оси выемки',18.5),f('u','Ширина выемки',11),f('v','Глубина выемки',3.5),
    f('rim','Борт снизу',5),f('recess','Нижняя полость',5),f('round','Скругление снизу',3.5),
    f('hole','Диаметр сверления',6),f('counter','Диаметр расточек',11),f('outer','Крайние оси от центра',27),f('inner','Ближние оси от центра',16),
    f('top','Расточка сверху',10),f('under','Расточки снизу',9)
  ],
  build({l,d,h,floor,wall,slot,bottom,fillet,lip,p,u,v,rim,recess,round,hole,counter,outer,inner,top,under},s){
    const L=l/2,D=d/2,a=slot/2,j=hole/2,r=counter/2,w=D-wall,U=u/2
    check(D>wall&&wall>v&&wall>lip&&floor<h&&floor<bottom&&bottom+fillet<h&&fillet<=a,'Проверьте толщины стенок, уровень дна и радиус верхнего паза.')
    check(p-U>a&&p+U<L,'Выемки не должны выходить за стенки или пересекать центральный паз.')
    check(j<r&&inner>counter&&outer-inner>r+j&&outer+j<L-rim&&r<w&&D-rim>r,'Отверстия должны быть внутри плиты и не пересекаться. Проверьте диаметры и расстояния.')
    check(round<=recess&&rim+round<Math.min(D,L)&&Math.max(top,under)+recess<floor,'Нижняя полость или расточка слишком глубокая. Проверьте радиус в полости.')
    const blank=s.cube([l,d,h],[-L,-D,0]),tools=[s.cube([l+2,2*w,h],[-L-1,-w,floor])]
    for(const t of [-1,1])tools.push(s.cube([u,2*(w+v),h],[t*p-U,-w-v,floor]))
    tools.push(s.cube([slot,2*(D-lip),h],[-a,lip-D,floor]))
    const notch:P[]=[[-a,h+1],...arc([-a+fillet,bottom+fillet],fillet,Math.PI,1.5*Math.PI,18),...arc([a-fillet,bottom+fillet],fillet,1.5*Math.PI,2*Math.PI,18),[a,h+1]]
    tools.push(s.tunnel(notch,-D-1,D+1))
    tools.push(s.intersect(s.tunnel(roundedPocket(L-rim,recess,round),-D,D),
      s.rot(s.tunnel(roundedPocket(D-rim,recess,round),-L,L),[0,0,90])))
    const xs=[-outer,-inner,0,inner,outer]
    for(const x of xs)tools.push(s.cylinder(j,floor+2,[x,0,-1]))
    for(const x of [-inner,inner])tools.push(s.cylinder(r,under+recess+1,[x,0,-1]))
    tools.push(s.cylinder(r,top+1,[0,0,floor-top]))
    const solid=s.cut(blank,...tools),body=s.read(solid)
    const F=halfSection(s,solid,body,front),S=halfSection(s,solid,body,side)
    return {body,metrics:[['Габариты',[l,d,h].map(x=>fmt(x)).join(' × ')],['Между стенками',fmt(w*2)+' мм'],['Объём',fmt(body.volume/1000)+' см³']],
      steps:[
        ['План','Разместите стенки симметрично, просвет между ними '+fmt(2*w)+' мм. Отметьте пять отверстий Ø'+fmt(hole)+'. Между крайними осями '+fmt(2*outer)+' мм, между ближними '+fmt(2*inner)+' мм.'],
        ['Фронтальный полуразрез','Слева от оси покажите вид, справа выполните разрез через отверстия. От верха плиты до дна паза отложите '+fmt(bottom-floor)+' мм. Оба скругления обозначьте одним R'+fmt(fillet)+'.'],
        ['Профильный полуразрез','Перенесите с плана наружные и внутренние грани стенок. Слева от оси оставьте вид. Справа разрежьте стенку по дну паза и покажите верхнюю расточку глубиной '+fmt(top)+' мм.'],
        ['Материал и размеры','Штрихуйте пресспорошок крест-накрест. У двух нижних расточек глубину '+fmt(under)+' мм отложите от дна полости. Диаметр укажите поперёк расточки, количество отверстий под полкой.']
      ],
      draw(k){
        const g=new Plot(k),b=1/k,Y=D+43*b,X=L+D+80*b
        axisKey(g,[X,Y+D+16*b])
        g.rect(-L,Y-D,l,d)
        for(const sign of [-1,1]){
          g.grip([sign*L,Y+D],'Габариты',(dx,dy)=>({l:l+2*sign*dx,d:d+2*dy}))
          g.grip([sign*L,-h],'Габариты',(dx,dy)=>({l:l+2*sign*dx,h:h-dy}))
          g.grip([sign*a,-h],'Паз',(dx,dy)=>({slot:slot+2*sign*dx,h:h-dy}))
          g.grip([sign*(a-fillet),-bottom],'Дно',(dx,dy)=>({bottom:bottom-dy,fillet:fillet-sign*dx}))
          for(const side of [-1,1]){
            g.grip([sign*p+side*U,Y-w-v],'Выемка',(dx,dy)=>({u:u+2*side*dx,v:v-dy}))
            g.grip([sign*p+side*U,Y+w+v],'Выемка',(dx,dy)=>({p:p+sign*dx,v:v+dy}))
          }
          g.grip([sign*L,Y+w],'Стенка',(_,dy)=>({wall:wall-dy}))
        }
        g.grip([L,-floor],'Плита',(_,dy)=>({floor:floor-dy}))
        g.grip([X+D-rim,-recess],'Полость',(dx,dy)=>({rim:rim-dx,recess:recess-dy}))
        g.grip([X+r,top-floor],'Расточка',(dx,dy)=>({counter:counter+2*dx,top:top+dy}))
        g.rect(-L+rim,Y-D+rim,l-rim*2,d-rim*2,'hidden')
        for(const t of [-1,1]){
          const y=Y+t*w
          for(const q of [-1,1]){
            g.path([[q*L,y],[q*(p+U),y],[q*(p+U),y+t*v],[q*(p-U),y+t*v],[q*(p-U),y],[q*a,y],[q*a,Y+t*D]])
          }
          g.seg(-a,Y+t*(D-lip),a,Y+t*(D-lip))
        }
        g.seg(-L-4*b,Y,L+4*b,Y,'axis')
        for(const x of xs){
          const mainAxis=Math.abs(x)===outer?'outer':'inner'
          if(x)g.grip([x,Y],'Отверстие',dx=>({[mainAxis]:Math.abs(x)+Math.sign(x)*dx}))
          g.grip([x,Y+j],'Ø',(_,dy)=>({hole:hole+2*dy}))
          if(Math.abs(x)<=inner)g.grip([x,Y-r],'Расточка',(_,dy)=>({counter:counter-2*dy}))
          g.circle([x,Y],j)
          if(Math.abs(x)<=inner)g.circle([x,Y],r,x?'hidden':'main')
          g.seg(x,Y-r-3*b,x,Y+r+3*b,'axis')
        }
        g.seg(0,Y-D-4*b,0,Y+D+4*b,'axis')
        for(const [i,o] of [0,X].entries()){
          const view=i?S:F
          g.at(i+2)
          strokes(g,view.lines,[o,0])
          g.seg(o,-h-5*b,o,4*b,'axis')
          g.at(4)
          g.hatch(view.loops.map(l=>l.map(p=>plus(p,[o,0]))),true,3.2)
        }
        g.at(2)
        for(const x of xs)if(x){
          if(x>0)g.seg(x,-floor-4*b,x,3*b,'axis')
          g.seg(x,4*b,x,Y-r-4*b,'guide')
        }
        g.at(3)
        for(const z of [0,floor,h,bottom,recess])g.seg(L,-z,X-D,-z,'guide')
        for(const y of [0,w,D,D-rim]){
          g.path([[L,Y+y],[X+y,Y+y],[X+y,0]],'guide')
        }
        g.seg(X,Y,X+D,Y+D,'aux')
        g.at(4)
        g.dy([-L,0],[-L,-h],-L-13*b)
        g.dx([-a,-h],[a,-h],-h-11*b)
        g.dy([a-fillet,-bottom],[L,-floor],L+31*b,undefined,'preferBefore')
        g.dy([L,0],[L,-floor],L+31*b)
        g.dy([L-rim,0],[L-rim-round,-recess],L+11*b,undefined,'after')
        g.dy([inner+r,-recess-under],[inner+r,-recess],L+21*b,undefined,{after:0})
        g.radius([-a+fillet,-bottom-fillet],fillet,[-a-8*b,-bottom+3*b])
        g.bore([inner,-recess-under/2],r,-inner-7*b,2)
        g.diameter([0,Y],r,[p+7*b,Y-D-13*b])
        g.dx([-inner,Y],[inner,Y],Y+D+11*b)
        g.dx([-outer,Y],[outer,Y],Y+D+21*b)
        g.dx([-L,Y+D],[L,Y+D],Y+D+31*b)
        g.dy([L,Y-D],[L,Y+D],L+12*b)
        g.dy([-L,Y-w],[-L,Y+w],-L-21*b)
        g.dy([-p-U,Y-w-v],[-p-U,Y-w],-L-11*b,undefined,'before')
        g.dx([-p-U,Y-w-v],[-p+U,Y-w-v],Y-D-10*b,undefined,'preferBefore')
        g.dx([-p+U,Y-w-v],[p-U,Y-w-v],Y-D-10*b)
        g.diameter([outer,Y],j,[L+7*b,Y-D-13*b],5)
        g.dx([X+D-lip,-bottom],[X+D,-h],-h-11*b)
        g.dx([X+D-rim,0],[X+D,0],12*b)
        g.dy([X+r,-floor],[X+r,top-floor],X+D+12*b)
        g.radius([X+D-rim-round,-recess+round],round,[X-4*b,12*b],true)
        return g
      }
    }
  }
}

