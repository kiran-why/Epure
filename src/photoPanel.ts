import {type P,type Box,plus,times,minus,clamp,fmt,round,bounds,check,corners} from './math.ts'
import {scanOutline,type ScanType,type ScanResult} from './photoOutline.ts'
import {OUTLINE,THROUGH,viewNames} from './traceViews.ts'
import {K,viewStroke,cutStroke,writePoints,chooseTool,layerKey,strokeInfo} from './sketch.ts'
import {parseNumber} from './parse.ts'
import {tr} from './language.ts'
import type {Values} from './task.ts'
import type {Backdrop} from './board.ts'

const sphericalBlank=-1
type Crop={scan:ScanResult,origin:P,scale:number}
export function photoCrop(photo:Backdrop,box:Box,type:ScanType,contrast:number):Crop{
  const [x,y,X,Y]=box
  const scale=Math.min(1,900/Math.max(X-x,Y-y))
  const canvas=document.createElement('canvas')
  const w=canvas.width=Math.round((X-x)*scale),h=canvas.height=Math.round((Y-y)*scale)
  check(Math.min(w,h)>=24,'Выделите более крупный фрагмент фотографии.')
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='white';ctx.fillRect(0,0,w,h)
  ctx.drawImage(photo.img,x,y,X-x,Y-y,0,0,w,h)
  const data=ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h)
  for(let i=0;i<w*h;i++)gray[i]=(data[4*i]+2*data[4*i+1]+data[4*i+2]+2)>>2
  const scan=scanOutline(w,h,gray,type,contrast,photo.angle)
  return {scan,origin:[x,y],scale}
}
export function calibratedPoints(crop:Crop,photo:Pick<Backdrop,'angle'|'pin'|'at'|'ratio'>,plane:number,width:number,height:number){
  const {scan,origin,scale}=crop,{pin,ratio,angle,at}=photo
  const [x,y]=minus(origin,pin),c=Math.cos(angle),s=Math.sin(angle)
  const offset:P=[x*c-y*s,x*s+y*c]
  const [a,b,A,B]=bounds(scan.points),center:P=scan.kind==='circle'?scan.points[0]:[(a+A)/2,(b+B)/2]
  const u=width/scan.width,z=(scan.kind==='circle'?width:height)/scan.height
  const k=plus(offset,times(center,1/scale))
  const pivot:P=[at[0]+(plane===2?1:-1)*k[0]*ratio,at[1]+(plane===0?1:-1)*k[1]*ratio]
  return scan.points.map(([i,j]):P=>[
    round(pivot[0]+(i-center[0])*u*(plane===2?1:-1),4),
    round(pivot[1]+(j-center[1])*z*(plane===0?1:-1),4)
  ])
}
export function scannedValues(v:Values,plane:number,op:number,kind:ScanResult['kind'],points:P[]){
  const ball=op===sphericalBlank
  if(ball)check(kind==='circle','Для сферы выделите окружность или выберите форму «Круг».')
  if(ball)op=0
  const tool=ball?K.sphere:kind==='circle'?K.circle:kind==='rectangle'?K.rectangle:K.profile
  const next:Values=op===OUTLINE?viewStroke(v,plane):op===THROUGH?cutStroke(v,tool,plane):chooseTool(v,tool)
  const key=layerKey(next.current)
  return writePoints({...next,[key+'op']:op,[key+'kind']:tool,[key+'plane']:plane,
    [key+'depth']:op===0?next[key+'depth']||25:0},points)
}
const element=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const input=(id:string)=>element<HTMLInputElement>(id)
export function scanPanel(photo:Backdrop,v:Values,solid:boolean,dialog:(title:string,html:string)=>void,apply:(v:Values)=>boolean){
  const current=strokeInfo(v),plane=current.plane
  const target=current.op===THROUGH?THROUGH:current.op===OUTLINE||!solid?OUTLINE:0
  dialog('Обводка по фото',`<form class="scanForm" id="scanForm">
    <div class="scanView">
      <div class="scanCanvas"><canvas id="scanPhoto"></canvas></div>
      <div class="scanTools"><button type="button" id="scanFit">Весь снимок</button><span>Колесо — масштаб · ПКМ — сдвиг</span></div>
    </div>
    <div class="scanFields">
      <p>Рамкой выделите один замкнутый силуэт с небольшим полем вокруг него. Оставьте за рамкой текст и соседние виды.</p>
      <label>Добавить на вид · ${viewNames[plane]}<select id="scanOp"><option value="4">Контур вида</option>
      ${solid?'<option value="3">Сквозной вырез</option>':''}<option value="0">Новая фигура</option><option value="${sphericalBlank}">Сфера</option></select></label>
      <label>Форма<select id="scanType"><option value="auto">Авто</option><option value="profile">Контур</option><option value="circle">Круг</option><option value="rectangle">Прямоугольник</option><option value="diamond">Ромб</option></select></label>
      <label>Чувствительность<input id="scanContrast" type="range" min="0" max="65" value="48"></label>
      <svg id="scanResult" viewBox="0 0 240 126" aria-label="Распознанный контур"></svg>
      <div class="scanSize"><label><span id="scanLabel">Ширина, мм</span><input id="scanW" inputmode="decimal" disabled></label>
      <label>Высота, мм<input id="scanH" inputmode="decimal" disabled></label></div>
      <p id="scanHint" role="status"></p>
      <button type="submit" id="scanApply" class="white" disabled>Перенести на сетку</button>
    </div></form>`)
  const canvas=element<HTMLCanvasElement>('scanPhoto'),ctx=canvas.getContext('2d')!
  const image=photo.img,W=image.naturalWidth,H=image.naturalHeight
  const w=canvas.width=canvas.clientWidth,h=canvas.height=canvas.clientHeight
  const base=Math.min(w/W,h/H)
  let px=base,origin:P=[0,0],crop:Crop|undefined,selection:Box|undefined
  let gesture:{first:P,origin:P,pan:boolean}|undefined
  const select=element<HTMLSelectElement>('scanOp'),confirm=element<HTMLButtonElement>('scanApply')
  select.value=String(target)
  const status=element('scanHint')
  const write=(s:string)=>{status.textContent=tr(s)}
  const local=(e:MouseEvent):P=>{
    const rect=canvas.getBoundingClientRect()
    return [(e.clientX-rect.left)*w/rect.width,(e.clientY-rect.top)*h/rect.height]
  }
  const source=([x,y]:P):P=>[clamp((x-origin[0])/px,0,W),clamp((y-origin[1])/px,0,H)]
  const paint=()=>{
    ctx.fillStyle='#161616';ctx.fillRect(0,0,w,h)
    ctx.drawImage(image,...origin,W*px,H*px)
    if(!selection)return
    const [x,y,X,Y]=selection,a=origin[0]+x*px,b=origin[1]+y*px
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(a,b,(X-x)*px,(Y-y)*px)
    ctx.fillStyle='#0009';ctx.fill('evenodd')
    ctx.strokeStyle='#0b0b0b';ctx.lineWidth=3;ctx.strokeRect(a,b,(X-x)*px,(Y-y)*px)
    ctx.strokeStyle='white';ctx.lineWidth=1;ctx.strokeRect(a,b,(X-x)*px,(Y-y)*px)
  }
  const fit=()=>{px=base;origin=[(w-W*px)/2,(h-H*px)/2];paint()}
  const dimensions=()=>{
    const width=parseNumber(input('scanW').value),height=crop?.scan.kind==='circle'?width:parseNumber(input('scanH').value)
    check(width>0&&height>0&&width<=6000&&height<=6000,'Сверьте ширину и высоту в миллиметрах.')
    return {width,height}
  }
  const preview=()=>{
    const result=element('scanResult')
    result.innerHTML='';confirm.disabled=true
    if(!crop)return
    try{
      const {width,height}=dimensions(),{scan}=crop
      if(Number(select.value)===sphericalBlank&&scan.kind!=='circle'){
        write('Для сферы выделите окружность или выберите форму «Круг».')
        return
      }
      const k=Math.min(210/width,104/height)
      const pts=calibratedPoints(crop,photo,plane,width,height)
      const [x,y,X,Y]=bounds(pts),cx=(x+X)/2,cy=(y+Y)/2
      const polygon=scan.kind==='rectangle'?corners(x,y,X-x,Y-y):pts
      const coords=polygon.map(([a,b])=>[120+(a-cx)*k*(plane===2?1:-1),63+(b-cy)*k*(plane===0?1:-1)])
      result.innerHTML=scan.kind==='circle'?`<circle cx="120" cy="63" r="${k*width/2}"/>`:`<polygon points="${coords.join(' ')}"/>`
      const replace=Number(select.value)===OUTLINE&&Array.from({length:v.paths},(_,i)=>strokeInfo(v,i)).some(q=>q.op===OUTLINE&&q.plane===plane&&q.count)
      confirm.textContent=tr(replace?'Заменить контур вида':'Перенести на сетку')
      write('Проверьте размеры по листу. Можно ввести точные значения.')
      confirm.disabled=false
    }catch(e){write((e as Error).message)}
  }
  const scan=()=>{
    crop=undefined
    input('scanW').value=input('scanH').value=''
    input('scanW').disabled=input('scanH').disabled=true
    if(selection)try{
      crop=photoCrop(photo,selection,element<HTMLSelectElement>('scanType').value as ScanType,73-Number(input('scanContrast').value))
      const k=photo.ratio/crop.scale,ball=crop.scan.kind==='circle'
      input('scanW').disabled=false;input('scanH').disabled=ball
      input('scanW').value=fmt(k*crop.scan.width);input('scanH').value=fmt(k*crop.scan.height)
      element('scanLabel').textContent=tr(ball?'Диаметр, мм':'Ширина, мм')
    }catch(e){write((e as Error).message)}
    preview()
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(gesture)return
    e.preventDefault()
    if(e.isTrusted)canvas.setPointerCapture(e.pointerId)
    const pan=e.button!==0||e.altKey
    gesture={first:local(e),origin,pan}
    if(!pan){crop=undefined;selection=undefined;preview();paint()}
  }
  const move=(e:PointerEvent)=>{
    if(!gesture)return
    const p=local(e)
    if(gesture.pan)origin=plus(gesture.origin,minus(p,gesture.first))
    else selection=bounds([source(gesture.first),source(p)])
    paint()
  }
  canvas.onpointermove=move
  canvas.onpointerup=e=>{
    if(!gesture)return
    move(e)
    if(!gesture.pan)scan()
    gesture=undefined
  }
  canvas.onpointercancel=()=>{gesture=undefined}
  canvas.onwheel=e=>{
    e.preventDefault()
    if(gesture)return
    const p=local(e),next=clamp(px*Math.exp(-e.deltaY*.0016),base,Math.max(8,base*16))
    origin=minus(p,times(minus(p,origin),next/px));px=next
    if(px<=base)fit()
    else paint()
  }
  element('scanFit').onclick=fit
  element('scanType').onchange=element('scanContrast').oninput=scan
  input('scanW').oninput=()=>{
    if(crop?.scan.kind==='circle')input('scanH').value=input('scanW').value
    preview()
  }
  input('scanH').oninput=select.onchange=preview
  element<HTMLFormElement>('scanForm').onsubmit=e=>{
    e.preventDefault()
    if(!crop||confirm.disabled)return
    try{
      const {width,height}=dimensions()
      const pts=calibratedPoints(crop,photo,plane,width,height)
      if(!apply(scannedValues(v,plane,Number(select.value),crop.scan.kind,pts)))write('Контур не подходит к детали. Проверьте тип операции и положение на фотографии.')
    }catch(e){write((e as Error).message)}
  }
  fit()
}
