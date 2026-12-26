import {type Mesh,meshEdges} from './solid.ts'
import {type V,type P,sub3,dot3,clamp,seq,norm3,plus,scale3,add3} from './math.ts'
import {cameraFrame,type Camera} from './camera.ts'
import {createAccelerator} from './gpu.ts'

export {homeCamera,type Camera} from './camera.ts'
const accelerators=new WeakMap<HTMLCanvasElement,ReturnType<typeof createAccelerator>|null>()
const edges=new WeakMap<Mesh,ReturnType<typeof meshEdges>>()
type Buffers={pixels:ImageData,colors:Uint32Array,z:Float32Array,face:Int32Array}
const raster=new WeakMap<HTMLCanvasElement,Map<boolean,Buffers>>()
function resize(c:HTMLCanvasElement,w:number,h:number){
  if(c.width!==w)c.width=w
  if(c.height!==h)c.height=h
}
export function release(canvas:HTMLCanvasElement){
  if(accelerators.get(canvas))canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  accelerators.delete(canvas);raster.delete(canvas)
}
function tags(svg:SVGSVGElement,m:Mesh,cam:Camera,w:number,h:number,points:V[],numeric:boolean){
  const {project,limit,right,down}=cameraFrame(m,cam,w,h)
  const content:string[]=[]
  for(const [i,p] of points.entries()){
    if(p[1]>limit+1e-7)continue
    const [x,y]=project(p)
    content.push(`<circle cx="${x}" cy="${y}" r="3.5" fill="#fff" stroke="#131313"/><text x="${x+7}" y="${y-7}" font-size="14" fill="white" stroke="#111" stroke-width="2" paint-order="stroke">${numeric?i+1:String.fromCharCode(65+i)}</text>`)
  }
  const x=w-53,y=h-53
  for(let i=0;i<3;i++){
    const sign=i===0&&m.xLeft?-1:1
    const u=right[i]*sign,v=down[i]*sign
    if(Math.hypot(u,v)<.1)continue
    content.push(`<path d="M${x} ${y}l${u*25} ${v*25}" stroke="#999"/><text x="${x+u*36}" y="${y+v*36+4}" font-size="12" fill="white" text-anchor="middle">${'XYZ'[i]}</text>`)
  }
  svg.innerHTML=content.join('')
}

export function paint(canvas:HTMLCanvasElement,m:Mesh,cam:Camera,curves:V[][]=[],quick=false,vertices:V[]=[],overlay?:SVGSVGElement,numeric=false){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return false
  if(overlay)tags(overlay,m,cam,w,h,vertices,numeric)
  let draw=accelerators.get(canvas)
  try{
    if(draw===undefined){
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,stencil:true,powerPreference:'high-performance'})
      draw=gl?createAccelerator(gl):null
      accelerators.set(canvas,draw)
    }
    if(draw){
      const density=Math.min(Math.max(1,devicePixelRatio),Math.sqrt(3000000/(w*h)))
      const W=Math.ceil(w*density),H=Math.ceil(h*density)
      resize(canvas,W,H)
      draw(m,cam,curves,W,H,density)
      return true
    }
  }catch(err){
    console.warn('WebGL',String(err))
    const copy=canvas.cloneNode(false) as HTMLCanvasElement
    canvas.replaceWith(copy);release(canvas);canvas=copy;accelerators.set(canvas,null)
  }
  drawCPU(canvas,m,cam,curves,quick,w,h)
  return false
}

