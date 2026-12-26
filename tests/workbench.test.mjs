import test from 'node:test'
import assert from 'node:assert/strict'
import {initKernel} from '../src/solid.ts'
import {find,examples} from '../src/catalog.ts'
import {solve,sheet,defaultsPage,defaults,updateSchema} from '../src/task.ts'
import {createProject,parseProject} from '../src/store.ts'
import {K,writePoints,cutStroke,viewStroke,strokeInfo,removeContour} from '../src/sketch.ts'
import {THROUGH,OUTLINE} from '../src/traceViews.ts'
import {boardSpace,gridScene,mongeViews,fromGrid,onGrid} from '../src/epureGrid.ts'
import {Board,boardScale,referenceAxes} from '../src/board.ts'
import {pickSurface,dropMarkers,removeMarker,resetMarkers} from '../src/markerEdits.ts'
import {scanOutline} from '../src/photoOutline.ts'
import {scannedValues,calibratedPoints} from '../src/photoPanel.ts'
import {dist} from '../src/math.ts'

await initKernel()
const task=find('sketch')
const clean=v=>updateSchema(task,v)
const run=v=>solve(task,clean(v))
const project=v=>parseProject(JSON.stringify({...createProject(task),values:clean(v)})).values
const near=(a,b,e=.0001)=>assert.ok(Math.abs(a-b)<e,[a,b].join(' vs '))
const blank=()=>createProject(task).values
const prism=()=>{
  const f=clean(scannedValues(blank(),1,OUTLINE,'rectangle',[[0,0],[17,23]]))
  return clean(scannedValues(f,0,OUTLINE,'profile',[[0,8.5],[8.5,17],[17,8.5],[8.5,0]]))
}
const sphere=()=>{
  const s=clean(writePoints({...blank(),s0_kind:K.sphere},[[0,0],[15,0]]))
  return clean(writePoints(clean(cutStroke(s,K.profile,1)),[[13,7],[-7,7],[4,-7]]))
}
test('Every offered handout copy reconstructs its model with editable dimensions',()=>{
  const copied=[]
  for(const t of examples){
    const ref=solve(t,defaults(t))
    if(!ref.seed)continue
    const v=project(ref.seed),r=run(v)
    copied.push(t.id)
    near(ref.body.volume,r.body.volume,.01)
    near(ref.body.area,r.body.area,.01)
    assert.ok(r.projections.every(view=>view.length))
    const view=sheet(task,r,defaultsPage)
    const label=view.items.filter(m=>m.type==='label'&&m.layer==='dim').map(m=>m.text)
    if(t.id==='24-3'){
      assert.equal(r.markers.length,17)
      assert.ok(!r.markers.some(m=>m.name==='1′'))
      assert.deepEqual(r.markers.find(m=>m.name==='1').p,[-18,0,24])
    }
    if(t.id==='09-3'){
      assert.ok(label.includes('Сфера Ø30'))
      assert.ok(!label.includes('29,9'))
      assert.ok(!view.items.some(m=>m.layer==='mark'&&m.type==='label'&&/[₁₂₃]/.test(m.text)))
    }
  }
  for(const id of ['09-2','09-3','15-3','21-2','21-3','24-2','24-3'])assert.ok(copied.includes(id))
})
test('Automatic reconstruction keeps a triangular plan prismatic in both tracing orders',()=>{
  const spec=find('24-2'),ref=solve(spec,defaults(spec))
  const v=project({...ref.seed,viewMethod:0})
  near(run(v).body.volume,ref.body.volume)
  const rect=[1,'rectangle',[[0,0],[36,48]]],triangle=[0,'profile',[[36,0],[0,0],[18,30]]]
  for(const order of [[rect,triangle],[triangle,rect]]){
    const pair=order.reduce((values,[plane,kind,pts])=>clean(scannedValues(values,plane,OUTLINE,kind,pts)),blank())
    near(run(pair).body.volume,36*30*48/2)
  }
})
test('Diamond trace accepts every start and winding without re-scaling earlier clicks to fit a partial triangle',()=>{
  const front=clean(scannedValues(blank(),1,OUTLINE,'rectangle',[[5,5],[65,50]]))
  const ring=[[35,5],[65,25],[35,45],[5,25]]
  for(const sign of [1,-1])for(let start=0;start<4;start++){
    const clicks=ring.map((_,i)=>ring[(4+start+i*sign)%4])
    let v=clean(viewStroke(front,0))
    for(const [x,y] of clicks){
      const r=run(v)
      const b=Object.assign(Object.create(Board.prototype),{origin:[350,250],pixel:4,active:0,v,r,limits:referenceAxes(v)})
      const pixel=[350-x*4,250+y*4],q=b.snap(pixel)
      assert.deepEqual(q,[x,y])
      for(const p of strokeInfo(v).pts)assert.deepEqual(b.screen(p),[350-p[0]*4,250+p[1]*4])
      v=clean(writePoints(v,[...strokeInfo(v).pts,q]))
    }
    const r=run(v)
    near(r.body.volume,54000)
    assert.deepEqual(strokeInfo(v).pts,clicks)
    assert.doesNotMatch(gridScene(r,v,[0,0,0],{}).lines,/data-fitted-view/)
    for(const [x,y] of ring)assert.ok(r.body.v.some(p=>Math.abs(-p[0]-x)+Math.abs(p[1]-y)<1e-6))
  }
})
test('A U-shaped plan stays editable through temporary intersections with the closing edge',()=>{
  const front=clean(scannedValues(blank(),1,OUTLINE,'rectangle',[[5,5],[65,50]]))
  const ring=[[5,5],[65,5],[65,45],[50,45],[50,20],[20,20],[20,45],[5,45]]
  let drafts=0
  for(const sign of [1,-1])for(let start=0;start<ring.length;start++){
    let v=clean(viewStroke(front,0))
    for(let i=0;i<ring.length;i++){
      const next=ring[(ring.length+start+i*sign)%ring.length]
      v=clean(writePoints(v,[...strokeInfo(v).pts,next]))
      const r=run(v)
      if(strokeInfo(v).draft){
        drafts++
        assert.equal(r.body.t.length,0)
        assert.match(r.note,/ломаная/)
        assert.match(gridScene(r,v,[0,0,0],{}).lines,/<polyline/)
      }
    }
    const r=run(project(v))
    near(r.body.volume,74250)
    assert.ok(r.projections.every(q=>q.length))
  }
  assert.ok(drafts>0)
})
test('A single traced view stays on its own plane in the editor and on the printed sheet',()=>{
  for(const plane of [0,1,2]){
    const v=clean(scannedValues(blank(),plane,OUTLINE,'rectangle',[[12,11],[34,50]]))
    const r=run(v)
    const plot=r.draw(1)
    assert.equal(plot.items.filter(it=>it.pen==='answer'&&it.type==='line').length,1)
    assert.equal(plot.items.filter(it=>it.pen==='guide').length,0)
    assert.equal(r.body.t.length,0)
    const dot=clean(writePoints(v,[[12,11]]))
    assert.match(gridScene(run(dot),dot,[0,0,0],{}).lines,/<circle /)
  }
})
test('Clicking on a fold belongs to the active view. Each coordinate maps back to the same place',()=>{
  assert.equal(strokeInfo(blank()).plane,1)
  const b=Object.assign(Object.create(Board.prototype),{origin:[350,250],pixel:5,v:blank(),active:1})
  assert.equal(b.accepts([250,125]),true)
  assert.equal(b.accepts([350,250]),true)
  assert.equal(b.accepts([250,375]),false)
  assert.equal(b.accepts([450,125]),false)
  assert.equal(b.active,1)
  assert.equal(clean(removeContour(b.v)).s0_plane,1)
  for(const plane of [0,1,2])for(const shift of [[0,0,0],[25,30,40]]){
    b.active=plane;b.shift=shift
    const [x,y]=b.screen([20,10])
    assert.ok(b.accepts([x,y]))
    assert.deepEqual(b.snap([x+.1,y-.4]),[20,10])
    assert.deepEqual(fromGrid(plane,onGrid(plane,[5,-2],shift),shift),[5,-2])
  }
})
test('Monge coordinates, signed ruler labels, layer filters and 45 degree transfer agree',()=>{
  const v=sphere(),r=run(v),{shift}=boardSpace(r,v)
  for(const q of r.markers){
    const [a,b,c]=mongeViews(shift).map(place=>place.pt(q.p))
    near(a[0],b[0]);near(a[1],c[1]);near(b[1],c[0])
    assert.ok(a[0]<0&&a[1]<0&&b[1]>0&&c[0]>0)
  }
  const rulers=boardScale(380,300,760,600,4,5,1,shift)
  assert.ok(rulers.includes('>-10</text>'))
  const scene=gridScene(r,v,shift,{})
  assert.equal(scene.lines.split('data-projection=').length,4)
  for(const name of ['guide','aux','hidden'])assert.ok(scene.lines.includes('data-grid-layer="'+name+'"'))
  assert.equal(scene.dots.filter(d=>d.view===0).length,12)
  const off=gridScene(r,v,shift,{guide:false,aux:false,mark:false,hidden:false})
  assert.equal(off.dots.length,0)
  assert.doesNotMatch(off.lines,/data-grid-layer="(?:guide|aux|hidden)"/)
})
test('Reconstructing the two recesses of 09-2 preserves its central web, surface and corners',()=>{
  const v=clean(writePoints(clean({...cutStroke(prism(),K.profile,1),s2_cutMode:3,s2_reach:5}),
    [[2.5,23],[11.5,9],[14.5,9],[14.5,23]]))
  const r=run(project(v)),spec=find('09-2'),paper=solve(spec,defaults(spec))
  near(r.body.volume,2665.5);near(r.body.volume,paper.body.volume);near(r.body.area,paper.body.area)
  assert.equal(r.markers.length,10)
  assert.equal(sheet(task,r,defaultsPage).scale,4)
  assert.equal(sheet(task,r,{...defaultsPage,scale:1}).scale,1)
  const g=paper.draw(1)
  for(const i of [1,2,3,4,5]){
    const m=r.markers.find(m=>m.name===String(i))
    const p=g.grips.find(q=>q.label===i+'₂').p
    near(m.p[0]+8.5,p[0]);near(m.p[2],-p[1])
  }
  assert.ok(run({...v,labels:2}).markers.length>r.markers.length)
  assert.throws(()=>run({...v,s2_reach:17}),/Перемычка/)
})
test('All three cutting directions respect through, near, far and paired extents at nonzero origins',()=>{
  const block=clean(writePoints({...blank(),s0_plane:0,s0_kind:K.rectangle,s0_level:10,s0_depth:60},[[10,10],[70,70]]))
  for(const plane of [0,1,2])for(const cutMode of [0,1,2,3]){
    const v=clean(writePoints(clean({...cutStroke(block,K.rectangle,plane),s1_cutMode:cutMode,s1_reach:10}),[[20,20],[40,40]]))
    const r=run(project(v)),axis=[2,1,0][plane]
    near(r.body.volume,60**3-400*[60,10,10,50][cutMode])
    const depths=r.markers.map(m=>Math.round(m.p[axis]*(axis===0?-1:1)))
    assert.deepEqual([...new Set(depths)].sort((a,b)=>a-b),[[10,70],[60,70],[10,20],[10,35,45,70]][cutMode])
    assert.ok(r.projections.every(p=>p.length>=4))
  }
})
test('Removing a driving view leaves the dependent opening editable until a new view is supplied',()=>{
  const v=clean(writePoints(clean(cutStroke(prism(),K.circle,1)),[[8,6],[10,6]]))
  const partial=clean(removeContour({...v,current:1})),draft=run(partial)
  assert.equal(draft.body.t.length,0)
  assert.match(draft.note,/Вырез сохранён/)
  const back=clean(writePoints(clean(viewStroke(partial,0)),[[0,8.5],[8.5,17],[17,8.5],[8.5,0]]))
  near(run(back).body.volume,run(v).body.volume)
})
test('A sphere traced in any winding order matches all 12 stations in 09-3 and their circle depths',()=>{
  const v=sphere(),spec=find('09-3'),reference=solve(spec,defaults(spec)),front=reference.draw(1)
  for(const outline of [[[13,7],[-7,7],[4,-7]],[[4,-7],[-7,7],[13,7]]]){
    const r=run(writePoints(v,outline))
    assert.equal(r.markers.length,24)
    near(r.body.volume,reference.body.volume,.02)
    for(let i=1;i<=12;i++){
      const a=r.markers.find(q=>q.name===String(i)).p,b=r.markers.find(q=>q.name===i+'′').p
      const p=front.grips.find(q=>q.label===String(i)).p
      near(p[0],a[0]);near(p[1],-a[2]);near(a[1],-b[1])
      near(Math.hypot(...a),15);near(Math.hypot(...b),15)
    }
  }
})
test('Dragging an intermediate point in 09-3 leaves the triangle and solid unchanged in all three views',()=>{
  const t=find('09-3'),base=createProject(t),r=solve(t,base.values)
  const grips=r.draw(1).grips.filter(g=>g.label==='3')
  assert.equal(grips.length,3)
  for(const grip of grips){
    const patch=grip.change(.5,-.3)
    assert.deepEqual(Object.keys(patch),['rim2_2'])
    const next=parseProject(JSON.stringify({...base,values:{...base.values,...patch}}))
    const rr=solve(t,next.values)
    near(r.body.volume,rr.body.volume)
    const [x,y]=rr.draw(1).grips.find(g=>g.label==='3').p
    near((x+4)*14,(-y+7)*11)
    assert.ok(dist([x,y],r.draw(1).grips.find(g=>g.label==='3').p)>.01)
  }
})
test('Surface picks do not float in empty holes. Edits and deleted automatic points survive JSON',()=>{
  const v=sphere(),r=run(v)
  assert.equal(pickSurface(r,0,[0,0]).length,0)
  const hits=pickSurface(r,0,[8,-1])
  assert.equal(hits.length,2)
  const pair=run(project(dropMarkers(v,hits)))
  assert.equal(pair.markers.length,26)
  const m=pair.markers.find(m=>m.name==='13′')
  assert.ok(m.p[1]<0)
  const changed=dropMarkers(dropMarkers(v,hits),[pickSurface(r,0,[9,2]).at(-1)],m.uid)
  const after=run(project(changed))
  near(after.body.volume,r.body.volume)
  near(after.markers.find(p=>p.uid===m.uid).p[0],9)
  const hidden=removeMarker(removeMarker(changed,m.uid),r.markers[0].uid)
  const shown=run(project(hidden))
  assert.equal(shown.markers.length,24)
  assert.ok(!shown.markers.some(p=>p.uid===r.markers[0].uid||p.uid===m.uid))
  assert.deepEqual(run(project(resetMarkers(hidden))).markers,r.markers)
})
test('Scan a closed border through crossed axis lines and a lighting gradient. Reject blank paper',()=>{
  const w=240,h=180
  const raster=fn=>Uint8Array.from({length:w*h},(_,i)=>{
    const x=i%w-120,y=Math.floor(i/w)-90
    return fn(x,y)||x===0||y===0?37:195+Math.round(x/4)
  })
  const ring=scanOutline(w,h,raster((x,y)=>Math.abs(Math.hypot(x,y)-61)<2))
  assert.equal(ring.kind,'circle');near(ring.width,122,3)
  const rect=scanOutline(w,h,raster((x,y)=>Math.abs(Math.max(Math.abs(x)-75,Math.abs(y)-50))<2))
  assert.equal(rect.kind,'rectangle');near(rect.width,150,3);near(rect.height,100,3)
  const diamond=scanOutline(w,h,raster((x,y)=>Math.abs(Math.abs(x)+Math.abs(y)-65)<3))
  assert.equal(diamond.kind,'profile');assert.equal(diamond.points.length,4)
  assert.throws(()=>scanOutline(w,h,new Uint8Array(w*h).fill(200)),/контур не найден/)
})
test('Manual photo dimensions retain the calibrated centre, handedness and plane',()=>{
  const scan={kind:'rectangle',points:[[10,20],[110,70]],width:100,height:50}
  const photo={pin:[10,20],at:[70,60],ratio:.5,angle:0}
  for(const p of [0,1,2]){
    const pts=calibratedPoints({scan,origin:[0,0],scale:1},photo,p,40,24)
    near(pts[1][0]-pts[0][0],p===2?40:-40)
    near(pts[1][1]-pts[0][1],p===0?24:-24)
    near((pts[0][0]+pts[1][0])/2,p===2?95:45)
    const v=clean(scannedValues(blank(),p,OUTLINE,scan.kind,pts))
    assert.equal(strokeInfo(v).plane,p)
  }
})
