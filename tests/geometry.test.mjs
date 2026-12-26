import test from 'node:test'
import assert from 'node:assert/strict'
import {initKernel,Shop,meshEdges} from '../src/solid.ts'
import {project,front,plan,side,iso} from '../src/project.ts'
import {defaults,solve,sheet,defaultsPage,updateSchema} from '../src/task.ts'
import {find} from '../src/catalog.ts'
import {levels,meet} from '../src/intersections.ts'
import {development} from '../src/net.ts'
import {sectionPairs,cameraFrame,homeCamera} from '../src/camera.ts'
import {dist,TAU,dot3,sub3,det,edges} from '../src/math.ts'
import {validateProfile} from '../src/contours.ts'

await initKernel()
function run(id,patch={}){
  const task=find(id),v=updateSchema(task,{...defaults(task),...patch})
  return solve(task,v)
}
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} not within ${tol} of ${b}`)

test('principal orthographic views preserve all three coordinate pairs',()=>{
  const p=[-25.5,13,-3]
  assert.deepEqual(front(p),[-25.5,3,13])
  assert.deepEqual(plan(p),[-25.5,13,-3])
  assert.deepEqual(side(p),[13,3,25.5])
  const ax=[[-1,0,0],[0,1,0],[0,0,1]].map(p=>iso(p).slice(0,2))
  for(const [p,q] of edges(ax)){
    near(Math.hypot(...p),1)
    near(p[0]*q[0]+p[1]*q[1],-.5)
  }
})

test('a box has four visible edges in each principal view and three hidden in isometry',()=>{
  const s=new Shop()
  try{
    const box=s.read(s.cube([40,30,12]))
    for(const view of [plan,front,side]){
      const lines=project(box,view)
      assert.equal(lines.length,4);assert.ok(lines.every(p=>!p.hidden))
    }
    const isoLines=project(box,iso)
    assert.equal(isoLines.length,12)
    assert.equal(isoLines.filter(p=>p.hidden).length,3)
    assert.equal(meshEdges(box).filter(e=>e.crease).length,12)
  }finally{s.free()}
})

test('a through bore produces hidden boundaries in elevation and an opening in plan',()=>{
  const s=new Shop()
  try{
    const m=s.read(s.cut(s.cube([80,40,10],[-40,-20,0]),s.cylinder(8,14,[0,0,-2])))
    const hidden=project(m,front,.12).filter(p=>p.hidden)
    assert.equal(hidden.length,2)
    for(const {a,b} of hidden){near(Math.abs(a[0]),8);near(dist(a,b),10)}
    assert.equal(project(m,plan,.12).filter(p=>p.hidden).length,0)
    const segments=sectionPairs(m,0)
    const inside=(x,z)=>segments.filter(([a,b])=>{
      if((a[2]<z)===(b[2]<z))return false
      return a[0]+(b[0]-a[0])*(z-a[2])/(b[2]-a[2])>x
    }).length%2
    assert.equal(inside(-25,6),1);assert.equal(inside(0,6),0);assert.equal(inside(25,6),1)
  }finally{s.free()}
})

test('a transverse cut returns XZ, YZ and XY coordinates without mirroring',()=>{
  const s=new Shop()
  try{
    const solid=s.cube([12,14,16],[15,-4,7])
    for(const [axis,level,expected] of [[0,20,[-4,10,7,23]],[1,2,[15,27,7,23]],[2,12,[15,27,-4,10]]]){
      const paths=s.section(solid,axis,level)
      assert.equal(paths.length,1)
      const x=paths[0].map(p=>p[0]),y=paths[0].map(p=>p[1])
      assert.deepEqual([Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)],expected)
    }
  }finally{s.free()}
})

test('09 pyramid coordinates and exact scalar triple product agree with solid volume',()=>{
  const task=find('09-1'),v=defaults(task),r=solve(task,v)
  const [a,b,c,d]=[[116,10,90],[52,80,26],[0,44,82],[72,86,108]]
  near(r.body.volume,Math.abs(det(sub3(b,a),sub3(c,a),sub3(d,a)))/6)
  const p=sheet(task,r,defaultsPage)
  assert.deepEqual(p.grips.find(g=>g.label==='A₂').change(8,-4),{x0:108,z0:94})
  assert.deepEqual(p.grips.find(g=>g.label==='A₁').change(8,-4),{x0:108,y0:6})
  assert.deepEqual(p.grips.find(g=>g.label==='A₃').change(8,-4),{y0:18,z0:94})
  assert.throws(()=>run('09-1',{z0:5,z1:5,z2:5,z3:5}),/плоскости/)
  assert.throws(()=>run('09-1',{x1:116,y1:10,z1:90}),/вершины/)
})

test('sphere cut labels share the same true depth and height across all views',()=>{
  const t=find('09-3'),v=defaults(t),r=solve(t,v)
  const g=r.draw(2.5)
  assert.deepEqual(r.table.slice(1).map(row=>row[0]),['1','6','8'])
  for(let i=1;i<=12;i++){
    const at=(suffix)=>g.grips.filter(q=>q.label===i+suffix).map(q=>q.p.map(x=>x/g.k))
    const [[x,y],upper,right]=at(''),[lower,left]=at('′')
    const depth=(upper[1]-lower[1])/2
    near(x,upper[0]);near(x,lower[0]);near(y,right[1]);near(y,left[1])
    near(depth,(right[0]-left[0])/2);near(Math.hypot(x,y,depth),v.r)
  }
  const changes=g.grips.find(q=>q.label==='1').change(1,-.2)
  near(changes.x2,-3);near(changes.z2,-6.8)
  assert.ok(solve(t,{...v,...changes}).body.volume!==r.body.volume)
  assert.throws(()=>run('09-3',{x0:20}),/контуром/)
})

test('cone and cylinder touch at the end levels and intersect on each intermediate plane',()=>{
  const a={cx:0,r:40,h:64,top:0,shift:0},b={cx:-15,r:25,top:25,h:48,shift:0}
  const [lo,hi]=levels(a,b)
  near(lo,0);near(hi,48)
  for(let i=0;i<=120;i++){
    const t=lo+(hi-lo)*i/120
    const [x,y,z]=meet(a,b,t)
    near(Math.hypot(x,y),40*(1-z/64));near(Math.hypot(x+15,y),25)
    near(meet(a,b,t,-1)[1],-y)
    if(i===0||i===120)near(y,0)
  }
  assert.throws(()=>levels(a,{...b,cx:400}),/пересекаются/)
  assert.throws(()=>run('09-4',{station1:61,station2:59}),/возрастанию/)
})

test('both oblique intersection branches satisfy both moving circles',()=>{
  const a={cx:0,r:15,h:45,top:0,shift:0},b={cx:15,r:23,h:50,top:0,shift:29}
  const [lo,hi]=levels(a,b)
  for(let i=0;i<=100;i++){
    const [x,y,z]=meet(a,b,lo+(hi-lo)*i/100)
    near(Math.hypot(x,y),15*(1-z/45));near(Math.hypot(x-15-29*z/50,y),23*(1-z/50))
  }
})

test('auxiliary levels for two separated intersection loops avoid their empty gap',()=>{
  for(const axisPlane of [0,1,2,3]){
    const r=run('intersection',{axisPlane})
    assert.equal(r.curves.length,2)
    assert.ok(r.metrics.length>=9)
    for(const line of r.curves)for(const [x,y,z] of line){
      near(Math.hypot(x,y),25,.014);near(Math.hypot(x,z-35),17,.011)
    }
  }
})

