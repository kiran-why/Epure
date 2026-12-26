import {titleTask} from './title.ts'
import {sketchTask} from './sketch.ts'
import {facetedTask,outlinesTask} from './shapes.ts'
import {coordinateTasks,pyramids} from './pyramid.ts'
import {faceted} from './faceted.ts'
import {rotation,rotationTask} from './rotation.ts'
import {intersections,intersectionTask} from './intersections.ts'
import {partsTask} from './parts.ts'
import {net} from './net.ts'
import {shaft} from './shaft.ts'
import {housing} from './housing.ts'
import {lid15} from './lid15.ts'
import {shaft15} from './shaft15.ts'
import {shaft4} from './shaft4.ts'
import {lid13} from './lid13.ts'
import {fork13} from './fork13.ts'
import {shaft13} from './shaft13.ts'
import {plate4} from './plate4.ts'
import {base4} from './base4.ts'
import {base} from './base.ts'
import {bracket} from './bracket.ts'
import {type Task,photos} from './task.ts'

export const quickVariants=['04','09','13','15','21','24']
export const variants=['own',...quickVariants]
export const variantTitle=(v:string)=>v==='title'?'Титульный лист':v==='own'?'Свои параметры':'Вариант №'+Number(v)
const sheets=[...pyramids,...faceted,...rotation,...intersections,net,
  {...net,id:'21-5',variant:'21',source:[photos.v21,[68,1004,835,117]] as Task['source']},
  shaft,base,bracket,shaft13,lid13,shaft15,lid15,shaft4,base4,plate4,fork13]
export const examples:Task[]=quickVariants.flatMap(v=>sheets.filter(t=>t.variant===v).sort((a,b)=>
  Number(!!a.material)-Number(!!b.material)||Number(a.no)-Number(b.no)))
const own=(t:Task,id:string,no:string):Task=>({...t,no,variant:'own',id,accuracy:'input',source:undefined,example:undefined,assumption:''})
export const tools:Task[]=[
  ...coordinateTasks,outlinesTask,facetedTask,rotationTask,intersectionTask,
  {...own(net,'net','6'),example:net.example},partsTask,own(shaft,'shaft','8'),own(base,'base','9'),own(bracket,'bracket','10'),
  own(shaft13,'shaft-flat','11'),own(base4,'saddle','12'),own(fork13,'fork','13'),own(plate4,'plate','14'),own(shaft4,'stepped','15'),
  own(faceted.find(t=>t.variant==='extra')!,'pentagon','16'),own(lid13,'lid','17'),own(shaft15,'shaft-bevel','18'),own(lid15,'lid-arch','19'),housing
]
export const entries=[sketchTask,...tools,...examples]
export const albumSet=(v:string,album=0)=>examples.filter(t=>t.variant===v&&(!album||!!t.material===(album===2)))
export const titleTasks=[titleTask(1,photos.titleSheet),titleTask(2,photos.titleSheet)]
export const find=(id:string)=>entries.find(t=>t.id===id)??titleTasks.find(t=>t.id===id)
export const siblings=(task:Task)=>task.cover?titleTasks:entries.filter(t=>t.variant===task.variant)
