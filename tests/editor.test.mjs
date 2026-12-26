import test from 'node:test'
import assert from 'node:assert/strict'
import {initKernel} from '../src/solid.ts'
import {find} from '../src/catalog.ts'
import {solve,sheet,defaultsPage,defaults,updateSchema} from '../src/task.ts'
import {createProject,parseProject} from '../src/store.ts'
import {K,writePoints,cutStroke,strokeInfo,removeContour,chooseTool} from '../src/sketch.ts'
import {OUTLINE,THROUGH} from '../src/traceViews.ts'
import {bounds} from '../src/math.ts'
import {previewViews} from '../src/sketchPreview.ts'
import {planeKeys} from '../src/sketchTools.ts'
import {gridScene,mongeViews,onGrid} from '../src/epureGrid.ts'
import {pointedPlane,workPlane,startTool} from '../src/workPlane.ts'
import {depthChange,depthGrips,gripAt} from '../src/depthGrip.ts'
import {sketchSeed} from '../src/sketchSeed.ts'
import {Board} from '../src/board.ts'

await initKernel()
const t=find('sketch')
const clean=v=>updateSchema(t,v)
const roundTrip=v=>parseProject(JSON.stringify({...createProject(t),values:clean(v)})).values
const run=v=>solve(t,roundTrip(v))
const blank=()=>createProject(t).values
const block=()=>clean(writePoints({...blank(),s0_kind:K.rectangle},[[10,10],[70,70]]))
const near=(a,b,eps=.0001)=>assert.ok(Math.abs(a-b)<eps,[a,b].join(' vs '))

