import {type V,type P,check,fmt,TAU,sq,seq,range,letter,edges,lerp,cross,minus,mix,plus,inside,dist,dot,round as precision,clamp,arc,corners as rect,clip} from './math.ts'
import {type Task,type Values,field as f,photos,pick,numberOf,count as integer,type Result} from './task.ts'
import {Plot} from './plot.ts'
import {roundSeed} from './sketchSeed.ts'
import {group,profileFields,validateProfile,readProfile} from './contours.ts'
import {type Shop} from './solid.ts'
import {type Place,trio,viewsTitle,annotate,guides} from './views.ts'
import {spatial,span,line3,ease} from './curves.ts'

const coordFields=(coords:P[],div=3,album=false)=>(album?[2,1,0]:coords.map((_,i)=>i)).flatMap((i,j)=>{
  const [x,z]=coords[i]
  const row=String(album?[1,div+1,div+3][j]:i*div+1)
  return [{...f('x'+i,'X'+row,x,-500),row,axis:'X'},{...f('z'+i,'Z'+row,z,-500),row,axis:'Z'}]
})
const spacing=pick('spacing','Промежуточные точки',['Разнести по видам','Равные деления'])
import {type Station,edgeStations,spreadStations} from './rimStations.ts'
export {spreadStations}
function rimFields(edges:number,div:number,album=false){
  return seq(edges,i=>seq((album&&i===1?2:div)-1,j=>({
    ...f('rim'+i+'_'+(j+1),'Положение точки',0,0,1,''),internal:true
  }))).flat()
}
function fraction(row:Station,poly:P[]){
  const a=poly[row.a],d=minus(poly[row.b],a)
  return dot(minus(row.pos,a),d)/dot(d,d)
}
// Minimize screen-space distance on this edge between the adjacent stations.
// Recover XYZ on the actual surface, including the far rim in the plan view.
function slideOnRim(rows:Station[],i:number,poly:P[],project:(u:P)=>P,dx:number,dy:number):Values{
  const st=rows[i]
  if(!st.key||Math.hypot(dx,dy)<1e-8)return {}
  const a=poly[st.a],b=poly[st.b]
  const start=fraction(st,poly),target=plus(project(st.pos),[dx,dy])
  const prev=rows[i-1],next=rows[i+1]
  const l=prev&&!prev.corner?fraction(prev,poly):0,r=next&&!next.corner?fraction(next,poly):1
  const gap=Math.min(1.1/dist(a,b),.4*(r-l),(start-l)*.98,(r-start)*.98)
  let lo=l+gap,hi=r-gap,best=start,cost=Infinity
  for(let n=0;n<5;n++){
    const step=(hi-lo)/24
    for(let j=0;j<=24;j++){
      const t=lo+step*j,d=dist(project(mix(a,b,t)),target)+.0001*Math.abs(t-start)
      if(d<cost){cost=d;best=t}
    }
    lo=Math.max(l+gap,best-step);hi=Math.min(r-gap,best+step)
  }
  return {[st.key]:precision(best,8)}
}
const forms=['Сфера','Конус','Цилиндр','Усечённый конус','Полусфера']
function cutout(a:Values,s:Shop,cone:boolean,shape=cone?1:0,source?:P[],album=false,N=cone?4:3):Result{
  const {r,h}=a,top=shape===2?r:shape===3?a.top:0
  const hemi=shape===4,sphere=!cone
  check(!cone||top<=r,'Радиус верхнего основания не должен превышать нижний.')
  const poly=source??seq(N,(i):P=>[a['x'+i],a['z'+i]])
  const zmin=cone||hemi?0:-r,zmax=cone?h:r
  const radius=(z:number)=>cone?lerp(r,top,z/h):Math.sqrt(Math.max(0,r*r-z*z))
  const half=([x,z]:P)=>Math.sqrt(Math.max(0,sq(radius(z))-x*x))
  const point=(p:P,sign=1):V=>[p[0],sign*half(p),p[1]]
  const round=!!source&&a.form===4
  if(poly.length){
    validateProfile(poly,'Вырез',true)
    check(poly.every(([x,z])=>z>zmin&&z<zmax&&Math.abs(x)<=radius(z)+1e-6),
      'Вершина выреза за контуром. Увеличьте радиус или сдвиньте вырез внутрь. Для открытых пазов используйте конструктор деталей.')
  }
  const sphereBlank=sphere?s.sphere(r,[0,0,0],144):null
  const blank=cone?s.cylinder(r,h,[0,0,0],top,192):hemi?s.trim(sphereBlank!,[0,0,1],0):sphereBlank!
  const body=s.read(poly.length?s.cut(blank,s.tunnel(poly,-r-1,r+1)):blank)
  // The two rims lie on y = ±sqrt(r(z)^2 - x^2). A corner creates a straight generator.
  const divisions=a.divisions??3
  // Keep the vertex keys from older projects. On the album triangle the
  // numbering starts at the low vertex, runs up the right side and returns
  // along the left. The top edge has a station at the vertical centre line.
  const stations:Station[]=round?seq(4*divisions,i=>({
    pos:poly[Math.round(i*poly.length/(4*divisions))],a:0,b:0,corner:i%divisions===0
  })):edgeStations(poly,divisions,album)
  if(!round&&!a.spacing)spreadStations(stations,poly,point,album?1.9:4.3)
  for(const [i,st] of stations.entries())if(!st.corner&&st.key){
    if(a[st.key])st.pos=mix(poly[st.a],poly[st.b],a[st.key])
    const t=fraction(st,poly)
    check(t>fraction(stations[i-1],poly)+1e-6&&t<1-1e-6,'Соседние точки на кромке должны идти по порядку.')
  }
  const numbered=stations.map(({pos},i)=>({p:point(pos),q:point(pos,-1),label:String(i+1),index:i}))
  const cornerLabels=numbered.filter((_,i)=>stations[i].corner)
  // Constrain a change on any view to a point on the surface, using the
  // original branch when recovering a missing coordinate.
  function movePoint(i:number,view:number,sign:number,dx:number,dy:number):Values{
    if(!stations[i].corner&&stations[i].key){
      return slideOnRim(stations,i,poly,pos=>{
        const [x,y,z]=point(pos,sign)
        return view===0?[x,-z]:view===1?[x,y]:[y,-z]
      },dx,dy)
    }
    const [x,y,z]=point(stations[i].pos,sign)
    const X=view===2?Math.sign(x||1)*Math.sqrt(Math.max(0,sq(radius(z-dy))-sq(y+dx))):x+dx
    const radial=Math.hypot(X,y+dy)
    const Z=view!==1?z-dy:cone?(top===r?z:h*(r-radial)/(r-top)):Math.sign(z||1)*Math.sqrt(Math.max(0,r*r-radial*radial))
    if(source&&[1,2,4].includes(a.form))return {cx:a.cx+X-x,cz:a.cz+Z-z}
    const station=stations[i]
    const changed=station.corner?[station.a]:[station.a,station.b]
    const key=a.form===5?'profile':a.form===3?'trap':'triangle'
    const values:Values={}
    for(const j of changed){
      values[source?key+'0_'+j:'x'+j]=poly[j][0]+X-x
      values[source?key+'1_'+j:'z'+j]=poly[j][1]+Z-z
    }
    return values
  }
  const count=round?6:256
  const rims=[1,-1].flatMap(sign=>edges(poly).map(([u,v])=>seq(count+1,i=>point(mix(u,v,ease(i,count)),sign))))
  const generators=round?[]:poly.map(p=>line3(point(p),point(p,-1),512))
  const upper=top
  function visible(p:V,top:boolean){
    const [x,y,z]=p,near=top?(cone?(r===upper?h:h*Math.min(1,(r-Math.hypot(x,y))/(r-upper))):Math.sqrt(Math.max(0,r*r-x*x-y*y))):Math.sqrt(Math.max(0,sq(radius(z))-y*y))
    const d=top?z:-x
    if(near<=d+.00008*r)return 1
    const limits=span(poly,top?0:1,top?x:z)
    if(!limits)return 0
    const [lo,hi]=top?limits:[-limits[1],-limits[0]]
    return +(d>=lo-.0001&&near<=hi+.0001)
  }
  const auxZ=poly.length?lerp(Math.min(...poly.map(p=>p[1])),Math.max(...poly.map(p=>p[1])),a.level/100):lerp(zmin,zmax,a.level/100)
  const hit=span(poly,1,auxZ)??[]
  const chord=hit.map(x=>point([x,auxZ]))
  return {
    body,seed:roundSeed(shape,a,poly,round),curves:rims,title:forms[shape]+(poly.length?'|с вырезом':''),
    table:!poly.length?[['Радиус','Уровень Z','Радиус сечения'],[fmt(r),fmt(auxZ),fmt(radius(auxZ))]]:[['Точка','X','Z','Глубина ±Y'],...cornerLabels.map(({p:[x,y,z],label})=>[label,fmt(x),fmt(z),fmt(y)])],
    metrics:[['Радиус сечения',fmt(radius(auxZ))+' мм'],...numbered.map(({p,label})=>['Хорда '+label,fmt(p[1]*2)+' мм'])],
    steps:[
      ['Опорные точки',!poly.length?'Проведите оси и очерки тела по указанным размерам.':
        (round?'Постройте окружность выреза и разделите её на равные дуги. ':
        'Нанесите вершины выреза в порядке обхода. Это точки '+cornerLabels.map(p=>p.label).join(', ')+'. '+(!a.spacing&&!round&&divisions>1?'Между вершинами возьмите промежуточные точки. Сверьте расстояния на плане и сбоку. На тесных участках выберите соседнюю образующую. ':album?'Разделите боковые стороны на равные части. На верхней стороне отметьте пересечение с осью Z или середину, если ось не пересекает отрезок. ':divisions===1?'':'Разделите каждую сторону на равные части. '))+'Пронумеруйте точки на главном виде.'],
      ['Горизонтальные сечения','Через отметку '+fmt(auxZ)+' мм на оси проведите горизонталь до очерка. Возьмите циркулем расстояние от оси до очерка. На плане из центра основания проведите окружность этим радиусом.'+(poly.length?' Повторите для высот остальных точек.':'')],
      ['Вид сверху',!poly.length?'Проведите окружность горизонтального сечения на виде сверху.':'Из каждой точки опустите перпендикуляр к оси X. Обе встречи с окружностью её уровня дадут точки ближней и дальней кромок. На ближней кромке оставьте номер, на дальней поставьте штрих. В точке касания подпись одна. Соедините точки по порядку.'],
      ['Вид слева',!poly.length?'Перенесите высоту сечения и вычертите его диаметр на профильном виде.':'Проведите горизонтали от точек главного вида. С плана перенесите глубины через прямую под 45°. Сохраните обозначения с плана. Точки со штрихом лежат слева от оси симметрии. Сверьте видимость по плану и покажите скрытые участки штриховой линией.']
    ] as [string,string][],
    draw(k:number){
      const g=new Plot(k),box:[number,number,number,number,number,number]=[-r,r,-r,r,zmin,zmax],
        views=trio(k,box,33),[F,T,S]=views
      viewsTitle(g,views,box,undefined,cone&&top===r?12:24)
      const outline=(q:Place)=>{
        const [x,y]=q.o
        g.seg(x,y-zmax-4/k,x,y-zmin+4/k,'axis')
        if(!cone&&!hemi)g.seg(x-r-4/k,y,x+r+4/k,y,'axis')
        if(q===F){
          if(cone)g.path([[-r,0],[-top,-h],[top,-h],[r,0]],'main',true)
          else if(hemi)g.path(arc([0,0],r,Math.PI,TAU,200),'main',true)
          else g.circle([0,0],r)
        }else{
          const keep=([, ,z]:V)=>inside([0,z],poly)?-1:1
          if(cone){
            g.seg(x-r,0,x+r,0)
            if(top>0)g.seg(x-top,-h,x+top,-h)
            for(const sign of [-1,1])spatial(g,line3([0,sign*r,0],[0,sign*top,h],1000),S,keep,'main')
          }else{
            if(hemi)g.seg(x-r,0,x+r,0)
            spatial(g,seq(hemi?801:1601,i=>[0,r*Math.cos(i*TAU/1600),r*Math.sin(i*TAU/1600)]),S,keep,'main')
          }
        }
      }
      outline(F);outline(S)
      g.axes(T.o,r)
      if(cone||hemi){g.circle(T.o,r);if(top&&top!==r)g.circle(T.o,top)}
      else spatial(g,seq(1601,i=>[r*Math.cos(i*TAU/1600),r*Math.sin(i*TAU/1600),0]),T,([x])=>inside([x,0],poly)?-1:1,'main')
      g.path(poly.map(([x,z])=>[x,-z]),'answer',true)
      const attach=(q:Place,j:number)=>{
        const labels:[P,string][]=[]
        for(const mark of numbered){
          const name=mark.label
          const p=q.pt(mark.p),back=q.pt(mark.q)
          labels.push([p,name])
          g.grip(p,name,(dx,dy)=>movePoint(mark.index,j,1,dx,dy))
          if(j&&dist(p,back)>1e-6){
            g.grip(back,name+'′',(dx,dy)=>movePoint(mark.index,j,-1,dx,dy))
            labels.push([back,name+'′'])
          }
        }
        annotate(g,labels)
      }
      attach(F,0)
      g.grip([-r,0],'R',dx=>({r:r-dx}))
      g.grip([r,0],'R',dx=>({r:r+dx}))
      if(cone)g.grip([0,-h],'H',(_,dy)=>({h:h-dy}))
      g.at(2)
      const samples=[...numbered.map(row=>row.p),...chord]
      guides(g,views,samples.flatMap(([x,y,z]):V[]=>[[x,y,z],[x,-y,z]]))
      const levels=new Set<number>(),radii=new Set<number>()
      for(const [, ,z] of samples){
        const radiusAt=radius(z)
        const levelKey=Math.round(z*10000),radiusKey=Math.round(radiusAt*10000)
        if(!levels.has(levelKey)){
          g.seg(-radiusAt,-z,radiusAt,-z,'aux')
          levels.add(levelKey)
        }
        if(!radii.has(radiusKey)&&Math.abs(radiusAt-radius(auxZ))>.12/k){
          g.circle(T.o,radiusAt,'aux')
          g.seg(-radiusAt,-z,-radiusAt,T.o[1],'guide')
          radii.add(radiusKey)
        }
      }
      const ra=radius(auxZ)
      const total=poly.length?Math.max(...poly.map(p=>p[1]))-Math.min(...poly.map(p=>p[1])):zmax-zmin
      g.grip([0,-auxZ],'Сечение',(_,dy)=>({level:clamp(a.level-100*dy/total,1,99)}))
      g.circle(T.o,ra,'aux')
      g.seg(-ra,-auxZ,ra,-auxZ,'aux')
      g.seg(S.o[0]-ra,-auxZ,S.o[0]+ra,-auxZ,'aux')
      const [u=0,v=0]=hit
      for(const [x,y,z] of chord){
        g.point([x,-z],'',[0,0],'aux')
        for(const yy of [y,-y]){
          g.point(T.pt([x,yy,z]),'',[0,0],'aux')
          g.point(S.pt([x,yy,z]),'',[0,0],'aux')
        }
      }
      // The extra section is a construction, separated from the required views.
      g.at(2,'aux')
      const O:P=[S.o[0]+2*r+28/k,(-zmax+T.o[1]+r)/2]
      g.text(plus(O,[0,-ra-10/k]),'Сечение на высоте '+fmt(auxZ)+' мм',4.7,'aux')
      g.axes(O,ra)
      const outer=arc([0,0],ra,0,TAU,360).slice(0,-1)
      const halves=hit.length?[clip(outer,p=>u-p[0]),clip(outer,p=>p[0]-v)]:[outer]
      const loops=halves.filter(loop=>loop.length>2).map(loop=>loop.map(p=>plus(O,p)))
      for(const loop of loops)g.path(loop,'main',true)
      g.hatch(loops)
      if(hit.length)for(const d of [-1,1]){
        const arcs=seq(101,i=>{const x=lerp(u,v,ease(i,100));return plus(O,[x,d*half([x,auxZ])])})
        g.path(arcs,'hidden')
      }
      g.text(plus(O,[0,ra+9/k]),'R'+fmt(ra),4.5,'aux')
      for(const [j,q] of [T,S].entries()){
        g.at(3+j)
        for(const path of [...rims,...generators])spatial(g,path,q,p=>visible(p,!j))
        attach(q,j+1)
      }
      g.at(4)
      if(cone){g.dy([-r,0],[-top,-h],-r-11/k);if(top&&top!==r)g.dx([-top,-h],[top,-h],-h-11/k,'Ø'+fmt(2*top));g.dx([-r,0],[r,0],10/k,'Ø'+fmt(2*r))}
      else g.diameter([0,0],r,[-r-3/k,-r-4/k],1,'Сфера Ø'+fmt(2*r))
      return g
    }
  }
}
const divisions=integer('divisions','Делений на сторону',3,1,6)
const level=f('level','Уровень в вырезе',55,1,99,'%')
function sphere(variant:string,r:number,points:P[],source:Task['source'],assumption:string):Task{
  const album=variant==='09',d=album?{...divisions,value:5,label:'Делений боковой стороны'}:divisions
  const schema=(v:Values={})=>[f('r','Радиус сферы',r),...coordFields(points,v.divisions??d.value,album),d,spacing,level,...rimFields(3,numberOf(v,'divisions',d.value,1,6),album)]
  return {id:variant+'-3',variant,no:'3',name:'Сфера с вырезом',scale:2.5,accuracy:'estimate',source,assumption,
    prompt:'Построить комплексный чертёж сферы с треугольным сквозным вырезом. Найти обе кромки и их видимость.',
    fields:schema(),schema,build:(a,s)=>cutout(a,s,false,0,undefined,album)}
}
const coneFields=(v:Values={})=>[f('r','Радиус основания',25),f('h','Высота',50),...coordFields([[-12,6],[-4,28],[6,28],[16,6]],v.divisions),divisions,spacing,level,...rimFields(4,numberOf(v,'divisions',3,1,6))]
const hexFields=(v:Values={})=>[f('r','Радиус основания',18),f('h','Высота',42),
  ...coordFields([[0,8],[9,15],[9,25],[0,32],[-9,25],[-9,15]],v.divisions??2),
  {...divisions,value:2},spacing,level,...rimFields(6,numberOf(v,'divisions',2,1,6))]
