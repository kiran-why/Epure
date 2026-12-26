import {type V,type P,dist,seq,simplify,EPS,clamp,mix3,TAU,sub3,scale3,add3,dot3,norm3} from './math.ts'
import {Plot,type Pen} from './plot.ts'
import {type Place} from './views.ts'
import {xy} from './project.ts'

// A negative classification suppresses removed material; zero is an occluded interval.
export function curve(g:Plot,points:P[],vis:(i:number)=>number,pen:Pen='answer'){
  let chain:P[]=[],mode=-1
  const flush=()=>{
    if(chain.length>1&&mode>=0)g.path(simplify(chain,.009/g.k),mode?pen:'hidden')
    chain=[]
  }
  for(let i=1;i<points.length;i++){
    const m=vis(i-1)
    if(m!==mode){flush();mode=m}
    if(m<0)continue
    if(!chain.length)chain.push(points[i-1])
    if(dist(chain.at(-1)!,points[i])>1e-7)chain.push(points[i])
  }
  flush()
}
export function spatial(g:Plot,points:V[],place:Place,vis:(p:V)=>number,pen:Pen='answer'){
  curve(g,points.map(place.pt),i=>vis(mix3(points[i],points[i+1])),pen)
}
export function zRing([a,b,z]:V,r:number,n=480):V[]{
  return seq(n+1,i=>[a+r*Math.cos(TAU*i/n),b+r*Math.sin(TAU*i/n),z])
}
export function line3(a:V,b:V,n=200):V[]{return seq(n+1,i=>mix3(a,b,i/n))}
export const ease=(i:number,n:number)=>(1-Math.cos(Math.PI*i/n))/2

// Intersect a convex polygon with a coordinate line, including edges parallel to it.
export function span(poly:P[],j:0|1,value:number):P|undefined{
  const hit:number[]=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],d=b[j]-a[j],k=1-j
    if(Math.abs(d)<EPS){if(Math.abs(a[j]-value)<EPS)hit.push(a[k],b[k]);continue}
    const t=(value-a[j])/d
    if(t>=-EPS&&t<1+EPS)hit.push(a[k]+(b[k]-a[k])*t)
  }
  if(!hit.length)return
  return [Math.min(...hit),Math.max(...hit)]
}

