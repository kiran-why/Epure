
import {type Task,field as f,photos,pick} from './task.ts'
import {type P,type V,check,fmt,arc,clip,plus} from './math.ts'
import {Plot} from './plot.ts'
import {project,front,side,plan,strokes} from './project.ts'
import {axisKey} from './views.ts'
import {half} from './base.ts'

const screws=[[6,1],[8,1.25],[10,1.5],[12,1.75],[14,2],[16,2],[18,2.5],[20,2.5]]
export const base4:Task={
  id:'04-d2',variant:'04',no:'2',name:'Основание с седловиной',title:'Основание',material:'Пресс-порошок',scale:.5,
  source:[photos.base4,[26,224,512,523],90],example:[photos.solved4,[82,258,712,585]],
  accuracy:'estimate',
  prompt:'Построить три вида. На главном и профильном изображениях совместить половину вида с половиной разреза. Показать резьбу в крайних отверстиях.',
  assumption:'Габариты и профиль взяты с примера. Расстояние до крайних осей и высота поперечного отверстия оценены. Нарезка показана условно, в модели — отверстие под резьбу.',
  fields:[
    f('l','Длина',144),f('d','Глубина',56),f('h','Высота',70),f('width','Ширина стойки',74),
    f('plate','Толщина плиты',20),f('wall','Толщина стенок',10),f('ledge','Уровень перемычки',30),
    f('cut','Ширина седловины',46),f('r','Радиус седловины',38),f('across','Поперечное отверстие, Ø',12),
    f('level','Высота его оси',43),f('notch','Паз снизу',34),f('bottom','Глубина паза',6),
    f('spacing','Крайние оси от центра',54),pick('thread','Резьба',screws.map(([d])=>'M'+d),3),
    f('sink','Зенковка, Ø',24),f('central','Меньший диаметр',12),f('mouth','Вход в конус, Ø',22)
  ],
  build({l,d,h,width,plate,wall,ledge,cut,r,across,level,notch,bottom,spacing,thread,sink,central,mouth},s){
    const [nominal,pitch]=screws[thread],j=(nominal-pitch)/2,J=nominal/2
    const L=l/2,D=d/2,W=width/2,V=D-wall,c=cut/2,a=notch/2,b=across/2
    const t=sink/2,z=plate-(t-j),u=central/2,v=mouth/2
    check(r>c&&W>c&&W<L&&wall<D&&ledge>plate&&h>ledge,'Проверьте ширину стойки, радиус седловины и толщину стенок.')
    const zr=h+Math.sqrt(r*r-c*c),low=zr-r
    check(level+b<low&&level-b>ledge&&b<W,'Поперечное отверстие должно быть между перемычкой и дном седловины.')
    check(v>u&&a>u&&a<W&&bottom<plate&&v<Math.min(V,W),'Проверьте размеры конического отверстия и паза в подошве.')
    check(t>J&&z>0&&W+t<spacing&&spacing+t<L&&t<D,'Резьба и зенковка должны помещаться в боковых площадках плиты.')
    const slab=s.cube([l,d,plate],[-L,-D,0])
    const tower=s.cube([width,d,h-plate],[-W,-D,plate])
    const bore=(x:number,y:number,z:number,r:number,len:number)=>s.move(s.rot(s.cylinder(r,len,[0,0,0],r,192),[-90,0,0]),[x,y,z])
    const tools=[
      s.cube([width+2,2*V,h],[-W-1,-V,ledge]),
      s.cube([notch,d+2,bottom+1],[-a,-D-1,-1]),
      bore(0,-D-1,zr,r,d+2),bore(0,-D-1,level,b,d+2),
      s.cylinder(u,ledge-bottom,[0,0,bottom],v)
    ]
    for(const x of [-spacing,spacing])tools.push(s.cylinder(j,plate+2,[x,0,-1]),s.cylinder(j,plate-z,[x,0,z],t))
    const solid=s.cut(s.union(slab,tower),...tools),body=s.read(solid)
    function combined(view:typeof front,index:0|1,normal:V){
      const viewHalf=half(project(body,view,.12),-1)
      const section=half(project(s.read(s.trim(solid,normal,0)),view,.12),1)
      const loops=s.section(solid,index,0).map(loop=>clip(loop.map(([x,z]):P=>[x,-z]),p=>p[0])).filter(p=>p.length>=3)
      return {viewHalf,section,loops}
    }
    const F=combined(front,1,[0,-1,0]),S=combined(side,0,[1,0,0])
    const top=project(body,plan,.12)
    return {body,metrics:[['Габариты',[l,d,h].map(x=>fmt(x)).join(' × ')],['Между стенками',fmt(2*V)+' мм'],
      ['Дно седловины',fmt(low)+' мм'],['Под резьбу, Ø',fmt(2*j)+' мм'],['Объём',fmt(body.volume/1000)+' см³']],
      technical:{ra:6.3,lines:['Острые кромки притупить.','Резьба в двух крайних отверстиях метрическая, сквозная.']},
      steps:[
        ['План','Проведите оси симметрии, обведите подошву и две стенки. Разметьте три центра. В крайних отверстиях тонкой дугой покажите наружный диаметр резьбы.'],
        ['Седловина и фронтальный разрез','Из концов хорды сделайте две засечки радиусом седловины. Из их верхнего пересечения проведите дугу. Слева от оси сохраните вид. Справа раскройте зенковку и центральный конус.'],
        ['Профильный разрез','Перенесите глубины с плана через прямую под 45°. Через среднее отверстие проведите профильную плоскость. Справа от оси покажите разрез обеих стенок и перемычки.'],
        ['Штриховка и резьба','Пресс-порошок обозначьте перекрёстной штриховкой. Пустоты оставьте белыми. Наружный диаметр резьбы в разрезе проведите тонкой линией и укажите обозначение резьбы.']
      ],
      draw(k){
        const g=new Plot(k),m=1/k,Y=D+46*m,X=L+D+72*m,flank=X+D
        const to=(p:P):P=>plus(p,[0,Y])
        axisKey(g,[X+8*m,Y+D+9*m])
        strokes(g,top,[0,Y])
        for(const x of [-spacing,spacing]){
          const center:P=[x,Y],sign=Math.sign(x)
          g.axes(center,t)
          g.path(arc(center,J,.35,Math.PI*1.5+.35),'thin')
          g.grip(center,'Отверстие',dx=>({spacing:spacing+dx*sign}))
          g.grip([x,Y+t],'Зенковка',(_,dy)=>({sink:sink+2*dy}))
        }
        g.seg(-L-3*m,Y,L+3*m,Y,'axis');g.seg(0,Y-D-3*m,0,Y+D+3*m,'axis')
        for(const sign of [-1,1]){
          g.grip([sign*L,Y+D],'Габариты',(dx,dy)=>({l:l+sign*2*dx,d:d+2*dy}))
          g.grip([sign*W,-h],'Стойка',(dx,dy)=>({width:width+sign*2*dx,h:h-dy}))
          g.grip([sign*c,-h],'Седловина',dx=>({cut:cut+2*sign*dx}))
          g.grip([sign*a,-bottom],'Паз',(dx,dy)=>({notch:notch+2*dx*sign,bottom:bottom-dy}))
          g.grip([sign*W,Y+V],'Стенка',(_,dy)=>({wall:wall-dy}))
        }
        g.grip([0,-low],'Радиус',(_,dy)=>{
          const sag=h-low+dy
          return {r:sag>0?(sag*sag+c*c)/(2*sag):0}
        })
        g.grip([-b,-level],'Сверление',(dx,dy)=>({across:across-2*dx,level:level-dy}))
        g.grip([L,-plate],'Плита',(_,dy)=>({plate:plate-dy}))
        g.grip([u,-bottom],'Конус',dx=>({central:central+2*dx}))
        g.grip([v,-ledge],'Перемычка',(dx,dy)=>({mouth:mouth+2*dx,ledge:ledge-dy}))
        g.at(2)
        for(const x of [-spacing,-W,0,W,spacing]){
          g.seg(x,4*m,x,Y-D-4*m,'guide')
          if(Math.abs(x)===spacing)g.seg(x,3*m,x,-plate-3*m,'axis')
        }
        g.seg(-b-4*m,-level,b+4*m,-level,'axis')
        for(const side of [-1,1])g.seg(spacing+side*J,0,spacing+side*J,j-J-z,'thin')
        for(const [i,view] of [F,S].entries()){
          const o:P=[i?X:0,0]
          g.at(i+2)
          strokes(g,view.viewHalf,o);strokes(g,view.section,o)
          g.seg(o[0],-h-4*m,o[0],4*m,'axis')
          g.at(4);g.hatch(view.loops.map(loop=>loop.map(p=>plus(o,p))),true,3.1)
        }
        g.at(3)
        for(const height of [0,plate,level,h,ledge,low])g.seg(height<=plate?L:W,-height,X-D,-height,'guide')
        for(const y of [-D,-V,0,V,D])g.path([[L,Y+y],[X+y,Y+y],[X+y,0]],'guide')
        g.seg(X-D,Y-D,X+D,Y+D,'aux')
        g.seg(X-D-3*m,-level,flank+3*m,-level,'axis')
        g.at(4)
        g.dy([-L,0],[-W,-h],-L-13*m)
        g.dy([-L,0],[0,-level],-L-24*m)
        g.dy([L,0],[L,-plate],L+11*m)
        g.dy([v,-ledge],[L,0],L+22*m)
        g.dx([-c,-h],[c,-h],-h-21*m)
        g.dx([-W,-h],[W,-h],-h-31*m)
        g.dx([-a,0],[a,0],11*m)
        g.dy([-a,-bottom],[-a,0],-L+7*m)
        g.diameter([0,-level],b,[-W-6*m,-level+9*m])
        const arcEdge=.52*c,drop=Math.sqrt(r*r-arcEdge*arcEdge)
        const reach=h+9*m-zr
        g.leader([-arcEdge,-zr+drop],[reach*arcEdge/drop,-h-9*m],'R'+fmt(r))
        const foot:P=[-L-6*m,25*m],start:P=[-a*.64,-bottom],elbow:P=[-a-14*m,25*m]
        g.at(4,'spec');g.path([start,elbow,[foot[0]-5*m,foot[1]]],'thin');g.arrow(start,elbow)
        g.roughness(foot,3.2);g.at(4)
        g.dx([-L,Y+D],[L,Y+D],Y+D+22*m)
        g.dx([-spacing,Y+t],[spacing,Y+t],Y+D+11*m)
        g.diameter(to([-spacing,0]),J,[-L-6*m,Y-D-6*m],2,'M'+nominal)
        g.diameter(to([spacing,0]),t,[L+8*m,Y+D+6*m],2,'Ø'+fmt(sink)+'×90°')
        g.diameter(to([0,0]),v,[-W+3*m,Y-D-6*m])
        g.diameter(to([0,0]),u,[W-7*m,Y-D-6*m])
        g.dx([X-D,-h],[flank,-h],-h-21*m)
        g.dx([X+V,-h],[flank,-h],-h-11*m)
        g.dy([flank,0],[flank,-bottom],flank+12*m)
        return g
      }
    }
  }
}
