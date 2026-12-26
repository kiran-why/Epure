import {type P,type V,type Box,seq,plus,minus,bounds,round,dist,clamp,times} from './math.ts'
import {front,plan,side,type Stroke} from './project.ts'
import {type Values,type Result} from './task.ts'
import {place,type Trio,guides} from './views.ts'
import {Plot,type Layers} from './plot.ts'
import {roundGuides} from './sketchAux.ts'
import {meetingGuides} from './sketchMeet.ts'
import {projectedNames} from './notation.ts'
import {K,planeKeys} from './sketchTools.ts'
import {strokeInfo} from './sketch.ts'
import {OUTLINE} from './traceViews.ts'

// Plane numbers in input tables are XY, XZ, YZ. Projected line arrays use
// front, plan and profile order. The same permutation works in both directions.
export const planeIndex=[1,0,2]
export const emptyShift:V=[0,0,0]
export function mongeViews([x,y,z]:V):Trio{
  return [place([-x,-z],front),place([-x,y],plan),place([y,-z],side)]
}
export function onGrid(plane:number,[a,b]:P,shift:V=emptyShift):P{
  const [u,v]=planeKeys[plane]
  return [(a+shift[u])*(plane===2?1:-1),(b+shift[v])*(plane===0?1:-1)]
}
export function fromGrid(plane:number,[x,y]:P,shift:V=emptyShift):P{
  const [u,v]=planeKeys[plane]
  return [x*(plane===2?1:-1)-shift[u],y*(plane===0?1:-1)-shift[v]]
}
export const quadrant=([x,y]:P)=>x<0?y<0?1:0:y<0?2:-1
// A model may straddle zero in local coordinates. Allocate one margin per
// spatial axis, shared by both views which use it. Both Y rays stay identical.
// The ruler and cursor undo these offsets and always read in input millimetres.
export function boardSpace(r:Result,v:Values){
  const min:V=[Infinity,Infinity,Infinity],max:V=[-Infinity,-Infinity,-Infinity]
  const take=(i:number,x:number)=>{
    min[i]=Math.min(min[i],x);max[i]=Math.max(max[i],x)
  }
  if(r.body.t.length||r.grid?.wires.length){
    for(const [x,y,z] of r.body.v){take(0,-x);take(1,y);take(2,z)}
  }
  for(let i=0;i<v.paths;i++){
    const t=strokeInfo(v,i),[a,b]=planeKeys[t.plane]
    if(!t.count||t.op!==OUTLINE&&r.body.t.length&&!r.grid?.pending?.some(w=>w.i===i))continue
    const profile=r.grid?.profiles.find(p=>p.t.i===i)
    for(const p of t.polygon){
      const [x,y]=profile?.map(p)??p
      take(a,x);take(b,y)
      if(profile&&i===v.current){take(a,p[0]);take(b,p[1])}
    }
  }
  if(r.grid?.component)for(let i=0;i<3;i++){
    take(i,r.grid.component.low[i]);take(i,r.grid.component.high[i])
  }
  const span=Math.max(1,...max.map((x,i)=>x-min[i]))
  const margin=clamp(span*.13,6,30)
  // Keep the zero of a hand-drawn view under the cursor. Separate the
  // planes at the fold only for an assembled body or signed input.
  const shift=min.map(x=>x< -1e-7||r.body.t.length&&x<=.00001?Math.ceil((margin-x)/5)*5:0) as V
  const [X,Y,Z]=max.map((x,i)=>Number.isFinite(x)?x+shift[i]:Math.max(25,span*.76))
  const room=Math.max(margin,span*.17)
  const box:Box=[-Math.max(room,X),-Math.max(room,Z),Math.max(room,Y),Math.max(room,Y)]
  return {shift,box,min,max}
}

const paths=(lines:Stroke[],hidden:boolean)=>lines.filter(s=>s.hidden===hidden)
  .map(s=>'M'+s.a.join(' ')+'L'+s.b.join(' ')).join('')
