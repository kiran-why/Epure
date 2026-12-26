import {type P,type V,type Box,mix,dist,plus,minus,norm,dot,times,seq,bounds,clamp,fmt,round} from './math.ts'
import {Plot,type Pen} from './plot.ts'
import {type NamedPoint,numberedPoints,projectedNames} from './notation.ts'
import {front,plan,side,xy,to2,type View,project,strokes} from './project.ts'
import {type Mesh,meshEdges} from './solid.ts'

export type Place={o:P,view:View,pt:(v:V)=>P}
export type Trio=[Place,Place,Place]
export const place=(o:P,view:View):Place=>({o,view,pt:to2(view,o)})
export function trio(k:number,box:[number,number,number,number,number,number],gap=31):Trio{
  const [,xmax,ymin,,zmin]=box
  return [place([0,0],front),place([0,-zmin-ymin+gap/k],plan),place([xmax-ymin+gap/k,0],side)]
}
export function xyz(g:Plot,O:P,endX:number,endY:number,endZ:number,yRight?:number){
  const [x,y]=O,m=1/g.k
  const axis=(p:P,letter:string,offset:P)=>{
    g.line(O,p,'coord')
    g.arrow(p,O,'coord',3.5)
    g.text(plus(p,times(offset,m)),letter,4.9,'coord')
  }
  axis([endX,y],'X',[0,4.5])
  axis([x,endZ],'Z',[4,0])
  axis([x,endY],'Y',[4,0])
  const right=yRight??x+16*m
  axis([right,y],'Y',[1,4.5])
  // A miter line links the two Y axes. Equal depths meet on this ray.
  const length=Math.min(right-x,endY-y)
  g.seg(x,y,x+length,y+length,'coord')
  g.text([x+3.4*m,y-3.5*m],'O',4.6,'coord')
}
export function axisKey(g:Plot,O:P){
  const a=16/g.k,[x,y]=O
  xyz(g,O,x-a,y+a,y-a,x+a)
}
export function coordinateFrame(g:Plot,[,t,s]:Trio,box:[number,number,number,number,number,number]){
  const [x,X,y,Y,z,Z]=box,m=1/g.k
  const origin:P=[(X+s.o[0]+y)/2,(-z+t.o[1]+y)/2]
  xyz(g,origin,x-8*m,t.o[1]+Y+5*m,-Z-7*m,s.o[0]+Y+6*m)
}
export function viewsTitle(g:Plot,[f,t,s]:Trio,box:[number,number,number,number,number,number],titles=['Вид спереди','Вид сверху','Вид слева'],topGap=24){
  coordinateFrame(g,[f,t,s],box)
  const [x,X,y,Y,,Z]=box,k=g.k
  g.text([(x+X)/2,-Z-topGap/k],titles[0],5,'title')
  g.text([(x+X)/2,t.o[1]+Y+9/k],titles[1],5,'title')
  g.text([s.o[0]+(y+Y)/2,-Z-topGap/k],titles[2],5,'title')
}
export function guides(g:Plot,views:Trio,points:V[],turn=true){
  const [f,t,s]=views
  // Collinear projectors often overlap only partially (two rims of a bore,
  // the ends of an edge). Stroke each shared interval once, keeping gaps.
  const groups=new Map<string,{axis:number,fixed:number,spans:P[]}>()
  const line=(a:P,b:P)=>{
    const axis=Math.abs(a[0]-b[0])<1e-7?0:1
    if(Math.abs(a[axis]-b[axis])>1e-7){g.line(a,b,'guide');return}
    const fixed=a[axis],id=axis+':'+round(fixed,5)
    const l=a[1-axis],r=b[1-axis]
    if(Math.abs(r-l)<1e-7)return
    if(!groups.has(id))groups.set(id,{axis,fixed,spans:[]})
    groups.get(id)!.spans.push([Math.min(l,r),Math.max(l,r)])
  }
  for(const p of points){
    const a=f.pt(p),b=t.pt(p),c=s.pt(p),d:P=[c[0],b[1]]
    line(a,b);line(a,c)
    if(turn){line(b,d);line(d,c)}
  }
  for(const {axis,fixed,spans} of groups.values()){
    const pt=(u:number):P=>axis===0?[fixed,u]:[u,fixed]
    spans.sort(([a],[b])=>a-b)
    let [lo,hi]=spans[0]
    for(const [a,b] of spans.slice(1)){
      if(a>hi+1e-6){
        g.line(pt(lo),pt(hi),'guide')
        lo=a
      }
      hi=Math.max(hi,b)
    }
    g.line(pt(lo),pt(hi),'guide')
  }
}

