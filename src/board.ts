import {type P,type V,dist,round,clamp,plus,minus,times,fmt,seq,bounds} from './math.ts'
import {type Values,type Result} from './task.ts'
import {pickSurface,sameStation,removeMarker,dropMarkers,resetMarkers,type Hit} from './markerEdits.ts'
import {type Dot,gridScene,boardSpace,mongeViews,fromGrid,onGrid,pointInk,planeIndex,quadrant,emptyShift} from './epureGrid.ts'
import type {Layers} from './plot.ts'
import {type StrokeInfo,strokeInfo,writePoints,movePoint,limit,planes,K} from './sketch.ts'
import {OUTLINE,THROUGH,viewNames} from './traceViews.ts'
import {radial,planeKeys} from './sketchTools.ts'
import {tr} from './language.ts'
import {type DepthGrip,depthGrips,depthArrows,depthChange,gripAt} from './depthGrip.ts'
import {previewInk} from './sketchPreview.ts'
import {pointedPlane,workPlane} from './workPlane.ts'

const get=(id:string)=>document.getElementById(id)!
// The fold between horizontal and profile planes is always below and
// to the right of O. The two active rays are brighter than the other two.
export function boardAxes(ox:number,oy:number,w:number,h:number,plane:number){
  const svg:string[]=[],mx=clamp(ox,17,w-27),my=clamp(oy,24,h-26)
  const ray=(id:string,active:boolean,path:string,x:number,y:number)=>{
    svg.push(`<path d="${path}" stroke="${active?'#dfdfdf':'#757575'}" fill="none"/><text x="${x}" y="${y}" font-size="14" fill="${active?'#fff':'#999'}">${id}</text>`)
  }
  if(oy>=0&&oy<=h){
    if(ox>18)ray('X',plane!==2,`M${ox} ${oy}H5l8 -4m-8 4l8 4`,10,my-9)
    if(ox<w-18)ray('Y',plane===2,`M${ox} ${oy}H${w-5}l-8 -4m8 4l-8 4`,w-22,my-9)
  }
  if(ox>=0&&ox<=w){
    if(oy>18)ray('Z',plane!==0,`M${ox} ${oy}V5l-4 8m4 -8l4 8`,mx+10,18)
    if(oy<h-18)ray('Y',plane===0,`M${ox} ${oy}V${h-5}l-4 -8m4 8l4 -8`,mx+10,h-9)
    if(oy>=0&&oy<=h)svg.push(`<text x="${ox+6}" y="${oy-7}" fill="#ddd">O</text>`)
  }
  const diagonal=Math.min(w-ox,h-oy)
  if(diagonal>0)svg.push(`<path d="M${ox} ${oy}l${diagonal} ${diagonal}" stroke="#757575" fill="none"/>`)
  return svg.join('')
}
// Four positive half-axes share one metric scale. The active plane only
// changes contrast. Tick spacing follows zoom independently of point snapping.
export function boardScale(ox:number,oy:number,w:number,h:number,px:number,snap:number,plane:number,shift:V=emptyShift){
  const grid:string[]=[],ticks:string[]=[]
  const factor=(value:number)=>{
    const unit=10**Math.floor(Math.log10(value))
    return ([1,2,5,10].find(n=>n*unit>=value-1e-8)??10)*unit
  }
  const mm=px*snap<9?snap*factor(9/(px*snap)):px*snap>24?snap/factor(px*snap/24):snap
  const step=px*mm
  const axis=(origin:number,size:number,horizontal:boolean)=>{
    const stride=Math.max(1,Math.round(factor(Math.min(horizontal?38:33,size*.16)/step)))
    const y=clamp(oy,7,h-23),x=clamp(ox,45,w-9)
    for(const sign of [-1,1]){
      const ray=horizontal?(sign<0?'X':'Y-right'):(sign<0?'Z':'Y-down')
      const active=horizontal?(sign<0?plane!==2:plane===2):(sign<0?plane!==0:plane===0)
      const offset=shift[horizontal?(sign<0?0:1):(sign<0?2:1)]*px
      const first=Math.ceil((Math.max(0,sign<0?origin-size:-origin)-offset)/step-1e-6)
      const last=Math.floor(((sign<0?origin:size-origin)-offset)/step+1e-6)
      for(let i=first;i<=last;i++){
        const distance=i*step+offset
        if(distance<.1)continue
        const c=Math.round(origin+sign*distance)+.5,major=i%stride===0
        grid.push(`<path d="${horizontal?'M'+c+' 0V'+h:'M0 '+c+'H'+w}" stroke="${major?'#303030':'#1b1b1b'}"/>`)
        if(!major||distance<21||c<15||c>size-16)continue
        const value=fmt(i*mm,5)
        const line=horizontal?'M'+c+' '+(y-3)+'v6':'M'+(x-3)+' '+c+'h6'
        ticks.push(`<g data-ray="${ray}" stroke="${active?'#dedede':'#aaa'}"><path d="${line}"/><text x="${horizontal?c:x-7}" y="${horizontal?y+17:c+4}" text-anchor="${horizontal?'middle':'end'}" font-size="12" stroke="#070707" stroke-width="3" paint-order="stroke" fill="${active?'#efefef':'#bbb'}">${value}</text></g>`)
      }
    }
  }
  axis(ox,w,true);axis(oy,h,false)
  return grid.join('')+boardAxes(ox,oy,w,h,plane)+ticks.join('')
}

