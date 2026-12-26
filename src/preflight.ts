import {type Page,visible,ratio} from './task.ts'
import {type Layers,type Layer,type Item,layers} from './plot.ts'
import {collisions} from './layout.ts'
import {tr} from './language.ts'

const essential:Layer[]=['main','answer','axis','dim','mark','hatch','hidden','spec']
type Report={missing:Layer[],clashes:string[],extras:Layer[],scale:string}
const skipped=new Set(['axis','hatch','guide','aux','frame','coord'])
export function checkPrint(page:Page,flags:Layers):Report{
  const missing:Layer[]=[],clashes=new Set<string>(),extras:Layer[]=[]
  if(!page.task.material)return {missing,clashes:[],extras,scale:''}
  const present=new Set(page.items.map(i=>i.layer))
  for(const layer of essential)if(flags[layer]===false&&present.has(layer))missing.push(layer)
  const printed=visible(page,flags,4,true)
  for(const layer of ['coord','guide','aux'] as const)if(printed.some(it=>it.layer===layer))extras.push(layer)
  // Review the actual exported geometry after fitting to paper. Construction
  // and centre lines are allowed to cross the dimension axes.
  const objects:Item[]=printed.filter(it=>!skipped.has(it.layer))
  for(const it of objects){
    if(it.type!=='label'||(it.layer!=='dim'&&it.layer!=='mark'))continue
    if(collisions(it,objects,.07).length)clashes.add(it.text)
  }
  const scale=page.adjusted||page.task.scale===1&&page.scale!==1?ratio(page.scale):''
  return {missing,clashes:[...clashes],extras,scale}
}
export function printMessages(report:Report){
  const items:string[]=[]
  const names=(keys:Layer[])=>keys.map(k=>tr(layers[k])).join(', ')
  if(report.missing.length)items.push(tr('Скрыты нужные слои — ')+names(report.missing))
  if(report.clashes.length)items.push(tr('Проверьте пересечения у надписей — ')+report.clashes.join(', '))
  if(report.extras.length)items.push(tr('На печати останутся вспомогательные слои — ')+names(report.extras))
  if(report.scale)items.push(tr('Фактический масштаб ')+report.scale+tr('. Сверьте с заданием.'))
  return items
}
export function sheetLayers(flags:Layers):Layers{
  const next={...flags,coord:false,guide:false,aux:false}
  for(const key of essential)next[key]=true
  return next
}