// Score label positions in paper space so text avoids adjacent edges even after rescaling.
export function annotate(g:Plot,labels:[P,string][]){
  const groups=new Map<string,[P,string]>()
  for(const [p,t] of labels){
    const key=p.map(x=>round(x,4)).join()
    const row=groups.get(key)
    if(row){if(!row[1].split(',').includes(t))row[1]+=','+t}
    else groups.set(key,[p,t])
  }
  for(const [p,t] of groups.values()){
    g.point(p)
    g.text(p,t,4.65,'mark','middle',0,p)
  }
}
export function meshBox(m:Mesh):[number,number,number,number,number,number]{
  const span=(i:number):P=>{
    let lo=Infinity,hi=-Infinity
    for(const p of m.v){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}
    return [lo,hi]
  }
  return [...span(0),...span(1),...span(2)]
}
export function featurePoints(body:Mesh,max=22){
  if(body.v.length<=max)return body.v
  const pts=new Set<V>()
  for(const d of [1,-1])for(const j of [0,1,2]){
    const extreme=body.v.reduce((v,p)=>d*v[j]>d*p[j]?v:p)
    pts.add(extreme)
  }
  // Choose corners and extrema of round rims, never arbitrary tessellation samples.
  const neighbors=new Map<number,number[]>()
  const add=(i:number,j:number)=>{
    if(!neighbors.has(i))neighbors.set(i,[])
    neighbors.get(i)!.push(j)
  }
  for(const {i,j,crease} of meshEdges(body,.125))if(crease){add(i,j);add(j,i)}
  const turns:V[]=[]
  for(const [i,near] of neighbors){
    const p=body.v[i]
    if(near.length!==2){turns.push(p);continue}
    const [a,b]=near.map(j=>body.v[j])
    if([0,1,2].some(k=>(p[k]-a[k])*(p[k]-b[k])>1e-9))turns.push(p)
  }
  const count=Math.min(turns.length,max-pts.size)
  for(let i=0;i<count;i++)pts.add(turns[Math.floor(i*turns.length/count)])
  return [...pts]
}
type ViewOptions={wires?:{points:V[],view?:number}[],projections?:import('./project.ts').Stroke[][],guidePoints?:V[],sectionSpace?:boolean,extraDimensions?:boolean,ball?:boolean,indexed?:boolean}
export function polyViews(body:Mesh,numbered:boolean|NamedPoint[]=true,smooth=false,controls?:(g:Plot,trio:Trio,pts:NamedPoint[])=>void,options:ViewOptions={}){
  const {wires=[],projections,guidePoints,sectionSpace=false,extraDimensions=false,ball=false,indexed=true}=options
  const lines=[front,plan,side].map(view=>project(body,view,smooth?.13:.0001))
  if(projections)projections.push(...lines)
  const box=meshBox(body), [x,X,y,Y,z,Z]=box
  const guidesForBody=guidePoints??(Array.isArray(numbered)?numbered.map(pt=>pt.p):featurePoints(body))
  const features=numbered===true?featurePoints(body,40):[]
  const inside=features.filter(p=>p[2]>z+.001&&p[2]<Z-.001)
  const pts=Array.isArray(numbered)?numbered:!numbered?[]:numberedPoints(
    (inside.length?inside:features).sort((a,b)=>a[0]-b[0]||a[2]-b[2]||b[1]-a[1]).slice(0,12))
  return (k:number)=>{
    const g=new Plot(k),views=trio(k,box,sectionSpace?43:24),[f,t,s]=views
    viewsTitle(g,views,box,undefined,sectionSpace?32:24)
    strokes(g,lines[0],f.o)
    strokes(g,lines[1],t.o)
    g.at(2)
    guides(g,views,guidesForBody)
    g.at(3)
    strokes(g,lines[2],s.o,'answer')
    if(numbered)for(const [i,q] of views.entries()){
      g.at(i===2?3:1)
      annotate(g,projectedNames(pts,q,i,indexed))
    }
    for(const {points:wire,view:only} of wires){
      for(const [index,view] of views.entries()){
        if(only!==undefined&&only!==index)continue
        g.at(index===2?3:1)
        const path=wire.map(view.pt)
        g.path(path,'answer')
        if(path.length===1||path.every(p=>dist(p,path[0])<.001))g.point(path[0])
      }
    }
    g.at(4)
    const pick=(axis:number,n:number,by:number,dir=1)=>{
      const points=body.v.filter(p=>Math.abs(p[axis]-n)<.0001)
      return points.reduce((a,b)=>a[by]*dir<b[by]*dir?a:b)
    }
    const dimGap=sectionSpace?20:12
    if(!ball&&(body.t.length||wires.some(w=>w.view===undefined))){
      g.dx(f.pt(pick(0,x,2,-1)),f.pt(pick(0,X,2,-1)),-Z-(dimGap+1)/k)
      g.dy(f.pt(pick(2,Z,0)),f.pt(pick(2,z,0)),x-(extraDimensions?24:dimGap)/k)
      g.dy(t.pt(pick(1,y,0)),t.pt(pick(1,Y,0)),x-(extraDimensions?24:dimGap)/k)
    }
    controls?.(g.at(3),views,pts)
    return g
  }
}

