import test from 'node:test'
import assert from 'node:assert/strict'
import {K,sketchKinds,sketchTask as task,strokeInfo,chooseTool,withRadius,writePoints,movePoint,
  sampleStroke,planeKeys,removeContour} from '../src/sketch.ts'
import {initKernel} from '../src/solid.ts'
import {meshBox} from '../src/views.ts'
import {defaults,defaultsPage,updateSchema,solve,sheet} from '../src/task.ts'
import {createProject,parseProject} from '../src/store.ts'
import {palette} from '../src/toolPalette.ts'
import {dist} from '../src/math.ts'
import {collisions} from '../src/layout.ts'

await initKernel()
const clean=v=>updateSchema(task,v)
const blank=(k,p=0,z=7)=>clean({...chooseTool(defaults(task),k),s0_plane:p,s0_level:z})
const make=(k,p=0,opt={})=>sampleStroke({...blank(k,p),...opt})
const near=(x,y,tolerance=1e-6)=>assert.ok(Math.abs(x-y)<tolerance,'expected '+y+' got '+x)
// Convert world-space X (right) back into entered distances (left).
const tablePoint=([x,y,z])=>[-x,y,z]
const range=(body,i)=>{
  const span=meshBox(body).slice(2*i,2*i+2)
  return (i===0?[-span[1],-span[0]]:span).map(n=>Math.round(n*1e6)/1e6)
}
const vol=(body,expected)=>near(body.volume,expected,expected*.005)

test('Palette covers all tools. Every default solid has three views and round trips through JSON',()=>{
  const html=palette(K.sphere,false)
  for(const [id,name] of sketchKinds.entries()){
    assert.ok(html.includes('data-a="tool'+id+'" aria-label="'+name+'"'))
    if(id===K.profile||id===K.line||id===K.section)continue
    const values=make(id)
    assert.deepEqual(parseProject(JSON.stringify({...createProject(task),values})).values,values)
    const r=solve(task,values)
    if(id===K.arc){
      assert.equal(r.body.volume,0)
      assert.ok(r.curves[0].length>2)
    }else{
      assert.ok(r.body.volume>0,name)
      assert.equal(r.projections.length,3)
      assert.ok(r.projections.every(v=>v.some(s=>!s.hidden)),name)
    }
    for(const format of ['A3','A4']){
      const page=sheet(task,r,{...defaultsPage,format})
      assert.ok(page.box.every(Number.isFinite),name)
      const lines=page.items.filter(it=>it.layer!=='frame'&&!['axis','guide','aux','hatch'].includes(it.pen))
      for(const text of lines.filter(it=>it.type==='label'))assert.equal(collisions(text,lines,.07).length,0,name+' '+text.text)
      assert.doesNotMatch(JSON.stringify(page.items),/NaN|Infinity/)
    }
  }
})

test('Two-point model keeps the radius when the centre moves. Tool selection preserves the other layers',()=>{
  const a=clean(chooseTool(defaults(task),K.sphere))
  const b=withRadius(writePoints(a,[[10,-4],[13,0]]),40)
  const c=movePoint(b,0,[15,3])
  near(strokeInfo(c).radius,40)
  near(strokeInfo(c).pts[1][0],39);near(strokeInfo(c).pts[1][1],35)
  const fresh=clean(chooseTool(c,K.frustum))
  assert.equal(fresh.s1_top,12)
  assert.equal(fresh.current,1)
  assert.deepEqual(strokeInfo(fresh,0).pts,strokeInfo(c).pts)
  assert.deepEqual(removeContour(fresh),c)
  assert.throws(()=>withRadius(a,0),/Радиус/)
  assert.throws(()=>chooseTool({...c,paths:16},K.prism),/16/)
})

test('Sphere, dome and ellipsoid centres and axial directions in all three workplanes',()=>{
  for(const plane of [0,1,2]){
    const [i,j,n]=planeKeys[plane]
    const a=movePoint(withRadius({...blank(K.sphere,plane),s0_depth:0},20),0,[10,-9])
    const r=solve(task,a)
    assert.deepEqual(range(r.body,i),[-10,30])
    assert.deepEqual(range(r.body,j),[-29,11])
    assert.deepEqual(range(r.body,n),[-13,27])
    vol(r.body,4*Math.PI*20**3/3)
    for(const lines of r.projections)assert.ok(!lines.some(l=>l.hidden))
    const page=sheet(task,r,defaultsPage)
    assert.ok(page.items.some(item=>item.text==='Сфера Ø40'))
    const centerPatch=page.grips[0].change(3,-4)
    near(strokeInfo({...a,...centerPatch}).radius,20)
    near(strokeInfo({...a,...page.grips[1].change(3,0)}).radius,23)
    for(const reverse of [0,1]){
      const dome=solve(task,withRadius({...blank(K.hemisphere,plane),s0_reverse:reverse},20)).body
      assert.deepEqual(range(dome,n),reverse?[-13,7]:[7,27])
      vol(dome,2*Math.PI*20**3/3)
    }
    const ell=solve(task,writePoints({...blank(K.ellipsoid,plane),s0_depth:14,s0_minor:10},[[0,0],[0,20]])).body
    assert.deepEqual(range(ell,i),[-10,10])
    assert.deepEqual(range(ell,j),[-20,20])
    assert.deepEqual(range(ell,n),[-7,21])
    vol(ell,4*Math.PI*20*10*14/3)
  }
})

