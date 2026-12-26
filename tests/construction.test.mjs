
import test from 'node:test'
import assert from 'node:assert/strict'
import {initKernel} from '../src/solid.ts'
import {examples,find,entries} from '../src/catalog.ts'
import {defaults,solve,sheet,defaultsPage,updateSchema,fieldsFor} from '../src/task.ts'
import {development} from '../src/net.ts'
import {TAU,RAD,dist} from '../src/math.ts'
import {writePoints,removeContour,strokeInfo} from '../src/sketch.ts'
import {meshBox} from '../src/views.ts'
import {parseTable,parseNumber} from '../src/parse.ts'
import {parseProject,createProject} from '../src/store.ts'

await initKernel()
const near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,`${a} ≠ ${b}`)
function run(id,patch={}){
  const t=find(id)
  const v=updateSchema(t,{...defaults(t),...patch})
  return solve(t,v)
}
test('inclined cuts preserve true generator and lid lengths at every division',()=>{
  for(const type of [0,1])for(const method of [0,1])for(const n of [0,1,2,3,4])for(const a of [-34,0,34]){
    const r=40,h=86,z=53
    const d=development({r,h,z,a,type,method,n})
    assert.equal(d.N,[8,12,16,24,32][n])
    for(let i=0;i<=d.N;i++){
      const u=d.theta(i),w=d.theta(i+1)
      const [x,y,H]=d.rim(u)
      near(H,z+Math.tan(a*RAD)*x)
      near(Math.hypot(x,y),type?r:r*(1-H/h))
      near(dist(d.developed(i),d.developed(i,false)),type?H:H*d.L/h)
      const b=d.rim(w)
      near(dist(d.lid(u),d.lid(w)),Math.hypot(x-b[0],y-b[1],H-b[2]))
      if(!method)near(dist(d.developed(i,false),d.developed(i+1,false)),d.chord)
    }
    if(method)near(d.N*(type?d.spacing:d.pitch*d.L),TAU*r)
    const p=d.rim(d.theta(0)),q=d.rim(d.theta(d.N))
    p.forEach((x,j)=>near(x,q[j]))
  }
  assert.throws(()=>run('net',{given:1,r:40,h:86,z:1,a:70}),/Секущая/)
  assert.throws(()=>run('net',{type:1,given:1,r:40,h:86,z:68,a:35}),/Секущая/)
})
test('the mesh and the development are trimmed by the same plane',()=>{
  for(const type of [0,1])for(const a of [-30,0,30]){
    const r=run('net',{type,a,given:1,r:40,h:86,z:53})
    let onPlane=0
    for(const [x,,z] of r.body.v){
      const signed=z-53-Math.tan(a*RAD)*x
      assert.ok(z>=-1e-5&&signed<1e-4)
      if(Math.abs(signed)<1e-4)onPlane++
    }
    assert.ok(onPlane>=32)
    assert.ok(r.body.volume>0)
    if(a===0){
      const full=Math.PI*40**2
      const analytic=type?full*53:full*86/3*(1-(33/86)**3)
      near(r.body.volume,analytic,analytic*.0003)
    }
  }
})
test('free sketch extrudes positive and negative distances perpendicular to XY, XZ and YZ',()=>{
  const task=find('sketch'),d=defaults(task)
  assert.ok(solve(task,d).empty)
  for(const plane of [0,1,2])for(const depth of [-20,20]){
    const raw=writePoints({...d,s0_kind:1,s0_plane:plane,s0_level:4,s0_depth:depth},[[-2,7],[18,47]])
    const v=updateSchema(task,raw)
    const r=solve(task,v),along=depth>0?[4,24]:[-16,4]
    assert.deepEqual(meshBox(r.body),[
      [-18,2,7,47,...along],[-18,2,...along,7,47],[-along[1],-along[0],-2,18,7,47]
    ][plane])
    near(r.body.volume,16000)
    assert.deepEqual(r.projections.map(view=>view.length),[4,4,4])
    const info=strokeInfo(v)
    assert.deepEqual(info.place([18,47],depth),[[18,47,4+depth],[18,4+depth,47],[4+depth,18,47]][plane])
    assert.deepEqual(parseProject(JSON.stringify({...createProject(task),values:v})).values,v)
  }
})
test('sketch boolean operations, wires and deleting the first contour',()=>{
  const task=find('sketch')
  let v=writePoints({...defaults(task),paths:2,current:1,s0_kind:1,s1_kind:2,s1_op:1},[[0,0],[100,50]],0)
  v=updateSchema(task,writePoints(v,[[50,25],[60,25]]))
  const r=solve(task,v)
  const cylinder=112/2*10**2*Math.sin(TAU/112)*25
  near(r.body.volume,125000-cylinder,.1)
  near(solve(task,{...v,s1_op:2}).body.volume,cylinder,.1)
  assert.equal(r.projections[0].filter(line=>line.hidden).length,2)
  const removed=updateSchema(task,removeContour({...v,current:0}))
  assert.equal(removed.s0_op,0)
  near(solve(task,removed).body.volume,cylinder,.1)
  assert.throws(()=>solve(task,{...v,s1_u1:201}),/всю фигуру/)
  const wire=run('sketch',writePoints({...defaults(task),s0_kind:3},[[2,0],[12,0],[0,8]]))
  assert.ok(!wire.empty&&wire.body.t.length===0)
  assert.deepEqual(wire.curves[0],[[-2,0,0],[-12,0,0],[0,8,0]])
})
test('coordinate paste handles decimal commas, row labels, both layouts and variable point counts',()=>{
  const t=find('09-1'),d=defaults(t)
  assert.deepEqual(parseTable(t,d,'X 116 52 0 72\nY 10 80 44 86\nZ 90 26 82 108'),d)
  assert.deepEqual(parseTable(t,d,'A 116;10;90\nB 52;80;26\nC 0;44;82\nD 72;86;108'),d)
  assert.equal(parseNumber('−10,5'),-10.5)
  assert.ok(Number.isNaN(parseNumber('4mm')))
  assert.throws(()=>parseTable(t,d,'116 10 90\n52 80 26\n0 44 82\n72 86'),/одинаковое/)
  const c=find('coordinates'),v=updateSchema(c,{kind:3})
  let start=fieldsFor(c,v).findIndex(f=>f.row)
  const poly=parseTable(c,v,'1 2 3\n4,5 6 7\n8 9 10',start,false)
  assert.equal(poly.count,3);assert.equal(poly.x1,4.5);assert.equal(poly.z2,10)
  assert.ok(!Object.hasOwn(poly,'x3'))
  const s=find('sketch'),empty=defaults(s)
  start=fieldsFor(s,empty).length
  const polygon=parseTable(s,empty,'10 10\n40 10\n30 20\n10 30',start)
  assert.equal(polygon.s0_count,4)
  assert.ok(solve(s,polygon).body.volume>0)
})
test('fork permits either measured length and recomputes the other one',()=>{
  const a=run('13-d3'),b=run('13-d3',{control:1})
  for(const [r,x] of [[a,62*Math.cos(Math.PI/6)+54+12],[b,125]]){
    const [lo,hi]=meshBox(r.body)
    near(hi-lo,x,.02)
  }
  assert.ok(b.body.volume>a.body.volume)
})
test('projects round-trip, migrate old print defaults and reject bad geometry inputs',()=>{
  assert.equal(examples.filter(t=>t.variant==='09').length,9)
  assert.equal(entries.length,new Set(entries.map(t=>t.id)).size)
  for(const t of entries){
    const p=createProject(t)
    Object.assign(p.options,{author:'Иван',teacher:'Evans',density:57,trace:true,format:'A4',scale:.25})
    assert.deepEqual(parseProject(JSON.stringify(p)),p)
  }
  const old=createProject(find('09-3'))
  delete old.values.divisions
  delete old.options.trace;delete old.options.density
  assert.deepEqual(parseProject(JSON.stringify(old)),createProject(find('09-3')))
  const bad=createProject(find('09-1'))
  bad.values.x0=NaN
  assert.throws(()=>parseProject(JSON.stringify(bad)))
  assert.throws(()=>parseProject('{"version":2,"id":"09-2"}'))
  assert.throws(()=>parseProject('{"version":1,"id":"unlisted"}'))
})

