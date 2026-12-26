import {type P,check,clamp,bounds,dist,dot,minus,mix,plus,times,norm,cross,edges} from './math.ts'

// Local paper brightness is measured separately at each pixel. This keeps a
// dark corner or a fold from turning into a solid region of its own.
function summed(w:number,h:number,data:Uint8Array){
  const integral=new Float64Array((w+1)*(h+1)),pitch=w+1
  for(let y=0;y<h;y++){
    let s=0
    for(let x=0;x<w;x++){
      s+=data[y*w+x]
      integral[(y+1)*pitch+x+1]=s+integral[y*pitch+x+1]
    }
  }
  return (x:number,y:number,r:number)=>{
    const l=Math.max(0,x-r),t=Math.max(0,y-r),u=Math.min(w,x+r+1),b=Math.min(h,y+r+1)
    return integral[b*pitch+u]+integral[t*pitch+l]-integral[b*pitch+l]-integral[t*pitch+u]
  }
}
function morph(w:number,h:number,data:Uint8Array,r:number,grow:boolean){
  const sum=summed(w,h,data),out=new Uint8Array(w*h)
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const n=sum(x,y,r)
    out[y*w+x]=+(grow?n>0:n===(2*r+1)**2)
  }
  return out
}
function silhouette(w:number,h:number,ink:Uint8Array,close:number){
  // Close very small gaps and flood the exterior. A centreline inside a
  // closed outline is deliberately treated as part of the same silhouette.
  const binary=morph(w,h,morph(w,h,ink,close,true),close,false)
  const queue=new Int32Array(w*h),dirs=[1,w,-1,-w]
  const fill=(mask:Uint8Array,start:number,old:number,next:number)=>{
    queue[0]=start;mask[start]=next
    let last=1
    for(let i=0;i<last;i++){
      const j=queue[i]
      for(const d of dirs){
        const z=j+d
        if(mask[z]!==old)continue
        mask[z]=next;queue[last++]=z
      }
    }
    return last
  }
  fill(binary,0,0,2)
  for(let i=0;i<binary.length;i++)binary[i]=+(binary[i]!==2)
  const cut=Math.max(2,Math.min(10,Math.round(Math.min(w,h)*.021)))
  const core=morph(w,h,binary,cut,false)
  let best=0,seed=-1
  for(let i=0;i<core.length;i++)if(core[i]===1){
    const n=fill(core,i,1,2)
    if(n>best){seed=i;best=n}
  }
  check(seed>=0&&best>w*h*.024,'Замкнутый контур не найден. Выделите фигуру с небольшим полем или измените чувствительность.')
  const n=fill(core,seed,2,3)
  const active=new Uint8Array(w*h)
  for(let i=0;i<n;i++)active[queue[i]]=1
  const opened=morph(w,h,active,cut,true)
  // Walk pixel borders clockwise. Each directed edge leaves the ink on its
  // right, so the concave corners of a recess survive polygon simplification.
  const next=new Map<number,number>()
  const pitch=w+1
  let start=-1
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x
    if(!opened[i])continue
    const p=y*pitch+x
    if(!opened[i-w]){next.set(p,p+1);if(start<0)start=p}
    if(!opened[i+1])next.set(p+1,p+1+pitch)
    if(!opened[i+w])next.set(p+1+pitch,p+pitch)
    if(!opened[i-1])next.set(p+pitch,p)
  }
  const path:P[]=[]
  let p=start
  do{
    path.push([p%pitch,Math.floor(p/pitch)])
    p=next.get(p)??start
  }while(p!==start&&path.length<=next.size)
  check(p===start&&path.length>30,'Кромка разорвана. Уточните рамку выделения.')
  return path
}
const nearest=(p:P,a:P,b:P)=>{
  const v=minus(b,a)
  return mix(a,b,clamp(dot(minus(p,a),v)/(dot(v,v)||1),0,1))
}
function simplify(path:P[],tol:number){
  const points:P[]=[]
  const cut=(l:number,r:number,depth:number)=>{
    let at=l,d=tol
    for(let i=l+1;i<r;i++){
      const t=dist(path[i],nearest(path[i],path[l],path[r]))
      if(t>d){d=t;at=i}
    }
    if(at===l||depth>14)points.push(path[l])
    else {cut(l,at,depth+1);cut(at,r,depth+1)}
  }
  const far=(p:P)=>path.reduce((i,a,j)=>dist(p,a)>dist(p,path[i])?j:i,0)
  const a=far(path[0]),b=far(path[a])
  path=[...path.slice(a),...path.slice(0,a+1)]
  const mid=(b-a+path.length-1)%(path.length-1)
  cut(0,mid,0);cut(mid,path.length-1,0)
  return points
}
function quantile(s:number[],f:number){
  s.sort((a,b)=>a-b)
  return s[Math.floor((s.length-1)*f)]??0
}
function lineWidth(w:number,h:number,ink:Uint8Array){
  const runs:number[]=[]
  for(let j=1;j<30;j++){
    const y=Math.floor(h*j/30)
    for(let x=0;x<w;x++)if(ink[y*w+x]){
      const start=x
      while(x<w&&ink[y*w+x])x++
      if(x-start>1&&x-start<w*.14)runs.push(x-start)
    }
  }
  return Math.min(quantile(runs,.42),Math.max(2,Math.min(w,h)*.04))
}
function inset(poly:P[],d:number){
  // A scanned contour is the outer edge of a printed stroke. Parallel offsets
  // recover the centreline used for dimensions and for the opposite view.
  const lines=edges(poly).map(([a,b])=>{
    const t=norm(minus(b,a)),n:P=[-t[1]*d,t[0]*d]
    return {p:plus(a,n),t}
  })
  return lines.map(({p,t},i)=>{
    const prev=lines[(i+lines.length-1)%lines.length],den=cross(t,prev.t)
    if(Math.abs(den)<.12)return p
    const f=cross(minus(prev.p,p),prev.t)/den
    return plus(p,times(t,clamp(f,-4*d,4*d)))
  })
}
export type ScanType='auto'|'profile'|'circle'|'rectangle'|'diamond'
export type ScanResult={kind:'profile'|'circle'|'rectangle',points:P[],width:number,height:number}
export function scanOutline(w:number,h:number,gray:Uint8Array,kind:ScanType='auto',contrast=24,angle=0):ScanResult{
  check(w*h===gray.length&&Math.min(w,h)>=24&&Math.max(w,h)<=1200,'Выделите более крупный фрагмент фотографии.')
  const sum=summed(w,h,gray),ink=new Uint8Array(w*h),r=Math.max(6,Math.round(Math.min(w,h)*.09))
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const area=(Math.min(w,x+r+1)-Math.max(0,x-r))*(Math.min(h,y+r+1)-Math.max(0,y-r))
    const i=y*w+x
    ink[i]=+(gray[i]+contrast<sum(x,y,r)/area)
  }
  const line=lineWidth(w,h,ink)
  const c=Math.cos(angle),s=Math.sin(angle)
  const path=silhouette(w,h,ink,Math.max(1,Math.round(Math.min(w,h)*.007))).map(([x,y]):P=>[x*c-y*s,x*s+y*c])
  const [x,y,X,Y]=bounds(path)
  const width=X-x-line,height=Y-y-line,cx=(X+x)/2,cy=(Y+y)/2
  check(Math.min(width,height)>8,'Выделите более крупный фрагмент фотографии.')
  const center:P=[cx,cy],radii=path.map(p=>dist(center,p))
  const rad=quantile(radii,.5)-line/2
  const deviation=quantile(radii,.93)-quantile(radii,.07)
  const area=Math.abs(edges(path).reduce((a,[p,q])=>a+cross(p,q),0))/2
  const fill=area/((X-x)*(Y-y))
  if(kind==='circle'||kind==='auto'&&deviation<rad*.105&&fill>.68&&fill<.87)
    return {kind:'circle',points:[center,[cx+rad,cy]],width:2*rad,height:2*rad}
  if(kind==='rectangle'||kind==='auto'&&fill>.947)
    return {kind:'rectangle',points:[[cx-width/2,cy-height/2],[cx+width/2,cy+height/2]],width,height}
  const diamond=path.map(([a,b])=>Math.abs(2*(a-cx)/(X-x))+Math.abs(2*(b-cy)/(Y-y)))
  if(kind==='diamond'||kind==='auto'&&fill>.43&&fill<.65&&quantile(diamond,.91)-quantile(diamond,.09)<.15){
    const scale=quantile(diamond,.5)
    const a=(X-x)*scale/2-line/Math.SQRT2,b=(Y-y)*scale/2-line/Math.SQRT2
    return {kind:'profile',points:[[cx,cy-b],[cx+a,cy],[cx,cy+b],[cx-a,cy]],width:2*a,height:2*b}
  }
  const rough=simplify(path,Math.max(1.6,Math.min(width,height)*.017))
  // The opening filter clips a few pixels off an acute corner. Intersect
  // its two long sides rather than reporting a row of tiny bevels.
  const threshold=Math.max(3,Math.min(width,height)*.09)
  for(let j=rough.length-1;j>=0&&rough.length>3;j--){
    if(j>=rough.length)continue
    const n=rough.length,a=rough[(j+n-1)%n],b=rough[j],c=rough[(j+1)%n],d=rough[(j+2)%n]
    if(dist(b,c)>threshold)continue
    const f=norm(minus(b,a)),g=norm(minus(c,d)),det=cross(f,g)
    const corner=Math.abs(det)<.18?mix(b,c):plus(b,times(f,cross(minus(c,b),g)/det))
    if(dist(corner,b)>threshold*2||dist(corner,c)>threshold*2)continue
    rough[j]=corner;rough.splice((j+1)%n,1)
  }
  check(rough.length>=3&&rough.length<=40,'Слишком много отдельных линий. Выделите один силуэт или обведите его вручную.')
  const points=inset(rough,line/2)
  // Give axis-aligned strokes a common coordinate despite raster fluctuations.
  for(const [p,q] of edges(points))for(const j of [0,1]){
    if(Math.abs(p[j]-q[j])<dist(p,q)*.047)p[j]=q[j]=(p[j]+q[j])/2
  }
  if(kind==='auto'&&points.length===4&&edges(points).every(([p,q])=>p[0]===q[0]||p[1]===q[1])){
    const [a,b,A,B]=bounds(points)
    return {kind:'rectangle',points:[[a,b],[A,B]],width:A-a,height:B-b}
  }
  return {kind:'profile',points,width,height}
}
