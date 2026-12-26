import {type Box,type P, check,fmt,seq,bounds} from './math.ts'
import {titlePage,type TitleConfig} from './title.ts'
import {tr} from './language.ts'
import {arrange} from './layout.ts'
import {fitText,supported} from './lettering.ts'
import {Plot,type Layers,type Grip,type Item,isOn,extent} from './plot.ts'
import {Shop,type Mesh} from './solid.ts'

export type Values=Record<string,number>
export type Field={id:string,label:string,value:number,min:number,max:number,unit:string,internal?:boolean,options?:string[],section?:string,integer?:boolean,row?:string,axis?:string,hint?:string}
export const field=(id:string,label:string,value:number,min=.1,max=500,unit='мм'):Field=>({id,label,value,min,max,unit})
export const pick=(id:string,label:string,options:string[],value=0):Field=>({...field(id,label,value,0,options.length-1,''),options})
export const count=(id:string,label:string,value:number,min:number,max:number):Field=>({
  ...field(id,label,value,min,max,''),integer:true,options:seq(max-min+1,i=>String(min+i))
})
export const numberOf=(v:Values,id:string,initial:number,min:number,max:number)=>Number.isInteger(v[id])&&v[id]>=min&&v[id]<=max?v[id]:initial
export type Source=[string,Box,number?] // Bounds in upright pixels, optional clockwise rotation
declare const RES:{photos:Record<string,string>}
export function embeddedPhoto(source?:Source|string):string{
  if(!source||typeof RES==='undefined')return ''
  return RES.photos[typeof source==='string'?source:source[0]]??''
}
export const photos={
  metal15:'Материалы/Варианты/15/photo_8_2026-12-26_15-39-13.jpg',
  housing:'Материалы/Примеры/Альбом 2/Корпус/photo_7_2026-12-26_15-39-13.jpg',
  lid13:'Материалы/Варианты/13/photo_2026-12-20_16-00-28.jpg',
  fork13b:'Материалы/Варианты/13/photo_2026-12-20_16-00-43.jpg',
  v21:'Материалы/Варианты/21/photo_2026-12-20_14-46-52.jpg',
  netInput:'Материалы/Примеры/Развёртка/photo_2026-10-01_14-04-29.jpg',
  titleSheet:'Материалы/Примеры/Титульный лист/photo_2026-11-09_21-13-23.jpg',
  shaft4:'Материалы/Варианты/04/photo_1_2026-12-19_16-32-56.jpg',
  base4:'Материалы/Варианты/04/photo_2_2026-12-19_16-32-56.jpg',
  plate4:'Материалы/Варианты/04/photo_3_2026-12-19_16-32-56.jpg',
  fork13:'Материалы/Варианты/13/photo_1_2026-12-19_16-32-42.jpg',
  shaft13:'Материалы/Варианты/13/photo_2_2026-12-19_16-32-42.jpg',
  solved4:'Материалы/Варианты/04/photo_3_2026-12-19_16-32-42.jpg',
  net:'Материалы/Примеры/Развёртка/photo_2026-10-12_22-17-51.jpg',
  metal:'Материалы/Варианты/09/photo_1_2026-12-18_20-12-20.jpg',
  v9:'Материалы/Варианты/09/photo_3_2026-12-18_20-12-20.jpg',
  bracket:'Материалы/Варианты/09/photo_5_2026-12-18_20-12-20.jpg',
  v15:'Материалы/Варианты/15/photo_2026-09-21_16-54-09.jpg',
  v24:'Материалы/Варианты/24/photo_2026-09-29_00-14-33.jpg',
  penta:'Материалы/Примеры/Гранные тела/photo_2026-09-21_15-52-00.jpg'
}
export type Step=[string,string]
export type Result={
  body:Mesh
  draw:(k:number,portrait?:boolean)=>Plot
  steps:Step[]
  metrics:string[][]
  table?:string[][]
  // Highlight true spatial curves while orbiting.
  curves?:[number,number,number][][]
  title?:string
  material?:string
  technical?:{ra:number,lines:string[]}
  reference?:boolean
  vertices?:[number,number,number][]
  note?:string
  empty?:boolean
  seed?:Values
  markers?:import('./notation.ts').NamedPoint[]
  grid?:{
    net?:Values
    indexed?:boolean
    component?:import('./depthGrip.ts').Component
    meeting?:import('./sketchMeet.ts').Meeting
    pending?:{i:number,reason:string}[]
    profiles:{t:{i:number},map:(p:P)=>P,inverse:(p:P)=>P}[]
    supports?:import('./math.ts').V[]
    shape?:import('./traceViews.ts').RoundShape
    rings:boolean
    wires:import('./math.ts').V[][]
  }
  projections?:import('./project.ts').Stroke[][]
}
export type Task={
  id:string, variant:string, no:string, name:string, short?:string, title?:string, material?:string
  cover?:1|2, shared?:string, isometric?:boolean, prompt:string, source?:Source,example?:Source, accuracy:'table'|'estimate'|'partial'|'input', assumption:string,
  fields:Field[],schema?:(v:Values)=>Field[], grid?:string[], scale:number, build:(v:Values,s:Shop)=>Result
}
export function fieldsFor(task:Task,v:Values={}){
  return task.schema?task.schema(v):task.fields
}
export const defaults=(task:Task):Values=>Object.fromEntries(fieldsFor(task).map(f=>[f.id,f.value]))
export function updateSchema(t:Task,input:Values){
  return Object.fromEntries(fieldsFor(t,input).map(f=>[f.id,input[f.id]??f.value])) as Values
}
export function validateField(f:Field,n:number){
  check(Number.isFinite(n)&&n>=f.min&&n<=f.max&&(!(f.options||f.integer)||Number.isInteger(n)),
    f.label+' — '+(f.options||f.integer?'целое число ':'')+'от '+fmt(f.min)+' до '+fmt(f.max)+' '+f.unit+'.')
}
export function solve(task:Task,v:Values):Result{
  const shop=new Shop()
  try{
    for(const f of fieldsFor(task,v))validateField(f,v[f.id])
    return task.build(v,shop)
  }finally{shop.free()}
}
export const frames=['auto','blank','stamp','outline','none'] as const
export type FrameMode=typeof frames[number]
export type Options={cover?:TitleConfig,modelInputs?:boolean,material?:string,organization?:string,frame:FrameMode,table:boolean,printGuides:boolean,printAux:boolean,trace:boolean,density:number,format:'A3'|'A4'|'A2',scale:number,author:string,group:string,teacher:string,code:string}
export const defaultsPage:Options={frame:'auto',table:true,printGuides:true,printAux:true,trace:false,density:42,format:'A3',scale:0,author:'',group:'',teacher:'',code:''}
export const sizes={A3:[420,297],A4:[210,297],A2:[594,420]} as const
export const scales=[20,10,5,4,2.5,2,1,.5,.4,.25,.2,.1,.05,.04,.025,.02,.01,.005,.002,.001]
export const ratio=(k:number)=>k>=1?fmt(k)+':1':'1:'+fmt(1/k)
export type Page={printGuides:boolean,printAux:boolean,ink:number,width:number,height:number,scale:number,items:Item[],grips:Grip[],offset:P,task:Task,adjusted:boolean,box:Box}
export function codeOf(t:Task){
  if(t.id==='sketch')return 'ИГ.XYZ'
  if(t.id==='04-d1')return 'ИГ.715413.004'
  if(t.variant==='own')return 'ИГ.'+t.no.padStart(2,'0')
  return 'ИГ.'+t.id.replace(/i$/,'.И').replace('-d','.Д').replaceAll('-','.')
}
export function frameFor(task:Task,opt:Options){
  if(opt.frame==='none')return 'none'
  if(task.cover)return 'outline'
  if(!opt.frame||opt.frame==='auto')return task.material?'stamp':'blank'
  return opt.frame
}
export function sheet(task:Task,res:Result,opt:Options):Page{
  if(task.cover)return titlePage(task,opt,...sizes[opt.format] as readonly [number,number])
  const [w,h]=sizes[opt.format],span=w-25
  const frame=frameFor(task,opt),stamped=frame==='stamp'||frame==='blank'
  if(frame==='stamp')for(const value of [opt.author,opt.group,opt.code,opt.teacher,opt.material??'',opt.organization??''])check(supported(value),'Для штампа используйте буквы русского или латинского алфавита, цифры и чертёжные знаки.')
  const table=opt.table===false?undefined:res.table, hasTable=!!table, tableBelow=w<310&&hasTable
  const technical=res.technical
  const above=technical?17:0,below=technical?technical.lines.length*6+5:res.reference?8:0
  const info=task.accuracy==='partial'&&opt.table!==false
  const footer=stamped?65+(tableBelow?41:0):table?51:info?16:5
  const height=h-10-footer-above-below,width=span-10
  let cornerShift=0,shiftX=0
  let target=opt.scale||task.scale
  if(!opt.scale&&task.id==='sketch'&&res.body.t.length){
    // Width is shared by front and plan. Depth occurs once in each span.
    // Bound the search before arranging the lettering at candidate scales.
    const [x,y,X,Y]=bounds(res.body.v.map(([x,y])=>[x,y]))
    const z=res.body.v.reduce(([lo,hi],p)=>[Math.min(lo,p[2]),Math.max(hi,p[2])],[Infinity,-Infinity])
    target=Math.max(1,Math.min(20,width/(X-x+Y-y),height/(z[1]-z[0]+Y-y)))
  }
  // On A4 keep the model at the selected scale, with 2.5 mm dimension figures.
  const details=opt.format==='A4'?.71:1
  let chosen:Plot|undefined
  for(const k of scales.filter(k=>k<=target)){
    const g=res.draw(k/details,opt.format==='A4')
    arrange(g.items)
    g.compact(details);g.k=k
    const [x,y,X,Y]=g.box
    check([x,y,X,Y].every(Number.isFinite),'Проверьте значения. Часть построения не определена.')
    if(X-x>width+.1||Y-y>height+.1)continue
    const mx=(width-X+x)/2,my=(height-Y+y)/2
    const left=25+mx-x,top=10+above+my-y
    // Stay outside the upper-left identification cell without shrinking a
    // full-size drawing if it can instead move slightly down or right.
    let down=0,right=0
    if(stamped&&y+top<22&&x+left<93)for(const it of g.items){
      const [a,b]=bounds(extent(it))
      if(a+left<93&&b+top<22){
        down=Math.max(down,22-b-top)
        right=Math.max(right,93-a-left)
      }
    }
    if(down<=my+2)cornerShift=down
    else if(right<=mx+2)shiftX=right
    else continue
    chosen=g;break
  }
  check(chosen,'Построение не помещается на листе. Уменьшите размеры или выберите формат побольше.')
  const g=chosen!,k=g.k, [x,y,X,Y]=g.box
  const page=new Plot(),dx=25+shiftX+(width-X+x)/2-x,dy=10+above+cornerShift+(height-Y+y)/2-y
  page.append(g,dx,dy)
  if(res.reference)page.text([w-186,h-footer-4],'* Размеры для справок.',4.65,'dim','start')
  if(technical){
    page.at(4,'spec')
    page.roughness([w-43,23],technical.ra,false,true)
    technical.lines.forEach((line,i)=>{
      const txt=String(i+1)+'. '+tr(line)
      page.text([w-186,h-footer+2-6*(technical.lines.length-i)],txt,fitText(txt,4.65,175),'text','start')
    })
  }
  page.at(0,'frame')
  if(frame!=='none')page.rect(20,5,span,h-10,'frame')
  const sx=w-190,sy=h-60
  if(stamped){
    page.path([[20,19],[90,19],[90,5]],'frame')
    const line=(x:number,y:number,X:number,Y:number,thick=false)=>page.seg(sx+x,sy+y,sx+X,sy+Y,thick?'frame':'grid')
    const label=(x:number,y:number,value:string,n=3.8,max=100,user=false)=>{
      const s=user?value:tr(value)
      page.text([sx+x,sy+y],s,fitText(s,n,max),'grid')
    }
    line(0,0,185,0,true);line(0,0,0,55,true)
    for(const a of [7,17,40,55]) line(a,0,a,25)
    for(const a of [17,40,55])line(a,25,a,55)
    line(65,0,65,55,true)
    for(let a=5;a<=50;a+=5)line(0,a,65,a,a===25)
    line(65,15,185,15,true);line(65,40,135,40,true);line(135,15,135,55,true)
    line(135,20,185,20);line(135,32,185,32,true);line(135,37,185,37,true)
    line(150,15,150,32);line(167,15,167,32);line(155,32,155,37)
    for(const a of [140,145])line(a,20,a,32)
    for(const [i,t] of ['Изм.','Лист','№ докум.','Подп.','Дата'].entries())label([3.5,12,28.5,47.5,60][i],22.5,t,3.25)
    for(const [i,t] of ['Разраб.','Пров.','Т. контр.','','Н. контр.','Утв.'].entries())label(8.5,27.5+5*i,t,3.55)
    if(frame==='stamp'){
      label(28.5,27.5,opt.author,3.6,22,true)
      label(28.5,32.5,opt.teacher,3.6,22,true)
      label(125,7.5,opt.code||codeOf(task),7.8,115,!!opt.code)
      const name=res.title||task.title||task.name, lines=name.split('|')
      for(let i=0;i<lines.length;i++)label(100,27.5+(i-(lines.length-1)/2)*7,lines[i],6.6,67)
      label(100,47.5,opt.material||res.material||task.material||'Инженерная графика',5.3,65,!!opt.material)
    }
    label(142.5,17.5,'Лит.');label(158.5,17.5,'Масса');label(176,17.5,'Масштаб',3.6)
    if(frame==='stamp')label(176,26,ratio(k),5.5,17)
    label(145,34.5,frame==='stamp'?'Лист 1':'Лист');label(170,34.5,frame==='stamp'?'Листов 1':'Листов')
    if(frame==='stamp'){
      if(opt.organization)label(160,42.5,opt.organization,4.8,48,true)
      const group=opt.group||(!opt.organization&&/^\d+$/.test(task.variant)?'Вариант '+Number(task.variant):'')
      label(160,opt.organization?49:46,group,5.2,48,!!opt.group)
    }
  }
  if(info){
    const text=task.id.endsWith('-5')?'Размеры приняты по образцу. В условии размеры не указаны.':'Условное основание. На снимке отсутствует вид сверху.'
    page.text([24,!stamped?h-(table?47:11):tableBelow?sy-42:sy+3],tr(text),3.9,'grid','start')
  }
  if(table){
    const tw=Math.min(173,span-8),tx=24,ty=!stamped?h-43:tableBelow?sy-38:sy+8
    const cols=table[0].length,cw=tw/cols,rh=Math.min(9,35/table.length)
    page.rect(tx,ty,tw,table.length*rh,'grid')
    for(let i=1;i<cols;i++)page.seg(tx+cw*i,ty,tx+cw*i,ty+rh*table.length,'grid')
    table.forEach((row,j)=>{
      if(j)page.seg(tx,ty+j*rh,tx+tw,ty+j*rh,'grid')
      row.forEach((val,i)=>page.text([tx+(i+.5)*cw,ty+(j+.5)*rh],tr(val),fitText(tr(val),Math.min(4.5,rh*.72),cw-1.8),'grid'))
    })
  }
  return {printGuides:opt.printGuides,printAux:opt.printAux,ink:opt.trace?opt.density:0,width:w,height:h,scale:k,grips:page.grips,offset:[dx,dy],items:page.items,task,adjusted:!!opt.scale&&opt.scale!==k,box:technical||res.reference?[Math.min(x+dx,w-186),8,w-8,h-footer+1]:[x+dx,y+dy,X+dx,Y+dy]}
}
export function visible(page:Page,layers:Layers,step=4,printing=false){
  if(printing)layers={...layers,guide:page.printGuides&&layers.guide!==false,aux:page.printAux&&layers.aux!==false}
  const priority=(a:Item)=>['guide','aux','hatch','axis','coord','thin','hidden','main','answer','dim','cut','mark','text','title','frame','grid'].indexOf(a.pen)
  return page.items.filter(i=>isOn(i,layers,step)).sort((a,b)=>priority(a)-priority(b))
}

