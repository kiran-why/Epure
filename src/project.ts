import { type P,type V,minus,plus,times,dist,norm,dot,cross,mix,dot3,sub3,EPS,unique,round } from './math.ts'
import { type Mesh,type Edge,meshEdges } from './solid.ts'
import {type Plot, type Pen} from './plot.ts'

// All views use [screen abscissa, screen ordinate, depth towards viewer].
export type View=(p:V)=>V
export const front:View=([x,y,z])=>[x,-z,y]
export const plan:View=([x,y,z])=>[x,y,z]
export const side:View=([x,y,z])=>[y,-z,-x]
export const iso:View=([x,y,z])=>[(x+y)*Math.sqrt(3)/2,(y-x)*.5-z,(-x+y+z)/Math.sqrt(3)]
export const xy=([x,y]:V):P=>[x,y]
export const to2=(view:View,origin:P=[0,0])=>(v:V)=>plus(xy(view(v)),origin)
export type Stroke={a:P,b:P,hidden:boolean}
type Face={a:P, u:P,v:P,den:number,z:number,du:number,dv:number,x0:number,x1:number,y0:number,y1:number}

function projectedFaces(m:Mesh,p:V[]){
  const tris:Face[]=[],sign:number[]=[]
  for(const [i,j,k] of m.t){
    const a=xy(p[i]), b=xy(p[j]),c=xy(p[k]),u=minus(b,a),v=minus(c,a),den=cross(u,v)
    const z=p[i][2]
    sign.push(Math.abs(den)<1e-9?0:Math.sign(den))
    if(Math.abs(den)<1e-9)continue
    tris.push({a,u,v,den,z,du:p[j][2]-z,dv:p[k][2]-z,
      x0:Math.min(a[0],b[0],c[0]),x1:Math.max(a[0],b[0],c[0]),
      y0:Math.min(a[1],b[1],c[1]),y1:Math.max(a[1],b[1],c[1])})
  }
  return {tris,sign}
}