export const rotation:Task[]=[
  sphere('09',15,[[-13,7],[7,7],[-4,-7]],[photos.v9,[158,1219,1480,482]],
    'Радиус и координаты взяты по карандашным пометкам и пропорциям. Отсчёт от центра сферы, X вправо, Z вверх. Принят сквозной вырез.'),
  {id:'15-3',variant:'15',no:'3',name:'Конус с вырезом',scale:2,source:[photos.v15,[0,1440,1600,734]],
    accuracy:'estimate',assumption:'Размеры трапеции и конуса оценены по пропорциям. Начало координат в центре основания, X вправо, Z вверх. Принят сквозной вырез.',
    prompt:'Построить комплексный чертёж конуса с трапециевидным вырезом. Найти обе кромки и их видимость.',
    fields:coneFields(),schema:coneFields,
    build:(a,s)=>cutout(a,s,true)},
  {id:'21-3',variant:'21',no:'3',name:'Цилиндр с шестигранным вырезом',scale:2.5,source:[photos.v21,[82,477,842,267]],
    accuracy:'estimate',assumption:'Размеры цилиндра и шестиугольника оценены по фото. Вырез проходит насквозь. Начало координат в центре основания, X вправо, Z вверх.',
    prompt:'Построить три вида цилиндра с шестигранным отверстием. Определить обе кромки выреза и их видимость.',
    fields:hexFields(),schema:hexFields,build:(v,s)=>cutout(v,s,true,2,undefined,false,6)},
  sphere('24',30,[[-18,24],[9,24],[9,-15]],[photos.v24,[0,466,948,328]],
    'Точка 1 лежит на очерке сферы. Начало координат в центре, X вправо, Z вверх. Размеры оценены по пропорциям, вырез принят сквозным.')
]

