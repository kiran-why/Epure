import {type Task,type Options,type Page} from './task.ts'
import {Plot} from './plot.ts'
import {type P, check} from './math.ts'
import {mesh} from './solid.ts'
import {lettering} from './titleLetters.ts'

export const titleText=['school','department','heading','subject','authorLabel','teacherLabel','year'] as const
export type TitleConfig=Record<typeof titleText[number],string>&{
  height:10|14|20, style:0|1|2, slant:boolean, ruling:boolean, include:boolean
}
export function titleDefaults(album:1|2):TitleConfig{
  return {
    school:'РГРТУ им. В. Ф. Уткина',department:'Кафедра ПЭл',
    heading:'АЛЬБОМ ЗАДАЧ',subject:album===1?'ПО НАЧЕРТАТЕЛЬНОЙ ГЕОМЕТРИИ':'ПО ИНЖЕНЕРНОЙ ГРАФИКЕ',
    authorLabel:'Выполнил ст. гр.',teacherLabel:'Проверил',year:String(new Date().getFullYear()),
    height:20,style:0,slant:true,ruling:false,include:false
  }
}
export function cleanTitle(album:1|2,raw?:Partial<TitleConfig>){
  const c=titleDefaults(album)
  if(raw){
    for(const id of titleText){
      const s=raw[id]
      if(typeof s==='string')c[id]=s.replace(/[\u0000-\u001f]/g,'').slice(0,id==='year'?12:90)
    }
    for(const id of ['slant','ruling','include'] as const)if(typeof raw[id]==='boolean')c[id]=raw[id]
    if(raw.height===10||raw.height===14||raw.height===20)c.height=raw.height
    if(raw.style===0||raw.style===1||raw.style===2)c.style=raw.style
  }
  return c
}
export function titleTask(album:1|2,photo:string):Task{
  return {
    id:'title-'+album,cover:album,variant:'title',no:String(album),name:'Титульный лист · Альбом '+album,
    prompt:'Заполните строки по образцу. Пустые поля можно дописать от руки.',
    accuracy:'input',assumption:'',fields:[],scale:1,source:[photo,[195,290,2230,1620]],
    build:()=>({
      body:mesh([],[]),draw:()=>new Plot(),metrics:[],
      steps:[
        ['Рамка и строки','Слева отложите 20 мм под подшивку. От остальных краёв отступите по 5 мм. Наметьте строки и наклон букв.'],
        ['Вуз и кафедра','Проведите тонкую вертикаль через середину рамки. Отложите по половине длины каждой надписи в обе стороны.'],
        ['Название альбома','Расположите заголовок и тему по центру. Сначала наметьте ширину букв и промежутки между словами.'],
        ['Подписи и год','Выровняйте строки с группой и фамилиями по одному левому краю, год поставьте по центру внизу. Сотрите вспомогательные линии.']
      ]
    })
  }
}

// All coordinates and strokes are in paper millimetres. Keep the original
// sample's line centres, with extra room for descenders and a binding margin.
export function titlePage(task:Task,opt:Options,width:number,height:number):Page{
  const c=opt.cover??titleDefaults(task.cover!)
  const g=new Plot(),span=width-25,mid=20+span/2
  if(opt.frame!=='none')g.at(0,'frame').rect(20,5,span,height-10,'frame')
  const content=[
    c.school,c.department,c.heading,c.subject,
    [c.authorLabel.trim(),opt.group.trim()].filter(Boolean).join(' '),
    opt.author,c.teacherLabel,opt.teacher,c.year
  ]
  const pitch=(height-10)/287
  const gap=Math.min(10,span*.025)
  const maxWidth=span-2*gap
  const rows=content.map((text,i)=>{
    const sign=i>=4&&i<=7
    const limit=sign?Math.max(.76*maxWidth,Math.min(273,maxWidth)):maxWidth
    const full=lettering(text,c.height,c.style,c.slant)
    // Use standard lettering sizes if space allows. A very long name must
    // still be legible on the selected paper and must never be cropped.
    const h=([20,14,10,7,5,3.5,2.5] as const).find(h=>h<=c.height&&full.width*h/c.height<=limit)
    check(h,'Строка не помещается в рамку. Сократите надпись или выберите больший формат.')
    const line=h===c.height?full:lettering(text,h!,c.style,c.slant)
    const y=5+([19,49,79,109,139,169,199,229,264][i])*pitch+h!/2
    return {line,sign,h:h!,y,empty:!text.trim()}
  })
  const rightBlock=Math.min(20+.38*span,width-5-gap-Math.max(...rows.slice(4,8).map(r=>r.line.width)))
  function guideLines(y:number,h:number,skew:number,lower:number){
    const a=20+gap,b=width-5-gap
    for(const v of [0,h*lower,h])g.seg(a,y-v,b,y-v,'guide')
    for(let x=a;x<=b-h*skew;x+=h/2)g.seg(x,y,x+h*skew,y-h,'guide')
  }
  if(c.ruling){
    g.at(1,'guide').seg(mid,10,mid,height-10,'guide')
    for(const {line,h,y} of rows)guideLines(y,h,line.skew,line.lower)
  }
  for(const [i,{line,sign,y,empty}] of rows.entries()){
    if(empty)continue
    const x=(sign?rightBlock:mid-line.width/2)-line.left
    g.at(i<2?2:i<4?3:4,'main')
    for(const path of line.paths){
      const pts=path.map(([a,b]):P=>[x+a,y+b-line.weight/2])
      g.items.push({type:'line',pts,closed:false,fill:false,weight:line.weight,...g.meta('main')})
    }
  }
  return {task,width,height,box:[20,5,width-5,height-5],scale:1,offset:[0,0],items:g.items,grips:[],
    ink:opt.trace?opt.density:0,printGuides:true,printAux:true,adjusted:rows.some(r=>r.h<c.height)}
}
