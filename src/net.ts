import {type V,type P,check,fmt,TAU,seq,range,lerp,arc,dir,polar,plus,bounds,deg,RAD,simplify,mix,dist,minus,times,letter,inside,clamp} from './math.ts'
import {type Task,photos,field as f,pick,type Values} from './task.ts'
import {netSeed} from './sketchSeed.ts'
import {Plot} from './plot.ts'
import {annotate,xyz} from './views.ts'

export const netId=(id:string)=>id==='net'||id==='09-5'||id==='21-5'
export function netDimensions(v:Values){
  const distanceMode=v.given===0
  const slope=Math.abs(Math.tan(v.a*RAD))
  if(distanceMode)check(slope>.0000001,'При нулевом наклоне выберите ввод по высоте среза на оси.')
  const r=distanceMode?v.diameter/2:v.r
  const z=distanceMode?v.distance*slope:v.z
  return {r,z,distanceMode}
}
// When a user changes the input method, preserve the physical cut.
export function convertNet(v:Values,given:number){
  if(v.given===given)return v
  const {r,z}=netDimensions(v),slope=Math.abs(Math.tan(v.a*RAD))
  if(given===1)return {...v,given,r,z}
  check(slope>0&&Number.isFinite(z/slope)&&z/slope<=3000,'Для ввода по расстоянию задайте ненулевой угол и расстояние до 3000 мм.')
  return {...v,given,diameter:2*r,distance:z/slope}
}
function netFields(v:Values={}){
  const distanceMode=(v.given??0)===0
  return [pick('type','Тело',['Конус','Цилиндр']),pick('given','Дано',['Расстояние до оси','Высота среза']),
    distanceMode?f('diameter','Диаметр основания',80,.2,1000):f('r','Радиус основания',40),
    f('h','Полная высота',v.type===1?100:80),f('a','Угол среза',40,-80,80,'°'),
    distanceMode?f('distance','До оси',70,.1,3000):f('z','Срез на оси',53),
    pick('n','Число делений',['8','12','16','24','32'],1),
    pick('method','Перенос',['Хорда циркулем','По длине дуги'])]
}
export function development(v:Values){
  const {h,a,type,n=1,method=0}=v,{r,z}=netDimensions(v)
  const cone=type===0,t=Math.tan(a*RAD),L=Math.hypot(r,h),angle=TAU*r/L
  check(z>r*Math.abs(t)&&h>z&&(cone||h>z+r*Math.abs(t)),
    'Секущая должна пройти выше основания и ниже вершины или верхней кромки цилиндра. Проверьте высоту среза и угол.')
  const radius=(u:number)=>cone?r*(1-u/h):r
  const height=(theta:number)=>{
    const shift=r*Math.cos(theta)*t
    return (z+shift)/(1+(cone?shift/h:0))
  }
  const rim=(theta:number):V=>{
    const u=height(theta)
    return [...dir(theta,radius(u)),u]
  }
  const flat=(theta:number,cut=true):P=>{
    const u=cut?height(theta):0
    return cone?dir(Math.PI/2+(theta/TAU-.5)*angle,L*(1-u/h)):[r*theta,h-u]
  }
  const lid=(theta:number):P=>{
    const [x,y]=rim(theta)
    return [x/Math.cos(a*RAD),y]
  }
  const N=[8,12,16,24,32][n],chord=2*r*Math.sin(Math.PI/N)
  const pitch=method===0?2*Math.asin(chord/(2*L)):angle/N
  const spacing=method===0?chord:TAU*r/N
  const sign=a<0?-1:1
  const theta=(i:number)=>sign===1?Math.PI-TAU*i/N:TAU*i/N
  const heading=cone?Math.PI/2-Math.min(.55,Math.max(0,(Math.PI-pitch*N/2)*.7)):Math.PI/2
  const spoke=(i:number)=>heading+(N/2-i)*pitch
  const developed=(i:number,cut=true):P=>{
    const u=cut?height(theta(i)):0
    return cone?dir(spoke(i),L*(1-u/h)):[i*spacing,h-u]
  }
  return {cone,t,L,angle,radius,height,rim,flat,lid,N,chord,pitch,spacing,sign,theta,heading,spoke,developed}
}

