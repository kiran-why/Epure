import {type P,type V,bounds,seq,TAU,round} from './math.ts'
import {type StrokeInfo} from './sketch.ts'
import {K,planeKeys,radial} from './sketchTools.ts'
import {isMask} from './traceViews.ts'
import {onGrid} from './epureGrid.ts'

// Before the second click, project the new component alone. In either
// adjacent view, one coordinate belongs to the base and the other is the
// extrusion axis. No meshing or Boolean operation is needed on pointermove.
export function previewViews(t:StrokeInfo,shift:V){
  const previews:{plane:number,points:P[]}[]=[]
  const {plane,kind,level,depth,radius:r,minor}=t
  if(!t.volume||isMask(t)||kind===K.revolve||radial(kind)&&r<.001)return previews
  const box=bounds(t.polygon)
  if(box[2]-box[0]<.001||box[3]-box[1]<.001)return previews
  const [u,,normal]=planeKeys[plane]
  for(const target of [0,1,2]){
    if(target===plane)continue
    const [a,b]=planeKeys[target],j=a===u||b===u?0:1
    const center=t.pts[0][j]
    const point=(x:number,d:number)=>onGrid(target,a===normal?[level+d,x]:[x,level+d],shift)
    const left=box[j],right=box[j+2]
    let points:P[]
    if(kind===K.sphere||kind===K.ellipsoid||kind===K.hemisphere){
      const half=kind===K.hemisphere
      const h=kind===K.ellipsoid?Math.abs(depth):r
      const width=kind===K.ellipsoid?(right-left)/2:r
      points=seq(half?33:64,i=>{
        const angle=TAU*i/64
        return point(center+width*Math.cos(angle),(t.reverse?-h:h)*Math.sin(angle))
      })
    }else if(kind===K.torus){
      if(r<=minor)return previews
      points=seq(2,j=>seq(25,i=>{
        const angle=(i/24+j-.5)*Math.PI
        return point(center+(j?-r:r)+minor*Math.cos(angle),minor*Math.sin(angle))
      })).flat()
    }else{
      if(Math.abs(depth)<.001)return previews
      const tip=center+t.lean[j]
      points=[point(left,0),point(right,0)]
      if(kind===K.cone||kind===K.pyramid)points.push(point(tip,depth))
      else if(kind===K.frustum)points.push(point(tip+t.top,depth),point(tip-t.top,depth))
      else points.push(point(right+t.lean[j],depth),point(left+t.lean[j],depth))
    }
    previews.push({plane:target,points})
  }
  return previews
}

export function previewInk(t:StrokeInfo,shift:V,origin:P,px:number){
  return previewViews(t,shift).map(({plane,points})=>{
    const path=points.map(([x,y])=>round(origin[0]+x*px,2)+','+round(origin[1]+y*px,2)).join(' ')
    return `<polygon data-draft-plane="${plane}" points="${path}" stroke="#eee" fill="#ffffff0c" stroke-width="1.5" stroke-dasharray="6 4" stroke-linejoin="round"/>`
  }).join('')
}
