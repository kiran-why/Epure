import {type V,type P,seq,check,fmt,dist,plus,minus,clamp,polar} from './math.ts'
import {type Field,type Values,type Task,type Result,type Step,pick,count,field as f,numberOf} from './task.ts'
import {type Shop,type Solid,type Mesh,mesh} from './solid.ts'
import {type Trio,polyViews,annotate,meshBox} from './views.ts'
import {K,limit,radial,outline,toolFields,planeKeys,sketchKinds,polygonal,elliptic,isBody,openCurve,usesHeight,canLean,makePart} from './sketchTools.ts'
import {validateProfile} from './contours.ts'
import {THROUGH,OUTLINE,isMask,outlineTool,profileOperations,fromViews,through,cutTypes} from './traceViews.ts'
import {operations} from './primitives.ts'
import {xyz} from './views.ts'
import {Plot} from './plot.ts'
import {sliceFrame,trimToLine,sectionOf,sectionDrawing} from './sketchSection.ts'
import {roundShape,roundGuides} from './sketchAux.ts'
import {sketchPoints,type Opening} from './sketchPoints.ts'
import {collisions} from './layout.ts'
import {markerFields,editedMarkers} from './markerEdits.ts'
import {stationFields} from './construction.ts'
import {component} from './depthGrip.ts'
import {net} from './net.ts'
import {sketchNet} from './sketchNet.ts'
import {meeting,meetingGuides,meetingGrips} from './sketchMeet.ts'
import type {SourceBody} from './seamSections.ts'

export {K,limit,planeKeys,sketchKinds} from './sketchTools.ts'
export const planes=['XY','XZ','YZ']
export const layerKey=(i:number)=>'s'+i+'_'
export const inputKey=(i:number,j:number,axis:number)=>layerKey(i)+(axis?'v':'u')+j
export function sketchFields(v:Values={}){
  const n=numberOf(v,'paths',1,1,16)
  const fs:Field[]=[count('paths','Контуры',1,1,16),count('current','Активный контур',0,0,n-1),f('snap','Шаг сетки',5,.05,100),
    pick('labels','Опорные точки',['Авто','Основные','Подробно','Без точек']),
    pick('alignViews','Общая ось',['По первому виду','Точно по вводу']),pick('viewMethod','Форма',['Авто','Общий объём'])]
  for(let i=0;i<n;i++){
    const prefix=layerKey(i),kind=numberOf(v,prefix+'kind',0,0,sketchKinds.length-1)
    const max=limit(kind)
    const amount=numberOf(v,prefix+'count',0,0,max)
    fs.push(pick(prefix+'kind','Инструмент',sketchKinds),pick(prefix+'plane','Плоскость',planes),
      pick(prefix+'op','Действие',outlineTool(kind)?profileOperations:operations),
      f(prefix+'level','Положение',0,-3000,3000),f(prefix+'depth','Вытянуть на',25,-3000,3000),
      ...(v[prefix+'op']===THROUGH?[pick(prefix+'cutMode','Тип выреза',cutTypes),
        f(prefix+'reach',v[prefix+'cutMode']===3?'Ширина перемычки':'Глубина выреза',5,.01,3000)]:[]),
      ...toolFields(kind,prefix),count(prefix+'count','Число точек',0,0,max))
    for(let j=0;j<amount;j++){
      const row=String(j+1),plane=planes[numberOf(v,prefix+'plane',0,0,2)]
      for(const a of [0,1])fs.push({...f(inputKey(i,j,a),plane[a]+row,0,-3000,3000),row,axis:plane[a]})
    }
  }
  const whole=seq(n,i=>layerKey(i)).filter(p=>v[p+'op']!==OUTLINE&&v[p+'op']!==THROUGH&&
    !openCurve(v[p+'kind'])&&(isBody(v[p+'kind'])||v[p+'depth']!==0))
  if(whole.length===2){
    fs.push(count('meetN','Промежутки',6,3,11))
    fs.push(...stationFields(numberOf(v,'meetN',6,3,11)).map(f=>({...f,internal:true})))
  }
  if(seq(n,i=>v[layerKey(i)+'kind']).includes(K.section)){
    const netFields=[pick('netSheet','Чертёж',['Три проекции','Развёртка']),pick('netN','Число делений',['8','12','16','24','32'],1),
      pick('netMethod','Перенос',['Хорда циркулем','По длине дуги'])]
    fs.push(...netFields.map(f=>({...f,internal:true})))
  }
  return [...fs,...markerFields(v)]
}

