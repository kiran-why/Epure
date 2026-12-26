import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {initKernel} from '../src/solid.ts'
import {examples,find,titleTasks} from '../src/catalog.ts'
import {K} from '../src/sketchTools.ts'
import {OUTLINE,THROUGH} from '../src/traceViews.ts'
import {sketchSeed} from '../src/sketchSeed.ts'
import {writePoints} from '../src/sketch.ts'
import {solve,sheet,updateSchema} from '../src/task.ts'
import {createProject,parseProject} from '../src/store.ts'
import {pdf,svgFile,dxf} from '../src/output.ts'
import {saveNotes} from './review.mjs'

await initKernel()
const font=readFileSync('assets/drawing.ttf','base64')
for(const dir of ['pdf','svg','dxf','projects'])mkdirSync('output/'+dir,{recursive:true})
function saveProject(name,project){
  const json=JSON.stringify(project,null,2)+'\n'
  const parsed=parseProject(json)
  const t=find(parsed.id)
  const page=sheet(t,solve(t,parsed.values),parsed.options)
  writeFileSync('output/projects/'+name+'.json',json)
  return {page,layers:parsed.layers}
}
const render=task=>{
  const p=saveProject(task.id,createProject(task))
  writeFileSync('output/svg/'+task.id+'.svg',svgFile(p.page,p.layers,font))
  writeFileSync('output/dxf/'+task.id+'.dxf',dxf(p.page,p.layers))
  return p
}
const pages=examples.map(render)
const sketch=find('sketch')
const pair=createProject(sketch)
pair.values=updateSchema(sketch,{...sketchSeed([
  {plane:1,kind:K.rectangle,op:0,pts:[[15,10],[55,40]],extra:{level:10,depth:30}},
  {plane:1,kind:K.sphere,op:0,pts:[[50,30],[65,30]],extra:{level:25}}
]),snap:5})
saveProject('sketch-pair',pair)
const plate=createProject(sketch)
plate.values=updateSchema(sketch,{...plate.values,paths:2,current:1,
  s0_kind:1,s0_plane:0,s0_count:2,s0_u0:0,s0_v0:0,s0_u1:100,s0_v1:50,s0_depth:25,
  s1_kind:2,s1_op:1,s1_count:2,s1_u0:50,s1_v0:25,s1_u1:60,s1_v1:25,s1_depth:25})
saveProject('sketch-plate',plate)
const ball=createProject(sketch)
ball.values=updateSchema(sketch,{...ball.values,paths:2,current:1,
  s0_kind:K.sphere,s0_plane:0,s0_count:2,s0_u0:0,s0_v0:0,s0_u1:40,s0_v1:0,
  s1_kind:K.cylinder,s1_op:1,s1_count:2,s1_u0:0,s1_v0:0,s1_u1:12,s1_v1:0,s1_level:-45,s1_depth:90})
const bore=saveProject('sketch-sphere',ball)
const cutSphere=createProject(sketch)
cutSphere.values=updateSchema(sketch,{...ball.values,paths:3,current:2,
  s2_kind:K.section,s2_plane:1,s2_keep:0,s2_count:2,s2_u0:45,s2_v0:-15,s2_u1:-45,s2_v1:15})
const slice=saveProject('sketch-section',cutSphere)
const half=saveProject('sketch-half',{...cutSphere,values:{...cutSphere.values,s2_keep:1}})
const turned=createProject(sketch)
turned.values=updateSchema(sketch,{...turned.values,s0_kind:K.revolve,s0_plane:1,s0_count:7,
  s0_u0:8,s0_v0:0,s0_u1:30,s0_v1:0,s0_u2:30,s0_v2:12,s0_u3:24,s0_v3:12,
  s0_u4:15,s0_v4:28,s0_u5:15,s0_v5:40,s0_u6:8,s0_v6:40})
const turnedPart=saveProject('sketch-revolve',turned)

