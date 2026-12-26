import { type P,type Box, plus,minus,times,mix,dist,norm,edges,corners,fmt,bounds,seq,EPS } from './math.ts'

import {tr} from './language.ts'
import {cap,textWidth} from './lettering.ts'

export const pens={
  coord: [.22,'#bebebe','#3e3e3e',''],
  guide: [.13,'#707070','#bdbdbd',''],
  aux:   [.17,'#939393','#929292',''],
  axis:  [.21,'#989898','#4b4b4b','10 2 1 2'],
  thin:  [.24,'#ddd','#151515',''],
  hatch: [.23,'#bababa','#292929',''],
  hidden:[.3,'#c3c3c3','#252525','3.6 1.6'],
  dim:   [.23,'#ddd','#111',''],
  main:  [.63,'#fafafa','#101010',''],
  answer:[.78,'#fff','#000',''],
  cut:   [.95,'#fff','#000',''],
  mark:  [.28,'#fff','#000',''],
  text:  [.24,'#fff','#000',''],
  title: [.26,'#ddd','#121212',''],
  frame: [.62,'#fff','#111',''],
  grid:  [.24,'#ccc','#111','']
} as const
export type Pen=keyof typeof pens
export const layers = {
  coord:'Оси XYZ',spec:'Технические требования',guide:'Линии связи', axis:'Оси', aux:'Построения',hidden:'Невидимые линии',dim:'Размеры',
  mark:'Точки и буквы', hatch:'Штриховка', title:'Названия видов',frame:'Рамка и штамп',main:'Контур', answer:'Решение'
}
export type Layer = keyof typeof layers
export type Layers = Partial<Record<Layer, boolean>>
export type DimSide = 'before'|'after'|'preferBefore'|{before:number}|{after:number}
export type Align = 'start'|'middle'|'end'
export type Path = {type:'line',pts:P[],closed:boolean,fill:boolean,weight?:number}
export type Label = {type:'label',p:P,text:string,size:number,angle:number,anchor:Align,origin?:P}
export type Circle = {type:'circle',p:P,r:number,fill:boolean}
export type Item = (Path|Label|Circle)&{pen:Pen,layer:Layer,step:number}
export const isOn = (item:Item, flags:Layers, step=4)=>item.step<=step && flags[item.layer]!==false
const group = (pen:Pen):Layer => pen==='thin'?'main':pen==='cut'?'answer':pen==='text'?'mark':pen==='grid'?'frame':pen
export function shift(it:Item,delta:P):Item{
  if(it.type==='line')return {...it,pts:it.pts.map(p=>plus(p,delta))}
  if(it.type==='label'&&it.origin)return {...it,p:plus(it.p,delta),origin:plus(it.origin,delta)}
  return {...it,p:plus(it.p,delta)}
}
export function extent(it:Item):P[]{
  if(it.type==='line') return it.pts
  const [x,y]=it.p
  if(it.type==='circle')return [[x-it.r,y-it.r],[x+it.r,y+it.r]]
  const w=textWidth(it.text,it.size),h=it.size*cap*1.15
  const theta=it.angle*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta)
  return corners(it.anchor==='start'?0:it.anchor==='end'?-w:-w/2,-h*.5,w,h).map(([u,v]):P=>
    [x+c*u-s*v,y+s*u+c*v])
}
export type Grip={p:P,step:number,label:string,change:(dx:number,dy:number)=>Record<string,number>}
export class Plot{
  grips:Grip[]=[]
  grip(p:P,label:string,change:Grip['change']){
    this.grips.push({p:this.pt(p),label,change,step:this.step})
  }
  items:Item[]=[]
  step=1
  layer?:Layer
  k:number
  constructor(k=1){this.k=k}
  get box(){return bounds(this.items.flatMap(extent))}
  // Input coordinates in model mm. Text and line weights are always in paper mm.
  pt(p:P):P{return times(p,this.k)}
  at(step:number,layer?:Layer){this.step=step;this.layer=layer;return this}
  meta(pen:Pen){return {pen,layer:this.layer??group(pen),step:this.step}}
  compact(factor:number){
    if(factor===1)return this
    this.k*=factor
    const resize=(p:P)=>times(p,factor)
    for(const grip of this.grips)grip.p=resize(grip.p)
    for(const it of this.items){
      if(it.type==='line')it.pts=it.pts.map(resize)
      else{
        it.p=resize(it.p)
        if(it.type==='circle')it.r*=factor
        else{
          it.size*=factor
          if(it.origin)it.origin=resize(it.origin)
        }
      }
    }
    return this
  }
  append(other:Plot,dx=0,dy=0){
    for(const grip of other.grips)this.grips.push({...grip,p:plus(grip.p,[dx,dy])})
    for(const it of other.items)this.items.push(shift(it,[dx,dy]))
  }
  path(pts:P[],pen:Pen='main',closed=false,fill=false){
    if(pts.length>1)this.items.push({type:'line',pts:pts.map(p=>this.pt(p)),closed,fill,...this.meta(pen)})
  }
  line(a:P,b:P,pen:Pen='main'){if(dist(a,b)*this.k>.001)this.path([a,b],pen)}
  seg(x:number,y:number,X:number,Y:number,pen:Pen='main'){this.line([x,y],[X,Y],pen)}
  rect(x:number,y:number,w:number,h:number,pen:Pen='main'){this.path(corners(x,y,w,h),pen,true)}
  circle(p:P,r:number,pen:Pen='main',fill=false){
    if(r>EPS)this.items.push({type:'circle',p:this.pt(p),r:r*this.k,fill,...this.meta(pen)})
  }
  text(p:P,text:string,size=4.8,pen:Pen='text',anchor:Align='middle',angle=0,origin?:P){
    if(pen!=='grid')text=tr(text)
    if(text)this.items.push({type:'label',p:this.pt(p),text,size,anchor,angle,origin:origin&&this.pt(origin),...this.meta(pen)})
  }
  point(p:P,label='',offset:P=[2.1,-3.1],pen:Pen='mark'){
    this.circle(p,.76/this.k,pen,true)
    if(label)this.text(plus(p,times(offset,1/this.k)),label,4.65,pen,offset[0]>0?'start':offset[0]<0?'end':'middle',0,p)
  }
  axes(p:P,w:number,h=w,pen:Pen='axis'){
    const [x,y]=p,extra=3/this.k
    this.seg(x-w-extra,y,x+w+extra,y,pen)
    this.seg(x,y-h-extra,x,y+h+extra,pen)
  }
  arrow(p:P,from:P,pen:Pen='dim',size=3.6){
    const d=times(norm(minus(from,p)),size/this.k),a=plus(p,d),v=times([-d[1],d[0]],.135)
    this.path([p,plus(a,v),minus(a,v)],pen,true,true)
  }
  // Offset is an absolute model coordinate shared by the two witness lines.
  dim(a:P,b:P,offset:number,vertical=false,txt?:string,side?:DimSide){
    const u=vertical?1:0,v=1-u
    if(a[u]>b[u])[a,b]=[b,a]
    const f=(x:number,y:number):P=>vertical?[y,x]:[x,y]
    const x=a[u],X=b[u],k=this.k, label=tr(txt??fmt(X-x)),y=offset
    if(X-x<EPS) return
    const A=f(x,y),B=f(X,y)
    const extension=(p:P)=>{
      const s=Math.sign(y-p[v])
      if(Math.abs(y-p[v])*k>1.5) this.line(f(p[u],p[v]+s*.85/k),f(p[u],y+s*1.7/k),'dim')
    }
    extension(a);extension(b)
    const small=(X-x)*k<9
    const width=textWidth(label,4.7)
    const outside=typeof side==='object'
    const out=side==='before'||side==='after'||outside&&'before'in side||(X-x)*k < width+1.5
    const before=side==='before'||side==='preferBefore'||outside&&'before'in side
    // A short measurement beside a stacked chain can carry its number
    // past the last witness line. Keep the tips at the true endpoints.
    const lo=outside&&'before'in side?Math.min(x,side.before):x
    const hi=outside&&'after'in side?Math.max(X,side.after):X
    const start=out&&before?lo-(6+width)/k:x-(small?5:0)/k
    const end=out&&!before?hi+(6+width)/k:X+(small?5:0)/k
    this.line(f(start,y),f(end,y),'dim')
    this.arrow(A,small?f(x-1,y):B)
    this.arrow(B,small?f(X+1,y):A)
    const c=out?(before?lo-(4+width/2)/k:hi+(4+width/2)/k):(x+X)/2
    this.text(f(c,y-3.15/k),label,4.7,'dim','middle',vertical?-90:0)
  }
  dx(a:P,b:P,y:number,t?:string,side?:DimSide){this.dim(a,b,y,false,t,side)}
  dy(a:P,b:P,x:number,t?:string,side?:DimSide){this.dim(a,b,x,true,t,side)}
  aligned(a:P,b:P,offset:number,txt=fmt(dist(a,b))){
    if(dist(a,b)<EPS)return
    if(a[0]>b[0]||(a[0]===b[0]&&a[1]<b[1]))[a,b]=[b,a]
    const v=norm(minus(b,a)),n:P=[-v[1],v[0]],m=1/this.k,s=Math.sign(offset)
    const A=plus(a,times(n,offset)),B=plus(b,times(n,offset))
    for(const origin of [a,b])if(Math.abs(offset)>1.5*m)
      this.line(plus(origin,times(n,s*.85*m)),plus(origin,times(n,offset+s*1.7*m)),'dim')
    const out=dist(a,b)<9*m,narrow=dist(a,b)<(textWidth(txt,4.7)+1.5)*m
    const start=minus(A,times(v,5*m)),end=plus(B,times(v,(narrow?textWidth(txt,4.7)+6:5)*m))
    this.line(out?start:A,out||narrow?end:B,'dim')
    this.arrow(A,out?start:B);this.arrow(B,out?end:A)
    const label=narrow?plus(B,times(v,(4+textWidth(txt,4.7)/2)*m)):mix(A,B,.5)
    this.text(minus(label,times(n,3.15*m)),txt,4.7,'dim','middle',Math.atan2(v[1],v[0])*180/Math.PI)
  }
  private shelf(elbow:P,text:string,left:boolean,count:number|string=1){
    text=tr(text)
    const note=typeof count==='string'?tr(count):count>1?tr(count+' отв.'):''
    const s=left?-1:1,d=(Math.max(textWidth(text,4.5),textWidth(note,4.5))+3)/this.k
    this.line(elbow,plus(elbow,[s*d,0]),'dim')
    this.text(plus(elbow,[s*d/2,-3/this.k]),text,4.5,'dim')
    if(note)this.text(plus(elbow,[s*d/2,3/this.k]),note,4.5,'dim')
  }
  leader(p:P,elbow:P,text:string,left=false,note=''){
    this.line(p,elbow,'dim')
    this.arrow(p,elbow)
    this.shelf(elbow,text,left,note)
  }
  // Both tips must land on the measured circle. Extend the same line past
  // the opposite rim so even a small hole has room for two full arrowheads.
  diameter(o:P,r:number,elbow:P,count=1,label='Ø'+fmt(2*r),left=elbow[0]<o[0]){
    const v=norm(minus(elbow,o)),reach=Math.max(dist(elbow,o),r+5/this.k)
    const near=plus(o,times(v,r)),far=minus(o,times(v,r))
    const end=plus(o,times(v,reach)),start=minus(o,times(v,r+5/this.k))
    this.line(start,end,'dim')
    this.arrow(near,end);this.arrow(far,start)
    this.shelf(end,label,left,count)
  }
  // A cylindrical bore in longitudinal section is measured between its
  // two visible generators, perpendicular to the axis of the bore.
  bore(o:P,r:number,reach:number,count=1){
    const sign=reach<0?-1:1
    const [x,y]=o,end:P=[x+sign*Math.max(Math.abs(reach),r+5/this.k),y]
    const start:P=[x-sign*(r+5/this.k),y]
    this.line(start,end,'dim')
    this.arrow([x+sign*r,y],end);this.arrow([x-sign*r,y],start)
    this.shelf(end,'Ø'+fmt(2*r),sign<0,count)
  }
  // For a concave arc the shelf can be on the opposite side of its centre.
  radius(o:P,r:number,elbow:P,inside=false,left=elbow[0]<o[0]){
    const ray=norm(minus(elbow,o))
    const tip=plus(o,times(ray,inside?-r:r))
    this.leader(tip,elbow,'R'+fmt(r),left)
  }
  roughness(p:P,ra:number,machining=false,common=false){
    // A finish mark is anchored at its lowest tip on the indicated surface.
    const old=this.layer
    this.layer='spec'
    const m=1/this.k,at=(x:number,y:number)=>plus(p,[x*m,y*m])
    const label='Ra '+fmt(ra,3)
    const span=textWidth(label,4.4)+2.5
    this.path([at(-2.2,-3.8),p,at(5.4,-9.35),at(5.4+span,-9.35)],'thin')
    if(machining)this.line(at(-2.2,-3.8),at(2.2,-3.8),'thin')
    this.text(at(5.4+span/2,-12.1),label,4.4,'text')
    if(common){
      const x=span+12
      this.text(at(x-4,-5),'(',7,'text')
      this.path([at(x-1.7,-5.2),at(x,-2.25),at(x+3.5,-8.31)],'thin')
      this.text(at(x+5.5,-5),')',7,'text')
    }
    this.layer=old
  }
  // Even-odd scan lines put identical, physically clipped hatches in SVG, DXF and PDF.
  hatch(loops:P[][],cross=false,spacing=3){
    const pts=loops.flat()
    if(!pts.length)return
    for(const sign of (cross?[1,-1]:[1])){
      const scan=([x,y]:P)=>y+sign*x
      const values=pts.map(scan),interval=Math.SQRT2*spacing/this.k,high=Math.max(...values)
      for(let h=Math.ceil(Math.min(...values)/interval)*interval;h<high;h+=interval){
        const hits:P[]=[]
        for(const loop of loops)for(const [a,b] of edges(loop)){
          const A=scan(a),B=scan(b)
          if((A>h)!==(B>h))hits.push(mix(a,b,(h-A)/(B-A)))
        }
        hits.sort((a,b)=>a[0]-b[0])
        for(let i=1;i<hits.length;i+=2)this.line(hits[i-1],hits[i],'hatch')
      }
    }
  }
}

