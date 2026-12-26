import {type P,type V,dist,dot3,dot,minus,sub3,mix3,norm3,round} from './math.ts'
import {type Mesh,meshEdges} from './solid.ts'
import {type NamedPoint,numberedPoints} from './notation.ts'
import {type StrokeInfo} from './sketch.ts'
import {K,planeKeys,radial,polygonal} from './sketchTools.ts'
import {refineRim} from './sketchAux.ts'
import type {RoundShape} from './traceViews.ts'
import {edgeStations,spreadStations} from './rimStations.ts'
import {featurePoints} from './views.ts'

export type Opening={stroke:StrokeInfo,owner:number}
const planeView=[1,0,2]
const key=(v:number[])=>v.map(x=>round(x,4)).join()
const separation=(a:V,b:V)=>Math.hypot(...sub3(a,b))

// Intersect the finished boundary with a line of sight. Only use edges
// separating a cut wall from another surface. This also works for tubes,
// where a single line can meet four rims, and for overlapping cuts.
function rimPoints(body:Mesh,{stroke:t,owner}:Opening,detail:number,edges:ReturnType<typeof meshEdges>,shape?:RoundShape){
  const [u,v,h]=planeKeys[t.plane]
  const local=(p:V):P=>[u===0?-p[u]:p[u],p[v]]
  const rim:[V,V][]=[],adj=new Map<number,number[]>()
  const connect=(i:number,j:number)=>adj.set(i,[...(adj.get(i)||[]),j])
  for(const {i,j,a,b} of edges){
    const first=body.owners?.[a]===owner,second=body.owners?.[b]===owner
    // A blind recess ends in a floor cut by the same tool. Keep its edge
    // where a cap meets a wall, without keeping triangulation diagonals.
    if(first===second){
      const cap=(k:number)=>Math.abs(body.normals[k][h])>.999999
      if(!first||!t.cutMode||cap(a)===cap(b))continue
    }
    rim.push([body.v[i],body.v[j]])
    connect(i,j);connect(j,i)
  }
  const roots=new Map<string,P>()
  const add=(p:P)=>roots.set(key(p),p)
  const roundRim=radial(t.kind)&&!polygonal(t.kind)
  const poly=t.polygon
  if(roundRim){
    const n=detail===1?4:detail===2?16:8
    for(let i=0;i<n;i++)add(poly[Math.round(poly.length*i/n)])
    if(t.kind===K.ellipse)for(const d of [1,-1])for(const j of [0,1]){
      add(poly.reduce((a,b)=>d*a[j]>d*b[j]?a:b))
    }
  }else for(const p of poly)add(p)
  // A face crease may cross the middle of a straight edge. Preserve that
  // point, plus depth extrema on curved surfaces, independently of sampling.
  const extra:P[]=[]
  for(const [i,neighbors] of adj){
    const p=body.v[i],q=local(p)
    if(neighbors.length!==2){add(q);continue}
    const [a,b]=neighbors.map(j=>sub3(body.v[j],p))
    if(dot3(norm3(a),norm3(b))>-.94)add(q)
    else if(a[h]*b[h]>1e-9)extra.push(q)
  }
  const pick=(p:P,gap:number)=>{
    if([...roots.values()].every(q=>dist(p,q)>gap))add(p)
  }
  for(const p of extra)pick(p,detail===2?1.6:3)
  const depths=(p:P)=>{
    const hits:V[]=[]
    for(const [a,b] of rim){
      const start=local(a),dir=minus(local(b),start),w=dot(dir,dir)
      const f=w<1e-14?0:Math.max(0,Math.min(1,dot(minus(p,start),dir)/w))
      const q=mix3(a,b,f)
      if(dist(local(q),p)<.00003&&!hits.some(y=>separation(y,q)<.0001))hits.push(q)
      if(w<1e-14&&dist(local(b),p)<.00003&&!hits.some(y=>separation(y,b)<.0001))hits.push(b)
    }
    hits.sort((a,b)=>a[h]-b[h])
    return hits
  }
  // Transfer the same compass stations as in a dimensioned sphere exercise.
  // The order is independent of the first click and the tracing direction.
  if(!roundRim&&poly.length===3&&detail!==1&&shape?.sphere&&!t.cutMode){
    const dir=u===0?-1:1,[x,y]=[shape.base[u],shape.base[v]]
    const relative=poly.map(([a,b]):P=>[dir*(a-x),b-y])
    if(relative.every(p=>Math.hypot(...p)<=shape.r+1e-7)){
      const sorted=[...relative].sort((a,b)=>b[1]-a[1]||a[0]-b[0])
      const flat=Math.abs(sorted[0][1]-sorted[1][1])<1e-5&&sorted[2][0]>sorted[0][0]+1e-5&&sorted[2][0]<sorted[1][0]-1e-5
      const tri=flat?sorted:relative
      const count=detail===2?6:flat?5:3
      const stations=edgeStations(tri,count,flat)
      spreadStations(stations,tri,([a,b])=>[a,Math.sqrt(Math.max(0,shape.r**2-a*a-b*b)),b],detail===2?shape.r*.08:flat?shape.r*1.9/15:Math.min(4.3,shape.r*.15))
      const sets=stations.map(({pos:[a,b]})=>{
        const q:P=[x+dir*a,y+b]
        // A tangent to the exact circle misses an inscribed polygon by its
        // sagitta. Confirm a wall nearby, then use the circle's unique root.
        if(Math.abs(Math.hypot(a,b)-shape.r)<1e-7){
          const tangent=t.onSheet(q,shape.base[h]-t.level)
          if(rim.some(edge=>edge.some(p=>separation(tangent,p)<shape.r*.01)))return [tangent]
        }
        return depths(q)
      })
      if(sets.every((ps,i)=>ps.length===2||ps.length===1&&Math.abs(Math.hypot(...stations[i].pos)-shape.r)<1e-7))return sets.flat()
    }
  }
  if(!roundRim&&detail!==1){
    for(const [i,p] of poly.entries()){
      const q=poly[(i+1)%poly.length]
      if(dist(p,q)<9)continue
      const left=depths(p),right=depths(q)
      const n=detail===2?4:2
      for(let j=1;j<n;j++){
        const a=j/n,k:P=[p[0]+(q[0]-p[0])*a,p[1]+(q[1]-p[1])*a]
        const hits=depths(k)
        // Do not clutter a straight edge on a single flat face with equally
        // spaced dots. Insert intermediate points only on a curved segment.
        if(hits.some((c,l)=>!left[l]||!right[l]||Math.abs(c[h]-mix3(left[l],right[l],a)[h])>.15))pick(k,detail===2?3:5)
      }
    }
  }
  // Walk around the input outline, never in triangle storage order.
  const order=(p:P)=>{
    let index=0,score=Infinity
    for(const [i,a] of poly.entries()){
      const d=minus(poly[(i+1)%poly.length],a)
      const f=Math.max(0,Math.min(1,dot(minus(p,a),d)/(dot(d,d)||1)))
      const delta=dist(p,[a[0]+d[0]*f,a[1]+d[1]*f])
      if(delta<score){score=delta;index=(i+f)%poly.length}
    }
    return index
  }
  const groups=[...roots.values()].map(p=>({p,i:order(p)})).sort((a,b)=>a.i-b.i).map(({p})=>depths(p))
  // When the two notches open out of a face, their ends already identify
  // the web. Closed pockets also need the four stations at the floors.
  if(t.cutMode===3&&detail!==2&&groups.some(row=>row.length===2))
    return groups.flatMap(row=>row.length<=2?row:[row[0],row.at(-1)!])
  return groups.flat()
}

