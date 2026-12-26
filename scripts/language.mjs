import {readFileSync,readdirSync} from 'node:fs'
import {setLanguage,tr} from '../src/language.ts'
import {initKernel} from '../src/solid.ts'
import {sketchKinds} from '../src/sketch.ts'
import {entries,find} from '../src/catalog.ts'
import {defaults,defaultsPage,updateSchema,fieldsFor,sheet,solve} from '../src/task.ts'

const missing=new Map()
const russian=/[А-Яа-яЁё]/
function check(file,txt){
  if(typeof txt!=='string')return
  const value=txt.trim()
  if(!value||value==='Русский'||!russian.test(value)||/\.(jpg|png)$/i.test(value))return
  const translation=tr(value)
  if(russian.test(translation)&&!missing.has(value))missing.set(value,file)
}

function staticAudit(){
  for(const name of readdirSync('src').filter(f=>f.endsWith('.ts')&&!/english|metrics|language|titleLetters/.test(f))){
    const source=readFileSync('src/'+name,'utf8')
    const file=name.slice(0,-3)
    for(const line of source.split('\n')){
      if(line.trimStart().startsWith('//')||file==='title'&&/school:|heading:|authorLabel:/.test(line))continue
      for(const [all,raw] of line.matchAll(/'([^'\n]+)'/g)){
        if(raw.includes('<')||raw.includes('>')||raw.includes('`')||raw.includes('${'))continue
        check(file,raw)
      }
      if(!line.includes('<'))continue
      for(const [all,raw] of line.matchAll(/>([^<>{}£`]+)</g))check(file,raw)
      for(const [all,raw] of line.matchAll(/(?:placeholder|title|aria-label|label)="([^"`£]+)"/g))check(file,raw)
    }
  }
}
async function dynamicAudit(){
  await initKernel()
  for(const t of entries) {
    const file=t.id
    for(const s of [t.name,t.title,t.prompt,t.assumption,t.short,t.material])check(file,s)
    const samples=[{}]
    const variants={intersection:{pair:4,ashape:12},part:{section:10,p0_shape:12},rotation:{shape:5,form:7},net:{type:2,method:2},sketch:{s0_kind:sketchKinds.length},coordinates:{kind:6},facets:{base:5,cutShape:6},views:{cutShape:6},'15-4':{shape:4}}
    for(const [key,count] of Object.entries(variants[file]||{}))for(let j=1;j<count;j++)samples.push({[key]:j})
    for(const [i,sample] of samples.entries()){
      const v=updateSchema(t,{...defaults(t),...sample})
      for(const f of fieldsFor(t,v))for(const word of [f.label,f.section,f.hint,f.unit,...(f.options??[])])check(file,word)
      try{
        const r=solve(t,v)
        for(const s of [r.note,r.title,r.material,...r.steps.flat(),...r.metrics.flat(),...r.table?.flat()??[]])check(file,s)
        const p=sheet(t,r,defaultsPage)
        for(const item of p.items)if(item.type==='label')check(file,item.text)
        for(const g of p.grips)check(file,g.label)
      }catch(e){if(!i)throw e;check(file,e.message)}
    }
  }
}

setLanguage('en')
if(!process.argv.includes('--dynamic'))staticAudit()
if(!process.argv.includes('--static'))await dynamicAudit()
let last=''
for(const [value,file] of missing){
  if(file!==last)console.log('# '+file)
  last=file
  console.log(value)
}
console.log(missing.size+' unmatched phrases')
if(missing.size)process.exitCode=1

