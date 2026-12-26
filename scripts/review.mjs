import {writeFileSync} from 'node:fs'
import {find} from '../src/catalog.ts'
import {defaults,solve} from '../src/task.ts'
import {createProject} from '../src/store.ts'
import {Plot,extent} from '../src/plot.ts'
import {bounds,fmt,arc,plus,times} from '../src/math.ts'
import {textWidth,supported} from '../src/lettering.ts'
import {pdf} from '../src/output.ts'

// Keep the annotated study notes separate from the dimensioned work sheets.
// Diagrams are generated from the same geometry and layers as the app.
const mm=n=>fmt(n)+' мм'
const data=[
  {
    title:'Валик и три сечения',
    photo:'Зачёркнуты выноска Ø40 и глубина паза на главном виде. На сечении проведены наклонная линия через центр и вертикальный размер от хорды до низа.',
    draw:v=>'Достройте верхнюю дугу тонко. Через центр проведите размер Ø'+fmt(v.d)+' с двумя стрелками. От низа до хорды '+mm(v.d-v.cut)+'. Для А–А возьмите радиус '+mm(v.j/2)+' и отложите от оси по '+mm(v.hole/2)+'. Половины на листе не подписывайте.',
    check:'На рукописном листе видно Ø7. В старом проекте было Ø6. Длина средней ступени читается неясно. Для длины 112 приняты хвостовик 31, средняя ступень 61 и шейка 20.',
    footer:'ГОСТ 2.307–2011, пп. 5.6, 5.18, 5.38. ГОСТ 2.305–2008, пп. 7.2, 7.9.'
  },
  {
    title:'Основание с двумя полуразрезами',
    photo:'Над пазом зачёркнуто «2×R5». Ниже показан один R5. У отверстий добавлены вторые стрелки. Слева на плане проведён размер между внутренними гранями стенок.',
    draw:v=>'Просвет между стенками '+mm(v.d-2*v.wall)+'. От верха плиты до дна паза '+mm(v.bottom-v.floor)+'. Пять отверстий Ø'+fmt(v.hole)+'. Одна расточка сверху глубиной '+mm(v.top)+', две снизу по '+mm(v.under)+' от дна полости. Их глубину покажите отдельно от диаметра.',
    check:'У профильного вида стоит вопросительный знак. Точная причина по фото неясна. Проверьте перенос стенок с плана и положение оси. Для отверстий при симметрии достаточно расстояний 32 и 54 между осями.',
    footer:'ГОСТ 2.307–2011, пп. 4.13, 5.45, 5.47. ГОСТ 2.305–2008, п. 6.13.'
  },
  {
    title:'Ломано-ступенчатый разрез А–А',
    photo:'Обведён левый участок разреза. На виде слева намечены ширина и толщина плиты. У правых скруглений зачёркнуто количество. Для отверстий показаны диаметр и число в паре.',
    draw:v=>'Из левого центра паза перенесите циркулем нижнее левое отверстие на продольную ось. Поднимите линию связи. Ось сместится влево на '+mm(Math.hypot(v.a,v.e)-v.a)+'. На виде слева укажите толщину '+fmt(v.t)+' и справочную ширину '+fmt(2*(v.r+v.e))+'*.',
    check:'На фото рядом стоят 46, 24 и R10. При общих центрах отверстий и угловых дуг ширине 46 соответствует R11. Здесь приняты 44, 24 и R10. Сверьте прямую часть по раздатке. Звёздочка указывает справочный размер.',
    footer:'ГОСТ 2.305–2008, п. 6.11. ГОСТ 2.307–2011, пп. 4.3, 5.47.'
  }
]
function studySheet(task,width,height,g){
  return {page:{task,width,height,items:g.items,ink:0,scale:1,printAux:true,printGuides:true},layers:{}}
}
function type(g,x,y,text,size=4.4,anchor='start',pen='text'){
  if(!supported(text))throw Error('Unsupported study note '+text)
  const w=textWidth(text,size)
  if(!Number.isFinite(w))throw Error(text)
  g.text([x,y],text,size,pen,anchor)
}
function paragraph(g,x,y,text,width=86,limit=8,size=4.15){
  const lines=[]
  let line=''
  for(const word of text.split(' ')){
    const next=line?line+' '+word:word
    if(textWidth(next,size)>width&&line){lines.push(line);line=word}
    else line=next
  }
  if(line)lines.push(line)
  if(lines.length>limit)throw Error('Review text overflows: '+lines.length+' '+text)
  for(const [i,line] of lines.entries())type(g,x,y+5.4*i,line,size)
}
function annotated(id){
  const task=find('09-d'+id),p=createProject(task),v=p.values,info=data[id-1]
  const model=solve(task,v),g=new Plot(),drawing=model.draw(1)
  drawing.items=drawing.items.filter(it=>p.layers[it.layer]!==false)
  if(id===3){
    const y=v.e+v.r+50,len=Math.hypot(v.a,v.e),L=v.a-len
    drawing.line([0,y+v.e],[v.a,y],'guide')
    drawing.seg(L,y,v.a,y,'guide')
    drawing.path(arc([v.a,y],len,Math.PI-Math.atan2(v.e,v.a),Math.PI),'guide')
    drawing.seg(L,y,L,0,'guide')
  }
  const [x,y,X,Y]=drawing.box
  const k=Math.min(181/(X-x),140/(Y-y))
  drawing.compact(k)
  g.append(drawing,105-k*(x+X)/2,106-k*(y+Y)/2)
  type(g,13,12,'EPURE     /     ВАРИАНТ 09     /     АЛЬБОМ 2',3.9)
  type(g,197,12,'РАЗБОР     /     0'+id+'    ИЗ    03',3.9,'end')
  g.seg(13,17,197,17,'main')
  type(g,13,27,info.title,6.95)
  g.seg(13,181,197,181,'thin')
  type(g,13,186,'Схема для сверки. Размеры в миллиметрах.',3.8,'start','title')
  type(g,197,186,'Для переноса 1:1 используйте лист А3.',3.8,'end','title')
  type(g,13,198,'01    Пометки на фото',5.05)
  type(g,109,198,'02    Как построить',5.05)
  paragraph(g,13,207,info.photo,85,7)
  paragraph(g,109,207,info.draw(v),88,7)
  g.seg(13,246,197,246,'thin')
  type(g,13,253,'03    Что сверить с оригиналом',5.05)
  paragraph(g,13,261,info.check,184,4)
  type(g,13,286,info.footer,3.75,'start','title')
  return studySheet(task,210,297,g)
}
function sectionGuide(){
  const task=find('09-d1'),v=defaults(task),g=new Plot()
  const r=v.j/2,a=v.hole/2
  type(g,13,11,'EPURE     /     ВАРИАНТ 09     /     АЛЬБОМ 2     /     ВАЛИК',4)
  type(g,284,11,'ПОСТРОЕНИЕ СЕЧЕНИЯ',4,'end')
  g.seg(13,17,284,17,'main')
  type(g,13,28,'Как построить А–А',8.4)
  type(g,284,28,'Верхние схемы увеличены в 2,5 раза',4.35,'end')
  type(g,13,42,'01    Шейка на главном виде',4.55)
  type(g,121,42,'02    Сечение',4.55)
  const section=(x,y,k)=>{
    const R=r*k,t=a*k,q=Math.sqrt(R*R-t*t),alpha=Math.asin(t/R),M=[x,y]
    const s=new Plot()
    s.axes(M,R)
    s.circle(M,R)
    for(const sign of [-1,1]){
      s.seg(x-q,y+sign*t,x+q,y+sign*t)
      s.hatch([arc(M,R,alpha,Math.PI-alpha).map(([u,v])=>[u,y+sign*(v-y)])],false,k===1?3:4)
    }
    g.append(s)
  }
  const k=2.5,y=94,x=57,R=k*r,t=k*a
  const left=x-k*(v.b-v.end),right=x+k*v.end
  g.path([[13,y-38],[left,y-38],[left,y+38],[13,y+38]])
  g.path([[13,y-38],[13,y-7],[10,y-3],[16,y+3],[13,y+7],[13,y+38]],'thin')
  g.rect(left,y-R,right-left,2*R)
  g.seg(10,y,right+4,y,'axis');g.seg(x,y-R-4,x,y+R+4,'axis')
  g.circle([x,y],t)
  g.dy([right,y-R],[right,y+R],right+15,'Ø'+fmt(v.j))
  g.diameter([x,y],t,[89,55],1,'Ø'+fmt(v.hole))
  for(const sign of [-1,1]){
    const b=y+sign*(R+10)
    g.seg(x,b-4.7,x,b+4.7,'cut')
    g.seg(x-12,b,x,b,'thin');g.arrow([x,b],[x-12,b],'main',4.7)
    type(g,x-16,b,'А',5.7,'middle')
  }
  const cx=158
  section(cx,y,k);type(g,cx,y-R-9,'А–А',5.7,'middle')
  g.radius([cx,y],R,[118,60],false,true)
  // The enlarged radius above is a construction reminder, so its number is real.
  g.items.at(-1).text='R'+fmt(r)
  const q=Math.sqrt(R*R-t*t)
  for(const sign of [-1,1])g.dy([cx+R,y],[cx+q,y+sign*t],202,fmt(a))
  type(g,159,140,'Половины размеров нужны для циркуля.',4,'middle')
  type(g,159,146,'На чистовом листе их не дублируйте.',4,'middle')
  g.seg(216,38,216,149,'thin')
  for(const [index,heading,note] of [
    [0,'Окружность','Проведите две оси. От центра отложите циркулем '+mm(r)+'. Это половина диаметра шейки.'],
    [1,'Отверстие Ø'+fmt(v.hole),'Отложите от оси по '+mm(a)+' вверх и вниз. Проведите горизонтали до окружности.'],
    [2,'Штриховка','Заштрихуйте верх и низ под 45°. Оставьте среднюю полосу белой.']
  ]){
    type(g,223,48+index*35,heading,5.1)
    paragraph(g,223,56+index*35,note,61,5,4.05)
  }
  g.seg(13,154,284,154,'main')
  type(g,13,164,'03    Натуральная величина',5)
  paragraph(g,13,174,'Печатайте на А4 при 100 %. Проверьте линейкой отрезок 50 мм и только потом переносите радиус.',83,5,4.1)
  type(g,118,163,'А–А',4.7,'middle')
  section(118,183,1)
  g.seg(150,184,200,184)
  for(const x of [150,200])g.seg(x,181,x,187,'thin')
  type(g,175,179,'50 мм',4.8,'middle')
  type(g,221,164,'Проверьте диаметр',4.75)
  paragraph(g,221,174,'На рукописном листе Ø7. Если по вашей раздатке Ø6, отложите по 3 мм от оси.',63,5,4)
  return studySheet(task,297,210,g)
}
export function saveNotes(font){
  const pages=[1,2,3].map(annotated)
  const guide=sectionGuide()
  writeFileSync('output/pdf/Epure-09-Review.pdf',pdf([...pages,guide],font))
  writeFileSync('output/pdf/Epure-09-2-1-AA.pdf',pdf([guide],font))
}
