
import {type Task,field as f,photos} from './task.ts'
import {type P,check,fmt,arc,dir,plus,minus,times,dist,deg,mix,corners,RAD} from './math.ts'
import {Plot} from './plot.ts'
import {project,side,plan,strokes} from './project.ts'
import {axisKey} from './views.ts'
import {pointer} from './shaft.ts'

const pi=Math.PI
export const plate4:Task={
  id:'04-d3',variant:'04',no:'3',name:'Планка с пазами',title:'Планка',material:'Металл',scale:1,
  source:[photos.plate4,[30,235,505,532],90],accuracy:'estimate',
  prompt:'Выполнить три вида планки. Провести фронтальный ломано-ступенчатый разрез через нижний паз и обе проушины.',
  assumption:'На листе указан только угол 30°. Остальные размеры оценены по пропорциям. За основу приняты одинаковые наружные радиусы проушин и сквозные отверстия.',
  fields:[
    f('R','Радиус левой части',33),f('lip','Начало скосов от оси',6),
    f('end','Центры пазов от оси',15),f('spacing','Между осями пазов',21),f('slot','Ширина паза',13),
    f('x','Ось ступицы',37),f('l','Между проушинами',38),f('angle','Наклон плеча',30,10,65,'°'),
    f('outer','Проушины, Ø',33),f('main','Левое отверстие, Ø',20),f('small','Правое отверстие, Ø',20),
    f('t','Толщина планки',12),f('h','Толщина плеча',18),f('height','Высота ступицы',28),
    f('rib','Толщина ребра',5),f('run','Длина ребра',14)
  ],
  build({R,lip,end,spacing,slot,x,l,angle,outer,main,small,t,h,height:H,rib,run},s){
    const d=spacing/2,v=slot/2,r=outer/2,q=main/2,w=small/2,a=angle*RAD
    check(d>v&&Math.hypot(end,d+v)<R&&end>v&&lip<R,'Оставьте перемычку между пазами. Их круглые концы должны находиться внутри диска.')
    check(x-r>lip&&l>2*r&&r>Math.max(w,q)&&r<R,'Проверьте диаметры и расстояние между осями проушин.')
    check(t<h&&h<H&&rib<2*(r-q)&&x-r-run>v-end,'Ступица должна быть выше плеча, а плечо выше планки. Проверьте размеры ребра.')
    const A:P=[x,0],B=plus(A,dir(a,l)),N=dir(a+pi/2,r),nose=x-r-run
    const phi=Math.acos(lip/R),left:P[]=[...arc([0,0],R,phi,2*pi-phi,130)]
    // The two edges of the tapered plate meet the shoulders under the boss.
    const y=Math.sqrt(R*R-lip*lip),alpha=Math.atan2(y,lip-x)-Math.acos(r/Math.hypot(x-lip,y))
    const top=plus(A,dir(-alpha,r)),lower=plus(A,N)
    left.push(top,A,lower)
    const pad:P[]=[...arc(A,r,a+pi/2,a+pi*1.5,90),...arc(B,r,a-pi/2,a+pi/2,90)]
    const plate=s.prism(left,t),arm=s.prism(pad,h),hub=s.cylinder(r,H,[...A,0],r,180)
    const root=x-Math.sqrt(r*r-rib*rib/4)
    const web=s.tunnel([[nose,0],[root,0],[root,H],[x-r,H],[nose,t]],-rib/2,rib/2)
    const slots=[-d,d].flatMap(y=>[s.cube([R+1-end,slot,t+2],[-R-1,y-v,-1]),s.cylinder(v,t+2,[-end,y,-1])])
    const solid=s.cut(s.union(plate,arm,hub,web),...slots,s.cylinder(q,H+2,[...A,-1]),s.cylinder(w,H+2,[...B,-1]))
    const body=s.read(solid),planLines=project(body,plan,.15),profile=project(body,side,.15)
    const right=B[0]+r,topY=Math.max(R,B[1]+r),edge=x+l
    return {body,metrics:[['Наклон',fmt(angle)+'°'],['Длина в плане',fmt(R+right)+' мм'],['Глубина',fmt(topY+R)+' мм'],['Объём',fmt(body.volume/1000)+' см³']],
      technical:{ra:6.3,lines:['Острые кромки притупить.','Удалить заусенцы в пазах и отверстиях.']},
      steps:[
        ['План','Постройте левую дугу. Проведите оси двух пазов и закруглите их концы полуокружностями. Из центра ступицы под заданным углом отложите расстояние до второй проушины.'],
        ['Ступень секущей','Начните след по оси нижнего паза. За его полукруглым концом сместите след на продольную ось и проведите его к центру ступицы.'],
        ['Ломаный разрез','Через центры отверстий проведите наклонный след. Из центра ступицы поверните правую ось на горизонталь. Ширину каждой проушины отложите от её новой оси. Ребро вдоль секущей оставьте без штриховки.'],
        ['Профильный вид','Перенесите с плана глубины по прямой под 45°. Высоты возьмите с главного вида. Обозначьте скрытые отверстия, шероховатость пазов и размеры.']
      ],
      draw(k){
        const g=new Plot(k),m=1/k,Y=R+41*m,Z=edge+r+R+45*m,O:P=[0,Y]
        const U=plus(O,A),V=plus(O,B),e=dir(a),n=dir(a+pi/2)
        axisKey(g,[Z,Y+topY-4*m])
        strokes(g,planLines,O)
        g.seg(-R-3*m,Y,right+15*m,Y,'axis');g.seg(0,Y-R-4*m,0,Y+R+4*m,'axis')
        g.axes(U,r);g.line(U,plus(V,times(e,r+3*m)),'axis')
        g.line(minus(V,times(n,r+3*m)),plus(V,times(n,r+3*m)),'axis')
        for(const sgn of [-1,1]){
          g.seg(-R-4*m,Y+d*sgn,-end+v+3*m,Y+d*sgn,'axis')
          g.seg(-end,Y+d*sgn-v-2*m,-end,Y+d*sgn+v+2*m,'axis')
          g.grip([-end,Y+d*sgn],'Центр паза',(dx,dy)=>({end:end-dx,spacing:spacing+sgn*2*dy}))
          g.grip([v-end,Y+d*sgn],'Паз',dx=>({slot:slot+2*dx}))
        }
        g.grip(U,'Ступица',dx=>({x:x+dx}))
        g.grip(V,'Проушина',(dx,dy)=>{
          const shift=plus(minus(B,A),[dx,dy])
          return {angle:deg(Math.atan2(shift[1],shift[0])),l:Math.hypot(...shift)}
        })
        g.grip([0,Y+R],'Радиус',(_,dy)=>({R:R+dy}))
        g.grip([x+q,Y],'Левое отверстие',dx=>({main:main+2*dx}))
        g.grip([V[0]+w,V[1]],'Правое отверстие',dx=>({small:small+2*dx}))
        g.grip([x,Y-r],'Ступица',(_,dy)=>({outer:outer-2*dy}))
        g.at(2)
        const jump=(v-end)/2
        g.seg(-R-12*m,Y+d,-R-2*m,Y+d,'cut')
        pointer(g,[-R-9*m,Y+d],[0,-1],'А',[-5,5])
        g.path([[-end,Y+d],[jump,Y+d],[jump,Y],[3*m,Y]],'cut')
        g.path([[x-6*m,Y],U,plus(U,times(e,6*m))],'cut')
        g.line(plus(V,times(e,r+2*m)),plus(V,times(e,r+12*m)),'cut')
        pointer(g,plus(V,times(e,r+9*m)),times(n,-1),'А',[5,5])
        g.path(arc(U,l,0,a),'guide')
        for(const q of [v-end,nose,x-r,x,x+r,edge])g.seg(q,Y,q,0,'guide')

        g.at(3)
        const start=v-end
        const sections:P[][]=[
          [[start,0],[start,-t],[x-r,-t],[x-r,-H],[x-q,-H],[x-q,0]],
          [[x+q,0],[x+q,-H],[x+r,-H],[x+r,-h],[edge-w,-h],[edge-w,0]],
          corners(edge+w,-h,r-w,h)
        ]
        for(const loop of sections)g.path(loop,'main',true)
        g.hatch(sections)
        g.path([[start,-t],[-R,-t],[-R,0],[start,0]])
        g.seg(-Math.sqrt(R*R-(d-v)**2),-t,-Math.sqrt(R*R-(d-v)**2),0)
        g.seg(nose,-t,x-r,-H);g.seg(x-q,-H,x+q,-H);g.seg(x-q,0,x+q,0)
        g.seg(edge-w,-h,edge+w,-h);g.seg(edge-w,0,edge+w,0)
        for(const X of [x,edge])g.seg(X,-(X===x?H:h)-4*m,X,4*m,'axis')
        g.grip([nose,-t],'Ребро',(dx,dy)=>({run:run-dx,t:t-dy}))
        g.grip([x-r,-H],'Ступица',(_,dy)=>({height:H-dy}))
        g.grip([edge+r,-h],'Плечо',(dx,dy)=>({l:l+dx,h:h-dy}))
        g.text([0,-H-12*m],'А–А',6.5)
        g.at(4)
        strokes(g,profile,[Z,0])
        g.seg(Z,-H-4*m,Z,4*m,'axis')
        g.seg(Z+B[1],-h-3*m,Z+B[1],3*m,'axis')
        for(const y of [-R,-r,0,r,B[1],topY])g.path([[right,Y+y],[Z+y,Y+y],[Z+y,0]],'guide')
        g.seg(Z-R,Y-R,Z+topY,Y+topY,'aux')
        g.dx([x-r,-H],[x+r,-H],-H-22*m,'Ø'+fmt(outer))
        g.dx([x-q,-H],[x+q,-H],-H-12*m,'Ø'+fmt(main))
        g.dx([edge-w,-h],[edge+w,-h],-H-12*m,'Ø'+fmt(small))
        g.dy([-R,0],[-R,-t],-R-12*m)
        g.dy([edge+r,-h],[edge+r,0],edge+r+11*m)
        g.dy([x+r,-H],[edge+r,0],edge+r+22*m)
        g.dx([nose,-t],[x-r,-H],12*m)
        g.dx([x,-H],[edge,-h],12*m)
        g.dx([-end,Y-d],[0,Y-R],Y-R-12*m)
        g.dx([0,Y-R],[x,Y-r],Y-R-12*m)
        g.dy([-end,Y-d],[-end,Y+d],-R-11*m)
        g.dy([-end,Y-d-v],[-end,Y-d+v],-R-22*m)
        g.radius([0,Y],R,[-R-7*m,Y+R+12*m])
        g.radius(V,r,[V[0]-3*m,Y+topY+15*m],false,false)
        const mid=(nose+x-r)/2
        g.leader([mid,Y-rib/2],[mid-4*m,Y-13*m],fmt(rib))
        const radius=l+27*m
        g.line(V,plus(U,times(e,radius+3*m)),'dim')
        const angles=arc(U,radius,0,a)
        g.path(angles,'dim');g.arrow(angles[0],angles[1]);g.arrow(angles.at(-1)!,angles.at(-2)!)
        g.text(plus(U,dir(a/2,radius+8*m)),fmt(angle)+'°',4.7,'dim')
        g.at(4,'spec')
        const tip:P=[-end-v*.4,Y-d-v],foot:P=[-R-24*m,Y-d-v-7*m]
        g.path([tip,[-end-7*m,foot[1]],[foot[0]-5*m,foot[1]]],'thin');g.arrow(tip,[-end-7*m,foot[1]])
        g.roughness(foot,3.2)
        return g
      }
    }
  }
}
