
import type {Values} from './task.ts'
import {type V,type P,dist,minus,clamp,mix,dot,deg,bounds} from './math.ts'
import {cutProfile} from './contours.ts'
import type {Trio} from './views.ts'
import type {Plot} from './plot.ts'
import {type NamedPoint,pointName} from './notation.ts'

type Edit=(dx:number,dy:number,dz:number)=>Values
export type FeatureEdit=(p:V)=>Edit|undefined
const near=(x:number,y:number)=>Math.abs(x-y)<.0001

// A vertex of the reconstructed solid can also lie in the middle of a source edge.
// In that case translate the edge by moving both endpoints together.
function supportingPoints(profile:P[],p:P):number[]{
  const index=profile.findIndex(q=>dist(p,q)<.0001)
  if(index!==-1)return [index]
  for(const [i,a] of profile.entries()){
    const j=(i+1)%profile.length,b=profile[j],v=minus(b,a)
    const u=clamp(dot(minus(p,a),v)/dot(v,v),0,1)
    if(dist(p,mix(a,b,u))<.0001)return [i,j]
  }
  return []
}
function moveProfile(v:Values,key:string,points:number[],dx:number,dy:number){
  const patch:Values={}
  for(const i of points){
    const u=key+'0_'+i,w=key+'1_'+i
    if(dx)patch[u]=v[u]+dx
    if(dy)patch[w]=v[w]+dy
  }
  return patch
}
export function outlineEdit(v:Values,front:P[],plan:P[],scaleX:number):FeatureEdit{
  const [min,,max]=bounds(front)
  return ([x,y,z])=>{
    const a=supportingPoints(front,[x,z]),b=supportingPoints(plan,[x,y])
    if(!a.length&&!b.length)return
    return (dx,dy,dz)=>{
      const patch:Values={}
      if(dx&&(!v.fitX||a.length)){
        // Apply a common lateral move to both outlines wherever X is shared.
        // In automatic width mode, front extrema already rescale the plan.
        if(near(x,min)||near(x,max)){
          for(const [i,p] of front.entries())if(near(p[0],x))patch['front0_'+i]=p[0]+dx
          if(!v.fitX)for(const [i,p] of plan.entries())if(near(p[0],x))patch['plan0_'+i]=p[0]+dx
        }else{
          if(a.length===1||!b.length)Object.assign(patch,moveProfile(v,'front',a,dx,0))
          if(b.length===1||!a.length)Object.assign(patch,moveProfile(v,'plan',b,dx*scaleX,0))
        }
      }else if(dx&&b.length)Object.assign(patch,moveProfile(v,'plan',b,dx*scaleX,0))
      Object.assign(patch,moveProfile(v,'front',a,0,dz),moveProfile(v,'plan',b,0,dy))
      return patch
    }
  }
}
export function facetEdit(v:Values,contour:P[]):FeatureEdit{
  const {h,w,d,base,r,phi}=v
  return ([x,y,z])=>{
    if(near(z,h))return (dx,dy,dz)=>({h:h+dz,shiftX:v.shiftX+dx,shiftY:v.shiftY+dy})
    if(!near(z,0))return
    const points=supportingPoints(contour,[x,y])
    if(!points.length)return
    if(base===4)return (dx,dy)=>moveProfile(v,'baseP',points,dx,dy)
    if(base===3)return (dx,dy)=>{
      const a=x+dx,b=y+dy
      const angle=phi+deg(Math.atan2(x*b-y*a,x*a+y*b))
      return {r:r*Math.hypot(a,b)/Math.hypot(x,y),phi:angle>360?angle-360:angle< -360?angle+360:angle}
    }
    return (dx,dy)=>({
      w:Math.abs(x)>.0001?w+Math.sign(x)*2*dx:w,
      d:Math.abs(y)>.0001?d+dy*d/y:d
    })
  }
}
function openingEdit(v:Values,back:number,front:number):FeatureEdit{
  const {cutShape:shape,cutX,cutZ,cutW,cutH,depthMode,cutD}=v
  if(!shape)return ()=>undefined
  const profile=cutProfile(v)
  return ([x,y,z])=>{
    const pts=supportingPoints(profile,[x,z])
    const wall=depthMode===1?near(y,front-cutD):depthMode===2&&near(y,back+cutD)
    if(!pts.length&&!wall)return
    return (dx,dy,dz)=>{
      const patch:Values={}
      if(wall&&dy)patch.cutD=cutD+(depthMode===1?-dy:dy)
      if(!pts.length)return patch
      if(shape===5)return {...patch,...moveProfile(v,'void',pts,dx,dz)}
      const u=x-cutX,w=z-cutZ
      if(shape===4){
        const length=Math.hypot(u,w)
        if(length>.0001)patch.cutR=v.cutR+(u*dx+w*dz)/length
      }else{
        if(near(Math.abs(u),cutW/2))patch.cutW=cutW+Math.sign(u)*dx*2
        else if(dx)patch.cutX=cutX+dx
        if(near(Math.abs(w),cutH/2))patch.cutH=cutH+Math.sign(w)*dz*2
        else if(dz)patch.cutZ=cutZ+dz
      }
      return patch
    }
  }
}
export function featureHandles(g:Plot,views:Trio,pts:NamedPoint[],v:Values,edit:FeatureEdit,back:number,front:number){
  const cut=openingEdit(v,back,front)
  for(const point of pts){
    const {p}=point
    const change=cut(p)??edit(p)
    if(!change)continue
    for(const [i,q] of views.entries()){
      g.at(i===2?3:1)
      g.grip(q.pt(p),pointName(point,i),(dx,dy)=>change(
        i===2?0:dx,i===1?dy:i===2?dx:0,i===1?0:-dy))
    }
  }
}
