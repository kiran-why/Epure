import {defaultsPage,defaults,frames,type Options,type Task,type Values,scales,fieldsFor,validateField} from './task.ts'
import {netId} from './net.ts'
import {titleDefaults,cleanTitle} from './title.ts'
import {find,titleTasks,albumSet} from './catalog.ts'
import {type Layers,layers} from './plot.ts'

export type Project={version:1,id:string,values:Values,options:Options,layers:Layers}
export function createProject(t:Task):Project{
  return {version:1,id:t.id,values:t.id==='sketch'?{...defaults(t),s0_plane:1}:defaults(t),options:t.cover?{...defaultsPage,cover:titleDefaults(t.cover)}:{...defaultsPage},layers:t.material?{aux:false,guide:false,coord:false}:{}}
}
export function parseProject(str:string){
  const value=JSON.parse(str)
  const t=find(value?.id==='extra-2'?'pentagon':value?.id)
  if(!t||value.version!==1||!value.values)throw Error('Нужен файл проекта Epure в формате JSON.')
  // The old net stored a radius and cut height without a method selector.
  if(netId(t.id)&&value.values.given===undefined&&value.values.r!==undefined&&value.values.z!==undefined)value.values.given=1
  const clean=createProject(t)
  clean.values={}
  for(const f of fieldsFor(t,value.values)){
    const x=value.values[f.id]??(f.internal||/^(?:s\d+_(?:reach|cutMode|leanU|leanV)|meetN|station\d+|divisions|method|xc|labels|spacing|viewMethod|alignViews)$/.test(f.id)?f.value:undefined)
    validateField(f,x)
    clean.values[f.id]=x
  }
  for(const id of Object.keys(layers) as (keyof Layers)[])if(typeof value.layers?.[id]==='boolean')clean.layers[id]=value.layers[id]
  const o=value.options
  if(o){
    if(t.cover)clean.options.cover=cleanTitle(t.cover,o.cover)
    if(o.modelInputs===true)clean.options.modelInputs=true
    if(frames.includes(o.frame))clean.options.frame=o.frame
    for(const k of ['trace','printGuides','printAux','table'] as const)if(typeof o[k]==='boolean')clean.options[k]=o[k]
    if(Number.isInteger(o.density)&&o.density>=20&&o.density<=85)clean.options.density=o.density
    if(['A3','A4','A2'].includes(o.format))clean.options.format=o.format
    if(scales.includes(o.scale))clean.options.scale=o.scale
    for(const id of ['author','teacher','code','group','material','organization'] as const){
      if(typeof o[id]==='string')clean.options[id]=o[id].replace(/[\u0000-\u001f]/g,'').slice(0,id==='code'?36:id==='material'?44:id==='organization'?30:t.cover?52:22)
    }
  }
  return clean
}
const cache=new Map<string,string>()
export function save(key:string,value:string){
  cache.set(key,value)
  try{localStorage.setItem('epur.v1.'+key,value);return true}catch{return false}
}
export function load(key:string){
  try{return cache.get(key)||localStorage.getItem('epur.v1.'+key)||''}catch{return cache.get(key)||''}
}
function restoreOwn(t:Task){
  try{return parseProject(load(t.id))}catch{
    const p=createProject(t)
    try{
      const {author,teacher,group}=JSON.parse(load('name'))
      if([author,teacher,group].every(s=>typeof s==='string'))Object.assign(p.options,{author,teacher,group})
    }catch{}
    return p
  }
}

// A set of exercises can share geometry. Sheet settings and layer visibility
// remain independent. Old saved epures also seed a first visit to isometry.
export function saveProject(p:Project){
  const ok=save(p.id,JSON.stringify(p))
  const key=find(p.id)?.shared
  return key?save('active:'+key,p.id)&&ok:ok
}
export function restore(t:Task){
  const p=restoreOwn(t)
  if(!t.shared)return p
  const id=load('active:'+t.shared)||t.shared
  if(id===t.id||find(id)?.shared!==t.shared)return p
  try{
    const mate=parseProject(load(id))
    if(mate.id===id)p.values=mate.values
  }catch{}
  return p
}
export function albumProjects(variant:string,album=0){
  const group:Project[]=[]
  for(const n of [1,2]){
    if(album&&album!==n)continue
    const tasks=albumSet(variant,n)
    if(!tasks.length)continue
    const front=restore(titleTasks[n-1])
    if(front.options.cover?.include)group.push(front)
    group.push(...tasks.map(restore))
  }
  return group
}
