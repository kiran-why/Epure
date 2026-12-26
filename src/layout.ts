import {type Item,type Label,type Pen,type Circle,extent} from './plot.ts'
import {type P,type Box,bounds,dist,clamp,plus,edges,minus,times} from './math.ts'
import {textWidth,cap} from './lettering.ts'

// The position of a point name is decided after all views and dimensions are known.
// Coordinates here are physical mm so margins work independently of drawing scale.
type Obstacle={box:Box,weight:number,touches:(rect:Box)=>boolean}
const overlaps=([x,y,X,Y]:Box,[a,b,A,B]:Box)=>X>=a&&Y>=b&&x<=A&&y<=B
function touches(a:P,b:P,[x,y,X,Y]:Box){
  let lo=0,hi=1
  for(let j=0;j<2;j++){
    const d=b[j]-a[j],min=(j?y:x)-a[j],max=(j?Y:X)-a[j]
    if(Math.abs(d)<1e-8){
      if(min>0||max<0)return false
    }else{
      lo=Math.max(lo,(d>0?min:max)/d)
      hi=Math.min(hi,(d>0?max:min)/d)
    }
  }
  return lo<=hi
}
function obstacle(it:Item):Obstacle{
  const box=bounds(extent(it))
  const weights:Partial<Record<Pen,number>>={axis:4,guide:1.25,aux:2,hatch:1,dim:48}
  const weight=it.type==='label'?300:it.type==='circle'&&it.fill?150:weights[it.pen]??70
  if(it.type==='line'){
    const segments=edges(it.pts)
    if(!it.closed)segments.pop()
    return {box,weight,touches:r=>segments.some(([a,b])=>touches(a,b,r))}
  }
  if(it.type==='circle'){
    const [u,v]=it.p,r=it.r
    return {box,weight,touches:([x,y,X,Y])=>{
      const lo=dist([clamp(u,x,X),clamp(v,y,Y)],it.p)
      const hi=Math.hypot(Math.max(Math.abs(u-x),Math.abs(u-X)),Math.max(Math.abs(v-y),Math.abs(v-Y)))
      return lo<=r&&(it.fill||r<=hi)
    }}
  }
  if(it.angle%90!==0){
    const polygon=extent(it)
    // Overlap on the two page axes has already been checked. The normals
    // of the two text edges complete the separating-axis test.
    return {box,weight,touches:([x,y,X,Y])=>{
      for(const i of [1,3]){
        const [u,v]=minus(polygon[i],polygon[0])
        const base=polygon[0][0]*u+polygon[0][1]*v
        const min=Math.min(x*u,X*u)+Math.min(y*v,Y*v)-base
        const max=Math.max(x*u,X*u)+Math.max(y*v,Y*v)-base
        if(max<0||min>u*u+v*v)return false
      }
      return true
    }}
  }
  return {box,weight,touches:()=>true}
}
export function labelRect(it:Label,pad=0):Box{
  const [x,y,X,Y]=bounds(extent(it as Item))
  return [x-pad,y-pad,X+pad,Y+pad]
}
export function collisions(label:Label,items:Item[],margin=.18){
  const tilted=label.angle%90!==0,theta=label.angle*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta)
  const local=(p:P):P=>{
    const [x,y]=minus(p,label.p)
    return [c*x+s*y,-s*x+c*y]
  }
  const box=labelRect(tilted?{...label,angle:0,p:[0,0]}:label,margin)
  return items.filter(it=>{
    if(label===it)return false
    const obj=obstacle(!tilted?it:it.type==='line'?{...it,pts:it.pts.map(local)}:
      it.type==='circle'?{...it,p:local(it.p)}:{...it,p:local(it.p),angle:it.angle-label.angle})
    return overlaps(obj.box,box)&&obj.touches(box)
  })
}
// All offsets below are measured on paper, not in model units. Never nudge
// the actual coordinates of a point to make two printed marks look separate.
export function arrange(items:Item[]){
  const movable=items.filter((it):it is Item&Label=>it.type==='label'&&!!it.origin)
  if(!movable.length)return
  const dots=items.filter((it):it is Item&Circle=>it.type==='circle'&&it.pen==='mark'&&it.fill)
  const nearest=(p:P)=>dots.reduce((n,dot)=>{
    const d=dist(dot.p,p)
    return d>.0001?Math.min(n,d):n
  },Infinity)
  for(const dot of dots)dot.r=Math.min(dot.r,Math.max(.17,nearest(dot.p)*.31))
  const fixed=items.filter(it=>!(it.type==='label'&&it.origin)).map(obstacle)
  const leaders:Item[]=[]
  const dirs:P[]=[[1,-1],[-1,-1],[1,1],[-1,1],[1,0],[-1,0],[0,1],[0,-1],[.5,1],[-.5,1],[.5,-1],[-.5,-1],[1,.5],[-1,.5],[1,-.5],[-1,-.5]]
  // Resolve tight groups first. This leaves directions open for each member
  // of a cluster and prevents a neighbouring name from covering its leader.
  const tasks=movable.map(it=>({it,near:nearest(it.origin!)})).sort((a,b)=>Math.min(a.near,6)-Math.min(b.near,6))
  for(const {it,near} of tasks){
    const origin=it.origin!,[u,v]=origin,w=textWidth(it.text,it.size)*.5,h=it.size*cap*.575
    const region:Box=[u-2*w-32,v-34,u+2*w+32,v+34]
    const close=fixed.filter(o=>overlaps(region,o.box))
    const preferred=labelRect(it,1.04)
    if(near>=4&&dist(it.p,origin)>.5&&!close.some(o=>o.weight>4&&overlaps(preferred,o.box)&&o.touches(preferred))){
      fixed.push(obstacle(it));continue
    }
    let best=Infinity,leader:Item|undefined
    const crowded=near<3.8
    for(const r of [0,1.7,3.6,6.4,10,15,21,28]){
      for(const [i,[a,b]] of dirs.entries()){
        const center:P=[u+a*(w+2.3+r),v+b*(h+2.2+r)]
        const rect:Box=[center[0]-w-1.18,center[1]-h-1.05,center[0]+w+1.18,center[1]+h+1.05]
        const inner:Box=[rect[0]+.92,rect[1]+.8,rect[2]-.92,rect[3]-.8]
        let cost=r*1.7+i*.04
        if(cost>=best)continue
        for(const o of close)if(overlaps(rect,o.box)&&o.touches(rect)){
          cost+=o.weight<=4?o.weight:overlaps(inner,o.box)&&o.touches(inner)?1000+o.weight:o.weight*.065
          if(cost>=best)break
        }
        if(cost>=best)continue
        let line:Item|undefined
        const end:P=[clamp(u,center[0]-w-.54,center[0]+w+.54),clamp(v,center[1]-h-.54,center[1]+h+.54)]
        const len=dist(origin,end)
        if((crowded||len>5.2)&&len>1.25){
          const start=plus(origin,times(minus(end,origin),Math.min(.66,near*.34)/len))
          for(const o of close)if(o.weight>=150&&!overlaps(o.box,[u,v,u,v])&&touches(start,end,[o.box[0]-.25,o.box[1]-.25,o.box[2]+.25,o.box[3]+.25]))cost+=o.weight*.16
          line={type:'line',pts:[start,end],closed:false,fill:false,step:it.step,layer:it.layer,pen:'thin'}
        }
        if(cost<best){best=cost;it.p=center;it.anchor='middle';leader=line}
      }
      if(best<4)break
    }
    if(leader){leaders.push(leader);fixed.push(obstacle(leader))}
    fixed.push(obstacle(it))
  }
  for(const line of leaders){
    if(line.type!=='line')continue
    if(!items.some(i=>i.type==='label'&&touches(line.pts[0],line.pts[1],labelRect(i,.19))))items.push(line)
  }
}
