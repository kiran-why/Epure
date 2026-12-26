
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import DxfParser from 'dxf-parser'
import {initKernel} from '../src/solid.ts'
import {find,entries,examples} from '../src/catalog.ts'
import {sheet,solve,defaults,defaultsPage,updateSchema,sizes,visible} from '../src/task.ts'
import {bounds} from '../src/math.ts'
import {extent,pens} from '../src/plot.ts'
import {setLanguage} from '../src/language.ts'
import {supported} from '../src/lettering.ts'
import {collisions} from '../src/layout.ts'
import {svgFile,pdf,stl,dxf,paperPen,escapeHTML} from '../src/output.ts'

await initKernel()
const font=readFileSync('assets/drawing.ttf','base64')
const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,`${a} ≠ ${b}`)
function checkSheet(p,id){
  const [x,y,X,Y]=bounds(p.items.flatMap(extent))
  near(x,20);near(y,5);near(X,p.width-5);near(Y,p.height-5)
  const axes=p.items.filter(it=>it.layer==='coord')
  if(p.task.isometric){
    assert.deepEqual(axes.filter(it=>it.type==='label').map(it=>it.text),['X','Y','Z','O'],id)
    const vectors=axes.filter(it=>it.type==='line'&&it.pts.length===2).map(({pts:[[x,y],[u,v]]})=>[u-x,v-y])
    assert.equal(vectors.length,3)
    for(const [i,[x,y]] of vectors.entries()){
      const [u,v]=vectors[(i+1)%3]
      near((x*u+y*v)/Math.hypot(x,y)/Math.hypot(u,v),-.5)
    }
  }else{
    const [left,top,bottom,right,origin]=axes.filter(it=>it.type==='label')
    assert.deepEqual([left.text,top.text,bottom.text,right.text,origin.text],['X','Z','Y','Y','O'],id)
    assert.ok(left.p[0]<origin.p[0]&&origin.p[0]<right.p[0],id)
    assert.ok(top.p[1]<origin.p[1]&&origin.p[1]<bottom.p[1],id)
    const miter=axes.filter(it=>it.type==='line'&&it.pts.length===2).find(({pts:[a,b]})=>
      b[0]>a[0]&&Math.abs((b[0]-a[0])-(b[1]-a[1]))<1e-5)
    assert.ok(miter,id+' needs a 45° depth transfer')
  }
  assert.ok(p.items.every(it=>it.type!=='label'||supported(it.text)),id+' unsupported glyph')
  assert.ok(p.grips.every(g=>g.p.every(Number.isFinite)),id+' invalid grip')
  assert.ok(p.items.every(it=>extent(it).every(pt=>pt.every(Number.isFinite))),id+' invalid point')
}
function overlaps(p){
  const items=p.items.filter(it=>it.layer!=='frame'&&!['axis','guide','hatch','aux'].includes(it.pen))
  const issues=[]
  for(const it of items)if(it.type==='label'){
    for(const other of collisions(it,items,.07))issues.push([it.text,other.text??other.pen])
  }
  return issues
}
test('every catalogue drawing fits its page in Russian and English',()=>{
  for(const t of examples)for(const source of [t.source,t.example])if(source){
    assert.match(source[0],/^Материалы\//)
    if(existsSync('Материалы'))assert.ok(existsSync(source[0]),source[0])
  }
  try{
    for(const lang of ['ru','en']){
      setLanguage(lang)
      for(const t of entries){
        const result=solve(t,defaults(t))
        if(t.id!=='sketch')assert.ok(result.body.volume>0,t.id)
        for(const format of Object.keys(sizes)){
          const p=sheet(t,result,{...defaultsPage,format})
          const label=[lang,t.id,format].join(' ')
          assert.deepEqual([p.width,p.height],sizes[format])
          checkSheet(p,label)
          assert.deepEqual(overlaps(p),[],label)
        }
      }
    }
  }finally{setLanguage('ru')}
})
test('net labels clear the rim and base for 8–32 divisions on both bodies',()=>{
  const t=find('net')
  for(const type of [0,1])for(const n of [0,1,2,3,4])for(const method of [0,1]){
    const v={...defaults(t),type,n,method,h:type?100:80}
    const result=solve(t,v),p=sheet(t,result,defaultsPage)
    assert.deepEqual(overlaps(p),[],JSON.stringify({type,n,method}))
    assert.ok(p.grips.length>[8,12,16,24,32][n]*2)
  }
})
test('a tracing sheet changes ink only and preserves layer selection, geometry and scale',()=>{
  const t=find('09-3'),r=solve(t,defaults(t))
  const p=sheet(t,r,defaultsPage),trace=sheet(t,r,{...defaultsPage,trace:true})
  assert.equal(p.ink,0);assert.equal(trace.ink,42)
  assert.equal(p.scale,trace.scale)
  assert.deepEqual(p.items,trace.items)
  for(const it of trace.items){
    const pen=paperPen(it,trace.ink)
    near(pen.width,.12)
    assert.equal(pen.fill,false)
    assert.equal(pen.dash,pens[it.pen][3])
    assert.equal(pen.color,['aux','guide'].includes(it.pen)?'#a9a9a9':'#949494')
    assert.equal(paperPen(it).width,pens[it.pen][0])
  }
  assert.ok(pens.main[0]>4*pens.guide[0])
  assert.ok(visible(trace,{guide:false,frame:false},2).every(it=>it.step<=2&&it.layer!=='frame'&&it.layer!=='guide'))
  const xml=svgFile(trace,{guide:false},font)
  assert.match(xml,/width="420mm" height="297mm"/)
  assert.doesNotMatch(xml,/data-layer="guide"|NaN|Infinity/)
  assert.match(xml,/stroke="#949494" stroke-width="0\.12"/)
  assert.match(xml,/stroke-dasharray="3.6 1.6"/)
  assert.equal(escapeHTML('A&B <Z> "X"'), 'A&amp;B &lt;Z&gt; &quot;X&quot;')
})
test('multi-page PDF retains millimetre sizes, physical tracing width and normal contours',()=>{
  const t=find('09-3'),r=solve(t,defaults(t))
  const pages=['A4','A3','A2'].map((format,i)=>({page:sheet(t,r,{...defaultsPage,format,trace:i===0}),layers:{}}))
  const bytes=pdf(pages,font)
  const s=Buffer.from(bytes).toString('latin1')
  assert.match(s,/^%PDF-/)
  const sizes=[...s.matchAll(/\/MediaBox \[0\.? 0\.? ([\d.]+) ([\d.]+)\]/g)]
  assert.equal(sizes.length,3)
  for(const [i,{page}] of pages.entries()){
    near(+sizes[i][1]*25.4/72,page.width)
    near(+sizes[i][2]*25.4/72,page.height)
  }
  const streams=[...s.matchAll(/\nstream\n([\s\S]*?)\nendstream/g)]
  const widths=[0,1,2].map(i=>[...inflateSync(Buffer.from(streams[i][1],'latin1')).toString('latin1').matchAll(/([\d.]+) w\n/g)].map(m=>Number(m[1])*25.4/72))
  assert.ok(widths[0].length>2)
  for(const w of widths[0].slice(1))near(w,.12)
  assert.ok(widths[1].some(w=>Math.abs(w-.63)<1e-5))
  assert.ok(widths[2].some(w=>Math.abs(w-.13)<1e-5))
})
test('CAD export remains full size in mm and the STL face data are readable',()=>{
  const t=find('09-3'),r=solve(t,defaults(t))
  const p=sheet(t,r,{...defaultsPage,scale:2.5,trace:true})
  const content=dxf(p,{guide:false})
  const doc=new DxfParser().parseSync(content)
  assert.equal(doc.header.$INSUNITS,4)
  assert.equal(doc.header.$LTSCALE,1/2.5)
  assert.ok(doc.entities.every(e=>e.layer!=='GUIDE'))
  assert.ok(doc.entities.some(e=>e.type==='CIRCLE'&&e.radius===15))
  assert.ok(doc.entities.some(e=>e.lineType==='DASHED'))
  assert.equal(dxf({...p,ink:0},{guide:false}),content)
  const data=stl(r.body),view=new DataView(data.buffer)
  assert.equal(data.length,84+50*r.body.t.length)
  assert.equal(view.getUint32(80,true),r.body.t.length)
  for(const [i,tri] of r.body.t.entries()){
    const expected=[...r.body.normals[i],...tri.flatMap(j=>r.body.v[j])]
    expected.forEach((n,k)=>near(view.getFloat32(84+50*i+4*k,true),n,.0001))
  }
})
test('switching tools covers each section mode, body of revolution, facet cut and intersection method',()=>{
  for(const [id,settings] of Object.entries({
    coordinates:{kind:6},part:{section:10},rotation:{shape:5,form:7},
    facets:{kind:3,base:5,cutShape:6},intersection:{pair:4,lateral:2,axisPlane:4}
  })){
    const t=find(id)
    const options=Object.entries(settings).reduce((prev,[key,count])=>prev.flatMap(
      p=>Array.from({length:count},(_,i)=>({...p,[key]:i}))),[{}])
    for(const patch of options){
      const initial={...defaults(t),...patch}
      if(patch.pair)for(const k of Object.keys(initial))if(/^station\d+$/.test(k))delete initial[k]
      const v=updateSchema(t,initial)
      const r=solve(t,v),p=sheet(t,r,defaultsPage)
      const name=id+' '+JSON.stringify(patch)
      checkSheet(p,name)
      if(['part','rotation','facets'].includes(id))assert.deepEqual(overlaps(p),[],name)
    }
  }
})
