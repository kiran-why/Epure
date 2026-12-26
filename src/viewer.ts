import {type Board} from './board.ts'
import {paint,homeCamera,release} from './render.ts'
import {type P,type Box,clamp,fmt,dist,plus,minus,times,mix} from './math.ts'
import {type Page,type Result,ratio,visible,embeddedPhoto} from './task.ts'
import {tr} from './language.ts'
import {type Grip} from './plot.ts'
import {type Project} from './store.ts'
import {svgContent} from './output.ts'
import {byId as $,button,textBtn} from './ui.ts'
import {icon} from './icons.ts'

const svg=(id:string)=>document.getElementById(id) as unknown as SVGSVGElement
const frame=(x:number,y:number,w:number,h:number):Box=>[x-w*.04,y-h*.04,w*1.08,h*1.08]
const drawing=()=>svg('drawing')
const photo=()=>svg('source')
const model=()=>$<HTMLCanvasElement>('model')
export class Viewer {
  board?:Board
  mode=0
  paper=false
  camera=homeCamera()
  page!:Page
  result!:Result
  project!:Project
  step=4
  zoom=1
  center:P=[0,0]
  unit=1
  source:string
  full=false
  original:Box
  entire:Box
  personal=false
  measuring=false
  points:P[]=[]
  reference=0
  nav:Map<number,P>=new Map()
  moved=false
  dragging?:{grip:Grip,p:P,offset:P,displayCenter:P,factor:number,base:Project['values']}
  showHandles=false
  hovered?:Grip
  slide?:number
  onEdit?:(change:Record<string,number>|null,finished:boolean)=>void
  resize:ResizeObserver
  dead=false
  sourceVersion=0
  anim=0
  hires=0
  constructor(src:string,crop:Box,angle=0){
    this.source=src;this.original=crop;this.entire=crop
    this.resize=new ResizeObserver(()=>this.display())
    this.resize.observe($('viewport'))
    if(src)this.setSource(src,false,angle)
    const canvas=$('viewport')
    canvas.onwheel=e=>{
      e.preventDefault()
      this.magnify(Math.exp(-e.deltaY*.0016),this.local(e))
    }
    canvas.ondblclick=()=>{if(!this.measuring)this.fit()}
    canvas.onpointerdown=e=>{
      if(e.button>1)return
      e.preventDefault();canvas.focus({preventScroll:true})
      canvas.setPointerCapture(e.pointerId)
      this.moved=this.nav.size>0
      const local=this.local(e)
      this.nav.set(e.pointerId,local)
      if(e.button===0&&this.nav.size===1&&this.onEdit){
        const grip=this.hit(local)
        if(grip){
          this.dragging={grip,p:local,offset:this.page.offset,displayCenter:this.center,factor:this.unit/this.page.scale,base:this.project.values}
          this.hovered=grip
        }
      }
    }
    canvas.onpointermove=e=>{
      const p=this.local(e),prev=this.nav.get(e.pointerId)
      if(this.dragging){
        if(prev&&this.nav.size===1){
          this.moved=true
          cancelAnimationFrame(this.slide||0)
          this.slide=requestAnimationFrame(()=>this.edit(p,false,e.shiftKey))
        }
        return
      }
      if(!prev){
        const grip=this.hit(p)
        if(this.hovered!==grip){
          this.hovered=grip
          this.cursor()
        }
        return
      }
      if(this.nav.size===2){
        const other=[...this.nav].find(([id])=>id!==e.pointerId)![1]
        this.magnify(dist(other,p)/Math.max(dist(other,prev),1),mix(other,p))
      }else{
        const d=minus(p,prev)
        if(dist(p,prev)>.5)this.moved=true
        if(this.mode===1){
          this.camera.yaw+=d[0]*.45;this.camera.pitch=clamp(this.camera.pitch+d[1]*.4,-90,90)
        }else this.center=minus(this.center,times(d,this.unit))
        this.display(true)
      }
      this.nav.set(e.pointerId,p)
    }
    canvas.onpointerup=e=>{
      if(!this.nav.has(e.pointerId))return
      if(this.dragging){
        cancelAnimationFrame(this.slide||0)
        if(this.moved)this.edit(this.local(e),true,e.shiftKey)
        this.dragging=undefined;this.hovered=undefined;this.cursor()
      }else if(!this.moved&&this.measuring&&this.mode!==1){
        const p=this.world(this.local(e))
        if(this.points.length===2)this.points=[]
        this.points.push(this.snap(p));this.tools();this.display()
      }
      this.nav.delete(e.pointerId)
      if(!this.nav.size)this.display()
    }
    canvas.onpointercancel=()=>{
      cancelAnimationFrame(this.slide||0)
      if(this.dragging)this.onEdit?.(null,true)
      this.nav.clear();this.dragging=undefined;this.hovered=undefined;this.cursor()
    }
    canvas.onpointerleave=()=>{if(!this.dragging&&this.hovered){this.hovered=undefined;this.cursor()}}
    canvas.onkeydown=e=>{if(e.key==='Escape'&&this.dragging){e.stopPropagation();canvas.onpointercancel?.(e as unknown as PointerEvent)}}
  }
  dispose(){if(model())release(model());this.board?.dispose();cancelAnimationFrame(this.slide||0);this.dead=true;this.resize.disconnect();cancelAnimationFrame(this.anim);clearTimeout(this.hires)}
  async setSource(src:string,personal:boolean,angle=0){
    const version=++this.sourceVersion
    if(!src){
      this.source='';this.personal=false;this.reference=0;this.full=false;this.points=[]
      photo().innerHTML='';this.fit();this.tools();return
    }
    const img=new Image()
    img.src=src;await img.decode()
    if(this.dead||version!==this.sourceVersion||!$('source'))return
    this.personal=personal;this.source=src
    const {naturalWidth:w,naturalHeight:h}=img
    this.entire=angle?[0,0,h,w]:[0,0,w,h]
    const transform=angle===90?`translate(${h} 0) rotate(90)`:angle===-90?`translate(0 ${w}) rotate(-90)`:''
    this.full=personal;this.reference=0
    photo().innerHTML=`<image width="${w}" height="${h}" transform="${transform}"/><g class="measure"></g>`
    photo().querySelector('image')!.setAttribute('href',src)
    if(this.mode===2){this.points=[];this.fit();this.tools()}
  }
  private hit(local:P){
    if(this.mode||this.paper||this.measuring||!this.onEdit||!this.page)return
    const p=this.world(local)
    let hit:Grip|undefined,r=this.unit*11
    for(const grip of this.page.grips)if(grip.step<=this.step){
      const d=dist(grip.p,p)
      if(d<r){r=d;hit=grip}
    }
    return hit
  }
  private edit(local:P,final:boolean,fine:boolean){
    const start=this.dragging
    if(!start)return
    const delta=times(minus(local,start.p),start.factor)
    const data=start.grip.change(...delta)
    const factor=fine?100:10
    for(const key in data){
      const value=start.base[key]
      data[key]=Math.abs(data[key]-value)<1e-9?value:Math.round(data[key]*factor)/factor
    }
    this.onEdit?.(data,final)
    this.center=plus(start.displayCenter,minus(this.page.offset,start.offset))
    this.hovered=this.page.grips.find(g=>g.label===start.grip.label)
    this.display()
  }
  private cursor(){
    const g=drawing().querySelector<SVGGElement>('.handles'),v=$('viewport')
    const available=!!(this.onEdit&&this.page?.grips.length&&!this.mode&&!this.paper&&!this.measuring)
    const h=available?this.hovered:undefined
    const btn=document.querySelector<HTMLButtonElement>('[data-a="handles"]')!
    btn.hidden=!available
    btn.setAttribute('aria-pressed',String(this.showHandles))
    v.classList.toggle('has-grip',!!h)
    const tip=$('coords')
    tip.hidden=!h
    if(h)tip.textContent=tr(h.label+' · Перетянуть')
    if(!g)return
    const key=h?.label.replace(/[′″‴₁₂₃]/g,'')
    const list=h?this.page.grips.filter(q=>q.step<=this.step&&q.label.replace(/[′″‴₁₂₃]/g,'')===key):[]
    const dots=available&&this.showHandles?this.page.grips.filter(q=>q.step<=this.step):[]
    const cloud=dots.map(({p})=>`<circle cx="${p[0]}" cy="${p[1]}" r="${3.4*this.unit}" fill="#ffffff" stroke="#070707" stroke-width="${1.15*this.unit}"/>`).join('')
    g.innerHTML=cloud+list.map(({p})=>`<circle cx="${p[0]}" cy="${p[1]}" r="${7*this.unit}" fill="#ffffff2b" stroke="#ffffff" stroke-width="${1.6*this.unit}"/>`).join('')
  }
  local(e:MouseEvent):P{const b=$('viewport').getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
  world(p:P){return plus(this.center,times(minus(p,[$('viewport').clientWidth/2,$('viewport').clientHeight/2]),this.unit))}
  snap(p:P){
    if(this.mode!==0)return p
    let q=p,d=10*this.unit
    for(const item of visible(this.page,this.project.layers,this.step,this.paper)){
      if(!['main','answer','mark'].includes(item.layer)||item.type==='label')continue
      for(const pt of item.type==='line'?item.pts:[item.p])if(dist(pt,p)<d){d=dist(pt,p);q=pt}
    }
    return q
  }
  set(page:Page,result:Result,p:Project,step:number,reset=false){
    const changed=!this.page||this.page.scale!==page.scale||this.page.width!==page.width
    if(!this.dragging)this.hovered=undefined
    this.page=page;this.result=result;this.project=p;this.step=step;this.points=[]
    this.board?.set(p.values,result,reset,p.layers)
    this.content()
    if(this.mode!==3&&(reset||changed||this.zoom===1)&&!this.dragging)this.fit(false)
    this.tools()
  }
  change(mode:number,paper=false){
    this.hovered=undefined;this.mode=mode;this.paper=paper;this.measuring=false;this.points=[]
    this.content();if(mode!==3)this.fit();this.tools()
  }
  content(){
    const {mode,paper,page,project,step}=this
    drawing().toggleAttribute('hidden',mode!==0)
    photo().toggleAttribute('hidden',mode!==2)
    model().hidden=mode!==1
    svg('modelTags').toggleAttribute('hidden',mode!==1)
    if(this.board)this.board.root.hidden=mode!==3
    $('viewport').classList.toggle('printview',paper)
    $('viewport').classList.toggle('orbit',mode===1)
    $('viewport').classList.toggle('photomode',mode===2)
    $('viewport').classList.toggle('sketchmode',mode===3)
    document.querySelectorAll<HTMLElement>('.mode').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.a==='mode'+mode)))
    const btn=(n:string)=>document.querySelector<HTMLButtonElement>('.rightTools [data-a="'+n+'"]')!
    btn('paper').setAttribute('aria-pressed',String(paper))
    btn('measure').hidden=mode===3||mode===1||mode===2&&!this.source
    btn('measure').setAttribute('aria-pressed',String(this.measuring))
    btn('layers').hidden=mode!==0&&mode!==3
    if(mode===3&&this.board&&JSON.stringify(this.board.layers)!==JSON.stringify(project.layers)){
      this.board.set(project.values,this.result,false,project.layers)
    }
    $('scale').textContent=mode===3?'XYZ · мм':mode===1?'мм · 3D':mode===2?'Исходник':project.options.format+' · '+ratio(page.scale)+(page.adjusted?' *':'')
    $('tip').textContent=mode===1?'Перетащите для вращения · Колесо — масштаб':'Колесо — масштаб · Перетаскивание — сдвиг'
    if(mode!==0){this.cursor();this.display();return}
    const items=visible(page,{...project.layers,frame:paper&&project.layers.frame!==false},paper?4:step,paper)
    drawing().innerHTML=(paper?`<rect width="${page.width}" height="${page.height}" fill="#fff"/>`:'')+
      svgContent(items,!paper,paper?1:1.19,paper?page.ink:0)+'<g class="measure"></g><g class="handles"></g>'
    this.cursor()
    this.display()
  }
  tools(){
    const {mode,camera,measuring,points}=this
    $('viewport').classList.toggle('measuring',measuring)
    this.cursor()
    document.querySelector('[data-a="measure"]')?.setAttribute('aria-pressed',String(measuring))
    let html=''
    if(mode===1){
      html=`<div class="inline">${[['orientF','Спереди'],['orientT','Сверху'],['orientL','Слева'],['orientI','Изо']].map(([a,l])=>textBtn(a,l)).join('')}</div>
      <label class="inline"><input type="checkbox" id="wire" ${camera.wire?'checked':''}> Каркас</label>
      <label class="inline">Срез<input aria-label="Глубина среза" type="range" min="1" max="100" id="slice" value="${camera.cut}"></label>`
    }
    if(mode===3){
      const photo=this.board?.photo
      const previous=!!this.board?.photos.size
      html=`<button type="button" data-a="boardDetails" aria-pressed="${!!this.board?.details}" class="boardDetails">Построения</button>`+
        (photo?textBtn('upload','Другое фото'):textBtn('tracePhoto','Фото на сетку'))+
        (!photo&&previous?textBtn('reusePhoto','Обвести с того же фото'):'')+
        (photo?textBtn('scan','Обвести по фото')+
        `<label class="inline">Яркость<input type="range" min="0" max="100" id="photoOpacity" value="${photo.opacity}"></label><span>Alt + ЛКМ — сдвиг фото</span>`+textBtn('dropPhoto','Снять подложку'):
        '<span>Рисуйте сразу на нужном виде · ПКМ — сдвиг · 0 — вписать</span>')
    }
    if(mode===2)html=this.source?`${!this.personal?textBtn('full',this.full?'К заданию':'Весь снимок'):textBtn('orig',embeddedPhoto(this.page.task.source)?'Вернуть исходник':'Убрать фото')}${textBtn('upload','Своё фото')}`:textBtn('upload','Выбрать фото для измерений','white')
    if(measuring){
      const value=points.length===2?dist(...points as [P,P]):0
      const len=mode===2?(this.reference?fmt(value*this.reference)+' мм':fmt(value,1)+' px'):fmt(value/this.page.scale)+' мм'
      html+=`<span>${points.length===0?'Укажите первую точку':points.length===1?'Укажите вторую точку':len}</span>`
      if(mode===2&&value>0&&this.board)html+=textBtn('pinPhoto','На сетку')
      if(mode===2&&value>0)html+=textBtn('calibrate','Задать длину')
      if(this.reference&&mode===2)html+=textBtn('uncalibrate','Сбросить эталон')
      html+=button('measure','Завершить измерение','x')
    }
    if(mode===2&&this.board&&this.source&&!measuring)html+=textBtn('tracePhoto','Фото на сетку')
    $('subtools').innerHTML=html
    if(mode===3&&this.board?.photo){
      const photo=this.board.photo,slider=$<HTMLInputElement>('photoOpacity')
      slider.oninput=()=>{photo.opacity=Number(slider.value);this.board?.draw()}
    }
    if(mode===1){
      $<HTMLInputElement>('slice').oninput=()=>{camera.cut=+$<HTMLInputElement>('slice').value;this.display(true)}
      $<HTMLInputElement>('wire').onchange=()=>{camera.wire=!camera.wire;this.display()}
    }
    this.display()
  }
  box():Box{
    if(this.mode===2)return frame(...(this.full?this.entire:this.original))
    if(this.paper)return frame(0,0,this.page.width,this.page.height)
    const [x,y,X,Y]=this.page.box
    return frame(x,y,X-x,Y-y)
  }
  fit(resetCam=true){
    if(!this.page)return
    if(this.mode===3){this.board?.fit();return}
    const [x,y,w,h]=this.box()
    this.zoom=1;this.center=[x+w/2,y+h/2]
    if(this.mode===1&&resetCam)this.camera=homeCamera()
    this.display()
  }
  magnify(f:number,at?:P){
    if(this.mode===3){this.board?.magnify(f,at);return}
    if(this.mode===1)this.camera.zoom=clamp(this.camera.zoom*f,.25,6)
    else{
      const prev=this.zoom
      this.zoom=clamp(this.zoom*f,.28,40)
      if(at)this.center=plus(this.center,times(minus(this.world(at),this.center),1-prev/this.zoom))
    }
    this.display(true)
  }
  display(quick=false){
    cancelAnimationFrame(this.anim)
    if(this.dead||!this.page)return
    this.anim=requestAnimationFrame(()=>{
      if(this.mode===3){this.board?.draw();return}
      $('zoom').textContent=Math.round((this.mode===1?this.camera.zoom:this.zoom)*100)+'%'
      if(this.mode===1){
        const fast=paint(model(),this.result.body,this.camera,this.result.curves,quick,this.result.vertices,svg('modelTags'),this.page.task.id==='sketch')
        clearTimeout(this.hires)
        if(quick&&!fast)this.hires=window.setTimeout(()=>this.display(),130)
        return
      }
      const t=this.mode===2?photo():drawing(),v=$('viewport'),b=this.box()
      const u=this.unit=Math.max(b[2]/v.clientWidth,b[3]/v.clientHeight)/this.zoom
      const w=u*v.clientWidth,h=u*v.clientHeight
      t.setAttribute('viewBox',[this.center[0]-w/2,this.center[1]-h/2,w,h].join(' '))
      if(this.hovered||this.showHandles)this.cursor()
      const m=t.querySelector<SVGGElement>('.measure')
      if(m){
        const p=this.points
        m.innerHTML=(!this.measuring?'':(p.length===2?`<polyline points="${p.join(' ')}" stroke="#ffffff" stroke-width="${1.6*u}"/>`:'')+
          p.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${4*u}" fill="#ffffff" stroke="white" stroke-width="${u}"/>`).join(''))
      }
    })
  }
}

