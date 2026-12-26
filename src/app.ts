import {inputValues,inputFields,modelValues,mapped,legacyShaft} from './measurement.ts'
import {sheetLayers,checkPrint,printMessages} from './preflight.ts'
import {titleText} from './title.ts'
import {convertNet,netId} from './net.ts'
import {photos,type Source,embeddedPhoto} from './task.ts'
import {lang,setLanguage,watchLocale,tr,localize} from './language.ts'
import {initKernel} from './solid.ts'
import {type Task,type Page,type Result,type Options,defaults,solve,sheet,fieldsFor,updateSchema,validateField} from './task.ts'
import {parseNumber,parseTable,tableTarget} from './parse.ts'
import {visible} from './task.ts'
import {type Layer} from './plot.ts'
import {pdf,stl,dxf,svgFile,svgContent,escapeHTML as esc} from './output.ts'
import {type Values} from './task.ts'
import {strokeInfo,writePoints,removeContour,layerKey,limit,withRadius,movePoint,chooseTool,sampleStroke,cutStroke,viewStroke} from './sketch.ts'
import {THROUGH,OUTLINE,isMask,outlineTool} from './traceViews.ts'
import {radial,K,planeKeys} from './sketchTools.ts'
import {Board} from './board.ts'
import {startTool,workPlane,placeNew} from './workPlane.ts'
import {scanPanel} from './photoPanel.ts'
import {Viewer} from './viewer.ts'
import {homeCamera,paint,release} from './render.ts'
import {type Project,save,saveProject,load,restore,parseProject,createProject,albumProjects} from './store.ts'
import {variants,variantTitle,entries,find,siblings,titleTasks} from './catalog.ts'
import {byId as $,button,textBtn,catalog,studio,fields,fieldGroups,steps,printer,paperReview,dimensionSummary,printNote,toggles,metrics,exportsUI} from './ui.ts'
import {type P,dist,clamp,fmt} from './math.ts'
import {guide,guideCount} from './guide.ts'
import {icon} from './icons.ts'
import {supported} from './lettering.ts'