export function strokeInfo(v:Values,i=v.current){
  const prefix=layerKey(i),plane=v[prefix+'plane'],kind=v[prefix+'kind'],level=v[prefix+'level'],depth=v[prefix+'depth']
  const count=v[prefix+'count'],op=v[prefix+'op']
  const pts=seq(count,(j):P=>[v[inputKey(i,j,0)],v[inputKey(i,j,1)]])
  const [a,b]=pts
  const radius=b?dist(a,b):0,angle=b?Math.atan2(b[1]-a[1],b[0]-a[0]):0
  const lean:P=canLean(kind)&&op!==OUTLINE&&op!==THROUGH?[v[prefix+'leanU']||0,v[prefix+'leanV']||0]:[0,0]
  const minor=v[prefix+'minor'],top=v[prefix+'top'],sides=v[prefix+'sides']
  const sweep=v[prefix+'sweep'],axis=v[prefix+'axis'],reverse=v[prefix+'reverse']
  const polygon=outline(kind,pts,radius,angle,minor,sides,sweep)
  // An implicit closing edge can cross the earlier segments while entering
  // a concave profile. Keep that partial stroke editable on its own plane.
  let draft=''
  if(polygon.length>2&&(kind===K.profile||kind===K.revolve)){
    try{validateProfile(polygon,'Контур '+(i+1))}
    catch(e){draft=(e as Error).message+' Пока это ломаная.'}
  }
  const closed=polygon.length>2&&!openCurve(kind)&&!draft
  const inProgress=!closed&&!openCurve(kind)&&(isBody(kind)||depth!==0)
  const volume=closed&&(isBody(kind)||depth!==0||op===THROUGH||op===OUTLINE)
  const place=([u,w]:P,dz=0):V=>{
    const [x,y,z]=planeKeys[plane],result:V=[0,0,0]
    result[x]=u;result[y]=w;result[z]=level+dz
    return result
  }
  // The input table and the solid modeller use right-handed local coordinates.
  // On the epure, the positive X ray runs left of O.
  const onSheet=(p:P,dz=0):V=>{
    const [x,y,z]=place(p,dz)
    return [x?-x:0,y,z]
  }
  const keep=v[prefix+'keep']||0
  const cutMode=op===THROUGH?v[prefix+'cutMode']||0:0,reach=v[prefix+'reach']??5
  return {i,prefix,cutMode,reach,draft,lean,inProgress,onSheet,plane,keep,kind,level,depth,count,op,pts,polygon,closed,place,volume,radius,angle,minor,top,sides,sweep,axis,reverse}
}
export type StrokeInfo=ReturnType<typeof strokeInfo>
export function writePoints(v:Values,points:P[],i=v.current){
  const next={...v},p=layerKey(i)
  for(let j=0;j<next[p+'count'];j++){
    delete next[inputKey(i,j,0)];delete next[inputKey(i,j,1)]
  }
  next[p+'count']=points.length
  points.forEach(([u,w],j)=>{next[inputKey(i,j,0)]=u;next[inputKey(i,j,1)]=w})
  return next
}
export function removeContour(v:Values){
  const reduced={...v}
  for(let i=v.current;i<v.paths;i++){
    const prefix=layerKey(i)
    for(const key of Object.keys(reduced))if(key.startsWith(prefix))delete reduced[key]
    const next=layerKey(i+1)
    if(i+1<v.paths)for(const key of Object.keys(v))if(key.startsWith(next))reduced[prefix+key.slice(next.length)]=v[key]
  }
  // The first closed contour supplies material after its predecessor is deleted.
  if(v.paths===1)reduced.s0_plane=v.s0_plane
  if(v.paths<=2){
    delete reduced.meetN
    for(const key of Object.keys(reduced))if(/^station\d+$/.test(key))delete reduced[key]
  }
  if(v.current===0&&v.paths>1&&reduced.s0_op!==OUTLINE&&reduced.s0_op!==THROUGH)reduced.s0_op=0
  return {...reduced,paths:Math.max(1,v.paths-1),current:clamp(v.current-1,0,v.paths-2)}
}
// A radius is derived from the two points. Dragging the centre moves both.
export function movePoint(v:Values,index:number,p:P){
  const {pts,kind}=strokeInfo(v)
  if(index===0&&pts[1]&&radial(kind))pts[1]=plus(pts[1],minus(p,pts[0]))
  pts[index]=p
  return writePoints(v,pts)
}
export function withRadius(v:Values,r:number){
  check(Number.isFinite(r)&&r>=.05&&r<=3000,'Радиус должен быть от 0,05 до 3000 мм.')
  const {pts,angle}=strokeInfo(v),c:P=pts[0]||[0,0]
  return writePoints(v,[c,polar(c,angle,r)])
}
export function chooseTool(v:Values,kind:number,blank=false){
  const active=strokeInfo(v)
  const i=blank||active.count>0?v.paths:v.current
  check(i<16,'Доступно до 16 контуров. Удалите ненужный контур.')
  const p=layerKey(i)
  return {...v,paths:Math.max(v.paths,i+1),current:i,[p+'kind']:kind,
    [p+'op']:i===v.current&&isMask(active)&&outlineTool(kind)?active.op:0,
    [p+'plane']:active.plane,[p+'level']:active.level,[p+'count']:0,
    [p+'depth']:isBody(kind)&&!active.depth?25:active.depth}
}
export function viewStroke(v:Values,plane:number){
  const items=seq(v.paths,i=>strokeInfo(v,i))
  const existing=items.find(t=>t.op===OUTLINE&&t.plane===plane)
  if(existing)return {...v,current:existing.i}
  const active=items[v.current]
  const next=chooseTool(v,K.profile),p=layerKey(next.current)
  if(!active.count&&active.op===OUTLINE){
    next[p+'kind']=active.kind
  }
  return {...next,[p+'op']:OUTLINE,[p+'plane']:plane,[p+'level']:0,[p+'depth']:0}
}
export function cutStroke(v:Values,kind:number,plane?:number){
  const next=chooseTool(v,kind),p=layerKey(next.current)
  return {...next,[p+'op']:THROUGH,[p+'plane']:plane??v[layerKey(v.current)+'plane'],[p+'level']:0,[p+'depth']:0}
}
export function sampleStroke(v:Values){
  const {kind,pts,axis,minor}=strokeInfo(v)
  if(radial(kind))return withRadius(v,Math.max(25,(minor||0)*2))
  if(kind===K.section)return writePoints(v,[[-30,-10],[30,10]])
  if(kind===K.revolve)return writePoints(v,[[axis,-25],[axis+25,-25],[axis+25,-12],[axis+15,-12],[axis+15,25],[axis,25]])
  const a=pts[0]||[-25,-15]
  return writePoints(v,[a,plus(a,[50,30])])
}
// Do not use every triangulation vertex as a projector. Carry over actual
// corners and the extremities of circular rims that survive the operation.
function constructionPoints(items:StrokeInfo[],body:Mesh){
  if(!items.some(t=>radial(t.kind)&&!polygonal(t.kind)||t.kind===K.revolve))return
  const points=new Set<V>()
  for(const t of items){
    if(!t.count)continue
    const [u,v]=planeKeys[t.plane]
    const key=(x:number,y:number)=>Math.round(x*1000)+','+Math.round(y*1000)
    const targets=new Set<string>()
    if(radial(t.kind)&&!polygonal(t.kind)){
      const [x,y]=t.pts[0]
      targets.add(key(x,y))
      if(t.kind===K.arc||elliptic(t.kind)){
        const p=t.polygon
        for(const j of [0,1])for(const sign of [1,-1]){
          const q=p.reduce((a,b)=>a[j]*sign>b[j]*sign?a:b)
          targets.add(key(...q))
        }
        targets.add(key(...p[0]));targets.add(key(...p.at(-1)!))
      }else{
        const radii=t.kind===K.torus?[t.radius+t.minor,t.radius-t.minor]:
          t.kind===K.tube?[t.radius,t.radius-t.minor]:t.kind===K.frustum?[t.radius,t.top]:[t.radius]
        for(const r of radii)for(const d of [1,-1]){
          targets.add(key(x+r*d,y));targets.add(key(x,y+r*d))
        }
      }
    }else for(const p of t.polygon){
      targets.add(key(...p))
      if(t.kind===K.revolve)targets.add(key(2*t.axis-p[0],p[1]))
    }
    for(const p of body.v)if(targets.has(key(u===0?-p[u]:p[u],p[v])))points.add(p)
  }
  const arr=[...points]
  return !arr.length?undefined:arr.length<=28?arr:seq(28,i=>arr[Math.floor(i*arr.length/28)])
}
// Locate the diameter note after views and dimensions have been placed.
function diameterNote(g:Plot,p:P,r:number,label:string){
  const obstacles=g.items.filter(it=>it.pen!=='guide'&&it.pen!=='axis'&&it.pen!=='aux')
  let score=Infinity,best:Plot|undefined
  for(const gap of [7,15,26])for(const a of [-.48,.47,-.91,.95,-1.24,1.23])for(const left of [false,true]){
    const angle=left?Math.PI-a:a,trial=new Plot(g.k).at(4)
    trial.diameter(p,r,polar(p,angle,r+gap/g.k),1,label,left)
    const text=trial.items.at(-1)!
    if(text.type!=='label')continue
    const bad=collisions(text,obstacles,.5).length+
      obstacles.filter(it=>it.type==='label'&&collisions(it,trial.items,.4).length).length
    if(bad<score){score=bad;best=trial}
    if(!bad){g.append(trial,0,0);return}
  }
  if(best)g.append(best,0,0)
}
function sketchSteps(items:StrokeInfo[]):Step[]{
  const shapes=items.filter(t=>t.count&&t.kind!==K.section)
  const first=shapes.find(t=>t.volume)||shapes[0]
  const steps:Step[]=[
    ['Плоскость','Выберите плоскость эскиза. Задайте положение относительно начала координат. Нанесите точки по клеткам или введите их координаты.'],
    ['Контур','Замкните профиль по порядку обхода. Проведите параллельные линии связи из вершин на смежные виды.'],
    ['Высота','Отложите длину выдавливания перпендикулярно плоскости эскиза. Соедините концы рёбер. Нанесите границы отверстий и вырезов.'],
    ['Проверка','Сравните три вида с моделью в 3D. Проверьте, где кромки закрыты другими гранями.']
  ]
  if(!first)return steps
  const k=first.kind
  if(k===K.revolve){
    steps[0]=['Профиль','Проведите ось вращения штрихпунктирной линией. По одну сторону от неё начертите профиль, включая внутренние уступы.']
    steps[1]=['Окружности','Из каждой вершины проведите перпендикуляр к оси. Перенесите циркулем полученные радиусы на вид вдоль оси.']
    steps[2]=['Очерк вращения','Отразите профиль относительно оси и перенесите высоты на соседний вид. Внутренние ступени покажите штриховыми линиями.']
  }else if(radial(k)){
    steps[0]=['Центр и оси','Отметьте центр на исходной плоскости. Проведите через него взаимно перпендикулярные осевые линии. Перенесите центр на смежные виды.']
    steps[1]=['Основание','Проведите циркулем окружность основания. Перенесите её крайние точки линиями связи на соседние виды.']
    if(k===K.sphere||k===K.hemisphere){
      steps[1]=['Очерк сферы','Установите циркуль на радиус сферы. Из проекции центра на каждом виде проведите окружность этого радиуса.']
      steps[2]=k===K.sphere?['Смежные виды','Проверьте линии связи через крайние точки. У целой сферы на всех трёх видах одинаковый диаметр.']:
        ['Плоскость среза','Проведите диаметр по плоскости среза. На видах поперёк оси оставьте полуокружность со стороны выбранного направления.']
    }else if(k===K.torus){
      steps[1]=['Средняя окружность','Начертите окружность центров сечений. Снаружи и изнутри отложите радиус сечения и проведите две концентрические окружности.']
      steps[2]=['Боковой очерк','На смежных видах постройте два крайних круговых сечения. Соедините их общими касательными и оставьте внешние дуги.']
    }else if(k===K.cone||k===K.frustum||k===K.pyramid){
      if(k===K.pyramid)steps[1]=['Многоугольник','На описанной окружности отметьте первую вершину. Отложите равные хорды по числу сторон, соедините вершины и перенесите их на смежные виды.']
      steps[2]=['Высота','По оси отложите высоту. Проведите образующие или рёбра к вершине. Для усечённого конуса соедините крайние точки обоих оснований.']
    }else if(k===K.prism){
      steps[1]=['Многоугольник','На описанной окружности отметьте первую вершину. Отложите равные хорды по числу сторон, соедините вершины и перенесите их на смежные виды.']
    }else if(k===K.tube){
      steps[1]=['Стенка','Проведите наружную окружность. Отложите толщину стенки по радиусу внутрь и проведите вторую окружность из того же центра.']
    }else if(elliptic(k)){
      steps[1]=['Полуоси','Отложите полуоси от центра. Постройте две вспомогательные окружности. На общих лучах из центра получите пары точек и проведите через них параллели к осям эллипса.']
      if(k===K.ellipsoid)steps[2]=['Третья полуось','Перенесите крайние точки эллипса на смежные виды. От центра по нормали отложите третью полуось в обе стороны и постройте очерки.']
    }else if(k===K.arc){
      steps[1]=['Дуга','Укажите начальную точку. Отложите заданный угол от первого радиуса и проведите дугу до второго радиуса.']
    }
  }
  if(!shapes.some(t=>t.volume))steps[2]=['Проекции контура','Через вершины и крайние точки проведите линии связи. Отметьте положение плоскости и соедините точки по порядку.']
  if(shapes.length>1)steps[3]=['Общий контур','Отметьте места пересечения контуров и перенесите их линиями связи. Уберите внутренние границы объединённых тел. Закрытые кромки отверстий проведите штриховой линией.']
  if(shapes.some(t=>t.op===OUTLINE)){
    steps[0]=['Заданные виды','Нанесите внешние контуры по размерам. Совместите крайние координаты на общей оси и проведите линии связи.']
    steps[1]=['Недостающий вид','Переносите глубины через прямую под 45°. Высоты берите с главного вида, ширину сверяйте с планом.']
    steps[2]=['Опорные точки','Для каждой вершины найдите одноимённые проекции на соседних видах. На криволинейных участках добавьте промежуточные точки.']
    steps[3]=['Проверка видимости','Проверьте крайние очертания и все заданные размеры. Закрытые участки рёбер проведите штриховой линией.']
  }
  if(shapes.some(t=>t.op===THROUGH)){
    steps[1]=['Сквозной вырез','На заданном виде отметьте вершины и крайние точки отверстия. Через них проведите прямые вдоль направления сверления.']
    steps[2]=['Обе кромки','На каждой прямой найдите вход и выход на поверхности. Перенесите их на остальные виды. При совпадении проекций проверьте, какая точка ближе.']
    steps[3]=['Обводка','Соедините точки каждой кромки по порядку. На круглых поверхностях используйте лекало. Невидимые участки проведите штриховой линией.']
  }
  const paired=shapes.find(t=>t.op===THROUGH&&t.cutMode===3)
  if(paired){
    steps[1]=['Два паза','На смежном виде проведите среднюю линию детали. Отложите по обе стороны от неё половину ширины перемычки. Параллели через отметки дадут границы пазов.']
    steps[2]=['Кромки пазов','Перенесите вершины выреза на наружные грани и на стенки перемычки. Проверьте точки пересечения с рёбрами. Перенесите их на третий вид.']
  }else if(shapes.some(t=>t.op===THROUGH&&t.cutMode)){
    steps[1]=['Глухой вырез','Начертите профиль. На соседнем виде отложите заданную глубину от выбранной стороны габарита. Проведите линию дна выреза.']
    steps[2]=['Дно выреза','Проведите линии связи от углов контура до поверхности и до дна. Восстановите на третьем виде входную кромку и границы дна.']
  }
  if(items.some(t=>t.kind===K.section&&t.count===2)){
    steps[0]=['Секущая плоскость','Отметьте точки 1 и 2 на выбранном виде. Проведите через них след секущей и обозначьте стрелками направление взгляда.']
    steps[1]=['Опорные точки','Найдите встречи секущей с рёбрами. На кривых поверхностях добавьте крайние и промежуточные точки с помощью образующих или окружностей уровня.']
    steps[2]=['Перенос точек','Перенесите точки на смежные виды. Проверьте видимость по ближайшей к наблюдателю поверхности.']
    steps[3]=['Форма сечения','Вдоль новой оси отложите циркулем расстояния между точками следа. На перпендикулярах перенесите глубины со смежного вида. Соедините точки и заштрихуйте материал, оставляя отверстия пустыми.']
  }
  return steps
}
export function buildSketch(v:Values,s:Shop):Result{
  const items=seq(v.paths,i=>strokeInfo(v,i))
  let solid:Solid|undefined,rest:Solid|undefined
  const roundSurfaces=new Map<number,number>()
  const wires:{points:V[],view?:number}[]=[],dots:V[]=[],warnings:string[]=[]
  const viewsIn=items.filter(t=>t.op===OUTLINE&&t.closed)
  const assembled=viewsIn.length>=2?fromViews(s,viewsIn,v.viewMethod,!!v.alignViews,roundSurfaces):undefined
  if(assembled){
    solid=assembled.solid
    warnings.push(assembled.description)
    if(assembled.aligned)warnings.push('Общая координата совмещена по первому виду.')
  }else if(viewsIn.length)warnings.push('Добавьте внешний контур на другом виде. Для объёма нужны две проекции.')
  const pending:{i:number,reason:string}[]=[]
  const throughCuts:StrokeInfo[]=[],sources:SourceBody[]=[]
  for(const stroke of items){
    if(stroke.kind===K.section)continue
    if(stroke.op===OUTLINE&&assembled&&stroke.closed)continue
    const {op,closed,polygon,onSheet:place,pts}=stroke
    if(!pts.length)continue
    if(pts.length===2&&radial(stroke.kind)){
      check(stroke.radius>.001,'Задайте ненулевой радиус.')
      if(stroke.kind===K.arc)check(Math.abs(stroke.sweep)>.001,'Задайте ненулевой угол дуги.')
    }
    if(stroke.draft)warnings.push(stroke.draft)
    if(stroke.op===THROUGH){
      if(closed)throughCuts.push(stroke)
      else pending.push({i:stroke.i,reason:stroke.draft||'Дорисуйте контур выреза.'})
      continue
    }
    if(!stroke.volume||stroke.op===OUTLINE){
      const line=polygon.map(p=>place(p))
      if(closed)line.push(line[0])
      dots.push(...pts.map(p=>place(p)))
      // An unfinished view constrains only its own plane. Free 3D curves
      // still project onto all three views.
      wires.push({points:line,view:isMask(stroke)||stroke.inProgress?[1,0,2][stroke.plane]:undefined})
      continue
    }
    const part=s.tag(makePart(s,stroke))
    sources.push({stroke,object:part})
    if(radial(stroke.kind)&&!polygonal(stroke.kind)){
      const closedSurface=stroke.kind===K.sphere||stroke.kind===K.ellipsoid||stroke.kind===K.torus
      roundSurfaces.set(part.originalID(),closedSurface?-1:planeKeys[stroke.plane][2])
    }
    if(stroke.i===v.current)rest=solid
    if(!solid){
      check(!op,'Начните с добавления материала. Вычитать можно из уже построенного тела.')
      solid=part
    }else{
      const vol=solid.volume()
      const next:Solid=op===1?s.cut(solid,part):op===2?s.intersect(solid,part):s.union(solid,part)
      check(!next.isEmpty(),'Операция удалила всю фигуру. Измените положение контура или глубину.')
      if(Math.abs(next.volume()-vol)<.00001)warnings.push('Контур '+(stroke.i+1)+' не меняет объём.')
      solid=next
    }
  }
  const openings:Opening[]=[]
  for(const cut of throughCuts){
    if(!solid){
      const reason=items.some(t=>t.op===OUTLINE)?'Вырез сохранён. Замкните второй внешний вид, чтобы применить его.':'Сначала задайте тело или два внешних вида.'
      pending.push({i:cut.i,reason})
      warnings.push(reason)
      continue
    }
    const result=through(s,solid,cut,roundSurfaces)
    if(result.reason!==undefined){
      pending.push({i:cut.i,reason:result.reason})
      warnings.push(result.reason)
      continue
    }
    solid=result.solid
    openings.push({stroke:cut,owner:result.owner})
  }
  // Sections refer to the finished part, including holes added later. A kept
  // half-space clips every other section but never clips its own reference.
  const cuts=items.filter(t=>t.kind===K.section&&t.count===2)
  if(cuts.length&&!solid)throw Error('Сначала постройте объёмное тело для сечения.')
  const frames=cuts.map(sliceFrame)
  const trimmed=(except=-1)=>cuts.reduce((shape,cut,i)=>i===except?shape:trimToLine(s,shape,frames[i],cut.keep),solid!)
  const solids=items.filter(t=>t.volume)
  const reference=solids.length===1&&cuts.length===1?solids[0]:undefined
  const sections=cuts.map((cut,i)=>sectionOf(s,trimmed(i),cut,i,reference))
  if(cuts.length)solid=trimmed()
  const empty=!solid&&!wires.length
  // Mirror once after the boolean operations. Manifold also flips winding
  // and normals, which keeps occlusion, clipping and STL orientation valid.
  const body=solid?s.read(s.keep(solid.mirror([1,0,0])),roundSurfaces):mesh([],[])
  body.xLeft=true
  const vertices=body.v.length
  const curves=wires.map(w=>w.points)
  body.v.push(...curves.flat(),...dots)
  if(empty)body.v.push([0,0,0])
  const [x,X,y,Y,z,Z]=meshBox(body)
  const current=items[v.current]
  const activePart=sources.find(q=>q.stroke===current)
  const behind=!cuts.length&&!openings.length&&activePart&&sources.at(-1)===activePart?rest:undefined
  const selected=activePart?component(s,activePart.object,current,roundSurfaces,sources.length>1||!!assembled,behind):undefined
  const currentView=assembled?.profiles.find(p=>p.t===current)
  const drawings=sections.map((sec,i)=>sectionDrawing(sec,body,v.labels!==3&&(sec.t===current||current.kind!==K.section&&i===0)))
  const anchors=viewsIn.length||openings.length?undefined:constructionPoints(items,body)
  const round=roundShape(items,assembled?.round)
  const cross=!cuts.length&&!openings.length&&!viewsIn.length?meeting(s,body,sources,v):undefined
  const automatic=cuts.length?[]:cross?.marks??sketchPoints(body,openings,v.labels,viewsIn[0]?.plane??items[0].plane,vertices,anchors,round)
  const markers=editedMarkers(v,body,automatic,round,warnings)
  const ball=!!round?.sphere&&!cuts.length&&!items.some(t=>t.kind===K.hemisphere&&t.volume)
  const indexed=!cross&&(!ball||!openings.length)
  const control=(g:Plot,views:Trio)=>{
    const notes:{p:P,r:number,label:string}[]=[]
    if(ball&&assembled)diameterNote(g,views[2].pt([-round!.base[0],round!.base[1],round!.base[2]]),round!.r,'Сфера Ø'+fmt(2*round!.r))
    if(round)roundGuides(g,views,round,openings.length||v.pins?markers:[],!!assembled)
    if(cross)meetingGuides(g,views,cross)
    for(const stroke of items){
      const {kind,radius,depth,minor,top,plane}=stroke
      if(!stroke.count||stroke.op===OUTLINE||pending.some(w=>w.i===stroke.i))continue
      if(kind===K.revolve){
        const levels=stroke.pts.map(p=>p[1])
        const a=stroke.onSheet([stroke.axis,Math.min(...levels)-3/g.k])
        const b=stroke.onSheet([stroke.axis,Math.max(...levels)+3/g.k])
        for(const [i,view] of views.entries()){
          const p=view.pt(a),q=view.pt(b)
          if(dist(p,q)>.001){g.at(i===2?3:2);g.line(p,q,'axis')}
        }
        continue
      }
      if(!radial(kind)||!radius||polygonal(kind))continue
      const axis=planeKeys[plane][2],span=[x,X,y,Y,z,Z]
      const lo=axis===0?-X:span[axis*2],hi=axis===0?-x:span[axis*2+1]
      const start=stroke.onSheet(stroke.pts[0],stroke.op===THROUGH?lo-stroke.level:0)
      const end=stroke.onSheet(plus(stroke.pts[0],stroke.lean),stroke.op===THROUGH?hi-stroke.level:usesHeight(kind)?depth:0)
      const index=[1,0,2][plane]
      for(const [i,view] of views.entries()){
        const p=view.pt(start),q=view.pt(end)
        g.at(i===2?3:2)
        if(kind===K.sphere||i===index){
          const outer=kind===K.torus?radius+minor:kind===K.frustum?Math.max(radius,top):radius
          if(stroke.lean[0]||stroke.lean[1]){
            g.axes(p,radius);g.line(p,q,'axis')
            if(kind!==K.cone)g.axes(q,kind===K.frustum?top:radius)
          }else if(!elliptic(kind)&&kind!==K.arc)g.axes(p,outer)
          else if(elliptic(kind)){
            for(const [angle,len] of [[stroke.angle,radius],[stroke.angle+Math.PI/2,minor]]){
              const a=i===1?-angle:i===0?angle:-angle
              g.line(polar(p,a,len+3/g.k),polar(p,a+Math.PI,len+3/g.k),'axis')
            }
          }else g.axes(p,1/g.k)
          if(i===(kind===K.sphere?2:index)&&kind!==K.arc&&!elliptic(kind)&&kind!==K.torus){
            notes.push({p,r:radius,label:(kind===K.sphere?'Сфера ':'')+'Ø'+fmt(radius*2)})
          }
        }else{
          let a=p,b=q
          if(kind===K.torus||kind===K.ellipsoid){
            const z=kind===K.torus?minor:Math.abs(depth)
            a=view.pt(stroke.onSheet(stroke.pts[0],-z));b=view.pt(stroke.onSheet(stroke.pts[0],z))
          }else if(kind===K.hemisphere)b=view.pt(stroke.onSheet(stroke.pts[0],stroke.reverse?-radius:radius))
          if(dist(a,b)>.001){
            const vector=minus(b,a),factor=3/g.k/dist(a,b),d:P=[vector[0]*factor,vector[1]*factor]
            g.line(minus(a,d),plus(b,d),'axis')
          }
        }
      }
    }
    g.at(3)
    const coords=[ [0,2],[0,1],[1,2] ]
    const [u,w,h]=planeKeys[current.plane]
    const names=['₂','₁','₃']
    for(const [i,view] of views.entries()){
      const [a,b]=coords[i],sgn=i===1?1:-1
      current.pts.forEach((p,j)=>{
        const centre=radial(current.kind)&&j===0
        const ballEdge=current.kind===K.sphere&&j===1
        if(isMask(current)&&i!==[1,0,2][current.plane])return
        const pos=view.pt(current.onSheet(ballEdge?current.pts[0]:currentView?.map(p)??p))
        if(ballEdge)pos[0]+=current.radius
        g.grip(pos,String(j+1)+names[i],(dx,dy)=>{
          if(ballEdge)return withRadius(v,clamp(current.radius+dx,.05,3000))
          const delta=(k:number)=>k===a?(a===0?-dx:dx):k===b?sgn*dy:0
          const base=currentView?.map(p)??p
          const dest:P=[base[0]+delta(u),base[1]+delta(w)]
          const values=movePoint(v,j,currentView?.inverse(dest)??dest)
          if(centre&&!isMask(current))values[current.prefix+'level']+=delta(h)
          return values
        })
      })
      if(!solid&&!isMask(current)&&v.labels!==3&&current.kind!==K.section&&current.pts.length<16&&!radial(current.kind))annotate(g,current.pts.map((p,j)=>[view.pt(current.onSheet(p)),String(j+1)+names[i]]))
    }
    if(cross)meetingGrips(g,views,cross,markers)
    for(const section of drawings)section.draw(g,views)
    for(const {p,r,label} of notes)diameterNote(g,p,r,label)
  }
  const projections:import('./project.ts').Stroke[][]=[]
  const supports=markers.length?markers.map(p=>p.p):!solid&&wires.every(w=>w.view!==undefined)?[]:anchors
  const drawModels=polyViews(body,markers.length?markers:false,true,control,{wires,projections,guidePoints:supports,sectionSpace:cuts.length>0,ball,indexed})
  const rims=sections.flatMap(section=>section.rims.map(loop=>[...loop,loop[0]]))
  const pattern=cuts.length===1&&!throughCuts.length&&!pending.length&&!wires.length?sketchNet(round,cuts[0],v):undefined
  if(!pattern&&v.netSheet)warnings.push('Показаны три проекции. Для развёртки нужен прямой конус или цилиндр с одним срезом через все образующие.')
  const model:Result={body,projections,markers,
    grid:{net:pattern,indexed,pending,meeting:cross,component:selected,profiles:assembled?.profiles??[],supports,shape:round,rings:!!openings.length||!!v.pins,
      wires:items.filter(t=>t.count&&!isMask(t)&&!t.inProgress&&!t.volume&&t.kind!==K.section)
        .map(t=>[...t.polygon,...(t.closed?t.polygon.slice(0,1):[])].map(p=>t.onSheet(p))).concat(rims)},
    curves:[...curves,...rims,...(cross?.curves??[])],vertices:dots,note:warnings.join(' '),empty,
    metrics:[['Габариты',[X-x,Y-y,Z-z].map(n=>fmt(n)).join(' × ')+' мм'],['Контуры',String(items.length)],['Объём',fmt(body.volume/1000)+' см³'],...drawings.flatMap(d=>d.metrics),
      ...markers.map(({name,p:[x,y,z]})=>[name+' · XYZ',[-x,y,z].map(n=>fmt(n,2)).join(' / ')])],
    steps:cross?.steps??sketchSteps(items),
    draw(k){
      if(!empty)return drawModels(k)
      const g=new Plot(k)
      xyz(g,[0,0],-70/k,50/k,-50/k,68/k)
      return g
    }
  }
  if(pattern&&v.netSheet){
    // Only swap the sheet. The 3D shape, editable profiles, their real
    // coordinates and the user's other templates are preserved.
    const flat=net.build(pattern,s)
    model.title=flat.title
    model.steps=flat.steps
    model.metrics.push(...flat.metrics)
    model.table=flat.table
    model.note=[model.note,flat.note].filter(Boolean).join(' ')
    model.draw=k=>{
      const g=flat.draw(k)
      g.grips.length=0
      return g
    }
  }
  return model
}
export const sketchTask:Task={
  id:'sketch',variant:'own',no:'0',name:'С нуля',title:'Свободное построение',accuracy:'input',assumption:'',scale:1,
  prompt:'Нарисуйте фигуру на сетке. Проекции появятся автоматически.',
  fields:sketchFields(),schema:sketchFields,build:buildSketch
}

