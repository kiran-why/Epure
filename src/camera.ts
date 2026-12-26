import type {Mesh} from './solid.ts'
import {meshBox} from './views.ts'
import {type V,RAD,dot3,sub3} from './math.ts'

export type Camera={yaw:number,pitch:number,zoom:number,wire:boolean,cut:number}
export const homeCamera=():Camera=>({yaw:32,pitch:27,zoom:1,wire:false,cut:100})

function measure(m:Mesh){
  const [a,A,b,B,c,C]=meshBox(m),center:V=[(a+A)/2,(b+B)/2,(c+C)/2]
  let radius=.01
  for(const p of m.v)radius=Math.max(radius,Math.hypot(...sub3(p,center)))
  return {center,radius,a,A,b,B,c,C}
}
const sizes=new WeakMap<Mesh,ReturnType<typeof measure>>()
export function dimensions(m:Mesh){
  let cache=sizes.get(m)
  if(!cache){cache=measure(m);sizes.set(m,cache)}
  return cache
}

export function cameraFrame(m:Mesh,cam:Camera,W:number,H:number){
  const {center,radius,b,B}=dimensions(m)
  const al=cam.yaw*RAD,be=cam.pitch*RAD,ca=Math.cos(al),sa=Math.sin(al),cb=Math.cos(be),sb=Math.sin(be)
  const right:V=[ca,sa,0],down:V=[-sa*sb,ca*sb,-cb],toward:V=[-sa*cb,ca*cb,sb]
  const factor=.418*Math.min(W,H)/radius*cam.zoom
  const project=(p:V):V=>{
    const d=sub3(p,center)
    return [W*.5+dot3(d,right)*factor,H*.5+dot3(d,down)*factor,dot3(d,toward)*factor]
  }
  const limit=b+(B-b)*cam.cut/100
  return {center,radius,right,down,toward,factor,project,limit}
}

// Intersect the triangular faces with a transverse plane. Every segment is
// paired with one fixed point for parity filling, so holes need no loop sorting.
export function sectionPairs(m:Mesh,level:number):[V,V][]{
  const lines:[V,V][]=[]
  for(const tri of m.t){
    const pts:V[]=[]
    for(let i=0;i<3;i++){
      const a=m.v[tri[i]],b=m.v[tri[(i+1)%3]]
      if((a[1]<level)===(b[1]<level))continue
      const t=(level-a[1])/(b[1]-a[1])
      pts.push([a[0]+t*(b[0]-a[0]),level,a[2]+t*(b[2]-a[2])])
    }
    if(pts.length===2&&(Math.abs(pts[0][0]-pts[1][0])+Math.abs(pts[0][2]-pts[1][2])>1e-9))lines.push([pts[0],pts[1]])
  }
  return lines
}

