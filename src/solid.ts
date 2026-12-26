import Module, { type Manifold, type ManifoldToplevel, type CrossSection } from 'manifold-3d'
import {type V,type P,seq,dot3,norm3,cross3,sub3,check} from './math.ts'

export type Mesh = { v:V[], t:V[], normals:V[], volume:number, area:number, owners?:number[], smooth?:Uint32Array, xLeft?:boolean }
export type Solid=Manifold
let kernel:ManifoldToplevel
export async function initKernel(wasm?:Uint8Array){
  if(!kernel){
    kernel=await Module(wasm?{wasmBinary:wasm} as unknown as Parameters<typeof Module>[0]:undefined)
    kernel.setup()
  }
}
export function mesh(v:V[],t:V[],volume=0,area=0):Mesh{
  const normals=t.map(([i,j,k])=>norm3(cross3(sub3(v[j],v[i]),sub3(v[k],v[i]))))
  return {v,t,normals,volume,area}
}

// Each solve owns and frees its WASM objects. Only plain arrays leave this scope.
export class Shop {
  pool=new Set<Manifold|CrossSection>()
  keep<T extends Manifold|CrossSection>(s:T):T{this.pool.add(s);return s}
  free(){for(const obj of this.pool)obj.delete();this.pool.clear()}
  tag(a:Solid){return this.keep(a.asOriginal())}
  lathe(profile:P[],steps=96){return this.keep(this.keep(kernel.CrossSection.evenOdd([profile])).revolve(steps))}
  hull(points:V[]){return this.keep(kernel.Manifold.hull(points))}
  cube(size:V,at:V=[0,0,0]){return this.move(this.keep(kernel.Manifold.cube(size)),at)}
  cylinder(r:number,h:number,p:V=[0,0,0],top=r,n=128){
    return this.move(this.keep(kernel.Manifold.cylinder(h,r,top,n)),p)
  }
  sphere(r:number,p:V=[0,0,0],n=128){return this.move(this.keep(kernel.Manifold.sphere(r,n)),p)}
  prism(base:P[],h:number,z=0,topScale=1){
    return this.move(this.keep(this.keep(kernel.CrossSection.evenOdd([base])).extrude(h,0,0,topScale)),[0,0,z])
  }
  // In model coordinates depth grows towards the observer and height upwards.
  tunnel(front:P[],y0:number,y1:number){
    return this.move(this.rot(this.prism(front,y1-y0),[90,0,0]),[0,y1,0])
  }
  warp(a:Solid,f:(p:V)=>void){return this.keep(a.warp(f))}
  move(a:Solid,p:V){return this.keep(a.translate(p))}
  rot(a:Solid,v:V){return this.keep(a.rotate(v))}
  trim(a:Solid,n:V,d:number){return this.keep(a.trimByPlane(n,d))}
  union(...parts:Solid[]){return this.keep(kernel.Manifold.union(parts))}
  cut(a:Solid,...tools:Solid[]){return this.keep(kernel.Manifold.difference([a,...tools]))}
  intersect(...parts:Solid[]){return this.keep(kernel.Manifold.intersection(parts))}
  // Section on the XZ, YZ or XY plane. The X rotation maps [x,y,z] to [x,z,-y].
  section(s:Solid,index:0|1|2,at:number):P[][]{
    const aligned=index===1?this.rot(s,[-90,0,0]):index===0?this.rot(this.rot(s,[0,-90,0]),[0,0,-90]):s
    return this.keep(this.keep(aligned.slice(index===1?-at:at)).simplify(.00001)).toPolygons()
  }
  read(a:Solid,roundSurfaces?:Map<number,number>):Mesh{
    check(a.status()==='NoError'&&!a.isEmpty(),'Тело не удалось построить. Проверьте размеры и вырезы.')
    const m=a.getMesh64()
    const v=seq(m.vertProperties.length/m.numProp,(i):V=>{
      const k=i*m.numProp,p=m.vertProperties
      return [p[k],p[k+1],p[k+2]]
    })
    const t=seq(m.triVerts.length/3,(i):V=>[m.triVerts[i*3],m.triVerts[i*3+1],m.triVerts[i*3+2]])
    const result=mesh(v,t,a.volume(),a.surfaceArea())
    if(m.runOriginalID.length>1){
      const owners=new Array<number>(t.length)
      for(let i=0;i<m.runOriginalID.length;i++)owners.fill(m.runOriginalID[i],m.runIndex[i]/3,m.runIndex[i+1]/3)
      result.owners=owners
    }
    if(roundSurfaces?.size){
      // A highly eccentric ellipse can turn sharply between adjacent samples.
      // Keep the surface identity through cuts so only its rim, the silhouette
      // and the intersections with other originals become drawing edges.
      const smooth=new Uint32Array(t.length)
      for(let i=0;i<m.runOriginalID.length;i++){
        const capAxis=roundSurfaces.get(m.runOriginalID[i])
        if(capAxis===undefined)continue
        for(let j=m.runIndex[i]/3;j<m.runIndex[i+1]/3;j++){
          if(capAxis<0||Math.abs(result.normals[j][capAxis])<1-1e-10)smooth[j]=i+1
        }
      }
      result.smooth=smooth
    }
    return result
  }
}
export type Edge={i:number,j:number,a:number,b:number,crease:boolean}
export function meshEdges(m:Mesh,angle=0.16){
  const map=new Map<number,Edge>(),n=m.v.length
  const threshold=Math.cos(angle)
  m.t.forEach((face,a)=>{
    for(let k=0;k<3;k++){
      const i=face[k],j=face[(k+1)%3],id=Math.min(i,j)*n+Math.max(i,j)
      const old=map.get(id)
      if(old){
        old.b=a
        const left=m.smooth?.[old.a],right=m.smooth?.[a]
        const cutoff=left!==right ? .9999999 : threshold
        old.crease=!(left&&left===right)&&dot3(m.normals[old.a],m.normals[a])<cutoff
      } else map.set(id,{i,j,a,b:-1,crease:true})
    }
  })
  return [...map.values()]
}