// Reuse the depth ordering of the hidden-line renderer to pick a real point
// on the part. The same ray can meet both lips of an opening or a hollow tube.
export function pickingRay(body:Mesh,view:View){
  const {tris}=projectedFaces(body,body.v.map(view))
  const candidates=faceIndex(tris)
  return (q:P)=>{
    const depths:number[]=[]
    for(const f of candidates(q[0]-1e-6,q[0]+1e-6,q[1]-1e-6,q[1]+1e-6)){
      const u=minus(q,f.a)
      const b=cross(u,f.v)/f.den,c=cross(f.u,u)/f.den
      if(b< -1e-6||c< -1e-6||b+c>1.000001)continue
      const d=f.z+b*f.du+c*f.dv
      if(depths.every(v=>Math.abs(v-d)>.00001))depths.push(d)
    }
    return depths.sort((a,b)=>b-a).map((d):V=>view===front?[q[0],d,-q[1]]:view===plan?[q[0],q[1],d]:[-d,q[0],-q[1]])
  }
}
// Clip an edge against the three barycentric bounds and the face depth.
// This yields exact vector intervals, including partial occlusion by a notch.
function occult(f:Face,a:P,b:P,za:number,zb:number):P|undefined{
  const A=minus(a,f.a),B=minus(b,f.a)
  const ua=cross(A,f.v)/f.den,va=cross(f.u,A)/f.den
  const ub=cross(B,f.v)/f.den,vb=cross(f.u,B)/f.den
  let s=0,t=1
  function keep(g:number,h:number){
    if(g<0&&h<0)return false
    if(g<0)s=Math.max(s,g/(g-h))
    else if(h<0)t=Math.min(t,g/(g-h))
    return t>s+1e-9
  }
  if(!keep(ua+1e-10,ub+1e-10)||!keep(va+1e-10,vb+1e-10)||!keep(1-ua-va+1e-10,1-ub-vb+1e-10))return
  const da=f.z+f.du*ua+f.dv*va-za,db=f.z+f.du*ub+f.dv*vb-zb
  if(!keep(da-1e-6,db-1e-6))return
  return [s,t]
}
function mergeCoincident(items:Stroke[]){
  const lines=new Map<string,{u:P,o:P,segs:[number,number,boolean][]}>()
  for(const {a,b,hidden} of items){
    let u=norm(minus(b,a))
    if(u[0]<-EPS||Math.abs(u[0])<EPS&&u[1]<0)u=times(u,-1)
    const d=cross(u,a),key=[round(u[0],6),round(u[1],6),round(d,5)].join()
    if(!lines.has(key))lines.set(key,{u,o:times([-u[1],u[0]],d),segs:[]})
    const s=dot(a,u),t=dot(b,u)
    lines.get(key)!.segs.push([Math.min(s,t),Math.max(s,t),hidden])
  }
  const out:Stroke[]=[]
  for(const {u,o,segs} of lines.values()){
    const at=(s:number)=>plus(o,times(u,s))
    const knots=unique(segs.flatMap(([s,t])=>[s,t]),.00001)
    let last:Stroke|undefined
    for(let j=1;j<knots.length;j++){
      const s=knots[j-1],t=knots[j],mid=(s+t)/2
      const active=segs.filter(([a,b])=>a<=mid&&mid<=b)
      if(!active.length){last=undefined;continue}
      const hidden=active.every(seg=>seg[2])
      if(last&&last.hidden===hidden)last.b=at(t)
      else {last={a:at(s),b:at(t),hidden};out.push(last)}
    }
  }
  return out
}
// A uniform spatial index keeps projection interactive for meshes with round faces.
function faceIndex(faces:Face[]){
  if(faces.length<300)return ()=>faces
  const left=Math.min(...faces.map(f=>f.x0)),top=Math.min(...faces.map(f=>f.y0))
  const width=Math.max(...faces.map(f=>f.x1))-left,height=Math.max(...faces.map(f=>f.y1))-top
  const n=Math.min(40,Math.ceil(Math.sqrt(faces.length)/3))
  const buckets=Array.from({length:n*n},()=>[] as Face[])
  const x=(u:number)=>Math.max(0,Math.min(n-1,Math.floor((u-left)*n/(width||1))))
  const y=(v:number)=>Math.max(0,Math.min(n-1,Math.floor((v-top)*n/(height||1))))
  for(const f of faces){
    const L=x(f.x0),R=x(f.x1),T=y(f.y0),B=y(f.y1)
    for(let v=T;v<=B;v++)for(let u=L;u<=R;u++)buckets[v*n+u].push(f)
  }
  const seen=new Set<Face>()
  return (x0:number,x1:number,y0:number,y1:number)=>{
    const L=x(x0),R=x(x1),T=y(y0),B=y(y1)
    if(T===B&&L===R)return buckets[T*n+L]
    seen.clear()
    for(let v=T;v<=B;v++)for(let u=L;u<=R;u++)for(const f of buckets[v*n+u])seen.add(f)
    return seen
  }
}
function projector(m:Mesh,view:View){
  const p=m.v.map(view),{tris,sign}=projectedFaces(m,p), result:Stroke[]=[]
  const at=faceIndex(tris)
  const segment=(u:V,v:V)=>{
    const a=xy(u),b=xy(v),len=dist(a,b)
    if(len<.0001)return
    const x0=Math.min(a[0],b[0])-EPS,x1=Math.max(a[0],b[0])+EPS
    const y0=Math.min(a[1],b[1])-EPS,y1=Math.max(a[1],b[1])+EPS
    const intervals:P[]=[]
    for(const f of at(x0,x1,y0,y1)){
      if(x0>f.x1||x1<f.x0||y0>f.y1||y1<f.y0)continue
      const I=occult(f,a,b,u[2],v[2])
      if(I)intervals.push(I)
    }
    const put=(s:number,t:number,hidden:boolean)=>{
      if((t-s)*len>.00001)result.push({a:mix(a,b,s),b:mix(a,b,t),hidden})
    }
    let start=0
    for(const [s,t] of intervals.sort(([s],[t])=>s-t)){
      if(t<=start)continue
      if(s>start)put(start,s,false)
      put(Math.max(s,start),t,true);start=t
    }
    put(start,1,false)
  }
  return {p,sign,segment,result}
}
export function project(m:Mesh,view:View,crease=.0001,filter?:(e:Edge)=>boolean,omit?:(e:Edge)=>boolean):Stroke[]{
  const {p,sign,segment,result}=projector(m,view)
  for(const edge of meshEdges(m,crease)){
    const {i,j,a:fa,b:fb,crease:ridge}=edge
    if(omit?.(edge)||(filter?!filter(edge):!ridge&&sign[fa]===sign[fb]))continue
    segment(p[i],p[j])
  }
  return mergeCoincident(result)
}
// Section contours pass through triangle interiors. Use the same occluders
// as for model edges so the rear half of a section is correctly dashed.
export function projectRims(m:Mesh,view:View,loops:V[][]){
  const {segment,result}=projector(m,view)
  for(const loop of loops){
    const p=loop.map(view)
    p.forEach((a,i)=>segment(a,p[(i+1)%p.length]))
  }
  return mergeCoincident(result)
}
// Join consecutive segments before dashing so a hidden circular edge stays dashed.
export function paths<T>(pairs:[T,T][],key:(p:T)=>string):T[][]{
  const ends=new Map<string,number[]>()
  pairs.forEach((pair,i)=>{
    for(const p of pair){
      const k=key(p)
      if(!ends.has(k))ends.set(k,[])
      ends.get(k)!.push(i)
    }
  })
  const used=new Set<number>(),chains:T[][]=[]
  function extend(row:T[]){
    while(true){
      const last=key(row[row.length-1]),adj=ends.get(last)!
      if(adj.length!==2)break
      const next=adj.find(i=>!used.has(i))
      if(next===undefined)break
      used.add(next)
      const [p,q]=pairs[next]
      row.push(key(p)===last?q:p)
    }
  }
  pairs.forEach(([a,b],i)=>{
    if(used.has(i))return
    used.add(i)
    const row=[a,b]
    extend(row);row.reverse();extend(row);chains.push(row)
  })
  return chains
}
export function strokes(g:Plot,lines:Stroke[],o:P,pen:Pen='main',hidden=true){
  for(const back of hidden?[true,false]:[false]){
    const list=lines.filter(l=>l.hidden===back)
    const linked=paths<P>(list.map(({a,b})=>[a,b]),p=>[round(p[0],4),round(p[1],4)].join())
    for(const row of linked)g.path(row.map(p=>plus(p,o)),back?'hidden':pen)
  }
}