export type Dot={p:P,text:string,ids:number[],view:number}
export function gridScene(r:Result,v:Values,shift:V,layers:Layers,marking=false,preview=false){
  const views=mongeViews(shift),g=new Plot(),dots:Dot[]=[]
  const current=strokeInfo(v),marks=r.markers??[],grid=r.grid
  const profile=!marking&&grid?.profiles.find(p=>p.t.i===v.current)
  const fitting=profile&&current.pts.some(p=>dist(p,profile.map(p))>.0001)
  if(!fitting&&layers.guide!==false&&grid?.supports?.length)guides(g,views,grid.supports)
  if(grid?.meeting&&layers.aux!==false)meetingGuides(g,views,grid.meeting)
  if(grid?.shape)roundGuides(g,views,grid.shape,grid.rings?marks:[],true)
  const linework:string[]=[]
  for(const [pen,ink,weight] of [['guide','#606060',.91],['aux','#828282',.97],['axis','#949494',1]] as const){
    if(layers[pen]===false)continue
    const curves:string[]=[]
    for(const it of g.items)if(it.pen===pen){
      if(it.type==='line')curves.push('M'+it.pts.join('L')+(it.closed?'Z':''))
      if(it.type==='circle')curves.push('M'+(it.p[0]-it.r)+' '+it.p[1]+'a'+it.r+' '+it.r+' 0 1 0 '+it.r*2+' 0a'+it.r+' '+it.r+' 0 1 0 '+(-it.r*2)+' 0')
    }
    if(curves.length)linework.push(`<path data-grid-layer="${pen}" d="${curves.join('')}" vector-effect="non-scaling-stroke" stroke="${ink}" stroke-width="${weight}" ${pen==='axis'?'stroke-dasharray="10 4 2 4"':''}/>`)
  }
  for(const [i,view] of views.entries()){
    const lines=(preview?grid?.component?.behind?.[i]:undefined)??r.projections?.[i]??[],active=current.plane===planeIndex[i]
    const strokes:string[]=[]
    const ghost=active&&fitting
    if(lines.length){
      strokes.push(`<g transform="translate(${view.o.join(' ')})"${ghost?' opacity=".4" stroke-dasharray="5 5" data-fitted-view="true"':''}>`)
      if(layers.hidden!==false)strokes.push(`<path data-grid-layer="hidden" vector-effect="non-scaling-stroke" d="${paths(lines,true)}" stroke="#adadad" stroke-dasharray="6 4" stroke-width="1.25"/>`)
      strokes.push(`<path vector-effect="non-scaling-stroke" d="${paths(lines,false)}" stroke="${active?'#fff':'#dadada'}" stroke-width="1.85"/></g>`)
    }
    for(const wire of grid?.wires??[]){
      const pts=wire.map(view.pt)
      if(pts.length>1)strokes.push(`<polyline points="${pts.join(' ')}" stroke="#ccc" stroke-width="1.7" vector-effect="non-scaling-stroke"/>`)
      if(pts.length&&pts.every(p=>dist(p,pts[0])<.001))strokes.push(`<circle cx="${pts[0][0]}" cy="${pts[0][1]}" r=".15" stroke="white" vector-effect="non-scaling-stroke" stroke-width="3"/>`)
    }
    // A silhouette is a two-dimensional constraint until there is material.
    // Do not invent views of an infinitely thin plate on the other two planes.
    for(let j=0;j<v.paths;j++){
      const t=strokeInfo(v,j)
      const unfinished=t.inProgress&&t.op!==OUTLINE&&j!==v.current
      if((!unfinished&&(lines.length||t.op!==OUTLINE))||t.plane!==planeIndex[i]||!t.count)continue
      const outline=t.polygon.map(p=>onGrid(t.plane,p,shift))
      if(outline.length===1)strokes.push(`<circle cx="${outline[0][0]}" cy="${outline[0][1]}" r=".15" stroke="white" vector-effect="non-scaling-stroke" stroke-width="3"/>`)
      else strokes.push(`<${t.closed?'polygon':'polyline'} points="${outline.join(' ')}" stroke="#ddd" stroke-width="1.7" vector-effect="non-scaling-stroke"/>`)
    }
    for(const wait of grid?.pending??[]){
      const t=strokeInfo(v,wait.i)
      if(t.i===current.i||t.plane!==planeIndex[i])continue
      const outline=t.polygon.map(p=>onGrid(t.plane,p,shift))
      if(outline.length===1)strokes.push(`<circle cx="${outline[0][0]}" cy="${outline[0][1]}" r=".2" stroke="#999" vector-effect="non-scaling-stroke" stroke-width="3"/>`)
      else strokes.push(`<${t.closed?'polygon':'polyline'} data-pending="${wait.i}" points="${outline.join(' ')}" stroke="#aaa" stroke-dasharray="4 5" stroke-width="1.7" vector-effect="non-scaling-stroke"/>`)
    }
    if(!ghost&&layers.mark!==false)for(const [p,text] of projectedNames(marks,view,i,grid?.indexed)){
      const ids=marks.flatMap((m,index)=>dist(p,view.pt(m.p))<.00009?[index]:[])
      dots.push({p,text,ids,view:i})
    }
    linework.push(`<g data-projection="${i}">${strokes.join('')}</g>`)
  }
  return {lines:linework.join(''),dots}
}