const cutTypes=['Треугольник','Прямоугольник','Ромб','Трапеция','Круг','Свой контур','Без выреза']
function spinning(v:Values={}){
  const shape=numberOf(v,'shape',0,0,4),form=numberOf(v,'form',0,0,6),sphere=shape===0||shape===4
  const fs=[pick('shape','Тело',forms),f('r',sphere?'Радиус сферы':'Нижний радиус',30)]
  if(!sphere)fs.push(f('h','Высота',60))
  if(shape===3)fs.push(f('top','Верхний радиус',15))
  const part=[pick('form','Форма',cutTypes)]
  if(form===5)part.push(...profileFields(v,'profile',[[-12,6],[14,6],[6,23],[-7,23]],'XZ',9))
  else if(form===0)part.push(...profileFields(v,'triangle',[[-13,19],[12,19],[-5,3]],'XZ',3).slice(1))
  else if(form===3)part.push(...profileFields(v,'trap',[[-12,4],[-4,23],[6,23],[16,4]],'XZ',4).slice(1))
  else if(form!==6){
    part.push(f('cx','Центр по X',0,-500),f('cz','Центр по Z',13,-500))
    if(form===4)part.push(f('radius','Радиус отверстия',9))
    else part.push(f('width','Ширина',22),f('height','Высота',16))
  }
  for(const field of part)if(field.row){
    field.row=String(1+(field.row.charCodeAt(0)-65)*(v.divisions??3))
    field.label=field.axis+field.row
  }
  if(form!==6)part.push({...divisions,label:form===4?'Делений на четверть':'Делений на сторону'})
  if(form!==4&&form!==6)part.push(spacing)
  part.push({...level,label:form===6?'Уровень по высоте':'Уровень в вырезе'})
  if(form!==4&&form!==6)part.push(...rimFields(form===5?numberOf(v,'profileCount',4,3,9):form===0?3:4,numberOf(v,'divisions',3,1,6)))
  return [...group('Тело вращения',fs),...group('Сквозной вырез',part,
    'X вправо, Z вверх. Отсчёт от центра '+(shape===0?'сферы.':'нижнего основания.'))]
}
export const rotationTask:Task={
  id:'rotation',variant:'own',no:'4',name:'Тело вращения',accuracy:'input',assumption:'',scale:2,
  prompt:'Задайте радиус и контур выреза на главном виде. Уровень плоскости можно менять.',
  fields:spinning(),schema:spinning,
  build(v,s){
    const {cx:x,cz:z,width:w,height:h,form,shape}=v
    const poly:P[]=form===0?readProfile(v,'triangle',3):
      form===1?rect(x-w/2,z-h/2,w,h):
      form===2?[[x-w/2,z],[x,z-h/2],[x+w/2,z],[x,z+h/2]]:
      form===3?readProfile(v,'trap',4):
      form===4?arc([x,z],v.radius,0,TAU,128).slice(0,-1):
      form===5?readProfile(v,'profile'):[]
    return cutout(v,s,shape!==0&&shape!==4,shape,poly)
  }
}

