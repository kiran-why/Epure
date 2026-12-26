import {type P,type V,seq,mix} from './math.ts'

export type Station={pos:P,a:number,b:number,corner:boolean,t?:number,n?:number,locked?:boolean,key?:string}

export function edgeStations(poly:P[],divisions:number,album:boolean):Station[]{
  return (album?[2,1,0]:poly.map((_,i)=>i)).flatMap(a=>{
    const b=album?(a+2)%3:(a+1)%poly.length,p=poly[a],q=poly[b]
    const cross=album&&a===1,n=cross?2:divisions
    return seq(n,j=>{
      const t=cross&&j&&p[0]*q[0]<0?p[0]/(p[0]-q[0]):j/n
      return {pos:mix(p,q,t),a,b,corner:j===0,t,n,locked:cross,key:'rim'+a+'_'+j}
    })
  })
}

// Slide only optional stations on their own edge. Prefer simple subdivisions
// or an axis crossing. A true overlap in one projection has a shared name.
// Actual corners and the station at the axis of the album triangle are fixed.
export function spreadStations(rows:Station[],poly:P[],point:(p:P)=>V,gap:number){
  const solid=rows.map(r=>point(r.pos))
  const penalty=(d:number)=>d<1e-5?0:Math.max(0,1-d/gap)**2
  const cost=(a:V,b:V)=>{
    const x=a[0]-b[0],y=a[1]-b[1],z=a[2]-b[2]
    return penalty(Math.hypot(x,z))*2+penalty(Math.hypot(x,y))+penalty(Math.hypot(y,z))
  }
  for(let pass=0;pass<3;pass++)for(const [i,row] of rows.entries()){
    const {t,n}=row
    if(row.corner||row.locked||!t||!n)continue
    const a=poly[row.a],b=poly[row.b]
    const candidates=[t,t-.25/n,t+.25/n,t-.45/n,t+.45/n]
    for(const axis of [0,1])if(Math.abs(a[axis]-b[axis])>.001){
      const where=(u:number)=>(u-a[axis])/(b[axis]-a[axis])
      candidates.push(where(0))
      for(const [j,q] of rows.entries())if(i!==j&&(q.a===row.a||q.corner))candidates.push(where(-q.pos[axis]))
    }
    let best=Infinity
    for(const f of candidates){
      if(!Number.isFinite(f)||Math.abs(f-t)>.46/n)continue
      const pos=mix(a,b,f),p=point(pos)
      let score=(f-t)**2*n*n*.12+penalty(2*p[1])
      for(const [j,q] of solid.entries())if(i!==j){
        score+=cost(p,q)
        if(score>=best)break
      }
      if(score<best){best=score;row.pos=pos;solid[i]=p}
      if(score<1e-8)break
    }
  }
}