// Software rasterizer for drivers without WebGL 2. Reuse both resolutions.
function drawCPU(canvas:HTMLCanvasElement,m:Mesh,cam:Camera,curves:V[][],quick:boolean,w:number,h:number){
  const density=Math.min(quick?1:Math.max(1.25,devicePixelRatio),Math.sqrt((quick?220000:2400000)/(w*h)))
  const W=Math.ceil(w*density),H=Math.ceil(h*density)
  resize(canvas,W,H)
  const ctx=canvas.getContext('2d')!
  let store=raster.get(canvas)
  if(!store){store=new Map();raster.set(canvas,store)}
  let buffers=store.get(quick)
  if(!buffers||buffers.pixels.width!==W||buffers.pixels.height!==H){
    const pixels=ctx.createImageData(W,H)
    buffers={pixels,colors:new Uint32Array(pixels.data.buffer),z:new Float32Array(W*H),face:new Int32Array(W*H)}
    store.set(quick,buffers)
  }
  const {pixels,colors,z,face}=buffers
  colors.fill(0);z.fill(-Infinity);face.fill(-1)
  const {right,down,toward,radius,factor,project,limit}=cameraFrame(m,cam,W,H)
  const pos=m.v.map(project)
  const light=norm3(add3(scale3(toward,.56),add3(scale3(right,-.54),scale3(down,-.82))))
  const fill=(l:number)=>0xff000000|l*65793
  const detail=Math.ceil(density)
  // Clip against a plane parallel to XZ. Fill both banks so walls of bores stay visible.
  for(let f=0;f<m.t.length;f++){
    const [i,j,k]=m.t[f],n=m.normals[f],orient=dot3(n,toward)
    if(orient<=0&&cam.cut===100)continue
    const [x1,y1,z1]=pos[i],[x2,y2,z2]=pos[j],[x3,y3,z3]=pos[k]
    const x0=Math.max(0,Math.ceil(Math.min(x1,x2,x3))),xN=Math.min(W-1,Math.floor(Math.max(x1,x2,x3)))
    const y0=Math.max(0,Math.ceil(Math.min(y1,y2,y3))),yN=Math.min(H-1,Math.floor(Math.max(y1,y2,y3)))
    const dx2=x2-x1,dy2=y2-y1,dx3=x3-x1,dy3=y3-y1,den=dx2*dy3-dy2*dx3
    if(Math.abs(den)<1e-6)continue
    const du=dy3/den,dv=-dy2/den
    const l=Math.floor(42+148*Math.max(0,dot3(n,light))+28*Math.abs(orient))
    const color=fill(cam.wire?15:orient<0?30:l)
    const yi=m.v[i][1],yj=m.v[j][1]-yi,yk=m.v[k][1]-yi
    for(let y=y0;y<=yN;y++){
      let u=((x0-x1)*dy3-(y-y1)*dx3)/den,v=((y-y1)*dx2-(x0-x1)*dy2)/den
      for(let x=x0,idx=y*W+x0;x<=xN;x++,idx++,u+=du,v+=dv){
        if(u<-1e-6||v<-1e-6||u+v>1.000001)continue
        if(cam.cut<100&&yi+u*yj+v*yk>limit)continue
        const d=z1+u*(z2-z1)+v*(z3-z1)
        if(d<=z[idx])continue
        z[idx]=d;colors[idx]=color;face[idx]=f
      }
    }
  }
  // Screen discontinuities reveal silhouettes and feature edges, never triangulation seams.
  const edge=fill(246)
  for(let y=1;y<H-1;y++)for(let x=1,i=y*W+1;x<W-1;x++,i++){
    if(face[i]<0)continue
    for(const d of [-1,1,-W,W]){
      const f=face[i+d]
      if(f===face[i])continue
      if(f<0||z[i]-z[i+d]>14*density||dot3(m.normals[face[i]],m.normals[f])<.92){
        colors[i]=edge
        if(f<0||cam.wire)colors[i+d]=edge
        break
      }
    }
  }
  // Highlight computed curves, depth testing against the actual mesh.
  const segment=(a:V,b:V,behind:boolean,curve:boolean)=>{
    const A=project(a),B=project(b),d=sub3(B,A),steps=Math.ceil(Math.hypot(d[0],d[1]))||1
    const size=curve?Math.ceil(1.3*density):0
    for(let n=0;n<=steps;n++){
      const t=n/steps,x=Math.round(A[0]+d[0]*t),y=Math.round(A[1]+d[1]*t)
      if(x<0||y<0||x>=W||y>=H||(cam.cut<100&&a[1]+(b[1]-a[1])*t>limit))continue
      const occluded=z[x+y*W]>A[2]+d[2]*t+Math.max(2*density,radius*factor*.004)
      if(occluded&&(!behind||n%(10*detail)>4*detail))continue
      for(let u=-size;u<=size;u++)for(let v=-size;v<=size;v++){
        if(u*u+v*v>size*size)continue
        colors[x+u+(y+v)*W]=occluded?fill(97):curve&&u*u+v*v>(size-1)**2?fill(0):fill(255)
      }
    }
  }
  if(cam.wire&&!edges.has(m))edges.set(m,meshEdges(m,.14))
  if(cam.wire)for(const e of edges.get(m)!)if(e.crease)segment(m.v[e.i],m.v[e.j],true,false)
  for(const path of curves)for(let i=1;i<path.length;i++)segment(path[i-1],path[i],false,true)
  ctx.putImageData(pixels,0,0)
}

