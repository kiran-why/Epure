import test from 'node:test'
import assert from 'node:assert/strict'
import {initKernel} from '../src/solid.ts'
import {find,examples} from '../src/catalog.ts'
import {sheet,solve,defaultsPage,defaults,visible} from '../src/task.ts'
import {createProject,parseProject,restore,saveProject} from '../src/store.ts'
import {svgFile,dxf} from '../src/output.ts'
import {engraving,plateCount} from '../src/cover.ts'
import {crimson,wordmark} from '../src/wordmark.ts'
import {catalog} from '../src/ui.ts'
import {setLanguage,tr} from '../src/language.ts'

await initKernel()
const draw=(id,opts={},changes={})=>{
  const task=find(id),r=solve(task,{...defaults(task),...changes})
  return sheet(task,r,{...defaultsPage,...opts})
}
const marks=p=>p.items.filter(i=>i.type==='label'&&i.layer==='mark').map(i=>i.text)

test('Four photographed pyramid tables each drive a pair of independent drawings',()=>{
  const all=examples.filter(t=>t.shared&&!t.isometric)
  assert.deepEqual(all.map(t=>t.variant),['09','15','21','24'])
  assert.equal(new Set(all.map(t=>JSON.stringify(defaults(t)))).size,4)
  for(const t of all){
    const iso=find(t.id+'i'),v=defaults(t)
    assert.ok(iso.isometric&&iso.shared===t.id)
    assert.deepEqual(defaults(iso),v)
    const epure=solve(t,v),model=solve(iso,v)
    assert.deepEqual(epure.table,model.table)
    assert.ok(Math.abs(epure.body.volume-model.body.volume)<1e-6)
    assert.equal(epure.draw(1).grips.length,12)
    assert.equal(model.draw(1).grips.length,4)
    const labels=marks(draw(t.id))
    for(const plane of ['₁','₂','₃'])for(const letter of 'ABCD')
      assert.ok(labels.some(m=>m.includes(letter+plane)))
  }
  for(const [id,rows] of Object.entries({
    '21':[[121,50,0,135],[38,107,46,19],[74,5,40,0]],
    '09':[[116,52,0,72],[10,80,44,86],[90,26,82,108]],
    '15':[[120,50,0,70],[90,25,85,110],[10,80,50,85]],
    '24':[[116,51,0,136],[75,5,38,45],[39,108,46,19]]
  }))assert.deepEqual(Object.values(defaults(find(id+'-1'))),rows.flat())
})
test('edits travel in both directions without copying print options or changing other variants',()=>{
  const a=find('09-1'),b=find('09-1i')
  const first=createProject(a)
  first.values.y1=58
  first.options.printGuides=false
  first.options.code='ABC'
  saveProject(first)
  const second=restore(b)
  assert.equal(second.values.y1,58)
  assert.equal(second.options.code,'')
  assert.equal(second.options.printGuides,true)
  second.values.z2=74
  second.options.format='A4'
  saveProject(second)
  assert.equal(restore(a).values.z2,74)
  assert.equal(restore(a).options.format,'A3')
  assert.equal(restore(a).options.printGuides,false)
  assert.deepEqual(restore(find('15-1')).values,defaults(find('15-1')))
})
test('album notation keeps paired points distinct and collapses a tangent to one point',()=>{
  const prism=marks(draw('09-2'))
  for(const s of ['1₂','2₂','2₁(D₁)','2′₁(D′₁)','2₃','2′₃','5₃(1₃)','5′₃(1′₃)','5₁(4₁)','A₃(A′₃)'])assert.ok(prism.includes(s),s)
  assert.ok(!prism.some(s=>s.includes('2′₂')))
  const sphere=draw('09-3')
  assert.ok(sphere.items.filter(i=>i.layer==='aux'&&i.type==='circle').length>=3)
  for(let j=1;j<=12;j++){
    assert.equal(sphere.grips.filter(grip=>grip.label===String(j)).length,3)
    assert.equal(sphere.grips.filter(grip=>grip.label===j+'′').length,2)
  }
  const tangent=draw('24-3')
  assert.equal(tangent.grips.filter(g=>g.label==='1′').length,0)
  assert.equal(tangent.grips.filter(g=>g.label==='1').length,3)
  const crossing=draw('09-4')
  assert.ok(crossing.items.filter(i=>i.layer==='aux'&&i.type==='circle').length>=3)
  assert.equal(crossing.grips.filter(g=>g.label==='2′').length,2)
})
test('paper hides selected construction layers and leaves geometry, working layers and CAD untouched',()=>{
  for(const trace of [true,false])for(const printGuides of [true,false])for(const printAux of [true,false]){
    const p=draw('09-3',{trace,printGuides,printAux})
    const working=visible(p,{}),paper=visible(p,{},4,true)
    assert.ok(working.some(i=>i.layer==='guide')&&working.some(i=>i.layer==='aux'))
    assert.deepEqual(paper.filter(i=>!['guide','aux'].includes(i.layer)),working.filter(i=>!['guide','aux'].includes(i.layer)))
    assert.equal(paper.some(i=>i.layer==='guide'),printGuides)
    assert.equal(paper.some(i=>i.layer==='aux'),printAux)
    const file=svgFile(p,{},'')
    assert.equal(file.includes('data-layer="guide"'),printGuides)
    assert.equal(file.includes('data-layer="aux"'),printAux)
    assert.ok(dxf(p,{}).includes('GUIDE'))
    assert.ok(!visible(p,{guide:false},4,true).some(i=>i.layer==='guide'))
  }
  const saved=createProject(find('09-2'))
  delete saved.options.printAux
  delete saved.options.printGuides
  assert.deepEqual(parseProject(JSON.stringify(saved)).options,defaultsPage)
})
test('catalogue uses the monochrome Crimson mark and changes the figure per visit only',()=>{
  assert.deepEqual(crimson.map(row=>row.length),[10,41,42,42,39,42,41,13])
  const plates=new Set(Array.from({length:plateCount},(_,i)=>engraving(i)))
  assert.equal(plates.size,plateCount)
  const a=catalog('09'),b=catalog('own'),c=catalog('09',true)
  assert.ok(a.includes(wordmark)&&a.includes('С нуля'))
  assert.doesNotMatch(a,/XYZ|По шагам|patrojk/i)
  assert.ok([...plates].some(art=>a.includes(art)&&b.includes(art)&&!c.includes(art)))
  setLanguage('en')
  try{assert.equal(tr('Печатать линии связи'),'Print projectors')}finally{setLanguage('ru')}
})