test('dragging a shared point rebuilds the two contours and the new side view',()=>{
  const t=find('views'),v=defaults(t),r=solve(t,v)
  const g=r.draw(2)
  const move=g.grips.find(p=>p.label==='2₂').change(4,-2)
  assert.equal(move.front0_2,64)
  assert.equal(move.plan0_1,64)
  assert.equal(move.front1_2,24)
  const b=solve(t,{...v,...move})
  assert.equal(meshBox(b.body)[1],64)
  assert.notEqual(b.body.volume,r.body.volume)
  const profile=g.grips.find(p=>p.label==='2₃').change(2,1)
  assert.deepEqual(profile,{front1_2:21,plan1_2:22})
  assert.ok(solve(t,{...v,...profile}).body.volume>0)
  const diamond=run('facets').draw(1).grips.find(p=>p.label==='1₂')
  const cut=diamond.change(2,-3)
  assert.deepEqual(cut,{cutW:16,cutZ:23})
  assert.ok(run('facets',cut).body.volume>run('facets').body.volume)
  const patch=run('24-2').draw(1).grips.find(p=>p.label==='2′₁').change(2,0)
  assert.equal(patch.xc,2)
  assert.ok(run('24-2',patch).body.volume>0)
})
test('every draggable control at rest preserves the existing dimensions',()=>{
  for(const t of entries){
    const v=defaults(t),g=solve(t,v).draw(t.scale)
    for(const grip of g.grips){
      const change=grip.change(0,0)
      for(const [k,x] of Object.entries(change)){
        assert.ok(Number.isFinite(x)&&Math.abs(x-v[k])<.0001,[t.id,grip.label,k,x,v[k]].join(' '))
      }
    }
  }
})
