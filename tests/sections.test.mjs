import test from 'node:test'
import assert from 'node:assert/strict'
import {K,writePoints,chooseTool,strokeInfo,withRadius,sketchTask as task} from '../src/sketch.ts'
import {defaults,updateSchema,solve,sheet,defaultsPage} from '../src/task.ts'
import {parseProject,createProject} from '../src/store.ts'
import {initKernel,Shop} from '../src/solid.ts'
import {makePart} from '../src/sketchTools.ts'
import {sliceFrame,sectionOf} from '../src/sketchSection.ts'
import {meshBox} from '../src/views.ts'
import {dot3} from '../src/math.ts'
import {collisions} from '../src/layout.ts'

await initKernel()
const clean=v=>updateSchema(task,v)
const near=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,a+' versus '+b)
const solid=kind=>clean({...chooseTool(defaults(task),kind),s0_level:kind===K.sphere||kind===K.torus?0:-20,s0_depth:40})
const box=writePoints(solid(K.box),[[-30,-15],[30,15]])
const round=kind=>withRadius(solid(kind),20)
const trace=(v,plane,pts,keep=0)=>writePoints(clean({...chooseTool(v,K.section),s1_plane:plane,s1_keep:keep}),pts)
const span=[[30,-10],[-30,10]]
function section(v){
  const s=new Shop()
  try{
    const primitive=strokeInfo(v,0),line=strokeInfo(v,1)
    return sectionOf(s,makePart(s,primitive),line,0,primitive)
  }finally{s.free()}
}

test('The cutting plane is perpendicular to the selected view and the removed figure preserves true lengths',()=>{
  for(const plane of [0,1,2]){
    const v=trace(box,plane,span),t=strokeInfo(v),frame=sliceFrame(t)
    near(dot3(frame.u,frame.v),0)
    near(dot3(frame.u,frame.n),0)
    near(dot3(frame.v,frame.n),0)
    near(Math.hypot(...frame.n),1)
    for(const p of t.pts)for(const h of [-40,40])near(dot3(frame.n,t.place(p,h)),frame.offset)
    const sec=section(v)
    const a=[60,60,30][plane]*Math.hypot(1,1/3),b=[40,30,60][plane]
    near(sec.area,a*b)
    near(sec.length,2*(a+b))
    assert.equal(sec.flat.length,1)
    for(const [x,y,z] of sec.rims.flat())near(dot3(frame.n,[-x,y,z]),frame.offset)
    assert.deepEqual(parseProject(JSON.stringify({...createProject(task),values:v})).values,v)
  }
})
test('Left and right half spaces follow the direction of the line in a mirrored drawing',()=>{
  for(const plane of [0,1,2]){
    const points=plane===2?[[-10,0],[10,0]]:[[10,0],[-10,0]]
    const a=solve(task,trace(box,plane,points,1)).body
    const b=solve(task,trace(box,plane,points,2)).body
    near(a.volume,36000);near(b.volume,36000)
    near(meshBox(a)[plane===0?3:4],0)
    near(meshBox(b)[plane===0?2:5],0)
    near(solve(task,trace(box,plane,points)).body.volume,72000)
  }
})
test('True circular cuts retain exact dimensions even between 3D mesh samples',()=>{
  for(const plane of [0,1,2]){
    const center=section(trace(round(K.sphere),plane,span))
    near(center.area,400*Math.PI);near(center.length,40*Math.PI)
    const off=section(trace(round(K.sphere),plane,[[12,12],[-12,12]]))
    near(off.area,256*Math.PI);near(off.length,32*Math.PI)
  }
  const tube=round(K.tube),r=20-tube.s0_minor
  const ellipse=section(trace(tube,1,span))
  near(ellipse.area,Math.PI*(400-r*r)*Math.hypot(1,1/3))
  assert.equal(ellipse.flat.length,2)
  const bands=section(trace(tube,0,span))
  near(bands.area,2*(20-r)*40)
  assert.equal(bands.flat.length,2)
})
test('All sketch sections show marks, projectors, contours and hatching without colliding labels',()=>{
  for(const v of [box,round(K.sphere),round(K.tube),round(K.cone),round(K.torus)]){
    for(const [plane,keep] of [[1,0],[2,1],[0,2]]){
      const values=trace(v,plane,span,keep)
      const result=solve(task,values)
      const page=sheet(task,result,defaultsPage)
      const labels=page.items.filter(i=>i.type==='label')
      assert.ok(labels.some(i=>i.text==='А–А'))
      for(const pen of ['hatch','answer','guide','cut'])assert.ok(page.items.some(i=>i.pen===pen),pen)
      const obs=page.items.filter(i=>i.layer!=='frame'&&!['guide','hatch','axis','aux'].includes(i.pen))
      for(const label of obs.filter(i=>i.type==='label'))assert.equal(collisions(label,obs,.07).length,0,[v.s0_kind,plane,keep,label.text].join(' '))
      assert.ok(page.box.every(Number.isFinite))
    }
  }
})
test('Sections include bores applied later, reject empty cuts and preserve the hole in the hatch',()=>{
  const sphere=round(K.sphere)
  let v=trace(sphere,1,[[25,0],[-25,0]])
  v=withRadius(clean({...chooseTool(v,K.cylinder),s2_plane:0,s2_op:1,s2_level:-25,s2_depth:50}),6)
  const r=solve(task,v),g=r.draw(1)
  assert.ok(r.curves.length===2)
  const loops=g.items.filter(it=>it.pen==='answer'&&it.closed)
  assert.equal(loops.length,2)
  const cx=loops[0].pts.reduce((s,p)=>s+p[0],0)/loops[0].pts.length
  const cy=loops[0].pts.reduce((s,p)=>s+p[1],0)/loops[0].pts.length
  for(const it of g.items.filter(i=>i.pen==='hatch')){
    const [[x,y],[X,Y]]=it.pts,dx=X-x,dy=Y-y
    const t=Math.max(0,Math.min(1,((cx-x)*dx+(cy-y)*dy)/(dx*dx+dy*dy)))
    assert.ok(Math.hypot(x+dx*t-cx,y+dy*t-cy)>5.9)
  }
  assert.throws(()=>solve(task,trace(sphere,1,[[0,100],[10,110]])),/пересечь материал/)
  assert.throws(()=>solve(task,trace(sphere,1,[[0,1],[0,1]])),/разными точками/)
})