export const net:Task={
  id:'09-5',variant:'09',no:'5',name:'Развёртка',title:'Развёртка|усечённого тела',
  prompt:'Построить развёртку усечённого конуса или цилиндра.',
  source:[photos.v9,[62,2380,1620,180]],example:[photos.net,[0,630,1920,1460]],accuracy:'partial',
  assumption:'Для примера взяты данные из тетради. Высота читается неясно, принято 80 мм. Сверьте значения со своим заданием.',
  fields:netFields(),schema:netFields,
  scale:1,
  build(v,s){
    const {h,a,method,distance}=v,{r,z,distanceMode}=netDimensions(v)
    const radiusPatch=(n:number):Values=>distanceMode?{diameter:2*n}:{r:n}
    const cutPatch=(n:number):Values=>distanceMode?{distance:n/Math.abs(t)}:{z:n}
    const {cone,t,L,height,rim,lid,N,chord,pitch,spacing,sign,theta,heading,spoke,developed}=development(v)
    const body=s.read(s.trim(s.cylinder(r,h,[0,0,0],cone?0:r,192),[t,0,-1],-z/Math.hypot(1,t)))
    const sample=<T>(fn:(i:number)=>T)=>seq(721,i=>fn(N*i/720))
    const contour=sample(i=>rim(theta(i))),top=sample(i=>lid(theta(i)))
    const [xmin,ymin,xmax,ymax]=bounds(top),major=(xmax-xmin)/2,minor=(ymax-ymin)/2
    const outer=sample(i=>developed(i,false)),cut=sample(i=>developed(i))
    const d=dir(heading),normal:P=[-d[1],d[0]]
    const mid=N/2
    const baseCenter=plus(developed(mid,false),times(d,r))
    let lidCenter=minus(developed(mid),times(d,major))
    const truePoint=(q:P):P=>plus(lidCenter,plus(times(d,(q[0]-(xmax+xmin)/2)*sign),times(normal,q[1])))
    const band=[...outer,...cut.toReversed()]
    const detached=top.some((p,i)=>Math.abs(i-360)>8&&inside(truePoint(p),band))
    if(detached){
      // For very broad sectors the true section would overlap the seam.
      const [left,up,right]=bounds(band)
      lidCenter=[(left+right)/2,up-major-r*.25]
    }
    const outline=top.map(truePoint),base=arc(baseCenter,r)
    const [left,up,right,bottom]=bounds([...band,...outline,...base])
    const name=(i:number)=>letter(Math.min(i,N-i))+(i>mid&&i<N?'′':'')
    const label=(i:number)=>String(i%N+1)
    const chordMode=method===0
    return {body,seed:netSeed(v,r,rim),curves:[contour],title:cone?'Развёртка|усечённого конуса':'Развёртка|усечённого цилиндра',
      note:chordMode?'Хорды переносятся циркулем, как на учебном чертеже. Для раскроя выберите перенос по длине дуги.':'Развёртка построена по длине дуги без припусков.',
      metrics:[
        ['Срез на оси',fmt(z)+' мм'],['Хорда',fmt(chord)+' мм'],['Длина окружности',fmt(TAU*r)+' мм'],
        ...(cone?[['Образующая',fmt(L)+' мм'],['Угол сектора',fmt(deg(pitch*N))+'°']]:[['Шаг',fmt(spacing)+' мм']]),
        ['Оси среза',fmt(major*2)+' × '+fmt(minor*2)+' мм'],
        ...range(N).map(i=>[name(i)+' · '+label(i),fmt(height(theta(i))*(cone?L/h:1))+' мм'])
      ],
      steps:[
        ['Основание и срез','Постройте главный вид и окружность основания на плане. '+(distanceMode?
          (sign>0?'От оси влево по основанию отложите ':'От оси вправо по основанию отложите ')+fmt(distance)+' мм. Из этой точки проведите секущую под углом '+fmt(Math.abs(a))+'° к основанию.':
          'Проведите секущую через точку на оси на высоте '+fmt(z)+' мм.')+' Разделите окружность на '+N+' равных частей и пронумеруйте их.'],
        ['Образующие','Проведите из делений линии связи на главный вид. '+(cone?'Соедините их концы с S. Засеките пересечения с плоскостью среза. Перенесите их горизонталями на крайнюю образующую. На ней циркулем берут истинные длины от вершины.':'Проведите из оснований вертикали до среза. Возьмите циркулем их высоты.')+' Верните точки среза на план.'],
        ['Перенос на развёртку',(cone?'Радиусом полной образующей проведите дугу. ':'Начертите прямую основания. ')+(chordMode?'Возьмите циркулем хорду между точками 1 и 2 на плане. Отложите её последовательно '+N+' раз.':'Отложите длину окружности и разделите её на равные части.')+(cone?' Соедините засечки с вершиной и отложите истинные длины от S.':' На перпендикуляры перенесите высоты от основания.')+' Проведите плавную кривую через точки среза.'],
        ['Натуральная величина','Возьмите наклонный отрезок сечения за большую ось. Через точки на нём проведите перпендикуляры и отложите в обе стороны расстояния до оси с плана. Обведите эллипс. Пристройте круг основания к внешней границе развёртки.']
      ],
      table:[[distanceMode?'Ø':'R','H',distanceMode?'До оси':'Срез на оси','Угол'],[fmt(distanceMode?r*2:r),fmt(h),fmt(distanceMode?distance:z),fmt(a)+'°'],
        ['Хорда','Деления','Большая ось','Малая ось'],[fmt(chord),String(N),fmt(major*2),fmt(minor*2)]],
      draw(k){
        const g=new Plot(k),m=1/k,T:P=[0,r+(distanceMode?36:29)*m],S:P=[0,-h]
        const p1=(i:number)=>polar(T,theta(i),r)
        const p2=(i:number):P=>[p1(i)[0],0]
        const fp=([x,,z]:V):P=>[x,-z]
        const section=(i:number)=>fp(rim(theta(i)))
        const onPlan=(i:number):P=>{const [x,y]=rim(theta(i));return plus(T,[x,y])}
        xyz(g,[r+17*m,(distanceMode?22:16)*m],-r-10*m,T[1]+r+9*m,-h-6*m)
        if(cone){
          g.path([[-r,0],S,[r,0]],'main',true)
          g.point(S,'S',[0,-5])
          g.grip(S,'H',(_,dy)=>({h:h-dy}))
        }else g.rect(-r,-h,2*r,h)
        g.seg(0,-h-3*m,0,4*m,'axis')
        g.circle(T,r);g.axes(T,r)
        g.line(section(0),section(mid),'answer')
        if(distanceMode){
          const origin:P=[-sign*distance,0],target=section(0)
          const angle0=sign>0?0:Math.PI,angle1=angle0-a*RAD
          const markRadius=Math.min(16*m,(distance-r)*.68)
          g.at(1,'aux')
          g.line(origin,[-sign*r,0],'aux')
          g.line(origin,target,'aux')
          g.path(arc(origin,markRadius,angle0,angle1,32),'aux')
          const note=polar(origin,(angle0+angle1)/2,markRadius+6*m)
          g.text(note,fmt(Math.abs(a))+'°',4.35,'aux','middle',0,note)
          g.at(1)
          g.dx(origin,[0,0],14*m)
          g.grip(origin,'До оси',dx=>({distance:distance-sign*dx}))
        }
        g.grip([0,-z],'Срез на оси',(_,dy)=>cutPatch(z-dy))
        g.grip(section(mid),'Угол',(dx,dy)=>{
          const [x,y]=section(mid)
          return {a:deg(Math.atan(distanceMode?(-y-dy)/(x+dx+sign*distance):(-y-dy-z)/(x+dx)))}
        })
        g.grip(p1(0),'R',dx=>radiusPatch(r-sign*dx))
        g.grip(p1(mid),'R',dx=>radiusPatch(r+sign*dx))
        g.path(seq(N,p1),'aux',true)
        g.line(p1(0),p1(1),'thin')
        for(let i=0;i<N;i++){
          g.point(p1(i))
          const radial=dir(theta(i))
          g.grip(p1(i),label(i),(dx,dy)=>radiusPatch(r+radial[0]*dx+radial[1]*dy))
          const extra=(r*k+5)*TAU/N<6&&i%2?5:0
          g.text(polar(T,theta(i),r+(5+extra)*m),label(i),4.3,'mark','middle',0,p1(i))
        }
        g.at(2)
        const names:[P,string][]=[]
        for(let i=0;i<N;i++){
          const b=p1(i),p=section(i),u=onPlan(i)
          // A mark on the sloping edge slides along its own generator.
          // Preserve the plane angle and transfer the new cut to the other views.
          const slide=(dx:number,dy:number)=>{
            const newHeight=-p[1]-dy
            const x=(cone?1-newHeight/h:1)*p1(i)[0]
            return cutPatch(newHeight-x*t)
          }
          if(i!==mid&&i<=mid)g.grip(p,name(i),slide)
          if(cone)g.grip(u,name(i),(dx,dy)=>{
            const radial=dir(theta(i)),rho=dist(T,u)+radial[0]*dx+radial[1]*dy
            return cutPatch(h*(1-rho/r)-rho*radial[0]*t)
          })
          g.line(T,b,'aux')
          g.line(p2(i),b,'guide')
          g.line(p,u,'guide')
          if(i<=mid){
            g.line(p2(i),cone?S:[p2(i)[0],-h],'aux')
            if(cone){
              const limit=r*(1+p[1]/h)
              const q:P=[-sign*limit,p[1]]
              g.line(p,q,'guide');g.point(q,'',[0,0],'aux')
            }
            const text=label(i)+(i&&i!==mid?'('+label(N-i)+')':'')
            g.point(p2(i))
            if(N<=16||i%2===0){
              const row=N<=16?i:i/2
              g.text(plus(p2(i),[0,(row%2?10:4.5)*m]),text,3.85,'mark','middle',0,p2(i))
            }
            if(N<=16||i%2===0)names.push([p,name(i)])
            else g.point(p)
          }
          if(N<=16||i%2===0)names.push([u,name(i)])
          else g.point(u)
        }
        g.path(simplify(contour.map(([x,y])=>plus(T,[x,y])),.008*m),'answer')
        annotate(g,names)
        g.at(3)
        const o:P=[r+45*m-left,(T[1]+r-h-bottom-up)/2]
        const move=(p:P)=>plus(o,p)
        g.path(simplify(outer.map(move),.007*m),'answer')
        g.path(simplify(cut.map(move),.007*m),'answer')
        for(let i=0;i<=N;i++){
          const B=move(developed(i,false)),A=move(developed(i)),rad=cone?spoke(i):Math.PI/2
          g.line(A,B,i===0||i===N?'main':'thin')
          g.grip(A,name(i),(dx,dy)=>{
            const dir=cone?spoke(i):Math.PI/2
            const change=dx*Math.cos(dir)+dy*Math.sin(dir)
            const newHeight=height(theta(i))-change*(cone?h/L:1)
            const newRadius=cone?r*(1-newHeight/h):r
            return cutPatch(newHeight-newRadius*Math.cos(theta(i))*t)
          })
          g.point(B);g.point(A)
          const gap=spacing*k<5.4&&i%2?9.8:5
          const proposed=Math.abs(i-mid)>1?polar(B,rad,gap*m):B
          g.text(proposed,label(i),4.15,'mark','middle',0,B)
          if(i!==mid&&(N<=16||i%2===0))g.text(A,name(i),4.1,'mark','middle',0,A)
          if(chordMode&&cone&&i<N)g.line(B,move(developed(i+1,false)),'aux')
        }
        g.line(move(developed(0,false)),move(developed(1,false)),'thin')
        g.at(4)
        const O=move(lidCenter),C=move(baseCenter)
        g.circle(C,r)
        const axis=(p:P,d:P,length:number)=>g.line(plus(p,times(d,length+3*m)),minus(p,times(d,length+3*m)),'axis')
        axis(C,d,r);axis(C,normal,r)
        axis(O,d,major);axis(O,normal,minor)
        g.path(simplify(outline.map(move),.008*m),'answer',true)
        const cuts:[P,string][]=[]
        for(let i=0;i<N;i++){
          const point=move(truePoint(lid(theta(i))))
          if(i<=mid){
            const along=(lid(theta(i))[0]-(xmax+xmin)/2)*sign
            const c=plus(O,times(d,along))
            g.line(plus(c,times(normal,minor+3*m)),minus(c,times(normal,minor+3*m)),'guide')
          }
          if(N<=16||i%2===0)cuts.push([point,name(i)])
          else g.point(point)
        }
        annotate(g,cuts)
        return g
      }
    }
  }
}
export const nets=[net]

