import test from 'node:test'
import assert from 'node:assert/strict'
import {find,examples} from '../src/catalog.ts'
import {initKernel} from '../src/solid.ts'
import {Plot} from '../src/plot.ts'
import {solve,sheet,visible} from '../src/task.ts'
import {createProject,parseProject} from '../src/store.ts'
import {checkPrint,printMessages,sheetLayers} from '../src/preflight.ts'
import {inputValues,inputFields,modelValues,legacyShaft,readings} from '../src/measurement.ts'
import {plus,times,minus,dist,dot} from '../src/math.ts'
import {collisions} from '../src/layout.ts'
import {setLanguage} from '../src/language.ts'
import {printer,fieldGroups,dimensionSummary} from '../src/ui.ts'
import {front,side,pickingRay} from '../src/project.ts'
import {svgContent} from '../src/output.ts'

await initKernel()
const make=id=>createProject(find(id))
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`)
function result(id,patch={},k=1){
  const p=make(id),t=find(id)
  Object.assign(p.values,patch)
  const model=solve(t,p.values),g=model.draw(k)
  return {g,model,p,labels:g.items.filter(i=>i.layer==='dim'&&i.type==='label').map(i=>i.text)}
}
const arrows=g=>g.items.filter(it=>it.pen==='dim'&&it.type==='line'&&it.fill&&it.pts.length===3)
function verifyDiameter(g,p,r){
  const tips=arrows(g).filter(it=>Math.abs(dist(it.pts[0],p)-r)<1e-6)
  assert.equal(tips.length,2,'two tips on the measured circle')
  const [u,v]=tips.map(it=>it.pts[0])
  close(dist(u,v),2*r)
  close(dist(times(plus(u,v),.5),p),0)
  for(const {pts:[tip,left,right]} of tips){
    const shaft=minus(times(plus(left,right),.5),tip)
    close(Math.abs(dot(shaft,minus(tip,p))),3.6*r)
    assert.ok(dot(shaft,minus(tip,p))>0)
  }
}
test('diameters span the measured circle, arrows and shelves stay paper-sized',()=>{
  for(const k of [.25,.5,1,2,4])for(const dir of [-1,1]){
    const g=new Plot(k)
    g.diameter([3,4],3,[18*dir,-15],5)
    verifyDiameter(g,g.pt([3,4]),3*k)
    const labels=g.items.filter(it=>it.type==='label')
    assert.deepEqual(labels.map(l=>l.text),['Ø6','5 отв.'])
    close(labels[0].p[0],labels[1].p[0])
    close(labels[1].p[1]-labels[0].p[1],6)
    const h=new Plot(k)
    h.radius([0,0],5,[10,15],dir<0)
    assert.equal(arrows(h).length,1)
    const tip=arrows(h)[0].pts[0]
    close(dist([0,0],tip),5*k);close(3*tip[0]-2*tip[1],0)
  }
})
test('09 shaft: full diameter, remaining height and section offsets follow independent values',()=>{
  for(const [d,cut,j,hole,k] of [[40,9,25,7,1],[46,10,29,8,.5],[50,12,32,9,2]]){
    const {g,p,labels}=result('09-d1',{d,cut,j,hole},k),v=p.values
    const N=v.l+v.start+v.n/2,L=v.l+v.m+v.b,M=[k*N,k*d+46],F=[k*(L+j/2)+37,M[1]]
    verifyDiameter(g,M,k*d/2)
    verifyDiameter(g,[k*(L-v.end),0],k*hole/2)
    assert.ok(labels.includes(String(d-cut))&&labels.includes('Ø'+d)&&labels.includes('Ø'+hole))
    const vertical=g.items.filter(it=>it.type==='label'&&it.layer==='dim'&&it.angle===-90)
    assert.deepEqual(vertical.map(it=>it.text),[String(v.h),'Ø'+j,String(d-cut)])
    close(vertical.at(-1).p[1],M[1]+k*cut/2)
    const chords=g.items.filter(it=>it.pen==='main'&&it.type==='line'&&it.pts.length===2&&it.pts[0][0]<F[0]&&it.pts[1][0]>F[0])
    assert.equal(chords.length,2)
    for(const line of chords)for(const pt of line.pts){
      close(dist(pt,F),k*j/2);close(Math.abs(pt[1]-F[1]),k*hole/2)
    }
    assert.equal(readings(p).rows.at(-1)[1],String(hole/2).replace('.',',')+' мм')
    assert.equal(labels.length,12)
  }
})
test('09 base: different bores, depths, spans and quarter-round dimensions',()=>{
  const {g,labels}=result('09-d2')
  assert.equal(labels.filter(x=>x==='11').length,1)
  assert.equal(labels.filter(x=>x==='26').length,2)
  assert.equal(labels.filter(x=>x==='Ø11').length,2)
  for(const txt of ['32','54','80','46','Ø6','9','R5','R3,5','5 отв.','2 отв.'])assert.ok(labels.includes(txt),txt)
  assert.ok(labels.every(x=>!x.includes('×R')&&!x.includes('×Ø')&&!x.includes('h9')))
  verifyDiameter(g,[0,66],5.5);verifyDiameter(g,[27,66],3)
  const changed=result('09-d2',{outer:28,inner:17,bottom:33,wall:8,under:7,top:8,fillet:4.5,counter:12})
  for(const x of ['56','34','30','12','7','8','R4,5','Ø12'])assert.ok(changed.labels.includes(x),x)
  assert.equal(changed.labels.filter(x=>x==='Ø12').length,2)
  assert.throws(()=>result('09-d2',{under:16}))
})
test('09 broken section rotates hole and applies right radii and side reference only once',()=>{
  for(const e of [22,23,25]){
    const {g,labels,p}=result('09-d3',{e})
    const {a,l,b,r,t}=p.values,x=a-Math.hypot(a,e)
    assert.ok(g.items.some(it=>it.pen==='axis'&&it.pts?.every(pt=>Math.abs(pt[0]-x)<1e-7)))
    assert.ok(g.items.some(it=>it.pen==='guide'&&it.pts?.length>6&&Math.abs(it.pts.at(-1)[0]-x)<1e-7))
    assert.ok(labels.includes('R'+(e-b))&&!labels.some(x=>/×R/.test(x)))
    const width=g.items.find(it=>it.text===2*(e+r)+'*'),thickness=g.items.find(it=>it.text===String(t))
    assert.ok(width.p[0]>l&&thickness.p[0]>width.p[0]+e+r)
    assert.equal(labels.filter(x=>x==='2 отв.').length,2)
    const page=sheet(find(p.id),solve(find(p.id),p.values),p.options)
    assert.equal(visible(page,p.layers).filter(i=>i.text==='* Размеры для справок.').length,1)
    assert.ok(!visible(page,{dim:false}).some(i=>i.text?.includes('*')))
  }
})
test('paper values round-trip, preserve shoulder dimensions and support existing projects',()=>{
  for(const id of ['09-d1','09-d2','09-d3','shaft','base','bracket']){
    const p=make(id),v=inputValues(p)
    assert.deepEqual(modelValues(p,v),p.values)
    assert.equal(inputFields(find(id),p).length,Object.keys(v).length)
    assert.match(fieldGroups(find(id),p),/measurePaper/)
    p.options.modelInputs=true
    assert.deepEqual(inputValues(parseProject(JSON.stringify(p))),p.values)
  }
  const p=make('09-d1')
  assert.equal(inputValues(p).b,112)
  assert.equal(inputValues(p).cut,31)
  const values=modelValues(p,{...inputValues(p),m:63,cut:30})
  assert.equal(values.b,18);assert.equal(values.cut,10)
  assert.throws(()=>modelValues(p,{...inputValues(p),cut:40}))
  Object.assign(p.values,{l:30,m:56,start:24,n:12,hole:6})
  const original=parseProject(JSON.stringify(p))
  assert.ok(legacyShaft(original))
  assert.equal(inputValues(original).b,106)
  assert.match(dimensionSummary(original),/useSheetValues/)
  assert.equal(original.values.hole,6)
  const base=make('09-d2'),a=modelValues(base,{...inputValues(base),wall:24,p:29,outer:56})
  assert.equal(a.wall,11);assert.equal(a.p,20);assert.equal(a.outer,28)
  const bracket=make('09-d3'),b=modelValues(bracket,{...inputValues(bracket),e:46,h:35})
  assert.equal(b.e,23);assert.equal(b.h,23)
})
test('print review detects lost layers, labels over geometry, auxiliaries and paper scaling',()=>{
  const p=make('09-d2'),t=find(p.id),r=solve(t,p.values)
  p.options.material='Сталь 20';p.options.organization='Кафедра';p.options.group='123'
  const page=sheet(t,r,p.options)
  assert.deepEqual(parseProject(JSON.stringify(p)).options,p.options)
  const print=visible(page,p.layers,4,true)
  for(const text of ['Сталь 20','Кафедра','123'])assert.ok(print.some(it=>it.text===text))
  assert.ok(!print.some(it=>it.layer==='coord'||it.layer==='guide'))
  assert.ok(print.some(i=>i.layer==='axis')&&print.some(i=>i.layer==='hatch'))
  assert.deepEqual(printMessages(checkPrint(page,p.layers)),[])
  p.layers={dim:false,axis:false,coord:true,hatch:false,frame:false}
  assert.deepEqual(checkPrint(page,p.layers).missing.sort(),['axis','dim','hatch'])
  assert.match(printer(p,page),/sheetLayers/)
  p.layers=sheetLayers(p.layers)
  assert.equal(p.layers.frame,false)
  assert.deepEqual(printMessages(checkPrint(page,p.layers)),[])
  p.options.format='A4'
  const small=sheet(t,r,p.options)
  assert.ok(checkPrint(small,p.layers).scale)
  assert.match(printer(p,small),/sheetA3/)
  const text=print.find(it=>it.text==='R5'),[x,y]=text.p
  page.items.push({type:'line',pen:'main',layer:'main',step:4,pts:[[x-10,y],[x+10,y]],fill:false,closed:false})
  assert.ok(checkPrint(page,p.layers).clashes.includes('R5'))
})
test('new parts have real through openings, blind holes and an open-bottom cavity',()=>{
  const lid=result('15-d2'),v=lid.p.values
  const ray=pickingRay(lid.model.body,front)
  assert.ok(ray([0,-10]).length===0)
  assert.ok(ray([0,-30]).length>=4)
  for(const n of ['Ø6','4 отв.','2 отв.','□30','7','R25'])assert.ok(lid.labels.includes(n))
  assert.throws(()=>result('15-d2',{depth:29}))
  const shaft=result('15-d1')
  const shoulder=pickingRay(shaft.model.body,front)
  close(shoulder([51,0])[0][1],13,.02)
  close(shoulder([48-2,0])[0][1],17.5,.02)
  assert.ok(shaft.labels.includes('30,5'))
  const housing=result('housing'),sideRay=pickingRay(housing.model.body,side)
  assert.ok(sideRay([0,-23]).length>=4&&sideRay([0,-28]).length===2)
  const aligned=housing.g.items.find(i=>i.text==='43')
  assert.ok(aligned.angle<-44&&aligned.angle>-46)
  assert.equal(collisions(aligned,housing.g.items.filter(i=>!['guide','aux'].includes(i.pen)),.07).length,0)
  assert.match(svgContent([aligned]),/rotate\(-45/)
  assert.throws(()=>result('housing',{depth:30}))
})
test('all photographed machine drawings export with dimension, axis and hatch layers in both languages',()=>{
  try{
    for(const lang of ['ru','en']){
      setLanguage(lang)
      for(const t of examples.filter(t=>t.material).concat(find('housing'))){
        const p=createProject(t),page=sheet(t,solve(t,p.values),p.options)
        const check=checkPrint(page,p.layers)
        assert.deepEqual(check.missing,[],t.id);assert.deepEqual(check.clashes,[],t.id)
        const out=visible(page,p.layers,4,true)
        for(const layer of ['dim','hatch','axis'])assert.ok(out.some(i=>i.layer===layer),t.id)
        if(lang==='en')assert.ok(!out.some(it=>it.layer==='dim'&&/[А-Яа-яЁё]/.test(it.text||'')),t.id)
      }
    }
  }finally{setLanguage('ru')}
})
