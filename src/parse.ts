import {type Task,type Values,fieldsFor,updateSchema} from './task.ts'
import {check,seq} from './math.ts'
export function parseNumber(value:string){
  const v=value.trim().replace(',','.').replace('−','-')
  return /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(v)?Number(v):NaN
}

export function tableTarget(t:Task,values:Values,start:number){
  const fields=fieldsFor(t,values)
  if(t.grid)return {axes:['X','Y','Z'],n:t.grid.length,fields,columns:true,count:undefined}
  const axes:string[]=[]
  if(t.id==='sketch'){
    const prefix='s'+values.current+'_'
    start=fields.findIndex(f=>f.id===prefix+'count')+1
    const p=fields[start-1]
    const n=values[prefix+'count']
    return {axes:['XY','XZ','YZ'][values[prefix+'plane']].split(''),n,fields:fields.slice(start,start+2*n),columns:false,count:{...p,min:1}}
  }
  let j=start
  while(j<fields.length&&fields[j].row&&(j===start||!fields[j].section)){
    const axis=fields[j].axis!
    if(!axes.includes(axis))axes.push(axis)
    j++
  }
  const p=fields[start-1]
  const count=p?.integer&&p.options&&/count$/i.test(p.id)?p:undefined
  const n=(j-start)/axes.length
  return {axes,n,fields:fields.slice(start,j),columns:false,count}
}
export function parseTable(task:Task,values:Values,src:string,start=0,transpose?:boolean){
  const target=tableTarget(task,values,start)
  const {axes,count}=target
  const widths=axes.length
  check(widths>0,'Выберите таблицу координат.')
  const lines=src.trim().split(/\r?\n/).filter(s=>/\d/.test(s))
  let rows=lines.map(s=>{
    const trimmed=s.trim().replace(/^[A-ZА-ЯЁ](?:[₀-₉]+)?\s*[:=]?\s*/iu,'').replace(/[()[\]]/g,'').trim()
    const parts=trimmed.split(/[\s;]+/).filter(Boolean)
    if(parts.length===1&&trimmed.includes(','))return trimmed.split(',').map(parseNumber)
    return parts.map(parseNumber)
  })
  check(rows.length>0&&rows.every(r=>r.length===rows[0].length&&r.every(Number.isFinite)),'В каждой строке должно быть одинаковое число координат. Проверьте разделители.')
  const rowHeaders=lines[0]?.trim().match(/^([a-zа-яё])/iu)?.[1].toUpperCase()
  const asColumns=transpose??(rows.length===widths&&(rows[0].length!==widths||target.columns||['Х','X'].includes(rowHeaders||'')))
  if(asColumns)rows=seq(rows[0].length,i=>rows.map(r=>r[i]))
  check(rows.every(r=>r.length===widths),'На точку нужны координаты '+axes.join(', ')+'.')
  if(count)check(rows.length>=count.min&&rows.length<=count.max,'Допустимо от '+count.min+' до '+count.max+' точек.')
  else check(rows.length===target.n,'Число точек должно равняться '+target.n+'.')
  const input={...values}
  if(count)input[count.id]=rows.length
  const out=updateSchema(task,input)
  const fs=tableTarget(task,out,start).fields
  for(const [i,r] of rows.entries())for(let j=0;j<widths;j++){
    const field=fs[target.columns?j*rows.length+i:i*widths+j]
    out[field.id]=r[j]
  }
  return out
}