test('Height and taper always follow the chosen signed normal, including XZ',()=>{
  for(const plane of [0,1,2])for(const h of [30,-30]){
    const [i,j,n]=planeKeys[plane]
    for(const [kind,upper] of [[K.cylinder,20],[K.cone,0],[K.frustum,9],[K.tube,20],[K.prism,20],[K.pyramid,0],[K.box,0]]){
      let v=blank(kind,plane)
      v.s0_depth=h
      if(kind===K.frustum)v.s0_top=upper
      v=writePoints(v,[[5,3],[25,kind===K.box?23:3]])
      const {body}=solve(task,v)
      assert.deepEqual(range(body,n),h<0?[-23,7]:[7,37])
      if(kind===K.box){near(body.volume,20*20*30);continue}
      const radius=z=>Math.max(...body.v.map(tablePoint).filter(p=>Math.abs(p[n]-z)<.001).map(p=>Math.hypot(p[i]-5,p[j]-3)))
      near(radius(7),20)
      near(radius(7+h),upper)
      if(kind===K.tube)vol(body,Math.PI*(20**2-17**2)*30)
      else if(kind===K.prism||kind===K.pyramid)vol(body,3*Math.sqrt(3)/2*20**2*(kind===K.prism?30:10))
      else vol(body,Math.PI*(400+20*upper+upper**2)*10)
    }
  }
})

test('Torus and custom revolve use real closed profiles and respect the rotation axis',()=>{
  const torus=solve(task,withRadius(blank(K.torus),25)).body
  vol(torus,2*Math.PI**2*25*6**2)
  assert.deepEqual(range(torus,2),[1,13])
  for(const plane of [0,1,2])for(const sign of [1,-1]){
    const [i,j,n]=planeKeys[plane]
    const u=10+sign*15
    const a=writePoints({...blank(K.revolve,plane),s0_axis:10},[[10,1],[u,1],[u,35],[10,35]])
    const {body}=solve(task,a)
    vol(body,Math.PI*15**2*34)
    assert.deepEqual(range(body,i),[-5,25])
    assert.deepEqual(range(body,j),[1,35])
    assert.deepEqual(range(body,n),[-8,22])
  }
  assert.throws(()=>solve(task,writePoints(blank(K.revolve),[[-5,1],[4,2],[2,6]])),/сторону/)
  assert.throws(()=>solve(task,withRadius(blank(K.torus),4)),/сечения/)
  assert.throws(()=>solve(task,withRadius(blank(K.tube),2)),/стенки/)
  assert.throws(()=>solve(task,make(K.prism,0,{s0_depth:0})),/высоту/)
})

test('Slot across a sphere shows a ring in plan and hidden edges in elevation',()=>{
  const ball=withRadius(blank(K.sphere,0,0),40)
  let v=clean(chooseTool(ball,K.cylinder))
  v=withRadius({...v,s1_depth:90,s1_level:-45,s1_op:1},12)
  const cut=solve(task,v)
  vol(cut.body,4*Math.PI/3*(40**2-12**2)**1.5)
  for(const i of [0,2])assert.ok(cut.projections[i].some(s=>s.hidden&&Math.abs(s.a[0]-12)<.001))
  assert.ok(cut.projections[1].some(s=>!s.hidden&&Math.abs(dist(s.a,[0,0])-12)<.02))
  assert.ok(sheet(task,cut,defaultsPage).items.filter(it=>it.pen==='guide').length<=20)
  const common=solve(task,{...v,s1_op:2})
  const whole=solve(task,ball)
  near(common.body.volume+cut.body.volume,whole.body.volume,.01)
  assert.deepEqual(parseProject(JSON.stringify({...createProject(task),values:v})).values,v)
})

test('Signed circular arc and ellipse can remain planar',()=>{
  const arc=solve(task,writePoints({...blank(K.arc),s0_sweep:-90},[[10,0],[20,0]]))
  const end=arc.curves[0].at(-1)
  near(end[0],-10);near(end[1],-10);near(end[2],7)
  const ellipse=solve(task,make(K.ellipse,0,{s0_depth:0}))
  assert.deepEqual(ellipse.curves[0][0],ellipse.curves[0].at(-1))
  assert.equal(ellipse.body.volume,0)
})

test('Eccentric curved surfaces have no internal facet lines on the three views',()=>{
  const ell=solve(task,withRadius({...blank(K.ellipsoid,0,0),s0_depth:12,s0_minor:6},60))
  const radii=[[60,12],[60,6],[6,12]]
  for(const [index,lines] of ell.projections.entries()){
    const [u,v]=radii[index]
    for(const line of lines){
      assert.equal(line.hidden,false)
      for(const [x,y] of [line.a,line.b])near((x/u)**2+(y/v)**2,1)
    }
  }
  const extrusion=solve(task,withRadius({...blank(K.ellipse),s0_minor:6},60))
  for(const i of [0,2])assert.equal(extrusion.projections[i].length,4)
})