test('Only a deliberate click across the fold starts a new view, preserving the previous figure',()=>{
  const o=[245,209]
  assert.equal(pointedPlane(1,[145,90],o),1)
  assert.equal(pointedPlane(1,[145,210],o),1)
  assert.equal(pointedPlane(1,[145,255],o),0)
  assert.equal(pointedPlane(0,[145,208],o),0)
  assert.equal(pointedPlane(0,[310,150],o),2)
  assert.equal(pointedPlane(2,[249,179],o),2)
  assert.equal(pointedPlane(2,[218,179],o),1)
  assert.equal(pointedPlane(1,[315,245],o),-1)
  const front=block()
  for(const plane of [0,2]){
    const v=clean(workPlane(front,run(front),plane))
    assert.equal(v.paths,2);assert.equal(strokeInfo(v).plane,plane)
    assert.equal(strokeInfo(v).count,0)
    assert.deepEqual(strokeInfo(v,0).pts,strokeInfo(front).pts)
    near(v.s1_level,10);near(v.s1_depth,60)
    near(run(v).body.volume,run(front).body.volume)
  }
})
test('The same fixed coordinate frame is retained through two bodies, parameter edits and deletion',()=>{
  const front=block()
  const b=Object.assign(Object.create(Board.prototype),{
    v:front,r:run(front),layers:{},active:1,center:[-10,5],shift:[0,0,0],zoom:1.45,pixel:4,
    origin:[500,310],width:1000,height:670,photos:new Map(),draw:()=>{},fit:()=>assert.fail('Unexpected camera reset')
  })
  const before=JSON.stringify([b.center,b.origin,b.shift,b.pixel,b.zoom])
  const next=clean(startTool(front,b.r,K.rectangle)),second=clean(writePoints(next,[[0,0],[20,110]]))
  for(const v of [next,second,{...second,s1_level:-45},{...second,s1_depth:450},front]){
    b.set(v,run(v))
    assert.equal(JSON.stringify([b.center,b.origin,b.shift,b.pixel,b.zoom]),before)
  }
})
test('Secondary handles move only the depth, independently of the driving plane and zoom',()=>{
  for(const plane of [0,1,2]){
    const v=clean({...block(),s0_plane:plane,s0_level:-10,s0_depth:60})
    const base=run(v)
    for(const kind of [K.rectangle,K.sphere]){
      const next=clean(startTool(v,base,kind))
      near(next.s1_level,kind===K.rectangle?-10:20)
      if(kind===K.rectangle)near(next.s1_depth,60)
      const values=clean(writePoints(next,[[65,35],[85,55]]))
      const r=run(values),comp=r.grid.component
      const shift=[55,65,60],o=[600,400]
      for(const scale of [1,3,6.25]){
        const grips=depthGrips(comp,shift,o,scale)
        assert.equal(grips.length,2)
        for(const grip of grips){
          assert.notEqual(grip.plane,plane)
          assert.equal(gripAt(grips,grip.p),grip)
          const target=grip.p.map((n,i)=>n+10*scale*grip.dir[i])
          const edited=depthChange(values,grip,grip.p,target,scale,false)
          near(edited.s1_level,values.s1_level+10)
          const restored={...edited,s1_level:values.s1_level}
          assert.deepEqual(restored,values)
          const projection=mongeViews(shift)[[1,0,2][plane]]
          const moved=run(edited).grid.component
          assert.deepEqual(projection.pt(comp.center),projection.pt(moved.center))
        }
      }
    }
  }
})
test('Live outlines on both adjacent views have the final dimensions on either side of the base plane',()=>{
  const shift=[15,30,25]
  for(const plane of [0,1,2])for(const kind of [K.box,K.rectangle,K.circle,K.sphere,K.hemisphere,K.ellipsoid,
      K.prism,K.pyramid,K.cone,K.frustum,K.torus,K.tube,K.cylinder,K.ellipse,K.profile]){
    const pts=kind===K.profile?[[10,5],[15,18],[55,7],[5,-11]]:[[22,18],[37,38]]
    const t=roundTrip(sketchSeed([{plane,kind,op:0,pts,extra:{depth:-26,level:44,leanU:7,leanV:-11,reverse:1}}]))
    const current=strokeInfo(t)
    const views=previewViews(current,shift)
    assert.deepEqual(views.map(p=>p.plane),[0,1,2].filter(p=>p!==plane))
    const {low,high}=run(t).grid.component
    for(const q of views){
      const [a,b]=planeKeys[q.plane]
      const exact=bounds([low,high].map(p=>onGrid(q.plane,[p[a],p[b]],shift)))
      bounds(q.points).forEach((x,i)=>assert.ok(Math.abs(exact[i]-x)<.04,[kind,plane,q.plane,exact[i],x].join('/')))
    }
  }
  for(const s of [blank(),{...block(),s0_depth:0},{...block(),s0_op:OUTLINE},{...block(),s0_op:THROUGH}]){
    assert.deepEqual(previewViews(strokeInfo(s),shift),[])
  }
})
test('A direct switch preserves the current outline tool, completes the box and keeps all common coordinates',()=>{
  let v=clean({...block(),s0_op:OUTLINE,s0_depth:0})
  v=clean(workPlane(v,run(v),0,true))
  assert.equal(v.s1_kind,K.rectangle)
  v=clean(writePoints(v,[[10,25],[70,45]]))
  const r=run(v)
  near(r.body.volume,60*60*20)
  assert.deepEqual(strokeInfo(v,0).pts,[[10,10],[70,70]])
  const back=clean(workPlane(v,r,1,true))
  assert.equal(back.current,0)
  assert.equal(back.paths,2)
  assert.deepEqual(run(back).projections,r.projections)
})
test('All four copied intersections keep their solid and agree with the auxiliary plane geometry',()=>{
  for(const id of ['09-4','15-4','21-4','24-4']){
    const spec=find(id),model=solve(spec,defaults(spec))
    const v=roundTrip(model.seed),r=run(v),meet=r.grid.meeting
    near(r.body.volume,model.body.volume)
    near(r.body.area,model.body.area)
    assert.equal(meet.exact,id!=='15-4')
    assert.ok(meet.cuts.length>=4&&r.markers.length>=7)
    const grid=gridScene(r,v,[10,20,30],{})
    assert.match(grid.lines,/data-grid-layer="aux"/)
    assert.doesNotMatch(gridScene(r,v,[10,20,30],{aux:false}).lines,/data-grid-layer="aux"/)
    assert.equal(new Set(r.markers.map(m=>m.uid)).size,r.markers.length)
    for(const {level,circles,points,paths} of meet.cuts){
      assert.ok(points.length)
      if(meet.exact)assert.equal(circles.length,2)
      else assert.ok(paths.length>=2)
      for(const p of points){
        near(p[meet.axis],level)
        for(const circle of circles)near(Math.hypot(...p.map((x,i)=>x-circle.c[i])),circle.r)
      }
      for(const p of paths?.flat()??[])near(p[meet.axis],level)
    }
    if(id==='24-4')assert.notEqual(v.s1_leanU,0)
    if(id==='09-4'){
      assert.deepEqual(meet.cuts.map(c=>c.points.length),[1,2,2,2,2,2,1])
      assert.equal(run({...v,labels:3}).markers.length,0)
      assert.ok(!meet.movable(r.markers[0].uid))
      assert.ok(!meet.movable(r.markers.at(-1).uid))
      for(const {p:[x,y,z]} of r.markers){
        near(Math.hypot(x+15,y),25)
        near(Math.hypot(x,y),40*(1-z/64))
      }
    }
  }
})
test('Dragging a ring changes both branches on all planes even with a reversed body axis',()=>{
  const u=find('09-4'),seed=roundTrip(solve(u,defaults(u)).seed)
  for(const plane of [1,0,2])for(const sign of [1,-1]){
    const v={...seed,s0_plane:plane,s1_plane:plane,s0_depth:sign*64,s1_depth:sign*48,s0_level:42,s1_level:42}
    const r=run(v),meeting=r.grid.meeting
    assert.equal(meeting.axis,[2,1,0][plane])
    const desired=run({...v,station1:22}).markers.filter(m=>m.name.startsWith('2'))
    assert.equal(desired.length,2)
    for(const [i,view] of mongeViews([0,0,0]).entries())for(const mark of desired){
      const step=meeting.move(mark.uid,i,view.pt(mark.p))
      near(step.patch.station1,22,.005)
      step.p.forEach((x,k)=>near(x,mark.p[k],.003))
    }
  }
})
test('A transferred cone or cylinder keeps the exact clipping plane and can switch to its development and back',()=>{
  const source=find('09-5')
  for(const type of [0,1])for(const a of [40,0,-27]){
    const model=solve(source,updateSchema(source,{type,a,given:1,h:110,z:55,r:40,n:2,method:1}))
    const v=roundTrip(model.seed),r=run(v),flat=run({...v,netSheet:1})
    near(r.body.volume,model.body.volume)
    near(r.body.area,model.body.area)
    assert.equal(r.grid.net.type,type)
    near(r.grid.net.z,55);near(r.grid.net.a,a)
    assert.equal(r.grid.net.n,2)
    assert.equal(r.grid.net.method,1)
    assert.deepEqual(flat.projections,r.projections)
    assert.deepEqual(flat.table,model.table)
    assert.equal(sheet(t,flat,defaultsPage).grips.length,0)
    assert.ok(sheet(t,r,defaultsPage).grips.length>0)
    assert.equal(flat.title,model.title)
    const old={...v}
    for(const k of ['netN','netMethod','netSheet'])delete old[k]
    const migrated=parseProject(JSON.stringify({...createProject(t),values:old}))
    assert.equal(migrated.values.netSheet,0)
    assert.equal(migrated.values.netN,1)
  }
})
test('Sketch development accounts for displaced bases, negative axes, silhouettes and the retained side',()=>{
  const values=sketchSeed([
    {plane:0,kind:K.cylinder,op:0,pts:[[60,50],[80,50]],extra:{depth:-90,level:120}},
    {plane:1,kind:K.section,op:0,pts:[[80,90],[40,70]],extra:{keep:1}}
  ])
  const v=roundTrip(values),r=run(v),n=r.grid.net
  near(n.z,40);near(n.r,20);near(n.h,90)
  near(n.a,Math.atan(.5)*180/Math.PI)
  const other=run({...v,s1_keep:2})
  near(other.grid.net.z,50);near(other.grid.net.a,-n.a)
  assert.equal(run({...v,s0_kind:K.cone,s1_keep:2}).grid.net,undefined)
  assert.equal(run({...v,s0_leanU:4}).grid.net,undefined)
  const trace=sketchSeed([
    {plane:1,kind:K.profile,op:OUTLINE,pts:[[15,10],[45,80],[75,10]]},
    {plane:0,kind:K.circle,op:OUTLINE,pts:[[45,45],[75,45]]},
    {plane:1,kind:K.section,op:0,pts:[[75,30],[15,50]],extra:{keep:2}}
  ])
  const pattern=run({...trace,netSheet:1})
  near(pattern.grid.net.z,30)
  near(pattern.grid.net.r,30)
  near(pattern.grid.net.h,70)
  assert.equal(pattern.grid.net.type,0)
})
test('Notch starting outside the stock survives each click and the saved project without changing the part bounds',()=>{
  const base=block(),stock=run(base),v=clean(cutStroke(base,K.profile,1))
  const pts=[[20,85],[25,80],[40,80],[40,45],[20,45]]
  for(let i=1;i<=5;i++){
    const entered=roundTrip(writePoints(v,pts.slice(0,i))),r=run(entered)
    assert.equal(strokeInfo(entered).count,i)
    assert.equal(r.grid.pending.length,i<=3?1:0)
    if(i<=3){
      assert.deepEqual(r.projections,stock.projections)
      assert.deepEqual(r.body.v,stock.body.v)
      assert.deepEqual(r.draw(1).items,stock.draw(1).items)
    }else assert.ok(r.body.volume<stock.body.volume)
  }
  const ready=run(writePoints(v,pts))
  near(ready.body.volume,77500)
  assert.ok(ready.markers.length>=8)
})
test('An applied through cut can move off the part, be edited, and re-attach after a change to the stock',()=>{
  const v=clean(writePoints(clean(cutStroke(block(),K.rectangle,1)),[[20,30],[40,50]]))
  near(run(v).body.volume,80000)
  const small=clean(writePoints({...v,current:0},[[10,10],[15,70]],0)),r=run(small)
  near(r.body.volume,7500)
  assert.equal(r.grid.pending[0].i,1)
  assert.match(gridScene(r,small,[0,0,0],{}).lines,/data-pending="1"/)
  near(run(writePoints(small,[[10,10],[70,70]])).body.volume,80000)
  const left=clean(removeContour({...v,current:0}))
  assert.equal(left.s0_op,THROUGH)
  assert.equal(run(left).grid.pending.length,1)
  const rebuilt=clean(writePoints({...chooseTool(left,K.rectangle),s1_depth:25},[[10,10],[70,70]]))
  near(run(rebuilt).body.volume,80000)
  const covered=run(writePoints(v,[[0,0],[100,100]]))
  assert.match(covered.grid.pending[0].reason,/всю деталь/)
  near(covered.body.volume,90000)
})