function writeSet(suffix,subset){
  writeFileSync('output/pdf/Epure'+suffix+'.pdf',pdf(subset,font))
  const trace=subset.map(({page,layers})=>({page:{...page,ink:42},layers}))
  writeFileSync('output/pdf/Epure'+suffix+'-trace.pdf',pdf(trace,font))
}
writeSet('',pages)
writeSet('-Housing',[render(find('housing'))])
saveNotes(font)
for(const t of titleTasks){
  writeSet('-Title-'+t.cover,[render(t)])
  const ruled=createProject(t)
  Object.assign(ruled.options.cover,{ruling:true})
  const sample=saveProject(t.id+'-ruled',ruled)
  const trace={...sample,page:{...sample.page,ink:42}}
  writeFileSync('output/pdf/Epure-Title-'+t.cover+'-ruled-trace.pdf',pdf([trace],font))
}
function saveViews(name,strokes,settings={}){
  const project=createProject(sketch)
  let v={...project.values,...settings,paths:strokes.length,current:strokes.length-1}
  for(const [i,[plane,kind,op,points]] of strokes.entries()){
    const p='s'+i+'_'
    v=writePoints({...v,[p+'kind']:kind,[p+'plane']:plane,[p+'op']:op,[p+'depth']:0},points,i)
  }
  project.values=updateSchema(sketch,v)
  const drawing=saveProject(name,project)
  writeFileSync('output/svg/'+name+'.svg',svgFile(drawing.page,drawing.layers,font))
  writeFileSync('output/dxf/'+name+'.dxf',dxf(drawing.page,drawing.layers))
  return drawing
}
const prism=[
  [1,K.rectangle,OUTLINE,[[0,0],[90,70]]],
  [0,K.profile,OUTLINE,[[0,30],[45,0],[90,30],[45,60]]]
]
const views=saveViews('sketch-views',prism)
const windowCut=saveViews('sketch-through',[...prism,[1,K.rectangle,THROUGH,[[20,15],[70,45]]]])
const cone=saveViews('sketch-cone',[
  [1,K.profile,OUTLINE,[[80,0],[40,80],[0,0]]],
  [0,K.circle,OUTLINE,[[40,40],[80,40]]],
  [1,K.profile,THROUGH,[[55,20],[48,40],[32,40],[25,20]]]
])
const sphere=saveViews('sketch-traced-sphere',[
  [1,K.circle,OUTLINE,[[35,35],[70,35]]],
  [0,K.circle,OUTLINE,[[35,35],[70,35]]],
  [1,K.profile,THROUGH,[[57,51],[20,51],[40,18]]]
],{labels:2})
const copies=[],intersections=[]
for(const task of examples){
  const project=createProject(task),model=solve(task,project.values)
  if(!model.seed)continue
  const values=updateSchema(sketch,model.seed),check=solve(sketch,values)
  if(Math.abs(check.body.volume-model.body.volume)>.01||Math.abs(check.body.area-model.body.area)>.01)
    throw Error('Unexpected sketch geometry '+task.id)
  const name='sketch-'+task.id
  const drawing=saveProject(name,{...createProject(sketch),values})
  if(check.grid?.meeting)intersections.push(drawing)
  if(task.variant==='09'){
    copies.push(drawing)
    writeFileSync('output/svg/'+name+'.svg',svgFile(drawing.page,drawing.layers,font))
    writeFileSync('output/dxf/'+name+'.dxf',dxf(drawing.page,drawing.layers))
  }
}
writeSet('-09-Sketch',copies)
writeSet('-Intersections',intersections)
writeSet('-Views',[views,windowCut,cone,sphere])
writeSet('-Sketch',[bore,turnedPart,slice,half,views,windowCut,cone,sphere])
writeSet('-Section',[slice,half])
writeFileSync('output/svg/sketch-section.svg',svgFile(slice.page,slice.layers,font))
writeFileSync('output/dxf/sketch-section.dxf',dxf(slice.page,slice.layers))
const pyramids=pages.filter(({page})=>page.task.shared).sort((a,b)=>a.page.task.id.localeCompare(b.page.task.id))
writeSet('-Pyramids',pyramids)
const tracing9=pages.filter(p=>p.page.task.variant==='09').map(({page,layers})=>({page:{...page,ink:42,printGuides:false},layers}))
writeFileSync('output/pdf/Epure-09-trace-no-guides.pdf',pdf(tracing9,font))
for(const variant of new Set(examples.map(t=>t.variant))){
  const group=pages.filter(p=>p.page.task.variant===variant)
  writeSet('-'+variant,group)
  if(group.some(p=>p.page.task.material)&&group.some(p=>!p.page.task.material)){
    for(const album of [1,2])writeSet(`-${variant}-Album-${album}`,group.filter(p=>Boolean(p.page.task.material)===(album===2)))
  }
}
console.log('Записано листов',pages.length+titleTasks.length,'в обычном и тонком начертании')