// Project known limits of the other outlines onto the active plane. The
// shared coordinate remains in model millimetres even when the canvas zooms.
export function referenceAxes(v:Values,plane?:number){
  const t=strokeInfo(v),limits:(P|undefined)[]=[]
  if(t.op!==OUTLINE)return limits
  for(let i=0;i<v.paths;i++){
    const q=strokeInfo(v,i)
    if(q.plane===(plane??t.plane)||!q.closed||q.op!==OUTLINE)continue
    const box=bounds(q.polygon)
    for(const j of [0,1]){
      const k=planeKeys[plane??t.plane].indexOf(planeKeys[q.plane][j])
      if(k<2&&!limits[k])limits[k]=[box[j],box[j+2]]
    }
  }
  return limits
}
export type Backdrop={img:HTMLImageElement,at:P,pin:P,ratio:number,angle:number,opacity:number}
type Gesture={grip?:DepthGrip,before?:Values,backdrop?:P,id:number,start:P,anchor:P,index:number,center:P,original:Values,moved:boolean}
export class Board {
  root=get('board')
  surface=get('boardGrid')
  drawing=get('boardSvg')
  readout=get('boardReadout')
  change:(values:Values,done:boolean)=>boolean
  notify:(message:string)=>void
  v!:Values
  r!:Result
  zoom=1
  center:P=[0,0]
  pixel=4
  width=1
  height=1
  origin:P=[0,0]
  drag?:Gesture
  cursor?:P
  focus=-1
  hover=-1
  frame=0
  dirty=true
  active=1
  hoverPlane=-1
  private aim?:P
  private fitPending=false
  grips:DepthGrip[]=[]
  depthHover?:DepthGrip
  limits:(P|undefined)[]=[]
  photos=new Map<number,Backdrop>()
  get photo(){return this.photos.get(this.active)}
  async reusePhoto(){
    const row=Array.from(this.photos.entries()).at(-1)
    if(!row)return
    const [plane,p]=row,at=fromGrid(this.active,onGrid(plane,p.at))
    await this.attachPhoto(p.img.src,p.pin,at,p.ratio,p.angle)
  }
  async attachPhoto(src:string,pin:P,at:P,ratio:number,angle:number){
    const img=new Image(),plane=this.active
    img.className='tracingPhoto';img.alt='';img.src=src
    await img.decode()
    if(!this.surface.isConnected)return
    this.photos.get(plane)?.img.remove()
    this.photos.delete(plane)
    this.photos.set(plane,{img,pin,at,ratio,angle,opacity:50})
    this.surface.prepend(img)
    if(this.r.empty&&this.photos.size===1){
      this.shift=this.space().shift;this.dirty=true
      const [x,y]=onGrid(plane,at,this.shift)
      this.center=[x/3,y/3]
    }
    this.draw()
  }
  removePhoto(){
    this.photo?.img.remove()
    this.photos.delete(this.active)
    this.draw()
  }
  constructor(change:Board['change'],notify:Board['notify']){
    this.change=change;this.notify=notify
    const el=this.surface
    this.root.onpointerdown=this.root.onpointermove=this.root.onpointerup=this.root.ondblclick=e=>e.stopPropagation()
    el.oncontextmenu=e=>e.preventDefault()
    el.onwheel=e=>{
      e.preventDefault();e.stopPropagation()
      if(!this.drag)this.magnify(Math.exp(-e.deltaY*.0016),this.local(e))
    }
    el.onpointerdown=e=>{
      if(this.drag||this.pointDrag||!this.v)return
      e.preventDefault();el.focus({preventScroll:true});if(e.isTrusted)el.setPointerCapture(e.pointerId)
      const p=this.local(e)
      if(this.marking&&e.button===0&&!e.altKey){this.startStation(e,p);return}
      const grip=e.button===0&&!e.altKey&&this.nearest(p)<0?gripAt(this.grips,p):undefined
      if(grip){
        this.drag={id:e.pointerId,start:p,anchor:p,center:this.center,original:this.v,index:-4,moved:false,grip}
        this.cursor=undefined;this.hoverPlane=-1;this.depthHover=grip;this.draw()
        return
      }
      let before:Values|undefined
      if(e.button===0&&!e.altKey&&this.nearest(p)<0){
        const plane=pointedPlane(this.active,p,this.origin)
        if(plane<0){this.outside();return}
        if(plane!==this.active){
          // Start the other view and put the first point under the same click.
          // The preview has no history entry of its own.
          before=this.v
          try{
            const next=workPlane(before,this.r,plane,true)
            if(!this.change(next,false))return
          }catch(err){this.notify((err as Error).message);return}
        }
      }
      const index=e.altKey&&this.photo?-3:e.button===0&&!e.altKey?this.nearest(p):-2
      const target=strokeInfo(this.v)
      if(before&&index<0&&target.count>=limit(target.kind)){
        this.change(this.v,true);this.draw();return
      }
      this.drag={id:e.pointerId,start:p,anchor:this.snap(p,e.shiftKey),index,center:this.center,original:this.v,before,moved:false,backdrop:this.photo?.at}
      this.hoverPlane=-1
      this.focus=index
      if(index<=-2){this.cursor=undefined;el.style.cursor='grabbing'}
      this.draw()
    }
    el.onpointermove=e=>{
      if(!this.v)return
      const p=this.local(e),d=this.drag
      if(this.marking&&!d){
        if(this.pointDrag)this.moveStation(e,p)
        else el.style.cursor=this.closestMarker(p)?'move':'crosshair'
        return
      }
      this.cursor=this.snap(p,e.shiftKey)
      if(!d){
        this.hover=this.nearest(p)
        this.depthHover=this.hover<0?gripAt(this.grips,p):undefined
        this.hoverPlane=this.hover>=0?this.active:pointedPlane(this.active,p,this.origin)
        this.aim=undefined
        if(this.hoverPlane!==this.active){
          if(this.hoverPlane>=0&&!this.depthHover)this.aim=this.snap(p,e.shiftKey,this.hoverPlane)
          this.cursor=undefined
        }
        el.style.cursor=this.depthHover?(this.depthHover.dir[0]?'ew-resize':'ns-resize'):this.hover>=0?'move':this.hoverPlane>=0?'crosshair':'not-allowed'
      }else if(d.id===e.pointerId){
        if(dist(p,d.start)>2)d.moved=true
        if(d.grip){
          this.cursor=undefined
          const next=depthChange(d.original,d.grip,d.start,p,this.pixel,e.shiftKey)
          cancelAnimationFrame(this.frame)
          if(d.moved&&next['s'+next.current+'_level']!==this.v['s'+this.v.current+'_level'])
            this.frame=requestAnimationFrame(()=>{if(this.drag===d)this.change(next,false)})
        }else if(d.index===-3&&this.photo&&d.backdrop){
          this.photo.at=plus(d.backdrop,this.delta(minus(p,d.start)))
          this.cursor=undefined
        }else if(d.index===-2){
          this.center=minus(d.center,times(minus(p,d.start),1/this.pixel))
          this.cursor=undefined
        }else if(d.index>=0&&d.moved){
          if(!this.accepts(p)){cancelAnimationFrame(this.frame);return}
          const next=movePoint(d.original,d.index,this.cursor!)
          cancelAnimationFrame(this.frame)
          this.frame=requestAnimationFrame(()=>{if(this.drag===d)this.change(next,false)})
        }
      }
      this.draw()
    }
    el.onpointerup=e=>{
      if(this.pointDrag){this.finishStation(e,this.local(e));return}
      const d=this.drag
      if(d?.id!==e.pointerId)return
      cancelAnimationFrame(this.frame)
      this.drag=undefined
      const p=this.local(e),point=this.snap(p,e.shiftKey),stroke=strokeInfo(d.original)
      if(d.grip){
        this.depthHover=undefined;this.hoverPlane=-1
        if(d.moved)this.change(depthChange(d.original,d.grip,d.start,p,this.pixel,e.shiftKey),true)
        this.draw();return
      }
      if(d.index>=-1&&d.moved&&!this.accepts(p)){
        if(d.before||d.index>=0)this.change(d.before??d.original,true)
        this.outside();return
      }
      if(d.index>=0&&d.moved)this.change(movePoint(d.original,d.index,point),true)
      else if(d.index>=0&&d.before)this.change(d.original,true)
      if(d.index===-1){
        if(!stroke.count&&limit(stroke.kind)===2&&d.moved&&dist(d.anchor,point)>.001){
          this.focus=1
          this.change(writePoints(d.original,[d.anchor,point]),true)
        }
        else if(stroke.pts.length>=limit(stroke.kind))this.notify('Выберите «Новый контур», чтобы продолжить.')
        else if(stroke.pts.some(a=>dist(a,point)<.001)){
          if(d.before)this.change(d.original,true)
          this.notify('Здесь уже есть точка.')
        }
        else{
          this.focus=stroke.pts.length
          this.change(writePoints(d.original,[...stroke.pts,point]),true)
        }
      }
      this.hover=this.nearest(p)
      el.style.cursor=this.hover>=0?'move':'crosshair'
      this.draw()
    }
    el.onpointercancel=()=>this.cancel()
    el.onpointerleave=()=>{if(!this.drag){this.cursor=undefined;this.hover=-1;this.hoverPlane=-1;this.depthHover=undefined;this.draw()}}
    el.onkeydown=e=>{
      if(this.marking&&!this.drag){
        if(e.key==='Escape'){
          e.stopPropagation()
          if(this.pointDrag)this.cancel()
          else this.togglePoints(false)
        }else if(e.key==='Backspace'||e.key==='Delete'){
          e.preventDefault();this.markerAction('markDelete')
        }
        return
      }
      const d=this.drag
      if(e.key==='Escape'&&(d||this.focus>=0)){
        e.stopPropagation();this.cancel();this.focus=-1;this.draw();return
      }
      if(d||e.ctrlKey||e.altKey)return
      const stroke=strokeInfo(this.v)
      if(e.key==='Backspace'||e.key==='Delete'){
        e.preventDefault()
        const i=this.focus>=0?this.focus:stroke.pts.length-1
        if(i>=0){
          this.change(writePoints(this.v,stroke.pts.filter((p,j)=>j!==i)),true)
          this.focus=-1;this.draw()
        }
      }
      const delta:Record<string,P>={ArrowDown:[0,this.sign],ArrowUp:[0,-this.sign],ArrowRight:[this.horizontal,0],ArrowLeft:[-this.horizontal,0]}
      const p=stroke.pts[this.focus]
      if(delta[e.key]&&p){
        e.preventDefault()
        const q=plus(p,times(delta[e.key],this.v.snap*(e.shiftKey?.1:1)))
        this.change(movePoint(this.v,this.focus,q),true)
      }
    }
  }
  marking=false
  details=false
  private reserved=false
  private limits3d?:{min:V,max:V}
  toggleDetails(){
    this.details=!this.details
    this.dirty=true;this.draw()
  }
  branch=0
  private pointDrag?:{id:number,start:P,view:number,uid?:number,hit?:Hit,received:boolean}
  private selectedId?:number
  togglePoints(on=!this.marking){
    if(on&&!this.r.body.t.length){this.notify('Сначала постройте тело.');return}
    this.marking=on;this.dirty=true;this.pointDrag=undefined;this.selection=-1;this.selectedId=undefined
    this.cursor=undefined;this.focus=-1;this.hover=-1
    this.draw()
    if(on)this.surface.focus({preventScroll:true})
  }
  markerAction(action:string){
    if(action==='markMode'){this.togglePoints();return}
    if(action==='markReset'){
      this.selectedId=undefined
      const auto=resetMarkers(this.v)
      for(const key of Object.keys(auto))if(/^station\d+$/.test(key))delete auto[key]
      this.change(auto,true)
    }
    if(action==='markDelete'&&this.selectedId!==undefined){
      const v=removeMarker(this.v,this.selectedId)
      this.selectedId=undefined;this.change(v,true)
    }
    if(action.startsWith('markBranch'))this.branch=Number(action.slice(-1))
    this.surface.focus({preventScroll:true})
    this.draw()
  }
  private closestMarker(p:P){
    let best=10,hit:Dot|undefined
    for(const dot of this.scene?.dots??[]){
      const d=dist(plus(this.origin,times(dot.p,this.pixel)),p)
      if(d<best){best=d;hit=dot}
    }
    return hit
  }
  private markerAt(p:P,view:number,precise:boolean){
    const origin=mongeViews(this.shift)[view].o
    const target=minus(this.world(p),origin)
    const q=target.map(n=>round(n,precise?2:1)) as P
    const hits=pickSurface(this.r,view,q,precise?0:6/this.pixel)
    return hits.length?hits:pickSurface(this.r,view,target)
  }
  private startStation(e:PointerEvent,p:P){
    const nearest=this.closestMarker(p),sector=quadrant(this.world(p))
    if(!nearest&&sector<0){this.notify('Поставьте точку на одном из трёх видов.');return}
    const view=nearest?.view??planeIndex[sector]
    const marks=this.r.markers??[]
    if(nearest){
      const order=[...nearest.ids].sort((a,b)=>{
        const q=mongeViews(this.shift)[view]
        return q.view(marks[b].p)[2]-q.view(marks[a].p)[2]
      })
      if(this.branch===1)order.reverse()
      const prev=order.indexOf(this.selection)
      this.selection=order[(prev+1)%order.length]
    }else this.selection=-1
    this.selectedId=marks[this.selection]?.uid
    this.pointDrag={id:e.pointerId,start:p,view,uid:this.selectedId,received:false}
    this.draw()
  }
  private alongMeeting(uid:number|undefined,view:number,p:P){
    if(!uid||uid<0||!this.r.grid?.meeting?.exact)return
    for(let i=0;i<this.v.pins;i++)if(this.v['pin'+i+'_id']===uid)return
    const q=minus(this.world(p),mongeViews(this.shift)[view].o)
    const moved=this.r.grid.meeting.move(uid,view,q)
    return moved?{...moved,q}:undefined
  }
  private moveStation(e:PointerEvent,p:P){
    const d=this.pointDrag
    if(!d||e.pointerId!==d.id)return
    if(dist(d.start,p)>2)d.received=true
    if(!d.received)return
    const step=this.alongMeeting(d.uid,d.view,p)
    if(step){
      d.hit={view:d.view,q:step.q,branch:0,p:step.p}
      this.surface.style.cursor='move';this.draw();return
    }
    const hits=this.markerAt(p,d.view,e.shiftKey)
    const original=this.r.markers?.[this.selection]?.p
    if(original&&hits.length){
      const depth=mongeViews(this.shift)[d.view].view
      const diff=(h:Hit)=>Math.abs(depth(original)[2]-depth(h.p)[2])
      d.hit=hits.reduce((a,b)=>diff(a)<diff(b)?a:b)
    }else d.hit=this.branch===1?hits.at(-1):hits[0]
    this.surface.style.cursor=d.hit?'move':'not-allowed'
    this.draw()
  }
  private finishStation(e:PointerEvent,p:P){
    const d=this.pointDrag
    if(!d||d.id!==e.pointerId)return
    this.pointDrag=undefined;this.surface.style.cursor='crosshair'
    if(d.uid!==undefined&&!d.received){this.draw();return}
    const step=this.alongMeeting(d.uid,d.view,p)
    if(step){this.change({...this.v,...step.patch},true);this.draw();return}
    let hits=this.markerAt(p,d.view,e.shiftKey)
    if(d.uid!==undefined&&d.hit&&hits.length){
      hits=[hits.find(h=>h.branch===d.hit?.branch)??hits[0]]
    }else if(hits.length)hits=this.branch===2&&hits.length>1?[hits[0],hits.at(-1)!]:[this.branch===1?hits.at(-1)!:hits[0]]
    if(!hits.length){this.draw();this.notify('Промах мимо детали. Выберите поверхность или кромку.');return}
    hits=hits.filter(h=>!this.r.markers?.some(m=>m.uid!==d.uid&&sameStation(m.p,h.p)))
    if(!hits.length){this.notify('Здесь уже есть точка.');this.draw();return}
    try{
      const updated=dropMarkers(this.v,hits,d.uid)
      this.selectedId=d.uid??updated['pin'+(updated.pins-hits.length)+'_id']
      this.change(updated,true)
    }catch(err){this.notify((err as Error).message)}
    this.draw()
  }
  private drawStations(){
    const selected=this.r.markers?.[this.selection],hit=this.pointDrag?.hit
    const pos=hit?.p??selected?.p
    const menu=get('stationBar')
    menu.querySelectorAll<HTMLButtonElement>('[data-a^="markBranch"]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.a!.at(-1))===this.branch)))
    menu.querySelector<HTMLButtonElement>('[data-a="markDelete"]')!.disabled=!selected
    const changed=Array.from({length:(this.v.meetN||1)-1},(_,i)=>i+1).some(i=>Math.abs(this.v['station'+i]-100*i/this.v.meetN)>.0001)
    menu.querySelector<HTMLButtonElement>('[data-a="markReset"]')!.disabled=!this.v.pins&&!changed
    get('stationName').textContent=pos?(selected?.name??'•')+'   X '+fmt(-pos[0])+'   Y '+fmt(pos[1])+'   Z '+fmt(pos[2]):tr('Точки на поверхности')
    if(!hit)return ''
    const [a,b,c]=mongeViews(this.shift).map(q=>plus(this.origin,times(q.pt(hit.p),this.pixel)))
    const rings=[a,b,c].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" stroke="white" stroke-width="2" fill="#111"/>`)
    return `<polyline points="${[a,b,[c[0],b[1]],c,a].join(' ')}" fill="none" stroke="#fff" stroke-dasharray="3 3"/>`+rings.join('')
  }
  private cancel(){
    this.pointDrag=undefined
    cancelAnimationFrame(this.frame)
    const d=this.drag
    this.drag=undefined;this.cursor=undefined;this.hover=-1;this.hoverPlane=-1
    this.depthHover=undefined
    if(d&&(d.before||(d.grip||d.index>=0)&&d.moved))this.change(d.before??d.original,true)
    if(d?.index===-2)this.center=d.center
    if(d?.index===-3&&this.photo&&d.backdrop)this.photo.at=d.backdrop
    this.surface.style.cursor='crosshair';this.draw()
  }
  dispose(){cancelAnimationFrame(this.frame)}
  private local(e:MouseEvent):P{
    const b=this.surface.getBoundingClientRect()
    return [e.clientX-b.left,e.clientY-b.top]
  }
  shift:V=[0,0,0]
  layers:Layers={}
  scene?:ReturnType<typeof gridScene>
  selection=-1
  private get horizontal(){return this.active===2?1:-1}
  private get sign(){return this.active===0?1:-1}
  private screen(p:P):P{
    return plus(this.origin,times(onGrid(this.active,p,this.shift),this.pixel))
  }
  private delta([x,y]:P):P{return [x*this.horizontal/this.pixel,y*this.sign/this.pixel]}
  private world(p:P):P{return times(minus(p,this.origin),1/this.pixel)}
  private snap(p:P,free=false,plane=this.active):P{
    const [u,v]=fromGrid(plane,this.world(p),this.shift),step=free?.1:this.v.snap
    const limits=plane===this.active?this.limits:referenceAxes(this.v,plane)
    const snap=(n:number)=>round(Math.round(n/step)*step,5)
    const p0:P=[snap(u),snap(v)]
    if(!free)for(const j of [0,1])for(const x of limits?.[j]??[]){
      if(Math.abs(x-(j?v:u))*this.pixel<6)p0[j]=round(x,5)
    }
    return p0
  }
  accepts(p:P){
    const dx=(p[0]-this.origin[0])*this.horizontal,dy=(p[1]-this.origin[1])*this.sign
    return dx>=-3&&dy>=-3
  }
  private outside(){
    this.cursor=undefined
    this.notify('Внизу справа переносится глубина. Рисуйте в одном из трёх видов.')
    this.draw()
  }
  private nearest(p:P){
    let radius=11,best=-1
    strokeInfo(this.v).pts.forEach((q,i)=>{
      const d=dist(this.screen(q),p)
      if(d<radius){radius=d;best=i}
    })
    return best
  }
  private space(r=this.r,v=this.v){
    const space=boardSpace(r,v)
    if(!r.body.t.length)for(const [plane,photo] of this.photos){
      const room=clamp(.17*Math.min(photo.img.naturalWidth,photo.img.naturalHeight)*photo.ratio,18,55)
      for(const k of [0,1]){
        const i=planeKeys[plane][k]
        space.shift[i]=Math.max(space.shift[i],Math.ceil((room-photo.at[k])/5)*5)
      }
    }
    return space
  }
  set(v:Values,r:Result,reset=false,layers:Layers={}){
    const {plane}=strokeInfo(v)
    const first=!this.v
    const switched=!first&&(this.v.current!==v.current||plane!==this.active)
    // A drawing owns one coordinate frame until the user explicitly fits
    // the whole sheet. Never derive a new camera from a changed bounding box.
    if(this.r!==r||this.v!==v||JSON.stringify(this.layers)!==JSON.stringify(layers))this.dirty=true
    this.v=v;this.r=r;this.active=plane;this.limits=referenceAxes(v);this.layers={...layers}
    if(reset||first)this.reserved=!!r.body.t.length
    const space=boardSpace(r,v)
    this.limits3d=space
    // The first 3D shape introduces exactly one new coordinate. Reserve
    // clearance on that unused axis once, without moving any input vertex.
    if(!this.reserved&&r.body.t.length){
      if(v.paths===1&&!this.photos.size){
        const normal=planeKeys[plane][2]
        this.shift[normal]=Math.max(this.shift[normal],space.shift[normal])
      }
      this.reserved=true
    }
    if(switched||reset||first){
      this.hoverPlane=-1;this.depthHover=undefined
      this.focus=-1;this.hover=-1;this.cursor=undefined
    }
    if(reset||first)this.fit()
    else this.draw()
  }
  fit(){
    if(!this.v)return
    // The board may still be hidden until Viewer has switched the tab.
    // Fitting against a placeholder size makes restored drawings too small.
    this.fitPending=!this.surface.clientWidth||!this.surface.clientHeight
    if(this.fitPending)return
    const {box,shift}=this.space()
    this.shift=shift;this.dirty=true
    const [x,y,X,Y]=box
    const width=this.surface.clientWidth,height=this.surface.clientHeight
    const blank=this.r.empty&&!this.r.grid?.pending?.length
    this.center=blank?[0,0]:[(x+X)/2,(y+Y)/2]
    const size=Math.min(width/Math.max(1,X-x),height/Math.max(1,Y-y))*.75
    this.zoom=blank?1:clamp(size/this.base(),.007,20)
    this.draw()
  }
  private base(){
    return Math.min(this.surface.clientWidth/260,this.surface.clientHeight/190)||4
  }
  magnify(k:number,at?:P){
    const prev=this.zoom
    this.zoom=clamp(this.zoom*k,.007,90)
    if(at)this.center=plus(this.center,times(minus(at,[this.width/2,this.height/2]),(1-prev/this.zoom)/this.pixel))
    this.draw()
  }
  draw(){
    if(!this.v||this.root.hidden)return
    const stroke=strokeInfo(this.v)
    const w=this.width=this.surface.clientWidth,h=this.height=this.surface.clientHeight
    if(!w||!h)return
    if(this.fitPending){this.fit();return}
    const px=this.pixel=this.zoom*this.base()
    const [cx,cy]=this.center
    const [ox,oy]=this.origin=[w/2-cx*px,h/2-cy*px]
    for(const [plane,photo] of this.photos){
      const {img,at,pin,ratio,angle,opacity}=photo
      img.hidden=plane!==this.active||!opacity
      if(img.hidden)continue
      const [x,y]=this.screen(at)
      // Limit the underlay to its own quadrant. Undo the image transform
      // for the clip polygon so zooming or levelling the photo stays exact.
      const left=plane===2?ox:0,right=plane===2?w:ox,top=plane===0?oy:0,bottom=plane===0?h:oy
      const mask=[[left,top],[right,top],[right,bottom],[left,bottom]].map(([u,b])=>{
        const dx=(u-x)/(px*ratio),dy=(b-y)/(px*ratio),c=Math.cos(angle),s=Math.sin(angle)
        return (pin[0]+dx*c+dy*s)+'px '+(pin[1]-dx*s+dy*c)+'px'
      })
      img.style.clipPath='polygon('+mask.join(',')+')'
      img.style.opacity=String(opacity/100)
      img.style.transform=`translate(${x}px,${y}px) rotate(${angle}rad) scale(${px*ratio}) translate(${-pin[0]}px,${-pin[1]}px)`
    }
    const label=planes[stroke.plane]
    const svg=[boardScale(ox,oy,w,h,px,this.v.snap,this.active,this.shift)]
    for(const j of [0,1])for(const coordinate of this.limits?.[j]??[]){
      const a=this.origin[j]+onGrid(this.active,[coordinate,coordinate],this.shift)[j]*px
      const close=this.cursor&&Math.abs(this.cursor[j]-coordinate)<.0001
      svg.push(`<path d="${j?'M0 '+a+'H'+w:'M'+a+' 0V'+h}" stroke="${close?'#fff':'#8a8a8a'}" stroke-dasharray="6 5"/><text x="${j?12:a+4}" y="${j?a-5:h-12}" fill="#eee">${label[j]} ${fmt(coordinate,3)}</text>`)
    }
    if(!this.r.body.t.length||this.v.labels===3)this.marking=false
    const detailed=this.marking||this.details
    const subdued=!detailed&&!!this.r.grid?.component?.lines.some(Boolean)
    if(this.dirty||!this.scene){
      // While placing material the active component remains a complete shape.
      // Construction points still live on the drawing and in the Points tool.
      const layers=detailed?this.layers:{...this.layers,guide:false,aux:false,mark:false,axis:false}
      this.scene=gridScene(this.r,this.v,this.shift,layers,this.marking,!detailed)
      this.dirty=false
    }
    svg.push(`<g transform="translate(${ox} ${oy}) scale(${px})" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity="${subdued?.5:1}">${this.scene.lines}</g>`)
    const extent=this.limits3d
    if(extent){
      const [x,y,z]=extent.max.map((n,i)=>(n+this.shift[i])*px)
      const overflow=extent.min.some((n,i)=>n+this.shift[i]<-.001)||ox-x<2||oy-z<2||ox+y>w-2||oy+y>h-2
      const hint=get('fitAllViews')
      if(hint)hint.hidden=!overflow||!!this.drag||!!this.pointDrag
    }
    const buttons=this.root.querySelectorAll<HTMLElement>('[data-plane]')
    for(const btn of buttons){
      const plane=Number(btn.dataset.plane)
      btn.setAttribute('aria-pressed',String(plane===this.active))
      btn.classList.toggle('aimed',!this.marking&&plane===this.hoverPlane&&plane!==this.active)
    }
    const marks=this.r.markers??[]
    this.selection=this.selectedId===undefined?-1:marks.findIndex(m=>m.uid===this.selectedId)
    get('stationBar').hidden=!this.marking
    this.readout.hidden=this.marking
    document.querySelectorAll('[data-a="markMode"]').forEach(b=>b.setAttribute('aria-pressed',String(this.marking)))
    if(this.marking){
      svg.push(pointInk(this.scene.dots,px,this.origin,w,h,[],this.selection))
      svg.push(this.drawStations())
      this.drawing.innerHTML=svg.join('')
      get('zoom').textContent=fmt(this.zoom*100,this.zoom<.1?1:0)+'%'
      return
    }
    const selected=this.r.grid?.component
    this.grips=selected?depthGrips(selected,this.shift,this.origin,px):[]
    if(selected&&(!detailed||this.depthHover||this.drag?.grip)){
      for(const [i,view] of mongeViews(this.shift).entries())if(selected.lines[i]){
        svg.push(`<g transform="translate(${ox} ${oy}) scale(${px}) translate(${view.o.join(' ')})"><path data-component="${i}" d="${selected.lines[i]}" stroke="#fff" stroke-dasharray="${detailed?'5 3':'none'}" stroke-width="${this.depthHover?2.6:1.9}" fill="none" vector-effect="non-scaling-stroke"/></g>`)
      }
    }
    const points=stroke.pts.map(p=>this.screen(p)),q=this.cursor&&this.screen(this.cursor)
    const color=stroke.op===1||stroke.op===THROUGH?'#c6c6c6':'#f3f3f3'
    const paint=(t:StrokeInfo,preview=false)=>{
      const outline=t.polygon.map(p=>this.screen(p)),tag=t.closed?'polygon':'polyline'
      if(outline.length<2)return
      if(t.kind===K.section){
        const [a,b]=outline,span=dist(a,b)
        if(span<.001)return
        const d=times(minus(b,a),1/span)
        const n=times([d[1],-d[0]],t.keep===2?-1:1)
        const p=plus(a,times(d,-Math.hypot(w,h))),q=plus(b,times(d,Math.hypot(w,h)))
        svg.push(`<polyline points="${[p,q].join(' ')}" stroke="#ccc" fill="none" stroke-dasharray="10 3 2 3"/>`)
        for(const [i,y] of [a,b].entries()){
          const k=plus(y,times(d,i?12:-12)),tip=plus(k,times(n,22))
          const left=plus(plus(tip,times(n,-6)),times(d,4)),right=plus(plus(tip,times(n,-6)),times(d,-4))
          svg.push(`<polyline points="${[y,k,tip,left,tip,right].join(' ')}" fill="none" stroke="#fff" stroke-width="2"/>`)
        }
        return
      }
      svg.push(`<g fill="none" stroke="${color}" stroke-width="${preview?1.4:2}" stroke-linejoin="round" ${preview?'stroke-dasharray="6 4"':''}>`)
      svg.push(`<${tag} points="${outline.join(' ')}" fill="${t.closed?color+'12':'none'}"/>`)
      const [c,b]=t.pts.map(p=>this.screen(p))
      const circle=(r:number,extra='')=>{if(r>0)svg.push(`<circle cx="${c[0]}" cy="${c[1]}" r="${r*px}" ${extra}/>`)}
      if(t.kind===K.frustum)circle(t.top)
      if(t.kind===K.tube||t.kind===K.torus)circle(t.radius-t.minor)
      if(t.kind===K.torus)circle(t.radius,'stroke-dasharray="8 3 2 3" stroke-width="1"')
      if(t.kind===K.pyramid)for(const p of outline)svg.push(`<polyline points="${[c,p].join(' ')}" stroke-width="1.4"/>`)
      if(radial(t.kind))svg.push(`<polyline points="${[c,b].join(' ')}" stroke="#bbb" stroke-width="1.3" stroke-dasharray="5 4"/>`)
      svg.push('</g>')
    }
    if(stroke.kind===K.revolve){
      const x=this.screen([stroke.axis,0])[0]
      svg.push(`<line x1="${x}" x2="${x}" y1="0" y2="${h}" stroke="#eee" stroke-dasharray="12 4 2 4"/>`)
    }
    let shown=stroke
    const placing=q&&this.hover<0&&(this.drag?.index??-1)===-1&&points.length<limit(stroke.kind)
    if(placing&&this.cursor){
      const start=this.drag?.moved&&!stroke.count&&limit(stroke.kind)===2?[this.drag.anchor]:stroke.pts
      if(start.length&&limit(stroke.kind)===2){
        shown=strokeInfo(writePoints(this.v,[...start,this.cursor]))
        paint(shown,true)
        if(this.r.body.t.length)svg.push(previewInk(shown,this.shift,this.origin,px))
        if(!points.length)points.push(this.screen(start[0]))
      }else if(points.length){
        if(stroke.kind===K.profile&&this.r.body.t.length&&points.length>=2){
          const draft=strokeInfo(writePoints(this.v,[...stroke.pts,this.cursor]))
          svg.push(previewInk(draft,this.shift,this.origin,px))
        }
        paint(stroke)
        svg.push(`<polyline points="${[points[points.length-1],q,...(stroke.kind===K.profile||stroke.kind===K.revolve?points.slice(0,1):[])].join(' ')}" fill="none" stroke="#bbb" stroke-dasharray="5 5"/>`)
      }
      svg.push(`<circle cx="${q[0]}" cy="${q[1]}" r="5" stroke="#fafafa" fill="#222"/>`)
    }else paint(stroke)
    svg.push(pointInk(this.scene.dots,px,this.origin,w,h,[...points,...this.grips.map(g=>g.p)],this.selection))
    const aim=!this.drag&&!this.depthHover&&this.hoverPlane>=0&&this.hoverPlane!==this.active&&this.aim
    if(aim){
      const [x,y]=plus(this.origin,times(onGrid(this.hoverPlane,aim,this.shift),px))
      svg.push(`<path d="M${ox} ${y}H${x}V${oy}" stroke="#a9a9a9" stroke-dasharray="3 5" fill="none"/><circle data-aim="${this.hoverPlane}" cx="${x}" cy="${y}" r="5" stroke="#fff" fill="#151515"/>`)
    }
    svg.push(depthArrows(this.grips,this.depthHover))
    const taken:P[]=[]
    for(const [i,[x,y]] of points.entries()){
      if(this.scene.dots.length){
        svg.push(`<circle cx="${x}" cy="${y}" r="${this.hover===i||this.focus===i?7:5}" fill="none" stroke="#fff" stroke-width="1.5"/>`)
        continue
      }
      const at=([u,v]:P)=>!taken.some(p=>dist(p,[u,v])<20)&&!points.some(p=>dist([u,v],p)<12)
      const [lx,ly]=([[x+14,y-14],[x-14,y-14],[x-14,y+16],[x+14,y+16],[x+25,y+4],[x-25,y+4]] as P[]).find(at)??[x+14,y-14]
      taken.push([lx,ly])
      svg.push(`<circle cx="${x}" cy="${y}" r="${this.hover===i||this.focus===i?6:4}" fill="${this.focus===i?'#ffffff':'#111'}" stroke="#fff" stroke-width="2"/><text x="${lx}" y="${ly+4}" text-anchor="middle" font-size="13" fill="#fff" stroke="#080808" stroke-width="3" paint-order="stroke">${i+1}</text>`)
    }
    this.drawing.innerHTML=svg.join('')
    if(this.depthHover){
      this.readout.textContent=tr('Перетащите вдоль оси')+' '+('XYZ'[this.depthHover.axis])+'  ·  '+fmt(stroke.level,3)+' '+tr('мм')
      get('zoom').textContent=fmt(this.zoom*100,this.zoom<.1?1:0)+'%'
      return
    }
    if(!this.drag&&this.hoverPlane>=0&&this.hoverPlane!==this.active){
      const name=viewNames[this.hoverPlane],axes=planes[this.hoverPlane]
      this.readout.textContent=tr(name)+'  ·  '+(aim?axes[0]+' '+fmt(aim[0],4)+'   '+axes[1]+' '+fmt(aim[1],4):axes)
      get('zoom').textContent=fmt(this.zoom*100,this.zoom<.1?1:0)+'%'
      return
    }
    const value=this.cursor||stroke.pts[this.focus]
    const radius=radial(shown.kind)&&shown.count===2?'  R '+fmt(shown.radius):''
    this.readout.textContent=value?label[0]+' '+fmt(value[0],4)+'    '+label[1]+' '+fmt(value[1],4)+radius:tr(this.r.empty?'Поставьте первую точку':tr(viewNames[this.active])+' · '+label+' · '+fmt(this.v.snap)+' мм'+radius)
    if(this.grips.length&&!this.marking&&this.width>640){
      const hint=document.createElement('small')
      hint.textContent=tr('Стрелками на других видах задайте глубину')
      this.readout.append(hint)
    }
    get('zoom').textContent=fmt(this.zoom*100,this.zoom<.1?1:0)+'%'
  }
}

