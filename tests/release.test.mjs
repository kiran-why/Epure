import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {initKernel} from '../src/solid.ts'
import {albumSet,examples,find,quickVariants,siblings,titleTasks} from '../src/catalog.ts'
import {createProject,parseProject,saveProject,restore,albumProjects} from '../src/store.ts'
import {defaults,defaultsPage,solve,sheet,updateSchema,visible,photos} from '../src/task.ts'
import {paperPen,svgFile,pdf,dxf} from '../src/output.ts'
import {setLanguage} from '../src/language.ts'
import {boardAxes,boardScale,Board} from '../src/board.ts'
import {catalog,fields,studio,exportsUI} from '../src/ui.ts'
import {guide} from '../src/guide.ts'
import {netDimensions,development,convertNet} from '../src/net.ts'
import {extent} from '../src/plot.ts'
import {bounds} from '../src/math.ts'
import {lettering} from '../src/titleLetters.ts'
import {writePoints,chooseTool,strokeInfo,K} from '../src/sketch.ts'

await initKernel()
const near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,String(a)+' differs from '+b)
const loadSheet=p=>sheet(find(p.id),solve(find(p.id),p.values),p.options)
const font=readFileSync('assets/drawing.ttf','base64')

test('Only photographed handouts are listed, in number and album order',()=>{
  assert.deepEqual(quickVariants,['04','09','13','15','21','24'])
  assert.equal(examples.length,33)
  assert.deepEqual(albumSet('15',2).map(t=>t.id),['15-d1','15-d2'])
  if(existsSync('Материалы'))assert.ok(Object.values(photos).every(existsSync))
  for(const v of quickVariants){
    const html=catalog(v)
    assert.doesNotMatch(html,/Без номера|Стрельников|Пособие|NaN/)
    assert.deepEqual(Array.from(html.matchAll(/data-id="([^"]+)"/g),m=>m[1]),albumSet(v).map(t=>t.id))
    for(const n of [1,2]){
      const tasks=albumSet(v,n)
      assert.equal(html.includes('href="#title-'+n+'"'),!!tasks.length)
      assert.ok(tasks.every(t=>t.source[0].includes('/Варианты/'+v+'/')))
      assert.ok(tasks.every((t,i)=>!i||Number(tasks[i-1].no)<Number(t.no)))
    }
  }
  assert.equal(restore(find('09-1')).id,'09-1')
  assert.equal(parseProject(JSON.stringify({...createProject(find('pentagon')),id:'extra-2'})).id,'pentagon')
})
test('Handout actions require an embedded image and do not appear in public builds',()=>{
  const sample=find('09-1')
  const markup=t=>fields(t,createProject(t),solve(t,defaults(t)))
  const previous=globalThis.RES
  try{
    globalThis.RES={photos:{}}
    for(const t of [...examples,...titleTasks,find('net')])
      assert.doesNotMatch(markup(t),/data-a="(?:source|example|givenPhoto)"/,t.id)
    globalThis.RES.photos[sample.source[0]]='embedded'
    assert.match(markup(sample),/data-a="source"/)
    globalThis.RES.photos[photos.netInput]='embedded'
    assert.match(markup(find('net')),/data-a="givenPhoto"/)
  }finally{
    if(previous===undefined)delete globalThis.RES
    else globalThis.RES=previous
  }
})
test('Help contains explanations and topic navigation in both languages, without exercise launchers',()=>{
  for(const lang of ['ru','en']){
    setLanguage(lang)
    for(let i=0;i<15;i++){
      const html=guide(i)
      assert.equal((html.match(/<li>/g)||[]).length,4)
      assert.doesNotMatch(html,/data-a="(?!topic-\d{1,2}")|href=|Открыть вариант|Open variant/i)
      if(i===7)assert.match(html,/F11/)
    }
  }
  setLanguage('ru')
})
test('Handout 21 uses its own table, through openings, specified diameters and the notebook development',()=>{
  assert.deepEqual(albumSet('21').map(t=>t.id),['21-1','21-1i','21-2','21-3','21-4','21-5'])
  const prism=find('21-2'),v=defaults(prism),m=solve(prism,v).body
  const full=v.w*v.d*v.h/2
  assert.ok(m.volume<full&&m.volume>0)
  assert.ok(solve(prism,{...v,u:v.u+1}).body.volume<m.volume)
  const cylinder=find('21-3'),job=createProject(cylinder)
  const page=loadSheet(job)
  assert.equal(page.scale,2)
  assert.ok(page.items.some(i=>i.pen==='hatch'))
  assert.ok(page.items.some(i=>i.pen==='hidden'))
  const {r,r2,d}=defaults(find('21-4'))
  assert.deepEqual([2*r,2*r2,d],[50,25,r-r2])
  const labels=loadSheet(createProject(find('21-5'))).items.filter(i=>i.type==='label').map(i=>i.text).join('|')
  assert.doesNotMatch(labels,/Условное основание/)
  assert.match(labels,/40°/)
  assert.match(labels,/70/)
})
test('Board axes, snapping, keyboard deltas and physical projections agree on all three planes',()=>{
  const task=find('sketch')
  for(const plane of [0,1,2]){
    for(const [px,step] of [[4,5],[.05,100],[200,5],[6,.05],[4,100]]){
      const grid=boardScale(210,170,420,340,px,step,plane)
      for(const ray of ['X','Y-right','Y-down','Z']){
        const tags=grid.split('data-ray="'+ray+'"').slice(1).map(s=>s.split('</g>')[0])
        assert.ok(tags.length>=1,[plane,px,step,ray].join(' '))
        const numbers=tags.map(s=>Number(s.match(/>([0-9.,]+)<\/text>/)[1].replace(',','.')))
        assert.ok(numbers.every(n=>n>0))
        if(px===4&&step===5)assert.ok(numbers.includes(10))
      }
    }
    const svg=boardAxes(210,170,420,340,plane)
    assert.match(svg,/M210 170H5l8 -4/)
    assert.match(svg,/M210 170l170 170/)
    assert.match(svg,/x="10"[^>]+>X</)
    assert.equal(svg.match(/>Y</g).length,2)
    const board=Object.assign(Object.create(Board.prototype),{origin:[210,170],pixel:4,v:{snap:5},active:plane})
    const screen=board.screen([20,10])
    assert.deepEqual(screen,[[130,210],[130,130],[290,130]][plane])
    assert.deepEqual(board.snap([screen[0]-.4,screen[1]+.8]),[20,10])
    const v=writePoints(updateSchema(task,{...defaults(task),s0_plane:plane,s0_kind:K.line,s0_level:7}),[[20,10],[35,15]])
    assert.deepEqual(strokeInfo(v).onSheet([20,10]),[[-20,10,7],[-20,7,10],[-7,20,10]][plane])
    const r=solve(task,v)
    assert.ok(r.body.xLeft)
    const g=r.draw(1)
    const label=plane===2?'1₃':'1₂'
    const moved=g.grips.find(p=>p.label===label).change(-3,0)
    assert.equal(moved.s0_u0,plane===2?17:23)
  }
})
test('Switching the development input method preserves the shape, grip positions and older saved dimensions',()=>{
  for(const id of ['09-5','21-5','net']){
    const t=find(id),base=defaults(t)
    for(const type of [0,1])for(const a of [40,-40]){
      const v={...base,a,type,h:type?100:80}
      const {r,z}=netDimensions(v)
      near(r,40);near(z,58.736974,1e-5)
      const b=updateSchema(t,convertNet(v,1)),c=updateSchema(t,convertNet(b,0))
      near(c.diameter,80);near(c.distance,70)
      const before=development(v),after=development(b)
      for(let i=0;i<=before.N;i++){
        before.developed(i).forEach((x,j)=>near(x,after.developed(i)[j]))
      }
      const g=solve(t,v).draw(1)
      near(g.grips.find(g=>g.label==='До оси').change(5,0).distance,a<0?75:65)
      const old=createProject(t)
      old.values={...b,z:52,r:35}
      delete old.values.given
      const restored=parseProject(JSON.stringify(old))
      assert.equal(restored.values.given,1)
      assert.equal(netDimensions(restored.values).z,52)
    }
    assert.throws(()=>convertNet({...base,given:1,r:40,z:44,a:0},0))
  }
})
test('Title pages fit every format, omit the drawing stamp and retain single-stroke lettering in exports',()=>{
  for(const task of titleTasks){
    const project=createProject(task)
    assert.equal(project.options.cover.include,false)
    assert.ok(!project.options.author&&!project.options.teacher&&!project.options.group)
    assert.deepEqual(siblings(task),titleTasks)
    assert.doesNotMatch(studio(task),/mode1/)
    assert.doesNotMatch(exportsUI(task),/data-a="(?:stl|batch|album1|album2)"/)
    Object.assign(project.options,{author:'Студент А. А.',teacher:'Преподаватель Б. Б.',group:'XYZ-19'})
    for(const format of ['A3','A4','A2'])for(const style of [0,1,2])for(const slant of [true,false]){
      project.options.format=format
      Object.assign(project.options.cover,{style,slant,ruling:true})
      const page=loadSheet(project)
      assert.deepEqual(bounds(page.items.flatMap(extent)),[20,5,page.width-5,page.height-5])
      assert.ok(page.items.every(i=>['frame','guide','main'].includes(i.pen)))
      assert.ok(page.items.some(i=>i.pen==='guide'))
      assert.ok(page.items.filter(i=>i.pen==='main').every(i=>i.weight>0))
      assert.ok(page.items.every(i=>paperPen(i,40).width===.12))
      assert.ok(visible(page,{},2).length<visible(page,{},4).length)
    }
    const json=JSON.stringify(project)
    assert.deepEqual(parseProject(json),project)
    const page=loadSheet(project),svg=svgFile(page,project.layers,font)
    assert.match(svg,/stroke-linecap="round"/)
    assert.match(dxf(page,{}),/LWPOLYLINE/)
    assert.ok(pdf([{page,layers:{}}],font).length>4000)
    project.options.cover.school='"><a href=xxx>'
    assert.doesNotMatch(fields(task,project,solve(task,{})),/<a href=xxx/)
    assert.throws(()=>loadSheet(project),/титульного листа/)
  }
})
test('Title lettering supports all Cyrillic and Latin letters, strokes have the requested slope',()=>{
  const letters='АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const {paths}=lettering(letters+' '+letters.toLowerCase(),20,0,true)
  assert.ok(paths.flat(2).every(Number.isFinite))
  const [[p,q]]=lettering('I',20,1,true).paths
  near(Math.atan2(p[1]-q[1],q[0]-p[0])*180/Math.PI,75)
  const v=lettering('I',20,1,false)
  near(v.weight,20/14);near(v.paths[0][1][0],0)
})
test('Opted-in title pages open only their own albums, in the correct order',()=>{
  const names=(v,n=0)=>albumProjects(v,n).map(p=>p.id)
  const original=names('09')
  for(const task of titleTasks){
    const p=createProject(task)
    p.options.cover.include=true
    saveProject(p)
  }
  assert.deepEqual(names('09'),['title-1',...original.slice(0,6),'title-2',...original.slice(6)])
  assert.deepEqual(names('09',2),['title-2',...original.slice(6)])
  assert.equal(names('04')[0],'title-2')
  assert.equal(names('21')[0],'title-1')
  assert.deepEqual(names('21',2),[])
})
