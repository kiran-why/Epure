import {numberedPoints,pointName,projectedNames} from './notation.ts'
import {coordinateRows,stations,stationFields,translateAt} from './construction.ts'
import {type Task,type Field,type Result,type Values,pick,count,numberOf,field as f} from './task.ts'
import {primitiveFields,primitive,type Part,shapes} from './primitives.ts'
import {type V,type P,seq,fmt,check,dot3,dot,plus,minus,times,mix3,sub3,dist,unique,clamp,lerp} from './math.ts'
import {type Edge,type Mesh,type Shop,meshEdges} from './solid.ts'
import {paths,project,front,plan,side,strokes,type Stroke} from './project.ts'
import {trio,guides,annotate,viewsTitle,meshBox} from './views.ts'
import {Plot} from './plot.ts'
import {group} from './contours.ts'

export function trace(m:Mesh,filter:(edge:Edge)=>boolean){
  const pairs=meshEdges(m,.00005).filter(filter).map(({i,j}):[number,number]=>[i,j])
  return paths(pairs,String).map(ids=>ids.map(i=>m.v[i]))
}
const precision=.105
export function crossing(v:Values,s:Shop):Result{
  const parts=[primitive(s,v,'a'),primitive(s,v,'b')]
  const [first,second]=parts
  const a=s.tag(first.solid),b=s.tag(second.solid)
  const whole=s.union(a,b),body=s.read(whole)
  const delta=a.volume()+b.volume()-body.volume
  check(delta>1e-6,'Тела не пересекаются по объёму. Сблизьте центры или измените размеры.')
  check(delta<Math.min(a.volume(),b.volume())-1e-6,'Одно тело находится внутри другого. Сместите центр, чтобы пересеклись поверхности.')
  const owners=body.owners!
  const firstID=a.originalID()
  const cap=(i:number)=>{
    const spec=owners[i]===firstID?first:second
    return spec.caps&&Math.abs(dot3(body.normals[i],spec.axis))>1-.000001
  }
  const seam=({a,b}:Edge)=>b>=0&&owners[a]!==owners[b]&&
    dot3(body.normals[a],body.normals[b])<1-1e-9&&(!v.lateral||!cap(a)&&!cap(b))
  const curves=trace(body,seam)
  check(curves.length,'Линия пересечения боковых поверхностей не найдена. Включите основания или сдвиньте одно тело.')
  const meshA=s.read(a),meshB=s.read(b)
  const projections=[front,plan,side].map(q=>({
    shape:project(body,q,precision,undefined,seam),
    first:project(meshA,q,precision),
    second:project(meshB,q,precision),
    curve:project(body,q,precision,seam)
  }))
  const box=meshBox(body)
  // Disjoint loops can have a large empty gap between them. Spread the
  // cutting planes over their occupied intervals, skipping these gaps.
  const ranges=seq(3,i=>{
    const intervals:P[]=[]
    const spans=curves.map(line=>{
      let min=Infinity,max=-Infinity
      for(const p of line){min=Math.min(min,p[i]);max=Math.max(max,p[i])}
      return [min,max] as P
    }).sort((a,b)=>a[0]-b[0])
    for(const [lo,hi] of spans){
      const prev=intervals.at(-1)
      if(prev&&lo<=prev[1]+.00001)prev[1]=Math.max(prev[1],hi)
      else intervals.push([lo,hi])
    }
    const length=intervals.reduce((sum,[lo,hi])=>sum+hi-lo,0)
    const position=(u:number)=>{
      let f=u
      for(const [lo,hi] of intervals){
        if(f<hi-lo-.000001)return lo+Math.max(f,.000001)
        f-=hi-lo
      }
      return intervals.at(-1)![1]
    }
    const distance=(u:number)=>intervals.reduce((sum,[lo,hi])=>sum+clamp(u-lo,0,hi-lo),0)
    return {length,position,distance,min:spans[0][0],max:intervals.at(-1)![1]}
  })
  const axis=(v.axisPlane===0?[2,0,1].reduce((a,b)=>ranges[b].length>ranges[a].length+.001?b:a):v.axisPlane-1) as 0|1|2
  const {length:extent,position,distance,min:lo,max:hi}=ranges[axis]
  check(extent>.0001,'Все точки линии лежат в выбранной плоскости. Поставьте другое направление или «Автоматически».')
  const n=v.count
  const allLevels=stations(v,n+1,0,extent)
  const levels=allLevels.slice(1,-1).map(position)
  const lift=([x,y]:P,t:number):V=>axis===2?[x,y,t]:axis===1?[x,t,y]:[t,x,y]
  const viewIndex=axis===2?1:axis===1?0:2
  const sections=levels.map(t=>{
    const loops=[a,b].map(solid=>s.section(solid,axis,t).map(path=>path.map(p=>lift(p,t))))
    const marks:V[]=[]
    for(const path of curves)for(let j=1;j<path.length;j++){
      const p=path[j-1],q=path[j]
      if((p[axis]<=t)===(q[axis]<=t))continue
      const pt=mix3(p,q,(t-p[axis])/(q[axis]-p[axis]))
      if(marks.every(u=>Math.hypot(...sub3(u,pt))>.005))marks.push(pt)
    }
    marks.sort((a,b)=>b[1]-a[1]||b[2]-a[2]||a[0]-b[0])
    return {t,loops,marks}
  })
  const measured=sections.flatMap(item=>item.marks)
  const named=measured.length>12?seq(12,i=>measured[Math.floor(i*measured.length/12)]):measured
  const length=curves.reduce((sum,path)=>sum+path.slice(1).reduce((q,p,i)=>q+Math.hypot(...sub3(p,path[i])),0),0)
  const label='XYZ'[axis]
  const points=numberedPoints(named),names=points.map(p=>p.name)
  return {
    title:'Пересечение|поверхностей',body,curves,
    note:'Криволинейные поверхности разбиты на малые грани. Координаты и длина линии вычислены приближённо.',
    table:coordinateRows(named,false,names),
    metrics:[['Общая длина',fmt(length)+' мм'],['Общий объём',fmt(delta/1000)+' см³'],['Диапазон '+label,fmt(lo)+' … '+fmt(hi)+' мм'],
      ...named.map((p,i)=>['№ '+names[i],p.map(x=>fmt(x)).join(' / ')])],
    steps:[
      ['Два тела','Разместите поверхности по указанным координатам и направлениям осей. Первое тело — '+shapes[first.kind].toLowerCase()+', второе — '+shapes[second.kind].toLowerCase()+'.'],
      ['Плоскости-посредники','Проведите плоскости перпендикулярно оси '+label+' на уровнях '+levels.map(q=>fmt(q)).join(', ')+' мм. В каждой плоскости постройте обе линии сечения.'],
      ['Перенос точек','Найдите пересечения контуров одного уровня. Перенесите эти точки на соседние виды. В таблице отмечены контрольные точки.'],
      ['Линия пересечения','Соедините точки на смежных гранях. Толстой линией выделены видимые участки кривой, штрихами — невидимые. Контрольные точки не ограничивают точность расчёта.']
    ],
    draw(k){
      const g=new Plot(k),views=trio(k,box,24)
      viewsTitle(g,views,box)
      for(const [i,q] of views.entries()){
        const {first,second,shape,curve}=projections[i]
        g.at(1,'aux')
        for(const {a,b} of [...first,...second])g.line([a[0]+q.o[0],a[1]+q.o[1]],[b[0]+q.o[0],b[1]+q.o[1]],'aux')
        g.at(1)
        strokes(g,shape,q.o)
        g.at(4)
        strokes(g,curve,q.o,'answer')
      }
      g.at(2)
      for(const level of sections)for(const loops of level.loops)for(const loop of loops){
        for(const [i,q] of views.entries()){
          const a=loop.map(q.pt)
          if(i===viewIndex)g.path(a,'aux',true)
          else{
            const first=a.reduce((p,q)=>p[0]+p[1]<q[0]+q[1]?p:q)
            const last=a.reduce((p,q)=>p[0]+p[1]>q[0]+q[1]?p:q)
            g.line(first,last,'aux')
          }
        }
      }
      g.at(3)
      guides(g,views,named)
      for(const [i,view] of views.entries()){
        annotate(g,projectedNames(points,view,i,false))
        for(const p of measured)if(!named.includes(p))g.point(view.pt(p))
        for(const [j,p] of named.entries()){
          const at=view.pt(p),station=sections.findIndex(level=>level.marks.includes(p))+1
          const pct=(z:number)=>100*z/extent
          g.grip(at,pointName(points[j],i,false),(dx,dy)=>{
            const target=plus(at,[dx,dy])
            let z=p[axis],closest=Infinity
            for(const line of curves)for(let l=1;l<line.length;l++){
              const a=line[l-1],b=line[l]
              const x=view.pt(a),d=minus(view.pt(b),x)
              const t=clamp(dot(minus(target,x),d)/(dot(d,d)||1),0,1)
              const position=lerp(a[axis],b[axis],t)
              const score=dist(target,plus(x,times(d,t)))+.04*Math.abs(p[axis]-position)
              if(score<closest){closest=score;z=position}
            }
            return {['station'+station]:clamp(pct(distance(z)),pct(allLevels[station-1])+.15,pct(allLevels[station+1])-.15)}
          })
        }
        for(const prefix of ['a','b']){
          const center:V=[v[prefix+'x'],v[prefix+'y'],v[prefix+'z']]
          translateAt(g,view,i,center,prefix.toUpperCase(),prefix,v)
        }
      }
      g.at(4)
      const [x,X,, ,z,Z]=box
      g.dx([x,-Z],[X,-Z],-Z-12/k)
      g.dy([x,-Z],[x,-z],x-12/k)
      return g
    }
  }
}
export function crossingFields(v:Values={}){
  return [
    ...group('Построение',[
      pick('lateral','Кривые',['С основаниями','Только боковые'],1),
      pick('axisPlane','Сечения',['Автоматически','По X','По Y','По Z']),
      count('count','Число сечений',3,1,7)
    ]),
    ...stationFields(numberOf(v,'count',3,1,7)+1),
    ...primitiveFields(v,'a','Первая поверхность',{shape:1,r:25,h:70,center:[0,0,0]}),
    ...primitiveFields(v,'b','Вторая поверхность',{shape:1,r:17,h:90,axis:1,center:[0,-45,35]})
  ]
}

