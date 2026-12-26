import {initKernel} from '../src/solid.ts'
import {find} from '../src/catalog.ts'
import {sheet,solve} from '../src/task.ts'
import {createProject} from '../src/store.ts'
import {checkPrint} from '../src/preflight.ts'

await initKernel()
let failures=0,total=0
for(const id of ['09-d1','09-d2','09-d3','15-d1','15-d2','housing']){
  const t=find(id),project=createProject(t),fields=Object.entries(project.values)
  const cases=[{},
    ...fields.flatMap(([key,n])=>[.85,1.15].map(k=>({[key]:Math.round(n*k*2)/2}))),
    ...[.6,.8,1.15,1.35,1.75].map(k=>Object.fromEntries(fields.map(([key,n])=>[key,n*k])))]
  let valid=0,rejected=0
  for(const delta of cases){
    let model
    try{model=solve(t,{...project.values,...delta})}
    catch(e){
      if(!Object.keys(delta).length||!(e instanceof Error)||!/[а-я]/i.test(e.message))throw e
      rejected++
      continue
    }
    for(const format of ['A3','A4']){
      const page=sheet(t,model,{...project.options,format}),review=checkPrint(page,project.layers)
      if(review.missing.length||review.clashes.length||review.extras.length){
        failures++
        console.error(id,format,delta,review)
      }
      valid++
    }
  }
  total+=valid
  console.log(id,valid,'листов, отклонено несовместимых наборов',rejected)
}
console.log('Проверено листов',total,'с замечаниями',failures)
if(failures||total<418)process.exitCode=1
