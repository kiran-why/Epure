import type {V,P} from './math.ts'
import {round} from './math.ts'
import type {Result,Values} from './task.ts'
import {K,planeKeys,openCurve,limit} from './sketchTools.ts'
import {strokeInfo,layerKey,viewStroke,chooseTool,cutStroke} from './sketch.ts'
import {OUTLINE,THROUGH} from './traceViews.ts'

// A pointer may choose a new view without reinterpreting any old coordinates.
// The fold belongs to the active view on both of its axes.
export function pointedPlane(active:number,p:P,o:P,margin=4){
  const x=p[0]-o[0],y=p[1]-o[1]
  if((active===2?x:-x)>=-margin&&(active===0?y:-y)>=-margin)return active
  if(x<=0)return y<=0?1:0
  return y<=0?2:-1
}
export function solidBounds(result:Result){
  const low:V=[Infinity,Infinity,Infinity],high:V=[-Infinity,-Infinity,-Infinity]
  if(!result.body.t.length)return
  // Free curves and construction points are appended after the actual mesh.
  // Those extra vertices must not set the depth of the next shape.
  const points=result.body.v
  for(const face of result.body.t)for(const j of face){
    const p=points[j]
    for(let k=0;k<3;k++){
      const x=k===0?-p[k]:p[k]
      if(x<low[k])low[k]=x
      if(x>high[k])high[k]=x
    }
  }
  return {low,high}
}
export function placeNew(next:Values,r:Result,plane:number){
  const key=layerKey(next.current),result={...next,[key+'plane']:plane}
  if(result[key+'count']||result[key+'op']===OUTLINE||result[key+'op']===THROUGH)return result
  const stock=solidBounds(r)
  if(!stock)return result
  const normal=planeKeys[plane][2],kind=result[key+'kind']
  const a=stock.low[normal],b=stock.high[normal],depth=b-a
  // Infer only the coordinate which cannot be seen from this view. Give
  // the new extrusion the same extent as the existing stock. A centred body
  // (e.g. a sphere) sits halfway between its front and rear faces.
  const centered=kind===K.sphere||kind===K.ellipsoid||kind===K.torus||kind===K.revolve||openCurve(kind)
  result[key+'level']=round(centered?(a+b)/2:a,6)
  if(!centered&&depth>.001&&depth<=3000)result[key+'depth']=round(depth,6)
  if(kind===K.ellipsoid&&depth>.002&&depth<=6000)result[key+'depth']=round(depth/2,6)
  return result
}
export function startTool(v:Values,r:Result,kind:number,blank=false){
  return placeNew(chooseTool(v,kind,blank),r,strokeInfo(v).plane)
}

export function workPlane(v:Values,r:Result,plane:number,direct=false){
  const stroke=strokeInfo(v)
  if(stroke.plane===plane)return v
  if(stroke.op===OUTLINE){
    const next:Values=viewStroke(v,plane)
    if(!next[layerKey(next.current)+'count']&&(stroke.kind===K.circle||direct))
      next[layerKey(next.current)+'kind']=stroke.kind===K.cylinder?K.circle:stroke.kind===K.box?K.rectangle:stroke.kind
    return next
  }
  // Reuse a pending stroke, including the one just left unfinished.
  for(let i=v.paths-1;i>=0;i--){
    const old=strokeInfo(v,i)
    if(old.plane===plane&&old.op===stroke.op&&old.kind===stroke.kind&&!old.closed&&old.count<limit(old.kind))return {...v,current:i}
  }
  if(!stroke.count)return placeNew(v,r,plane)
  if(stroke.op===THROUGH)return cutStroke(v,stroke.kind,plane)
  return placeNew(chooseTool(v,stroke.kind),r,plane)
}
