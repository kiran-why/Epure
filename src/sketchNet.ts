import {dot3,deg} from './math.ts'
import type {Values} from './task.ts'
import type {RoundShape} from './traceViews.ts'
import type {StrokeInfo} from './sketch.ts'
import {sliceFrame} from './sketchSection.ts'
import {planeKeys} from './sketchTools.ts'

// Rotate a straight circular blank to a local upright view with the original
// cut facing the observer. Heights are measured from the retained base.
export function sketchNet(shape:RoundShape|undefined,cut:StrokeInfo,v:Values):Values|undefined{
  if(!shape||shape.inner||shape.sphere)return
  const {axis,base,top,r,end}=shape
  if(base.some((x,i)=>i!==axis&&Math.abs(x-top[i])>1e-6))return
  const cone=end<1e-6
  if(!cone&&Math.abs(end-r)>1e-6)return
  const keys=planeKeys[cut.plane]
  if(keys[2]===axis)return
  const k=keys[0]===axis?keys[1]:keys[0]
  const {n,offset}=sliceFrame(cut)
  const height=top[axis]-base[axis],h=Math.abs(height),vertical=n[axis]*Math.sign(height)
  if(Math.abs(vertical)<1e-7)return
  // The cone's opposite half has no circular base. For a cylinder it has
  // the other base, so reverse the height direction and measure from it.
  const reverse=cut.keep!==0&&(cut.keep===1)===(vertical>0)
  if(reverse&&cone)return
  const at=(offset-dot3(n,base))/vertical
  const z=reverse?h-at:at
  const slope=-n[k]/vertical*(k===0?-1:1)*(reverse?-1:1)
  if(z<=r*Math.abs(slope)+1e-7||h-z<=(cone?0:r*Math.abs(slope))+1e-7)return
  return {type:cone?0:1,given:1,r,h,z,a:deg(Math.atan(slope)),n:v.netN,method:v.netMethod}
}
