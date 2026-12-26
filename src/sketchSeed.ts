import type {P,V} from './math.ts'
import type {Values} from './task.ts'
import {K} from './sketchTools.ts'
import {OUTLINE,THROUGH} from './traceViews.ts'
import {writePoints} from './sketch.ts'

// Store regular editable construction operations, without copying triangles
// or paper coordinates. The same commands can be changed, removed or extended.
type Input={plane:number,kind:number,op:number,pts:P[],extra?:Values}
export function sketchSeed(strokes:Input[]){
  let values:Values={paths:strokes.length,current:strokes.length-1,snap:1}
  for(const [i,{plane,kind,op,pts,extra}] of strokes.entries()){
    const prefix='s'+i+'_'
    for(const [k,x] of Object.entries({kind,plane,op,depth:0,...extra}))values[prefix+k]=x
    values=writePoints(values,pts,i)
  }
  return values
}
// Transfer the two actual rim points. Endpoints on the surface stay
// inside the model even when the plane cuts close to the cone vertex.
export function netSeed(v:Values,r:number,rim:(angle:number)=>V){
  const ends=[Math.PI,0].map((a):P=>{
    const [x,,z]=rim(a)
    return [-x,z]
  })
  return {...sketchSeed([
    {plane:0,kind:v.type===0?K.cone:K.cylinder,op:0,pts:[[0,0],[r,0]],extra:{depth:v.h}},
    {plane:1,kind:K.section,op:0,pts:ends,extra:{keep:2}}
  ]),netN:v.n,netMethod:v.method}
}
export function prismSeed(variant:string,v:Values){
  if(!['09','21','24'].includes(variant))return
  const {w,d,h,bridge,cut,shelf,xc,zc}=v,a=w/2,b=d/2
  const base:P[]=variant==='24'?[[w,0],[0,0],[a,d]]:[[w,b],[a,d],[0,b],[a,0]]
  const e=a*(1-bridge/d),x=a-xc,u=v.u/2,z=v.v/2
  const pts:P[]=variant==='09'?[[a-e,h],[a+e-shelf,h-cut],[a+e,h-cut],[a+e,h]]:
    variant==='21'?[[x+u,zc-z],[x-u,zc+z]]:[[x+u,zc],[x,zc-z],[x-u,zc],[x,zc+z]]
  return {...sketchSeed([
    {plane:1,kind:K.rectangle,op:OUTLINE,pts:[[w,0],[0,h]]},
    {plane:0,kind:K.profile,op:OUTLINE,pts:base},
    {plane:1,kind:variant==='21'?K.rectangle:K.profile,op:THROUGH,pts,
      extra:variant==='09'?{cutMode:3,reach:bridge}:undefined}
  ]),viewMethod:1}
}
export function roundPairSeed(v:Values,oblique:boolean){
  const x=oblique?-v.d:v.d
  const seed=sketchSeed([
    {plane:0,kind:K.cone,op:0,pts:[[0,0],[v.r,0]],extra:{depth:v.h}},
    {plane:0,kind:oblique?K.cone:K.cylinder,op:0,pts:[[x,0],[x+v.r2,0]],extra:{depth:v.h2,leanU:oblique?-v.move:0}}
  ])
  seed.meetN=v.n
  for(let i=1;i<v.n;i++)seed['station'+i]=v['station'+i]
  return seed
}
export function capSeed(v:Values,polygon:P[]){
  const outline:Input=v.shape===3
    ?{plane:0,kind:K.ellipse,op:0,pts:[[0,0],[v.w/2,0]],extra:{minor:v.d/2,depth:v.h}}
    :{plane:0,kind:K.profile,op:0,pts:polygon.map(([x,y])=>[-x,y]),extra:{depth:v.h}}
  return {...sketchSeed([
    {plane:0,kind:K.hemisphere,op:0,pts:[[0,0],[v.r,0]]},outline
  ]),meetN:(v.divisions||3)*2}
}
export function roundSeed(shape:number,v:Values,poly:P[],round:boolean){
  const kind=[K.sphere,K.cone,K.cylinder,K.frustum,K.hemisphere][shape]
  const blank:Input={plane:0,kind,op:0,pts:[[0,0],[v.r,0]],extra:{depth:v.h||0,...(kind===K.frustum?{top:v.top}:{})}}
  if(!poly.length)return sketchSeed([blank])
  const pts:P[]=round?[[-v.cx,v.cz],[-v.cx-v.radius,v.cz]]:poly.map(([x,z])=>[-x,z])
  return sketchSeed([blank,{plane:1,kind:round?K.circle:K.profile,op:THROUGH,pts}])
}