export function sketchPoints(body:Mesh,openings:Opening[],detail:number,plane:number,vertices:number,anchors?:V[],shape?:RoundShape){
  const points:NamedPoint[]=[]
  if(detail===3||!body.t.length)return points
  const used=new Set<string>()
  const record=(pts:V[],view:number)=>{
    const fresh=pts.filter(p=>{
      if(used.has(key(p)))return false
      used.add(key(p));return true
    })
    const start=points.reduce((n,p)=>Math.max(n,parseInt(p.name)+1),1)
    points.push(...numberedPoints(fresh,view,start))
  }
  if(openings.length){
    const edges=meshEdges(body,.13)
    for(const o of openings){
      const depth=planeKeys[o.stroke.plane][2]
      const pts=rimPoints(body,o,detail,edges,shape).map(p=>refineRim(p,depth,shape))
      record(pts,planeView[o.stroke.plane])
    }
    if(points.length)return points
  }
  // Ignore the temporary wire and input grips appended to the solid mesh.
  const limit=detail===1?8:detail===2?32:16
  const mesh=vertices===body.v.length?body:{...body,v:body.v.slice(0,vertices)}
  const features=anchors?.length&&detail===0?anchors:featurePoints(mesh,limit)
  const visible:V[]=[]
  for(const p of features)if(visible.every(q=>separation(q,p)>.001))visible.push(p)
  const [a,b]=planeKeys[plane]
  const order=(p:V,q:V)=>(p[a]-q[a])*(a===0?1:-1)||q[b]-p[b]
  record(visible.sort(order),planeView[plane])
  return points
}