type NativeBridge={
  postMessage:(message:string)=>void,
  addEventListener:(event:'message',listener:(e:MessageEvent<string>)=>void)=>void
}
const bridge=location.host==='app.epure.invalid'?(window as unknown as {chrome?:{webview?:NativeBridge}}).chrome?.webview:undefined
declare const RES:{title:string,font:string,wasm:string,photos:Record<string,string>}
setLanguage(load('locale')==='en'?'en':'ru')
watchLocale()
const app=$('app'),modal=$<HTMLDialogElement>('modal')
let variant=load('variant')||'09'
let task:Task,project:Project,result:Result,page:Page,view:Viewer|undefined
let panel=0,step=4,invalid=false,expanded=false,busy=false
let historyBack:string[]=[],historyNext:string[]=[],committed='',draftTimer=0,noticeTimer=0
const uploads=new Map<string,string>()
const kernel=initKernel(Uint8Array.from(atob(RES.wasm),c=>c.charCodeAt(0)))
const msg=(e:unknown)=>e instanceof Error?e.message:String(e)
function notify(text:string){
  $('notice').textContent=text;$('notice').hidden=false;clearTimeout(noticeTimer)
  noticeTimer=window.setTimeout(()=>$('notice').hidden=true,4200)
}
function dialog(title:string,html:string){
  modal.innerHTML=`<header><h2>${esc(title)}</h2>${button('close','Закрыть','x')}</header>${html}`
  if(!modal.open)modal.showModal()
}
function helpTopic(){
  if(!view)return 0
  if(task.cover)return 8
  if(panel===2)return 6
  if(task.id==='sketch'){
    const stroke=strokeInfo(project.values)
    if(view.mode===2)return 11
    if(view.mode===3&&view.board?.marking)return 12
    if(stroke.cutMode)return 13
    if(isMask(stroke))return 10
    if(stroke.kind===K.section)return 9
    if(view.mode===3)return 2
  }
  if(view.mode===1||view.mode===2)return 5
  return task.material?14:netId(task.id)?4:task.grid?3:1
}
function help(index=0){
  dialog('Как пользоваться',guide(index))
  modal.scrollTop=0
  modal.querySelector<HTMLElement>('[data-a="topic-'+index+'"]')?.focus({preventScroll:true})
}
function sketchStatus(){
  const net=document.getElementById('netControls')
  if(net){
    net.hidden=!result.grid?.net
    const projections=document.querySelector('[data-a="showViews"]')
    if(net.hidden)projections?.removeAttribute('aria-pressed')
    else projections?.setAttribute('aria-pressed',String(!project.values.netSheet))
  }
  const meet=document.getElementById('meetControls')
  if(meet)meet.hidden=!result.grid?.meeting
  document.getElementById('cutDrafts')?.remove()
  const pending=result.grid?.pending
  if(!pending?.length)return
  const notices=document.createElement('div')
  notices.id='cutDrafts'
  notices.setAttribute('role','status')
  notices.innerHTML=pending.map(({i,reason})=>`<button type="button" data-a="draft${i}"><b>Вырез ${i+1} · Черновик</b><span>${esc(reason)}</span></button>`).join('')+
    '<small>На лист и в 3D попадут только применённые вырезы. В проекте сохранится всё.</small>'
  const target=panel===0?document.querySelector('.projectionTools'):null
  if(target)target.before(notices)
  else $('forms').prepend(notices)
}
function drawPanel(){
  $('forms').innerHTML=panel===0?fields(task,project,result):panel===1?steps(result,step):printer(project,page)
  if($('titleFit'))$('titleFit').textContent=printNote(page)
  sketchStatus()
  document.querySelectorAll('.tab').forEach((e,i)=>e.setAttribute('aria-pressed',String(i===panel)))
  if(panel===1){
    const set=(name:string,off:boolean)=>{document.querySelector<HTMLButtonElement>('[data-a="'+name+'"]')!.disabled=off}
    set('stepprev',step===1);set('stepnext',step===4)
  }
}
function setFlags(){ $('flags').innerHTML=toggles(project,page) }
function updateHistory(){
  document.querySelector<HTMLButtonElement>('[data-a="undo"]')!.disabled=!invalid&&!historyBack.length
  document.querySelector<HTMLButtonElement>('[data-a="redo"]')!.disabled=invalid||!historyNext.length
}
function store(){
  const json=JSON.stringify(project)
  if(committed&&json!==committed){
    historyBack.push(committed)
    if(historyBack.length>80)historyBack.shift()
    historyNext=[]
  }
  committed=json
  const ok=saveProject(project)
  const {author,teacher,group}=project.options
  if(!task.cover)save('name',JSON.stringify({author,teacher,group}))
  $('saved').textContent=ok?'Сохранено локально':'В памяти · сохраните JSON'
  updateHistory()
}
function error(text:string){
  invalid=!!text
  for(const input of app.querySelectorAll('[aria-invalid="true"]')){
    input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby')
  }
  if(text){
    const mark=(input:Element)=>{
      input.setAttribute('aria-invalid','true')
      input.setAttribute('aria-describedby','error')
    }
    const schema=inputFields(task,project)
    for(const input of app.querySelectorAll<HTMLInputElement>('[data-field],[data-opt],[data-cover]')){
      const f=schema.find(f=>f.id===input.dataset.field)
      if(f){
        try{validateField(f,parseNumber(input.value))}catch{mark(input)}
      }else if(input.dataset.opt&&!supported(input.value))mark(input)
    }
    const active=document.activeElement
    if(!app.querySelector('[aria-invalid]')&&active?.matches('[data-field],[data-opt],[data-cover]'))mark(active)
  }
  $('error').textContent=text;$('error').hidden=!text
  document.querySelectorAll<HTMLButtonElement>('.primary button,[data-a="save"]').forEach(el=>el.disabled=invalid||!!result?.empty&&el.dataset.a!=='save')
  if(text)$('saved').textContent='Показан последний корректный чертёж'
  updateHistory()
}
function redraw(rebuild=true,reset=false){
  clearTimeout(draftTimer);draftTimer=0
  try{
    const r=rebuild?solve(task,project.values):result
    const p=sheet(task,r,project.options)
    result=r;page=p
    error('');store()
    view!.set(page,result,project,step,reset)
    if($('extras')){
      const open=!!document.querySelector('.stats[open]')
      $('extras').innerHTML=metrics(result)
      if(open)document.querySelector('.stats')?.setAttribute('open','')
    }
    if($('titleFit'))$('titleFit').textContent=printNote(page)
    if($('paperMsg'))$('paperMsg').textContent=printNote(page)
    if($('paperReview'))$('paperReview').innerHTML=paperReview(project,page)
    if($('dimensionSummary'))$('dimensionSummary').innerHTML=dimensionSummary(project)
    sketchStatus()
    setFlags()
    return true
  }catch(e){error(msg(e));return false}
}
function roll(forward:boolean){
  const [from,to]=forward?[historyNext,historyBack]:[historyBack,historyNext]
  if(!invalid){
    const prev=from.pop()
    if(!prev)return
    to.push(committed);committed=prev
  }
  project=parseProject(committed)
  redraw();drawPanel()
}
function editSketch(values:Values,finish:boolean,force=false){
  if(!view||task.id!=='sketch'||!committed)return false
  if(draftTimer)readForm()
  if(invalid&&!force){
    if(finish)notify('Исправьте значения или отмените изменение.')
    return false
  }
  if(panel!==0)switchPanel(0)
  const before=parseProject(committed)
  try{
    const next=updateSchema(task,values)
    const r=solve(task,next),p=sheet(task,r,before.options)
    result=r;page=p;project={...before,values:next}
    view.set(page,result,project,4)
    if(finish){
      error('');store();setFlags()
      const pos=$('forms').scrollTop
      drawPanel();$('forms').scrollTop=pos
    }
    return true
  }catch(e){
    if(finish){
      if(invalid&&force){error(msg(e));return false}
      project=before;redraw();drawPanel()
      notify(msg(e))
    }
    return false
  }
}
function sketchAction(a:string,v:Viewer){
  const values=project.values,stroke=strokeInfo(values),pts=stroke.pts
  if(a.startsWith('mark')){
    if(!result.body.t.length){notify('Сначала постройте тело.');return}
    if(a==='markMode'&&(values.labels===3||project.layers.mark===false)){
      project.layers.mark=true
      if(!editSketch({...values,labels:values.labels===3?0:values.labels},true))return
      project.layers.mark=true
      store();v.set(page,result,project,4)
    }
    if(v.mode!==3)v.change(3)
    v.board?.markerAction(a)
    return
  }
  if(v.board?.marking)v.board.togglePoints(false)
  if(a.startsWith('draft')){
    const current=Number(a.slice(5))
    if(result.grid?.pending?.some(w=>w.i===current)){
      if(panel!==0)switchPanel(0)
      if(editSketch({...values,current},true,true)){v.change(3);v.fit();$('forms').scrollTop=0}
    }
    return
  }
  if(a==='showViews'||a==='showNet'){
    if(a==='showNet'&&!result.grid?.net)return
    if(values.netSheet!==undefined&&values.netSheet!==Number(a==='showNet')){
      if(!editSketch({...values,netSheet:Number(a==='showNet')},true))return
    }
    if(!result.body.t.length&&stroke.op===OUTLINE){notify('Задайте два замкнутых внешних вида.');return}
    v.change(0);return
  }
  if(a.startsWith('preview')||a.startsWith('plane')){
    const plane=a.startsWith('preview')?[1,0,2][+a.slice(-1)]:+a.slice(-1)
    try{
      const selected=workPlane(values,result,plane)
      if(selected===values||editSketch(selected,true,true)){
        if(v.mode!==3)v.change(3)
        $('forms').scrollTop=0
      }
    }catch(e){notify(msg(e))}
    return
  }
  if(a==='tool'+K.section&&!result.body.t.length){notify('Сначала постройте объёмное тело для сечения.');return}
  let next:Values|undefined
  try{
    if(a==='bodies'){
      if(!isMask(stroke)){v.change(3);return}
      next=chooseTool(values,K.profile)
      next[layerKey(next.current)+'op']=0
      next[layerKey(next.current)+'depth']=25
      next=placeNew(next,result,stroke.plane)
    }
    if(a==='byViews'){
      if(stroke.op===OUTLINE){v.change(3);return}
      const existing=Array.from({length:values.paths},(_,j)=>strokeInfo(values,j)).find(t=>t.op===OUTLINE)
      if(existing)next={...values,current:existing.i}
      else if(values.paths===1&&pts.length&&outlineTool(stroke.kind)&&stroke.op===0){
        next={...values,s0_op:OUTLINE,s0_level:0}
        notify('Первый контур принят за внешний вид. Следующий вид задаст глубину.')
      }else if(result.body.t.length){notify('Для нового построения по видам начните чистый эскиз.');return}
      else next=viewStroke(values,stroke.plane)
    }
    if(a.startsWith('outline'))next=workPlane(values,result,+a.slice(-1))
    if(a==='through'){
      if(!result.body.t.length){notify('Сначала задайте тело или два внешних вида.');return}
      if(stroke.op===THROUGH&&!pts.length){v.change(3);return}
      next=cutStroke(values,K.profile)
    }
    if(a.startsWith('mask')){
      const kind=Number(a.slice(4))
      if(kind===stroke.kind){v.change(3);return}
      if(pts.length>limit(kind)){notify('У этого контура больше двух точек. Удалите лишние точки или создайте новый контур.');return}
      next={...values,[stroke.prefix+'kind']:kind}
    }
  }catch(e){notify(msg(e));return}
  if(a==='newStroke'||a.startsWith('tool')){
    try{next=startTool(values,result,a==='newStroke'?0:Number(a.slice(4)),a==='newStroke')}
    catch(e){notify(msg(e));return}
  }
  if(a==='throughCenter'){
    const [u,w]=planeKeys[stroke.plane]
    const extent=(k:number)=>result.body.v.reduce(([lo,hi],p)=>{
      const value=p[k]*(k===0?-1:1)
      return [Math.min(lo,value),Math.max(hi,value)]
    },[Infinity,-Infinity])
    const [x,X]=extent(u),[y,Y]=extent(w),m=(y+Y)/2
    next=writePoints(values,stroke.plane===2?[[x,m],[X,m]]:[[X,m],[x,m]])
  }
  if(a==='sampleStroke')next=sampleStroke(values)
  if(a==='dropStroke')next=removeContour(values)
  if(a.startsWith('dropPoint'))next=writePoints(values,pts.filter((p,j)=>j!==+a.slice(9)))
  if(a==='insertPoint'&&pts.length<limit(stroke.kind)){
    const coords=[0,1].map(i=>parseNumber($<HTMLInputElement>('insert'+i).value))
    if(!coords.every(Number.isFinite)){notify('Введите обе координаты новой точки.');return}
    next=writePoints(values,[...pts,[coords[0],coords[1]]])
  }
  if(next&&editSketch(next,true,true)){
    if(v.mode!==3)v.change(3)
    if(a==='insertPoint')$('insert0')?.focus({preventScroll:true})
    if(a==='sampleStroke'&&values.paths===1)v.fit()
    if(/^(newStroke|tool|mask|through|outline|bodies|byViews|plane)/.test(a))$('forms').scrollTop=0
  }
}
function attachEdits(v:Viewer){
  v.showHandles=load('handles')==='1'
  if(task.id==='sketch'&&!v.board){
    v.board=new Board(editSketch,notify);v.mode=3
  }
  v.onEdit=(patch,finish)=>{
    if(!committed||invalid||panel!==0)return
    const prev=parseProject(committed),raw={...prev.values,...patch}
    if(task.id==='sketch'){editSketch(raw,finish);return}
    try{
      const r=solve(task,raw),p=sheet(task,r,prev.options)
      if(p.scale!==page.scale&&!finish)return
      result=r;page=p;project={...prev,values:raw}
      v.set(p,r,project,step)
      const shown=inputValues(project)
      for(const el of document.querySelectorAll<HTMLInputElement>('[data-field]')){
        const f=el.dataset.field!
        if(el.tagName==='INPUT')el.value=fmt(shown[f],5)
      }
      if(finish){
        store();setFlags()
        if($('dimensionSummary'))$('dimensionSummary').innerHTML=dimensionSummary(project)
        if($('extras'))$('extras').innerHTML=metrics(result)
      }
    }catch(e){
      if(finish){
        if(project&&page)store()
        notify(msg(e))
      }
    }
  }
}
function workspace(t:Task){
  task=t
  if(!t.cover){variant=task.variant;save('variant',variant)}
  save('last',t.id)
  project=restore(t);step=4;panel=0;expanded=false;invalid=false
  historyBack=[];historyNext=[];committed=''
  document.title=tr(t.cover?t.name:t.name+' · '+variantTitle(variant))+' — '+RES.title
  app.innerHTML=studio(t)
  view=new Viewer(embeddedPhoto(t.source),t.source?.[1]??[0,0,400,300],t.source?.[2])
  attachEdits(view)
  if(!redraw()){
    project=createProject(t)
    if(!redraw())return
    notify('Восстановлены исходные параметры.')
  }
  drawPanel()
  if(t.cover)view.change(0,true)
  if(uploads.has(t.id))void view.setSource(uploads.get(t.id)!,true)
}
async function route(){
  clearTimeout(draftTimer);draftTimer=0;modal.close()
  const returning=!!view
  view?.dispose();view=undefined;window.scrollTo(0,0)
  const id=location.hash.slice(1),t=find(id)
  if(t){
    await kernel
    if(location.hash==='#'+id)workspace(t)
  }else{
    if(!variants.includes(variant))variant='09'
    document.title=tr('Epure — инженерная графика').replace('Epure',RES.title)
    app.innerHTML=catalog(variant,returning)
  }
}
function setRadius(el:HTMLInputElement){
  if(!view||task.id!=='sketch')return
  if(draftTimer)readForm()
  try{
    const first=strokeInfo(project.values).count<2
    const next=withRadius(project.values,parseNumber(el.value))
    if(editSketch(next,true,true)&&first){
      if(view.mode!==3)view.change(3)
      if(project.values.paths===1)view.fit()
    }
  }catch(e){
    const {radius}=strokeInfo(project.values)
    el.value=radius?fmt(radius,5):''
    notify(msg(e))
  }
}
function readForm(){
  clearTimeout(draftTimer);draftTimer=0
  if(!view)return
  let raw=inputValues(project)
  let numbers=false
  const inputs=document.querySelectorAll<HTMLInputElement|HTMLSelectElement>('[data-field]')
  for(const el of inputs){
    const key=el.dataset.field!
    // UI rounding is for presentation only. Changing a selector must not
    // quantise coordinates calculated from the model or a calibrated photo.
    const unchanged=el.tagName==='INPUT'&&Number.isFinite(raw[key])&&el.value===fmt(raw[key],5)
    const n=unchanged?raw[key]:parseNumber(el.value)
    raw[key]=n;numbers=true
  }
  if(mapped(task.id)){
    const missing=inputFields(task,project).find(f=>!Number.isFinite(raw[f.id]))
    if(missing){error('Введите число в поле «'+missing.label+'».');return}
    try{raw=modelValues(project,raw)}catch(e){error(msg(e));return}
  }
  if(raw.meetN!==project.values.meetN||raw.n!==project.values.n||raw.pair!==project.values.pair||raw.count!==project.values.count){
    for(const key of Object.keys(raw))if(/^station\d+$/.test(key))delete raw[key]
  }
  if(['divisions','spacing','form','profileCount'].some(k=>raw[k]!==project.values[k])){
    for(const key of Object.keys(raw))if(/^rim\d+_\d+$/.test(key))delete raw[key]
  }
  if(netId(task.id)){
    if(raw.given!==project.values.given){
      const old=invalid?parseProject(committed).values:project.values
      try{Object.assign(raw,convertNet(old,raw.given))}
      catch(e){
        document.querySelector<HTMLSelectElement>('[data-field="given"]')!.value=String(old.given)
        notify(msg(e));return
      }
    }
    if(raw.type!==project.values.type&&raw.type===1&&raw.h===80&&raw.given===0&&raw.distance===70&&raw.a===40&&raw.diameter===80){
      raw.h=100
      notify('Для цилиндра с таким срезом взята высота 100 мм.')
    }
  }
  const schema=fieldsFor(task,raw)
  const moved=task.id==='sketch'?(raw.current!==project.values.current||raw[layerKey(raw.current)+'op']!==project.values[layerKey(raw.current)+'op']):!!task.schema&&schema.filter(f=>!f.internal).map(f=>f.id).join()!==[...inputs].map(e=>e.dataset.field).join()
  for(const f of schema){
    if(f.options&&raw[f.id]!==undefined&&(raw[f.id]<f.min||raw[f.id]>f.max))raw[f.id]=f.value
    if(Number.isNaN(raw[f.id])){error('Введите число в поле «'+f.label+'».');return}
  }
  if(task.id==='sketch'){
    const head=layerKey(raw.current)
    raw[head+'count']=Math.min(raw[head+'count'],limit(raw[head+'kind']))
    const prev=strokeInfo(project.values)
    if(raw.current===prev.i&&radial(prev.kind)&&prev.count===2){
      const u=raw[head+'u0'],w=raw[head+'v0']
      if(u!==prev.pts[0][0]||w!==prev.pts[0][1]){
        const shifted=movePoint(project.values,0,[u,w])
        for(const key of [head+'u1',head+'v1']){
          raw[key]=shifted[key]
          const el=document.querySelector<HTMLInputElement>(`[data-field="${key}"]`)
          if(el)el.value=fmt(raw[key],5)
        }
      }
      const el=$<HTMLInputElement>('sketchRadius')
      if(el)el.value=fmt(strokeInfo(raw).radius,5)
    }
  }
  if(numbers)project.values=updateSchema(task,raw)
  const active=document.activeElement as HTMLInputElement
  if(moved||task.schema&&active?.tagName==='SELECT'&&active.dataset.field){
    const pos=$('forms').scrollTop,key=active?.dataset.field
    $('parameters').innerHTML=fieldGroups(task,project)
    $('forms').scrollTop=pos
    if(key)document.querySelector<HTMLInputElement>('[data-field="'+key+'"]')?.focus({preventScroll:true})
  }
  redraw(numbers)
}
function switchPanel(n:number){
  if(invalid){notify('Исправьте значения или отмените изменение.');return}
  if(n===0)attachEdits(view!);else view!.onEdit=undefined
  panel=n;step=4;drawPanel();$('forms').scrollTop=0
  if(n===1||n===2){view!.step=step;view!.change(0,n===2)}
  else if(task.cover){view!.step=4;view!.change(0,true)}
  else if(task.id==='sketch')view!.change(3)
  else if(view!.mode===0){view!.step=4;view!.change(0)}
}
function showStep(n:number){
  step=clamp(n,1,4);view!.step=step
  if(view!.mode||view!.paper)view!.change(0)
  else view!.content()
  const pos=$('forms').scrollTop
  drawPanel();$('forms').scrollTop=pos
  document.querySelector<HTMLButtonElement>('[data-step="'+step+'"]')?.focus({preventScroll:true})
}
function changeZoom(a:string){
  if(!view)return
  if(a==='plus'||a==='minus')view.magnify(a==='plus'?1.24:1/1.24)
  else {view.fit(a==='fit');view.camera.zoom=1;view.tools()}
}
function expand(){
  expanded=!expanded
  $('studio').classList.toggle('expanded',expanded)
  const b=document.querySelector('button[data-a=expand]')!
  const s=expanded?'Вернуть панели':'Скрыть панели'
  b.setAttribute('title',s);b.setAttribute('aria-label',s)
  b.innerHTML=icon(expanded?'shrink':'expand')
}
function download(file:string,data:Uint8Array|string|Blob,type:string){
  const blob=data instanceof Blob?data:new Blob([typeof data==='string'?data:Uint8Array.from(data)],{type})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=file;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function png(){
  const img=new Image(),p=page
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgFile(p,project.layers,RES.font))
  await img.decode()
  const cnv=document.createElement('canvas')
  cnv.width=Math.round(p.width*300/25.4);cnv.height=Math.round(p.height*300/25.4)
  cnv.getContext('2d')!.drawImage(img,0,0,cnv.width,cnv.height)
  return await new Promise<Blob>((ok,no)=>cnv.toBlob(b=>b?ok(b):no(Error('Не удалось создать PNG.'))))
}
async function exportAs(kind:string,batchVariant=variant,album=0){
  if(busy||view&&(invalid||result?.empty&&kind!=='save'&&kind!=='batch'))return
  busy=true
  const filename='Epure-'+(kind==='batch'?batchVariant+(album?'-album-'+album:'-all'):task.id+(page.ink&&['pdf','svg','png'].includes(kind)?'-trace':''))+'.'+(kind==='batch'?'pdf':kind==='save'?'json':kind)
  modal.close()
  let headsUp=''
  try{
    if(kind==='batch'){
      notify('Собираю PDF варианта…')
      await kernel
      await new Promise(resolve=>setTimeout(resolve,20))
      const pages=albumProjects(batchVariant,album).map(p=>{
        const t=find(p.id)!
        return {page:sheet(t,solve(t,p.values),p.options),layers:p.layers}
      })
      const affected=pages.filter(({page,layers})=>printMessages(checkPrint(page,layers)).length)
      if(affected.length)headsUp='Проверьте перед печатью — '+affected.map(p=>p.page.task.name).join(', ')
      download(filename,pdf(pages,RES.font),'application/pdf')
    }else if(kind==='pdf')download(filename,pdf([{page,layers:project.layers}],RES.font),'application/pdf')
    else if(kind==='dxf')download(filename,dxf(page,project.layers),'application/dxf')
    else if(kind==='svg')download(filename,svgFile(page,project.layers,RES.font),'image/svg+xml')
    else if(kind==='png')download(filename,await png(),'image/png')
    else if(kind==='stl')download(filename,stl(result.body),'model/stl')
    else download(filename,JSON.stringify(project,null,2),'application/json')
    if(['pdf','svg','png','dxf'].includes(kind))headsUp=printMessages(checkPrint(page,project.layers)).join(' · ')
    notify('Подготовлен файл '+filename+(headsUp?' · '+headsUp:''))
  }catch(e){notify(msg(e))}finally{busy=false}
}
function preparePrint(){
  document.getElementById('printPage')?.remove()
  if(!view||invalid||result.empty)return
  const {width:w,height:h,ink}=page
  const area=document.createElement('div')
  area.id='printPage'
  area.innerHTML=`<style>@page{margin:0;size:${w}mm ${h}mm}</style><svg xmlns="http://www.w3.org/2000/svg"
    width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" font-family="OpenGOST" stroke-linejoin="round">
    ${svgContent(visible(page,project.layers,4,true),false,1,ink)}</svg>`
  document.body.append(area)
}
window.addEventListener('beforeprint',preparePrint)
window.addEventListener('afterprint',()=>document.getElementById('printPage')?.remove())
async function printSheet(){
  if(invalid||result.empty)return
  if(panel!==2)switchPanel(2)
  preparePrint()
  await document.fonts.load('16px OpenGOST')
  if(view&&!invalid&&!result.empty)window.print()
}
function applyToGroup(){
  if(invalid||variant==='own'||task.cover)return
  try{
    const {author,group,teacher,organization,format,density,trace,printGuides,printAux,frame,table}=project.options
    const updates=entries.filter(t=>t.variant===variant&&t!==task).map(t=>{
      const other=restore(t)
      Object.assign(other.options,{author,group,teacher,organization,format,density,trace,printGuides,printAux,frame,table})
      sheet(t,solve(t,other.values),other.options)
      return other
    })
    for(const p of updates)save(p.id,JSON.stringify(p))
    notify('Параметры печати применены ко всем листам варианта.')
  }catch(e){notify(msg(e))}
}
function tracePhoto(v:Viewer){
  if(!v.board)return
  if(!v.source){$('photo').click();return}
  v.change(2)
  v.measuring=true;v.points=[];v.tools()
  notify('Отметьте концы известного отрезка и нажмите «На сетку».')
}
function pinPhoto(v:Viewer){
  if(!v.board||!v.source||v.points.length!==2)return
  const [a,b]=v.points,len=dist(a,b)
  if(len<=0)return
  const axes=['XY','XZ','YZ'][v.board.active]
  dialog('Фото на сетку',`<p>Задайте длину отрезка и координаты его первой точки. Если снимок наклонён, укажите направление отрезка на листе.</p>
    <form id="attachPhoto">
    <div class="tracePhotoForm">
      <label>Длина, мм<input id="photoLength" inputmode="decimal" value="${v.reference?fmt(len*v.reference,4):''}" required autofocus></label>
      <label>Направление<select id="photoAlign"><option value="0">Как на фото</option><option value="1">Горизонталь</option><option value="2">Вертикаль</option></select></label>
      ${[...axes].map((axis,i)=>`<label>${axis}₀<input id="photoAnchor${i}" inputmode="decimal" value="0" required></label>`).join('')}
    </div>
    <p>Подложка остаётся в текущем эскизе. В проект и на печать попадут только построения.</p>
    <p class="warn"></p><button type="submit" class="white">Наложить на сетку</button></form>`)
  $<HTMLFormElement>('attachPhoto').onsubmit=async e=>{
    e.preventDefault()
    const num=(id:string)=>parseNumber($<HTMLInputElement>(id).value)
    const length=num('photoLength'),at:P=[num('photoAnchor0'),num('photoAnchor1')]
    const warn=(msg:string)=>{modal.querySelector('.warn')!.textContent=tr(msg)}
    if(!(length>0&&length<=6000)||!at.every(x=>Number.isFinite(x)&&Math.abs(x)<=3000)){
      warn('Задайте длину до 6000 мм и координаты от −3000 до 3000 мм.');return
    }
    const direction=num('photoAlign'),step=Math.PI,base=direction===2?step/2:0
    const theta=Math.atan2(b[1]-a[1],b[0]-a[0])
    const angle=direction?base+step*Math.round((theta-base)/step)-theta:0
    try{
      await v.board!.attachPhoto(v.source,a,at,length/len,angle)
      if(view!==v)return
      v.reference=length/len;modal.close();v.change(3)
      v.board!.draw()
      notify('Выделите силуэт через «Обвести по фото» или поставьте точки вручную.')
    }catch{warn('Не удалось открыть изображение.')}
  }
}
function calibrate(){
  const v=view!,value=dist(v.points[0],v.points[1])
  dialog('Задать длину',`<p>Введите известную длину отрезка на фото. Следующие измерения будут приблизительными из-за перспективы.</p>
    <label class="cal">Длина, мм <input id="ref" inputmode="decimal" autofocus></label><p class="warn"></p>${textBtn('applyRef','Применить','white')}`)
  $('ref').onkeydown=e=>{if(e.key==='Enter')apply()}
  function apply(){
    const length=parseNumber($<HTMLInputElement>('ref').value)
    if(!(length>0&&length<1e6)){modal.querySelector('.warn')!.textContent='Введите положительное число.';return}
    v.reference=length/value;modal.close();v.tools()
  }
  modal.querySelector<HTMLButtonElement>('[data-a="applyRef"]')!.onclick=apply
}
function paste(start=0){
  const {n,axes,columns,count}=tableTarget(task,project.values,start)
  const lines=columns?'По строкам X, Y, Z. В каждом ряду по '+n+' числа.':(count?'От '+count.min+' до '+count.max+' точек. ':n+' точек. ')+'В каждой строке укажите '+axes.join(', ')+'.'
  const example=columns?'116 52 0 72&#10;10 80 44 86&#10;90 26 82 108':axes.length===3?'116 10 90&#10;52 80 26&#10;0 44 82&#10;72 86 108':'0 0&#10;50 0&#10;50 40&#10;0 40'
  dialog('Координаты из таблицы',`<p>${lines} Подходит копирование из Excel. Разделяйте числа пробелом, табуляцией или точкой с запятой.</p>
  <textarea autofocus rows="6" id="pasteData" aria-label="Координаты" placeholder="${example}"></textarea>
  <label class="pasteDir">Порядок <select id="direction"><option value="auto">Автоматически</option><option value="0">Точка в строке</option><option value="1">Точка в столбце</option></select></label>
  <p class="warn"></p>${textBtn('doPaste','Построить','white')}`)
  modal.querySelector<HTMLButtonElement>('[data-a="doPaste"]')!.onclick=()=>{
    try{
      const src=$<HTMLTextAreaElement>('pasteData').value
      const d=$<HTMLSelectElement>('direction').value
      const values=parseTable(task,project.values,src,start,d==='auto'?undefined:d==='1')
      const r=solve(task,values);sheet(task,r,project.options)
      project.values=values;redraw(true,task.id!=='sketch'||values.paths===1);drawPanel();modal.close()
      if(task.id==='sketch')view?.change(3)
    }catch(e){modal.querySelector('.warn')!.textContent=msg(e)}
  }
}
function action(a:string){
  if(draftTimer)readForm()
  if(a==='close')return modal.close()
  if(a==='help')return help(helpTopic())
  if(/^topic-\d+$/.test(a)&&Number(a.slice(6))<guideCount)return help(Number(a.slice(6)))
  if(a==='ru'||a==='en'){
    if(a===lang)return
    if(invalid&&view){notify('Исправьте значения или отмените изменение.');return}
    setLanguage(a);save('locale',a)
    if(view){
      const mode=view.mode,paper=view.paper,cam=view.camera
      view.dispose();app.innerHTML=studio(task)
      view=new Viewer(embeddedPhoto(task.source),task.source?.[1]??[0,0,400,300],task.source?.[2])
      if(uploads.has(task.id))void view.setSource(uploads.get(task.id)!,true)
      attachEdits(view);if(panel!==0)view.onEdit=undefined
      redraw();drawPanel();view.change(mode,paper);view.camera=cam;view.tools()
      document.title=tr(task.cover?task.name:task.name+' · '+variantTitle(variant))+' — '+RES.title
    }else void route()
    return
  }
  if(a==='album1'||a==='album2'){void exportAs('batch',variant,Number(a.at(-1)));return}
  if(a==='batch'){void exportAs('batch');return}
  const v=view
  if(!v)return
  if(a!=='layers'&&a!=='clean'&&a!=='showall')$('flags').hidden=true
  if(/^tab[012]$/.test(a))return switchPanel(+a[3])
  if(/^mode[0123]$/.test(a)){
    if(task.cover&&a==='mode1')return
    if(a==='mode3'){
      if(!v.board)return
      if(panel!==0)return switchPanel(0)
    }
    v.change(+a[4],!!task.cover&&a==='mode0'&&panel!==1);return
  }
  if(task.id==='sketch'&&/^(?:tool\d+|mask\d+|draft\d+|through|byViews|bodies|showViews|showNet|outline\d|throughCenter|sampleStroke|newStroke|dropStroke|insertPoint|plane\d|dropPoint\d+|preview\d|mark(?:Mode|Delete|Reset|Branch[012]))$/.test(a))return sketchAction(a,v)
  if(['save','svg','pdf','dxf','stl','png'].includes(a)){void exportAs(a);return}
  if(['plus','minus','resetzoom','fit'].includes(a))return changeZoom(a)
  if(a==='toSketch'&&result.seed){
    if(invalid){notify('Исправьте значения или отмените изменение.');return}
    const sketch=find('sketch')!,copy=createProject(sketch),old=restore(sketch)
    copy.values=updateSchema(sketch,result.seed)
    copy.options={...project.options,code:''}
    const open=()=>{void importProject(JSON.stringify(copy)).then(()=>notify('Копия открыта в «С нуля». Ctrl + Z вернёт предыдущий эскиз.')).catch(importError)}
    if(Object.keys(old.values).some(k=>/^s\d+_count$/.test(k)&&old.values[k])){
      dialog('Копия в «С нуля»',`<p>В редакторе есть эскиз. Копия заменит его, исходное задание останется на месте. Сразу после переноса можно нажать Ctrl + Z.</p>
        <div class="seedChoices"><button id="keepSketch">Сохранить прежний JSON</button><button id="useSeed" class="white">Открыть копию</button></div>`)
      $('keepSketch').onclick=()=>download('Epure-sketch.json',JSON.stringify(old,null,2),'application/json')
      $('useSeed').onclick=open
    }else open()
    return
  }
  if(a==='export')return dialog('Экспорт',exportsUI(task,!result.body.t.length))
  if(a==='undo'||a==='redo')return roll(a==='redo')
  if(a==='expand')return expand()
  if(a==='reset'){
    project.values=createProject(task).values;project.layers=createProject(task).layers
    if(task.cover)project.options=createProject(task).options
    project.options.scale=0;redraw(true,true);drawPanel();notify('Исходные данные восстановлены. Ctrl + Z для отмены.');return
  }
  if(a==='next'||a==='prev'){
    const list=siblings(task)
    location.hash=list[(list.indexOf(task)+(a==='next'?1:-1)+list.length)%list.length].id
  }
  if(a==='paste')paste()
  if(a.startsWith('paste-'))paste(+a.slice(6))
  if(a==='paper'){
    if(v.paper&&panel===2)return switchPanel(0)
    if(task.cover)return switchPanel(2)
    if(!v.paper)return switchPanel(2)
    v.change(0,false)
  }
  if(a==='print')return void printSheet()
  if(a==='printMode0'||a==='printMode1'){
    if(invalid){notify('Исправьте значения или отмените изменение.');return}
    project.options.trace=a==='printMode1'
    if(redraw(false)){
      drawPanel()
      if(!v.paper)v.change(0,true)
    }
    return
  }
  if(a==='measurePaper'||a==='measureModel'){
    if(!mapped(task.id)||invalid)return
    if(a==='measureModel')project.options.modelInputs=true
    else delete project.options.modelInputs
    store()
    $('parameters').innerHTML=fieldGroups(task,project)
    return
  }
  if(a==='useSheetValues'&&legacyShaft(project)&&!invalid){
    project.values=defaults(task)
    if(redraw(true,true)){drawPanel();notify('Размеры с образца применены. Ctrl + Z для отмены.')}
    return
  }
  if(a==='sheetLayers'||a==='sheetA3'){
    if(invalid)return
    if(a==='sheetLayers')project.layers=sheetLayers(project.layers)
    else Object.assign(project.options,{format:'A3',scale:1})
    const top=$('forms').scrollTop
    if(redraw(false,true)){drawPanel();$('forms').scrollTop=top}
    return
  }
  if(a==='applyToGroup')return applyToGroup()
  if(a==='layers')$('flags').hidden=!$('flags').hidden
  if(a==='clean'||a==='showall'){
    if(invalid){notify('Исправьте данные перед изменением слоёв.');return}
    project.layers=a==='clean'?{...project.layers,guide:false,aux:false}:task.material?{guide:true,aux:true,coord:true}:{}
    store();setFlags();v.content()
    if(panel===2)drawPanel()
  }
  if(a==='stepnext'||a==='stepprev')showStep(step+(a==='stepnext'?1:-1))
  if(a==='handles'){
    v.showHandles=!v.showHandles
    save('handles',v.showHandles?'1':'0');v.tools()
  }
  if(a==='measure'){v.measuring=!v.measuring;v.points=[];v.tools()}
  if(a==='full'){v.full=!v.full;v.fit();v.tools()}
  if(a==='boardDetails'&&v.board){v.board.toggleDetails();v.tools();return}
  if(a==='tracePhoto')return tracePhoto(v)
  if(a==='pinPhoto')return pinPhoto(v)
  if(a==='reusePhoto'&&v.board&&!v.board.photo){
    void v.board.reusePhoto().then(()=>{
      if(v===view&&v.board?.photo){v.tools();action('scan')}
    }).catch(()=>notify('Не удалось открыть изображение.'))
    return
  }
  if(a==='scan'&&v.board?.photo){
    scanPanel(v.board.photo,project.values,!!result.body.t.length,dialog,values=>{
      if(!editSketch(values,true,true))return false
      modal.close()
      if(v.board?.marking)v.board.togglePoints(false)
      v.change(3)
      if(project.values.paths===1)v.board!.fit()
      notify('Контур перенесён на сетку. Сверьте его с фото. Для отмены нажмите Ctrl + Z.')
      return true
    })
    return
  }
  if(a==='dropPhoto'){v.board?.removePhoto();v.tools();return}
  if(a==='upload')$('photo').click()
  if(a==='source'||a==='example'||a==='givenPhoto'){
    const src:Source|undefined=a==='givenPhoto'?[photos.netInput,[11,454,944,425]]:a==='source'?task.source:task.example
    if(src&&embeddedPhoto(src)){v.original=src[1];v.change(2);void v.setSource(embeddedPhoto(src),false,src[2])}
    return
  }
  if(a==='orig'){
    const url=uploads.get(task.id)
    if(url)URL.revokeObjectURL(url)
    uploads.delete(task.id);v.original=task.source?.[1]??[0,0,400,300];void v.setSource(embeddedPhoto(task.source),false,task.source?.[2])
  }
  if(a==='calibrate')calibrate()
  if(a==='uncalibrate'){v.reference=0;v.tools()}
  if(a.startsWith('orient')){
    const [yaw,pitch]=({orientF:[0,0],orientL:[90,0],orientT:[0,90],orientI:[45,35.2644]} as Record<string,number[]>)[a]
    v.camera={...v.camera,yaw,pitch,zoom:1};v.tools()
  }
}
function chooseVariant(v:string){
  if(v===variant||!variants.includes(v))return
  variant=v;save('variant',v)
  if(v!=='own')save('exampleVariant',v)
  const y=window.scrollY
  app.innerHTML=catalog(v)
  const active=document.querySelector<HTMLElement>(v==='own'?'.catalogTabs [data-v="own"]':'.variantList [data-v="'+v+'"]')
  active?.focus({preventScroll:true})
  window.scrollTo(0,y)
}
document.addEventListener('click',e=>{
  const t=e.target as Element
  const a=t.closest<HTMLElement>('[data-a]')?.dataset.a
  if(a){action(a);return}
  const v=t.closest<HTMLElement>('[data-v]')?.dataset.v
  if(v){chooseVariant(v);return}
  const n=t.closest<HTMLElement>('[data-step]')?.dataset.step
  if(n){showStep(+n);return}
  if(view&&!t.closest('#flags'))$('flags').hidden=true
  if(t===modal){
    const b=modal.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()
  }
})
app.addEventListener('input',e=>{
  const el=e.target as HTMLInputElement
  if(el.dataset.field){
    clearTimeout(draftTimer)
    draftTimer=window.setTimeout(readForm,task.material?240:100)
  }
  if(el.dataset.cover&&project.options.cover){
    const c=project.options.cover,k=el.dataset.cover
    if(k==='style')c.style=Number(el.value) as 0|1|2
    else if(k==='height')c.height=Number(el.value) as 10|14|20
    else if(k==='slant'||k==='ruling'||k==='include'){
      c[k]=el.checked
      if(k==='ruling')delete project.layers.guide
    }else{
      const field=titleText.find(id=>id===k)
      if(field)c[field]=el.value
    }
    redraw(false)
    return
  }
  if(el.dataset.opt){
    const key=el.dataset.opt as keyof Options
    if(key==='density'){
      project.options.density=+el.value
      page.ink=project.options.density
      $('inkLevel').textContent=el.value+'%'
      if(!view!.paper)view!.change(0,true)
      else view!.content()
      return
    }
    if(key==='trace')return
    if(key==='frame'){
      project.options.frame=el.value as Options['frame']
      delete project.layers.frame
      const pos=$('forms').scrollTop
      if(redraw(false,true)){
        drawPanel()
        $('forms').scrollTop=pos
        document.querySelector<HTMLSelectElement>('[data-opt="frame"]')?.focus({preventScroll:true})
        if(!view!.paper)view!.change(0,true)
      }
      return
    }
    if(key==='printGuides'||key==='printAux'||key==='table'){
      project.options[key]=el.checked
      if(redraw(false)&&!view!.paper)view!.change(0,true)
      return
    }
    if(key==='scale')project.options.scale=+el.value
    else if(key==='format')project.options.format=el.value as Options['format']
    else if(key!=='cover'&&key!=='modelInputs')project.options[key]=el.value
    redraw(false)
  }
})
app.addEventListener('change',e=>{
  const el=e.target as HTMLInputElement
  if(el.id==='sketchRadius'){setRadius(el);return}
  if(el.id==='change')location.hash=el.value
  if(el.dataset.opt==='density'&&!invalid)store()
  if(el.dataset.field&&draftTimer)readForm()
  if(el.dataset.layer){
    if(invalid){el.checked=!el.checked;notify('Сначала исправьте параметры.');return}
    project.layers[el.dataset.layer as Layer]=el.checked;store();view!.content()
    if(panel===2)drawPanel()
  }
})
app.addEventListener('keydown',e=>{
  const t=e.target as HTMLInputElement
  if(t.id==='sketchRadius'&&e.key==='Enter'){e.preventDefault();t.blur();return}
  if(t.id.startsWith('insert')&&e.key==='Enter'){
    e.preventDefault()
    if(t.id==='insert0')$('insert1')?.focus()
    else action('insertPoint')
    return
  }
  if(t.dataset.field&&t.tagName==='INPUT'&&e.key==='Enter'){readForm();t.select()}
  if(t.dataset.field&&t.tagName==='INPUT'&&['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();const n=parseNumber(t.value)
    if(!Number.isFinite(n))return
    t.value=fmt(n+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:e.altKey?.1:1),4)
    t.dispatchEvent(new Event('input',{bubbles:true}))
  }
})
let fullScreen=false
let onScreenChange:((enabled:boolean)=>void)|undefined
async function changeScreen(enabled:boolean){
  if(bridge){bridge.postMessage(enabled?'SCREEN 1':'SCREEN 0');return}
  try{
    if(enabled)await document.documentElement.requestFullscreen()
    else if(document.fullscreenElement)await document.exitFullscreen()
  }catch{notify('Полноэкранный режим недоступен в этом окне.')}
}
document.addEventListener('fullscreenchange',()=>{fullScreen=!!document.fullscreenElement})
document.addEventListener('keydown',e=>{
  if(e.key==='F11'&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){
    e.preventDefault()
    if(!e.repeat)void changeScreen(!fullScreen)
    return
  }
  if(modal.open)return
  if(e.key==='Escape'&&fullScreen){
    e.preventDefault();void changeScreen(false);return
  }
  if((e.ctrlKey||e.metaKey)&&e.code==='KeyO'){e.preventDefault();if(bridge)bridge.postMessage('OPEN');else $('import').click();return}
  if(e.key==='F1'){e.preventDefault();action('help');return}
  if(!view)return
  const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey
  if(ctrl&&e.code==='KeyP'){e.preventDefault();return action('print')}
  if(ctrl&&e.code==='KeyS'){e.preventDefault();return action('save')}
  if((e.target as Element).matches('input,select,textarea'))return
  if(ctrl&&['KeyZ','KeyY'].includes(e.code)){e.preventDefault();return action(e.code==='KeyZ'&&!e.shiftKey?'undo':'redo')}
  if(ctrl||e.altKey)return
  if(key==='escape'){
    if(!$('flags').hidden)$('flags').hidden=true
    else if(view.measuring)action('measure')
    else if(expanded)expand()
    return
  }
  if(e.code==='KeyF')return expand()
  const cmd:Record<string,string>={'1':'mode0','2':'mode1','3':'mode2','4':'mode3','0':'fit','+':'plus','=':'plus','-':'minus','?':'help'}
  if(Object.hasOwn(cmd,key)){e.preventDefault();action(cmd[key])}
})
async function importProject(text:string){
  const p=parseProject(text),t=find(p.id)!
  await kernel
  sheet(t,solve(t,p.values),p.options)
  const before=JSON.stringify(restore(t)),next=JSON.stringify(p)
  saveProject(p)
  if(location.hash!=='#'+p.id)history.pushState(null,'','#'+p.id)
  await route()
  if(before!==next){historyBack=[before];updateHistory()}
  notify('Проект открыт')
}
function importError(e:unknown){
  notify(e instanceof SyntaxError?'Не получилось прочитать JSON. Выберите проект Epure.':msg(e))
}
$<HTMLInputElement>('import').onchange=async e=>{
  const i=e.target as HTMLInputElement,file=i.files?.[0];i.value=''
  if(!file)return
  try{
    if(file.size>150000)throw Error('Выберите небольшой JSON-проект из Epure.')
    await importProject(await file.text())
  }catch(e){importError(e)}
}
let onProjectOpen:(()=>void)|undefined
bridge?.addEventListener('message',async ({data})=>{
  if(data==='SCREEN 1'||data==='SCREEN 0'){
    fullScreen=data==='SCREEN 1'
    onScreenChange?.(fullScreen)
    return
  }
  try{
    if(data==='TOO_BIG')throw Error('Выберите небольшой JSON-проект из Epure.')
    if(!data.startsWith('PROJECT '))throw new SyntaxError()
    await importProject(data.slice(8))
    onProjectOpen?.()
  }catch(e){
    if(onProjectOpen)bridge.postMessage('FAIL Project read: '+msg(e))
    else importError(e)
  }
})
$<HTMLInputElement>('photo').onchange=async e=>{
  const i=e.target as HTMLInputElement,file=i.files?.[0];i.value=''
  if(!file||!view)return
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>25e6){notify('Выберите JPEG, PNG или WebP до 25 МБ.');return}
  const v=view,id=task.id,url=URL.createObjectURL(file)
  try{
    await v.setSource(url,true)
    const old=uploads.get(id)
    if(old)URL.revokeObjectURL(old)
    uploads.set(id,url)
    if(v.board&&v===view)tracePhoto(v)
    else notify('Фото добавлено для измерений. Размеры вводятся в параметрах.')
  }catch{URL.revokeObjectURL(url);notify('Не удалось открыть изображение.')}
}
// A tilted rectangle and diamond exercise the same scan path in a build without private handouts.
function diagnosticPaper(){
  const paper=document.createElement('canvas')
  paper.width=1200;paper.height=1280
  const pen=paper.getContext('2d')!
  pen.fillStyle='white';pen.fillRect(0,0,paper.width,paper.height)
  pen.lineWidth=4;pen.translate(925,812);pen.rotate(Math.atan2(5,137))
  pen.strokeRect(0,0,137,185)
  pen.setTransform(1,0,0,1,927,1134);pen.rotate(Math.atan2(5,138))
  pen.beginPath();pen.moveTo(0,0);pen.lineTo(69,-69);pen.lineTo(138,0);pen.lineTo(69,69)
  pen.closePath();pen.stroke()
  return paper.toDataURL()
}
async function nativeTest(){
  const channel=bridge!
  try{
    await kernel
    channel.postMessage('STEP geometry')
    const start=performance.now()
    const pages=[...entries,...titleTasks].map(t=>{
      const p=createProject(t)
      return {page:sheet(t,solve(t,p.values),p.options),layers:p.layers}
    })
    const data=pdf(pages,RES.font)
    if(data.length<5000)throw Error('Bad PDF')
    const canvas=document.createElement('canvas')
    canvas.style.cssText='width:640px;height:400px;position:absolute;inset:0'
    document.body.append(canvas)
    const t=find('09-3')!,model=solve(t,defaults(t))
    let accelerated=false
    try{
      for(let i=0;i<10;i++){
        const cam={...homeCamera(),yaw:15+i*5,cut:i<5?100:50}
        accelerated=paint(canvas,model.body,cam,model.curves,true)
        if(i!==4&&i!==9)continue
        const w=canvas.width,h=canvas.height
        let pixels:Uint8Array|Uint8ClampedArray
        if(accelerated){
          const gl=canvas.getContext('webgl2')!
          pixels=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback failed')
        }else pixels=canvas.getContext('2d')!.getImageData(0,0,w,h).data
        let solid=0
        for(let j=3;j<pixels.length;j+=4)if(pixels[j])solid++
        if(solid<w*h*.01||solid>=w*h)throw Error('Unexpected 3D coverage: '+solid)
      }
    }finally{release(canvas);canvas.remove()}
    channel.postMessage('STEP F11')
    for(const expected of [true,false]){
      const changed=new Promise<boolean>(done=>{onScreenChange=done})
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'F11',code:'F11',bubbles:true}))
      if(await changed!==expected)throw Error('Full-screen toggle failed')
      onScreenChange=undefined
    }
    channel.postMessage('STEP catalogue and title page')
    variant='09'
    await route()
    const numbers=Array.from(app.querySelectorAll<HTMLElement>('.variantList button'),e=>e.dataset.v).join(',')
    if(numbers!=='04,09,13,15,21,24')throw Error('Unexpected variant sequence: '+numbers)
    action('help')
    if(modal.querySelector('article button,article a')||!modal.querySelector('article ol'))throw Error('Bad help navigation')
    modal.close()
    await importProject(JSON.stringify(createProject(titleTasks[0])))
    const textField=document.querySelector<HTMLInputElement>('[data-opt="author"]')!
    textField.value='Student N.'
    textField.dispatchEvent(new Event('input',{bubbles:true}))
    for(const attr of ['ruling','include'])document.querySelector<HTMLInputElement>('[data-cover="'+attr+'"]')!.click()
    const first=albumProjects('09',1)[0]
    if(!first.options.cover?.include||first.id!=='title-1'||first.options.author!==textField.value||
       !first.options.cover.ruling||!document.querySelector('#drawing [data-layer="guide"]')||
       document.querySelector('[data-a="mode1"]')||invalid)throw Error('Title editing failed')
    action('tab2');action('printMode1')
    preparePrint()
    if(!document.querySelector('#printPage [data-layer="main"][stroke-width="0.12"]'))throw Error('Title print failed')
    document.getElementById('printPage')?.remove()
    channel.postMessage('STEP sphere and bore')
    await importProject(JSON.stringify(createProject(find('sketch')!)))
    const tool=(id:number)=>{
      const b=document.querySelector<HTMLButtonElement>('[data-a="tool'+id+'"]')
      if(!b)throw Error('Sketch tool missing: '+id)
      b.click()
    }
    const fieldValue=(el:HTMLInputElement|HTMLSelectElement,value:number)=>{
      el.value=String(value)
      el.dispatchEvent(new Event('input',{bubbles:true}))
      el.dispatchEvent(new Event('change',{bubbles:true}))
    }
    const parameter=(key:string,value:number)=>fieldValue(document.querySelector<HTMLInputElement>('[data-field="'+key+'"]')!,value)
    await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
    const tags=Array.from(document.querySelectorAll<SVGTextElement>('#boardSvg text'))
    const tag=(s:string)=>tags.find(el=>el.textContent===s)
    if(!tag('X')||!tag('O')||!tag('Z')||tags.filter(el=>el.textContent==='Y').length!==2||
      Number(tag('X')!.getAttribute('x'))>=Number(tag('O')!.getAttribute('x')))throw Error('Sketch axis placement failed '+tags.map(el=>el.textContent).join(','))
    action('plane0');tool(4)
    fieldValue($<HTMLInputElement>('sketchRadius'),40)
    if(Math.abs(result.body.volume-268083)>1500)throw Error('Sphere failed')
    tool(6)
    parameter('s1_op',1);parameter('s1_level',-45);parameter('s1_depth',90)
    fieldValue($<HTMLInputElement>('sketchRadius'),12)
    const bore=parseProject(JSON.stringify(project))
    if(bore.values.s0_kind!==4||bore.values.s1_kind!==6||!result.projections?.[0].some(s=>s.hidden)||
      Math.abs(result.body.volume-232700)>1500||document.querySelectorAll('#boardSvg [data-projection]').length!==3)
      throw Error('Bore failed')
    await importProject(JSON.stringify(bore))
    if(project.values.s1_depth!==90||!document.querySelector('#sketchRadius'))throw Error('Sketch reopen failed')
    channel.postMessage('STEP two point section')
    tool(K.section)
    action('plane1')
    action('throughCenter')
    if(invalid||!page.items.some(i=>i.pen==='hatch')||project.values.s2_count!==2||!result.metrics.some(([label])=>label.includes('–')))
      throw Error('Through-centre section failed')
    parameter('s2_keep',1)
    if(invalid||Math.abs(result.body.volume-116350)>850)throw Error('Half bore failed')
    channel.postMessage('STEP trace views')
    await importProject(JSON.stringify(createProject(find('sketch')!)))
    const click=(key:string)=>{
      const button=app.querySelector<HTMLButtonElement>('[data-a="'+key+'"]')
      if(!button)throw Error('Missing control '+key)
      button.click()
      if(invalid)throw Error('Invalid after '+key)
    }
    const point=(x:number,y:number)=>{
      $<HTMLInputElement>('insert0').value=String(x)
      $<HTMLInputElement>('insert1').value=String(y)
      click('insertPoint')
    }
    const tick=()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
    await tick()
    channel.postMessage('STEP pinned view')
    const pinned=view!.board!
    const placeClick=(x:number,y:number,events=['pointerdown','pointerup'])=>{
      const rect=pinned.surface.getBoundingClientRect()
      const clientX=rect.left+pinned.origin[0]+x*pinned.pixel
      const clientY=rect.top+pinned.origin[1]+y*pinned.pixel
      for(const type of events)pinned.surface.dispatchEvent(new PointerEvent(type,{clientX,clientY,pointerId:12,button:0,bubbles:true}))
    }
    const verifyPlane=(plane:number,count:number,paths=1)=>{
      const active=strokeInfo(project.values)
      if(pinned.active!==plane||active.plane!==plane||active.count!==count||project.values.paths!==paths||view?.mode!==3)
        throw Error('Plane changed while drawing '+[pinned.active,active.plane,active.count,project.values.paths,view?.mode].join('/'))
    }
    verifyPlane(1,0)
    placeClick(0,0);verifyPlane(1,1)
    if(pinned.shift[0]||pinned.shift[2])throw Error('First point slipped away from O')
    placeClick(-30,-15);verifyPlane(1,2)
    if(strokeInfo(project.values).pts[1].join('/')!=='30/15')throw Error('Front grid shifted between clicks')
    click('reset');await tick();verifyPlane(1,0)
    click('preview1');verifyPlane(0,0)
    click('preview0');verifyPlane(1,0)
    click('byViews')
    placeClick(30,10);verifyPlane(1,0)
    placeClick(-35,-25);verifyPlane(1,1)
    const reachable=(key:string)=>{
      const b=app.querySelector<HTMLButtonElement>('[data-a="'+key+'"]')!
      const box=b.getBoundingClientRect()
      if(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)?.closest('button')!==b)
        throw Error('Grid intercepts '+key)
    }
    for(const key of ['preview0','preview1','preview2'])reachable(key)
    placeClick(-10,-25);verifyPlane(1,2)
    placeClick(-10,-5);verifyPlane(1,3)
    placeClick(-35,-5);verifyPlane(1,4)
    const frontCopy=JSON.stringify(strokeInfo(project.values,0).pts)
    placeClick(-20,15);verifyPlane(0,1,2)
    if(JSON.stringify(strokeInfo(project.values,0).pts)!==frontCopy)throw Error('First view moved when drawing the second one')
    click('undo');verifyPlane(1,4)
    click('redo');verifyPlane(0,1,2)
    placeClick(20,-15);verifyPlane(2,1,3)
    click('preview0');verifyPlane(1,4,3)
    click('reset');await tick()
    tool(K.rectangle)
    const position=()=>JSON.stringify([pinned.origin,pinned.pixel,pinned.shift])
    const firstOrigin=JSON.stringify([pinned.origin,pinned.pixel])
    placeClick(-15,-10);placeClick(-55,-40)
    if(firstOrigin!==JSON.stringify([pinned.origin,pinned.pixel]))throw Error('First extrusion moved the grid')
    const initial=position()
    parameter('s0_level',10);parameter('s0_depth',30)
    verifyPlane(1,2)
    tool(K.sphere)
    placeClick(-50,-30)
    placeClick(-65,-30,['pointermove']);verifyPlane(1,1,2)
    const preview=app.querySelectorAll<SVGPolygonElement>('[data-draft-plane]')
    if(preview.length!==2||position()!==initial)throw Error('Second object preview missing or grid moved')
    const projected=Array.from(preview,(el):[number,DOMRect]=>[Number(el.dataset.draftPlane),el.getBBox()])
    $('notice').hidden=true
    await tick();channel.postMessage('STEP preview');await new Promise(done=>setTimeout(done,210))
    placeClick(-65,-30);verifyPlane(1,2,2)
    for(const [plane,box] of projected){
      const handle=pinned.grips.find(g=>g.plane===plane)!
      if(!handle||dist([box.x+box.width/2,box.y+box.height/2],handle.p)>.05)
        throw Error('Projection moved between preview and click')
    }
    if(app.querySelector('[data-draft-plane]'))throw Error('Unexpected preview after placement')
    if(strokeInfo(project.values).level!==25||position()!==initial)throw Error('Second shape depth or camera shifted')
    const stored=JSON.stringify(strokeInfo(project.values,1).pts)
    const moveDepth=async(plane:number,delta:number)=>{
      const handle=pinned.grips.find(h=>h.plane===plane)
      if(!handle)throw Error('Depth control missing')
      const rect=pinned.surface.getBoundingClientRect()
      for(const type of ['pointermove','pointerdown','pointermove','pointerup']){
        const f=type==='pointerdown'||type==='pointermove'&&!pinned.drag?0:delta*pinned.pixel
        const clientX=rect.left+handle.p[0]+f*handle.dir[0],clientY=rect.top+handle.p[1]+f*handle.dir[1]
        pinned.surface.dispatchEvent(new PointerEvent(type,{clientX,clientY,pointerId:16,button:0,bubbles:true}))
        if(f&&type==='pointermove'){
          await tick();channel.postMessage('STEP depth')
          await new Promise(done=>setTimeout(done,210))
        }
      }
    }
    $('notice').hidden=true
    await tick();channel.postMessage('STEP pair');await new Promise(done=>setTimeout(done,210))
    await moveDepth(0,10)
    verifyPlane(1,2,2)
    if(position()!==initial||project.values.s1_level!==35||stored!==JSON.stringify(strokeInfo(project.values,1).pts))throw Error('Depth drag did not preserve the first view')
    click('undo')
    if(strokeInfo(project.values).level!==25)throw Error('Depth undo failed')
    await moveDepth(2,-5)
    if(strokeInfo(project.values).level!==20||position()!==initial)throw Error('Side depth drag failed')
    placeClick(-30,20,['pointermove']);verifyPlane(1,2,2)
    if(!app.querySelector('[data-aim="0"]'))throw Error('Missing cursor on adjoining view')
    placeClick(-30,20);verifyPlane(0,1,3)
    if(stored!==JSON.stringify(strokeInfo(project.values,1).pts)||position()!==initial)throw Error('Other view moved the sphere')
    click('undo');verifyPlane(1,2,2)
    if(position()!==initial)throw Error('Undo moved the camera')
    click('reset');await tick();verifyPlane(1,0)
    click('byViews');click('mask1')
    placeClick(0,0);placeClick(-60,-45);verifyPlane(1,2)
    const beforePlan=position()
    placeClick(-60,10);placeClick(0,40);verifyPlane(0,2,2)
    if(position()!==beforePlan||Math.abs(result.body.volume-81000)>.01||strokeInfo(project.values).kind!==K.rectangle)
      throw Error('Directly drawn rectangle pair should give a 60 × 30 × 45 box')
    click('undo');click('undo');verifyPlane(1,2)
    click('outline0');await tick()
    const startOrigin=[...pinned.origin],startScale=pinned.pixel
    const diamond=[[30,0],[60,20],[30,40],[0,20]]
    for(const [i,[x,y]] of diamond.entries()){
      placeClick(-x-pinned.shift[0],y+pinned.shift[1]);verifyPlane(0,i+1,2)
      const dx=pinned.origin[0]-startOrigin[0]-pinned.shift[0]*pinned.pixel
      const dy=pinned.origin[1]-startOrigin[1]+pinned.shift[1]*pinned.pixel
      if(Math.hypot(dx,dy)>.1||pinned.pixel!==startScale)throw Error('Plan moved under the cursor')
      if(i===2&&!app.querySelector('[data-fitted-view]'))throw Error('Unfinished view replaced the user outline')
    }
    if(JSON.stringify(strokeInfo(project.values).pts)!==JSON.stringify(diamond)||Math.abs(result.body.volume-54000)>.01)
      throw Error('Fourth corner warped during input')
    click('reset');await tick();verifyPlane(1,0)
    click('byViews');click('mask1')
    await tick()
    const rulers=()=>{
      for(const ray of ['X','Y-down','Y-right','Z']){
        const number=app.querySelector('#boardSvg [data-ray="'+ray+'"] text')?.textContent
        if(!number||!Number.isFinite(parseNumber(number)))throw Error('No numeric labels on '+ray)
      }
    }
    rulers()
    point(0,0);point(90,70)
    click('outline0');await tick()
    rulers()
    if(!view?.board?.limits[0]||view.board.limits[0][1]!==90)throw Error('No shared limits')
    point(0,30);point(45,0);point(90,30);point(45,60)
    if(project.values.paths!==2||Math.abs(result.body.volume-189000)>.01)throw Error('Two-view prism '+result.body.volume)
    click('through');click('plane1');click('mask1')
    const tableView=position()
    point(20,15);point(70,45)
    if(position()!==tableView)throw Error('Typed coordinates changed the zoom')
    click('fit');await tick()
    if(app.querySelector('#boardSvg [data-marker-view]'))throw Error('Unrequested point labels on grid')
    click('boardDetails')
    const marked=[0,1,2].filter(i=>app.querySelector('#boardSvg [data-marker-view="'+i+'"] circle'))
    if(marked.length!==3||result.markers?.length!==12||Math.abs(result.body.volume-124000)>.01)throw Error('Rim coordinates '+result.markers?.length+' / '+marked.length+' / '+result.body.volume)
    channel.postMessage('STEP grid')
    await new Promise(done=>setTimeout(done,240))
    click('markMode');click('markBranch2')
    const board=view.board!,surface=board.surface
    const pointEvent=(type:string,x:number,z:number)=>{
      const rect=surface.getBoundingClientRect()
      const clientX=rect.left+board.origin[0]-(x+board.shift[0])*board.pixel
      const clientY=rect.top+board.origin[1]-(z+board.shift[2])*board.pixel
      surface.dispatchEvent(new PointerEvent(type,{clientX,clientY,pointerId:86,button:0,bubbles:true}))
    }
    const countMarks=()=>result.markers?.length
    pointEvent('pointerdown',30,55);pointEvent('pointerup',30,55)
    if(countMarks()!==14||!board.marking||project.values.pins!==2)throw Error('Point pair failed '+countMarks())
    for(const key of ['markBranch0','markDelete','markReset'])reachable(key)
    click('markBranch0')
    pointEvent('pointerdown',30,55);pointEvent('pointermove',55,62);pointEvent('pointerup',55,62)
    const afterDrag=parseProject(JSON.stringify(project))
    if(!solve(task,afterDrag.values).markers?.some(m=>Math.abs(m.p[0]+55)<.3&&Math.abs(m.p[2]-62)<.3))throw Error('Point drag failed')
    await tick()
    channel.postMessage('STEP points')
    await new Promise(done=>setTimeout(done,225))
    click('markDelete')
    if(countMarks()!==13)throw Error('Point removal failed')
    click('markReset')
    if(countMarks()!==12||Number(project.values.pins)!==0)throw Error('Point restore failed')
    click('markMode')
    click('showViews')
    if(view.mode!==0||!app.querySelector('#drawing [data-layer="hidden"]'))throw Error('Projection drawing failed')
    action('help')
    if(!modal.querySelector('[data-a="topic-10"][aria-pressed="true"]'))throw Error('View help missing')
    for(const i of [12,13]){
      modal.querySelector<HTMLButtonElement>('[data-a="topic-'+i+'"]')!.click()
      if(modal.querySelectorAll('li').length!==4||!modal.querySelector('[data-a="topic-'+i+'"][aria-pressed="true"]'))throw Error('New help topic unavailable')
    }
    modal.close()
    channel.postMessage('STEP calibrated photo')
    const photoViewer=view
    const scanSheet=embeddedPhoto(photos.v9)||diagnosticPaper()
    await photoViewer.setSource(embeddedPhoto(photos.v21)||scanSheet,true)
    tracePhoto(photoViewer)
    photoViewer.points=[[40,80],[140,80]]
    photoViewer.tools()
    click('pinPhoto')
    $<HTMLInputElement>('photoLength').value='50'
    $<HTMLFormElement>('attachPhoto').requestSubmit()
    for(let i=0;i<40&&modal.open;i++)await tick()
    if(modal.open||photoViewer.board!.photo?.ratio!==.5||!app.querySelector('img.tracingPhoto'))throw Error('Underlay calibration failed')
    click('dropPhoto')
    if(app.querySelector('img.tracingPhoto')||JSON.stringify(project).includes('data:image'))throw Error('Underlay leaked')
    channel.postMessage('STEP frame selection')
    action('tab2')
    const selectFrame=(type:string)=>{
      const field=document.querySelector<HTMLSelectElement>('[data-opt="frame"]')!
      field.value=type;field.dispatchEvent(new Event('input',{bubbles:true}))
      if(invalid||project.options.frame!==type)throw Error('Frame '+type)
    }
    if(app.querySelector('[data-opt="teacher"]'))throw Error('Unexpected album 1 names')
    selectFrame('stamp')
    const stampAuthor=document.querySelector<HTMLInputElement>('[data-opt="author"]')!
    stampAuthor.value='Test A.'
    stampAuthor.dispatchEvent(new Event('input',{bubbles:true}))
    if(!page.items.some(i=>i.type==='label'&&i.text==='Test A.'))throw Error('Name missing from stamp')
    selectFrame('none')
    if(page.items.some(i=>i.layer==='frame'))throw Error('Unexpected frame')
    selectFrame('blank')
    if(page.items.some(i=>i.type==='label'&&i.text==='Test A.')||!page.items.some(i=>i.pen==='grid'))throw Error('Blank block failed')
    await importProject(JSON.stringify(createProject(find('13-d2')!)))
    action('tab2')
    if(!app.querySelector('[data-opt="teacher"]')||!page.items.some(i=>i.pen==='hatch'))throw Error('Album 2 title block missing')
    channel.postMessage('STEP scan paper')
    await importProject(JSON.stringify(createProject(find('sketch')!)))
    await tick()
    const traceViewer=view!
    const scanPaper=async(plane:number,a:P,b:P,size:P,box:[number,number,number,number],shot=false)=>{
      const board=traceViewer.board!
      if(board.active!==plane)throw Error('Wrong view on scan')
      const photo=scanSheet
      const angle=-Math.atan2(b[1]-a[1],b[0]-a[0])
      if(plane===0){
        click('reusePhoto')
        for(let i=0;i<45&&!modal.open;i++)await tick()
        if(!modal.open)throw Error('Shared photo not loaded')
      }else{
        await board.attachPhoto(photo,a,[45,45],size[0]/dist(a,b),angle)
        traceViewer.tools()
        click('scan')
      }
      await tick()
      const canvas=$<HTMLCanvasElement>('scanPhoto'),bounds=canvas.getBoundingClientRect()
      const img=board.photo!.img,fit=Math.min(canvas.width/img.naturalWidth,canvas.height/img.naturalHeight)
      const select=(type:string,x:number,y:number)=>{
        const clientX=bounds.left+bounds.width/2+(x-img.naturalWidth/2)*fit*bounds.width/canvas.width
        const clientY=bounds.top+bounds.height/2+(y-img.naturalHeight/2)*fit*bounds.height/canvas.height
        canvas.dispatchEvent(new PointerEvent(type,{clientX,clientY,pointerId:31,bubbles:true}))
      }
      select('pointerdown',box[0],box[1]);select('pointerup',box[2],box[3])
      if($<HTMLButtonElement>('scanApply').disabled||!$('scanResult').children.length)throw Error('Scan failed '+$('scanHint').textContent)
      if(shot){await tick();channel.postMessage('STEP photo');await new Promise(done=>setTimeout(done,270))}
      fieldValue($<HTMLInputElement>('scanW'),size[0])
      fieldValue($<HTMLInputElement>('scanH'),size[1])
      $<HTMLFormElement>('scanForm').requestSubmit()
      if(modal.open||invalid)throw Error('Failed to transfer contour to plane '+plane)
      await tick()
    }
    click('byViews')
    await scanPaper(1,[925,812],[1062,817],[17,23],[893,786,1099,1025])
    if(!strokeInfo(project.values).closed||result.body.t.length)throw Error('First scanned outline failed')
    click('outline0')
    await scanPaper(0,[927,1134],[1065,1139],[17,17],[902,1054,1093,1228],true)
    if(!result.body.t.length||Math.abs(result.body.volume-3323.5)>4||JSON.stringify(project).includes('data:image'))
      throw Error('Scan prism '+result.body.volume)
    channel.postMessage('STEP editable copy')
    const previous=result.body.volume
    await importProject(JSON.stringify(createProject(find('09-2')!)))
    click('toSketch')
    if(!modal.querySelector('#useSeed'))throw Error('Occupied sketch must offer to keep the old drawing')
    $('useSeed').click()
    for(let i=0;i<30&&project.id!=='sketch';i++)await tick()
    await tick()
    if(project.id!=='sketch'||strokeInfo(project.values).cutMode!==3||Math.abs(result.body.volume-2665.5)>.001)throw Error('Transferred notches failed')
    click('undo')
    if(Math.abs(result.body.volume-previous)>.001)throw Error('Previous sketch was not restored')
    const exercise=find('09-4')!,work=find('sketch')!
    const copy=solve(exercise,defaults(exercise)).seed!
    await importProject(JSON.stringify({...createProject(work),values:updateSchema(work,copy)}))
    await tick()
    if(!view!.board!.details)click('boardDetails')
    if(!result.grid?.meeting?.exact||result.grid.meeting.cuts.length!==7||countMarks()!==12)throw Error('Intersecting bodies in sketch')
    if(!app.querySelector('#boardSvg [data-grid-layer="aux"]'))throw Error('Auxiliary circles missing')
    $('notice').hidden=true
    await tick();channel.postMessage('STEP meet');await new Promise(done=>setTimeout(done,250))
    click('markMode')
    const mb=view!.board!,target=solve(work,{...project.values,station1:22}).markers!.find(m=>m.name==='2')!
    for(const type of ['pointerdown','pointermove','pointerup']){
      const p=type==='pointerdown'?result.markers!.find(m=>m.name==='2')!.p:target.p
      const b=mb.surface.getBoundingClientRect()
      const clientX=b.left+mb.origin[0]+(p[0]-mb.shift[0])*mb.pixel
      const clientY=b.top+mb.origin[1]-(p[2]+mb.shift[2])*mb.pixel
      mb.surface.dispatchEvent(new PointerEvent(type,{clientX,clientY,pointerId:41,button:0,bubbles:true}))
    }
    if(Math.abs(project.values.station1-22)>.35||project.values.pins||!result.markers!.filter(m=>m.name.startsWith('2')).every(m=>Math.abs(m.p[2]-10.56)<.17))throw Error('Shared ring drag '+project.values.station1)
    click('markReset')
    if(Math.abs(project.values.station1-100/6)>.0001)throw Error('Reset ring level')
    channel.postMessage('STEP exercise 21')
    await importProject(JSON.stringify(createProject(find('21-5')!)))
    parameter('given',1)
    if(Math.abs(project.values.z-58.737)>0.01||project.values.r!==40)throw Error('Cut height mismatch')
    parameter('given',0)
    if(Math.abs(project.values.distance-70)>1e-6||project.values.diameter!==80)throw Error('Distance mismatch')
    parameter('type',1)
    if(project.values.h!==100||invalid)throw Error('Cylinder conversion failed')
    const s5=solve(task,project.values).seed!
    await importProject(JSON.stringify({...createProject(work),values:updateSchema(work,s5)}))
    await tick()
    if($('netControls').hidden||!result.grid?.net)throw Error('Net command unavailable')
    const savedVolume=result.body.volume
    click('showNet')
    if(!project.values.netSheet||result.title!=='Развёртка|усечённого цилиндра'||page.grips.length)throw Error('Sketch net was not shown')
    parameter('netN',2)
    if(result.grid?.net?.n!==2||!result.table?.[3].includes('16'))throw Error('Divisions did not update')
    click('showViews')
    if(project.values.netSheet||result.body.volume!==savedVolume||!page.grips.length)throw Error('Lost sketch after switching back '+[project.values.netSheet,result.body.volume-savedVolume,page.grips.length].join('/'))
    channel.postMessage('STEP dimension input')
    const oldShaft=createProject(find('09-d1')!)
    Object.assign(oldShaft.values,{l:30,m:56,n:12,start:24,hole:6})
    await importProject(JSON.stringify(oldShaft))
    if(!app.querySelector('[data-a="useSheetValues"]'))throw Error('No legacy measurement option')
    action('useSheetValues')
    const input=(key:string)=>app.querySelector<HTMLInputElement>('[data-field="'+key+'"]')!
    if(input('b').value!=='112'||input('cut').value!=='31'||!$('dimensionSummary').textContent?.includes('3,5'))throw Error('Paper size mismatch')
    parameter('cut',30)
    if(invalid||project.values.cut!==10)throw Error('Wrong notch conversion')
    action('measureModel')
    if(input('cut').value!=='10')throw Error('Wrong model value')
    action('measurePaper');parameter('cut',31)
    action('tab2')
    const toggleDim=app.querySelector<HTMLInputElement>('#flags input[data-layer="dim"]')!
    toggleDim.click()
    if(!app.querySelector('[data-a="sheetLayers"]'))throw Error('Hidden layer was not flagged')
    action('sheetLayers')
    if(!$('paperReview')||app.querySelector('#paperReview .attention'))throw Error('Print check did not recover')
    const m=app.querySelector<HTMLInputElement>('[data-opt="material"]')!
    m.value='Steel 20'
    m.dispatchEvent(new Event('input',{bubbles:true}))
    preparePrint()
    if(!document.querySelector('#printPage')?.textContent?.includes(m.value)||
       document.querySelector('#printPage [data-layer="coord"]')||!document.querySelector('#printPage [data-layer="dim"]'))
      throw Error('Unexpected printed layers or material')
    document.getElementById('printPage')?.remove()
    await importProject(JSON.stringify(createProject(find('09-d2')!)))
    parameter('outer',56);parameter('wall',24)
    if(invalid||project.values.outer!==28||project.values.wall!==11)throw Error('Wrong plate conversion')
    action('undo');action('undo')
    await tick();channel.postMessage('STEP dimensions');await new Promise(done=>setTimeout(done,230))
    action('tab2')
    $('paperReview').scrollIntoView({block:'center'})
    await tick();channel.postMessage('STEP proof');await new Promise(done=>setTimeout(done,230))
    const sample=createProject(find('09-1')!)
    sample.values.x0=111.5
    Object.assign(sample.options,{trace:true,density:57,format:'A4',author:'Студент',printGuides:false})
    const reopened=new Promise<void>(resolve=>{onProjectOpen=resolve})
    channel.postMessage('ROUNDTRIP '+JSON.stringify(sample))
    await reopened
    onProjectOpen=undefined
    if(project.id!==sample.id||project.values.x0!==111.5||page.ink!==57||page.width!==210||project.options.author!=='Студент')
      throw Error('Project round trip failed')
    preparePrint()
    if(document.querySelector('#printPage [data-layer="guide"]')||!page.items.some(i=>i.layer==='guide')||
       document.querySelector('#printPage svg')?.getAttribute('width')!=='210mm'||
       !document.querySelector('#printPage [stroke-width="0.12"]'))throw Error('Print preview failed')
    document.getElementById('printPage')?.remove()
    channel.postMessage('STEP PDF download')
    download('Epure-test.pdf',data,'application/pdf')
    channel.postMessage('PASS '+pages.length+' sheets, '+data.length+' bytes, '+(accelerated?'WebGL2':'software')+' orbit and section, F11 on/off, direct clicks in three views, fixed grid, preview on adjacent views, second shape depth, shared ring drag, dimension input, print checks and material, catalogue, help, title and ruling, XYZ, sphere and bore, three linked views, add/drag/remove/restore rim points, ruler labels, photo, two scanned outlines, frames, exercise 21, unfolding from sketch, JSON round trip, A4 tracing, '+Math.round(performance.now()-start)+' ms')
  }catch(e){channel.postMessage('FAIL '+String(e))}
}
window.addEventListener('hashchange',route)
if(bridge&&location.hash==='#native-test')void nativeTest()
else void route()

