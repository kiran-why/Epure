import {type P,type V,seq,fmt,clamp,check,dist,plus,minus,times,dot,lerp,round} from './math.ts'
import {type Values,type Field,field as f} from './task.ts'
import {type Place,type Trio} from './views.ts'
import type {Plot} from './plot.ts'

import {suffix} from './notation.ts'
export {suffix}
export function coordinateRows(points:V[],paired=false,names?:string[]){
  const rows=points.map((p,i)=>[names?.[i]??String(i+1),...p.map(n=>fmt(n))])
  const header=['Точка','X',paired?'±Y':'Y','Z']
  if(rows.length<=6)return [header,...rows]
  const half=Math.ceil(rows.length/2)
  return [[...header,...header],...seq(half,i=>[...rows[i],...(rows[i+half]??['','','',''])])]
}
export function stationFields(n:number):Field[]{
  return seq(n-1,i=>({
    ...f('station'+(i+1),'Точка '+(i+2),round(100*(i+1)/n,4),.01,99.99,'%'),
    section:i===0?'Положение сечений':undefined,
    hint:i===0?'Доли промежутка между крайними уровнями. Точки можно перемещать по кривой.':undefined
  }))
}
export function stations(v:Values,n:number,lo:number,hi:number){
  const levels=seq(n+1,i=>lerp(lo,hi,(i===0||i===n?i/n:(v['station'+i]??100*i/n)/100)))
  check(levels.every((z,i)=>!i||levels[i-1]<z),'Уровни сечений должны идти по возрастанию.')
  return levels
}
export function stationGrip(projected:P[],lo:number,hi:number,levels:number[],index:number){
  const p0=projected[0]
  const start=levels[index]
  const span=hi-lo
  const t0=(start-lo)/span*(projected.length-1)
  const a=Math.floor(t0)
  const offset=plus(projected[a]||p0,times(minus(projected[Math.min(a+1,projected.length-1)],projected[a]),t0-a))
  return (dx:number,dy:number)=>{
    const q=plus(offset,[dx,dy])
    let closest=Infinity,z=start
    for(let i=1;i<projected.length;i++){
      const u=projected[i-1],v=minus(projected[i],u)
      const f=clamp(dot(minus(q,u),v)/(dot(v,v)||1),0,1)
      const drift=dist(q,plus(u,times(v,f)))
      const at=i-1+f
      const cost=drift+.00001*Math.abs(at-t0)
      if(cost<closest){closest=cost;z=lerp(lo,hi,at/(projected.length-1))}
    }
    const pct=(v:number)=>100*(v-lo)/span
    const value=clamp(pct(z),pct(levels[index-1])+.15,pct(levels[index+1])-.15)
    return {['station'+index]:value}
  }
}
export function translateAt(g:Plot,q:Place,index:number,at:V,label:string,key:string,v:Values){
  g.grip(q.pt(at),label+suffix[index],(dx,dy)=>{
    const [i,j]=[[0,2],[0,1],[1,2]][index]
    const a=key+'xyz'[i],b=key+'xyz'[j]
    return {[a]:v[a]+dx,[b]:v[b]+(index===1?dy:-dy)}
  })
}