// Work in pixels so type, point disks and leader lines stay legible on zoom.
// Occupied rectangles include editing handles as well as all other stations.
export function pointInk(dots:Dot[],scale:number,origin:P,w:number,h:number,handles:P[],selected:number){
  const positions=dots.map(d=>plus(origin,times(d.p,scale)))
  const used:Box[]=[...positions,...handles].map(([x,y])=>[x-5,y-5,x+5,y+5])
  const inside=([x,y]:P)=>x>=3&&x<=w-3&&y>=5&&y<=h-5
  const markup:string[]=[]
  const spaces=[13,21,31,43,58,76]
  const order=seq(dots.length,i=>i).sort((a,b)=>Number(dots[b].ids.includes(selected))-Number(dots[a].ids.includes(selected)))
  for(const i of order){
    const {ids,view,text}=dots[i],p=positions[i],[x,y]=p
    if(!inside(p))continue
    const strong=ids.includes(selected),half=text.length*3.5+2
    let at:P|undefined
    for(const r of spaces){
      for(const [a,b] of [[1,-1],[-1,-1],[1,1],[-1,1],[0,-1],[0,1],[1,0],[-1,0]]){
        const cx=x+a*((b?.72:1)*r+half-3),cy=y+b*r*(a?.84:1)
        if(cx<half+5||cy<12||cx>w-half-5||cy>h-11)continue
        if(used.some(([l,t,u,d])=>l<cx+half&&u>cx-half&&t<cy+8&&d>cy-8))continue
        at=[cx,cy]
        used.push([cx-half,cy-8,cx+half,cy+8])
        break
      }
      if(at)break
    }
    const extra=strong?`<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="#fff" stroke-width="1.5"/>`:''
    const ink=strong?'#fff':'#e2e2e2'
    const leader=at&&dist(p,at)>24+half?`<line x1="${x}" y1="${y}" x2="${at[0]}" y2="${at[1]}" stroke="#888" stroke-width=".9"/>`:''
    const label=at?`<text x="${at[0]}" y="${at[1]+4}" text-anchor="middle" font-size="12" fill="${ink}" stroke="#080808" stroke-width="3" paint-order="stroke">${text}</text>`:''
    markup.push(`<g data-marker-view="${view}" data-marker="${ids.join(' ')}">${leader}${extra}<circle cx="${x}" cy="${y}" r="3.25" fill="${ink}" stroke="#080808" stroke-width="1.25"/>${label}</g>`)
  }
  return markup.join('')
}
