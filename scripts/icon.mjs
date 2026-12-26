// Multi-resolution Windows icon for Epure, drawn from the same wireframe tetrahedron as the toolbar.
import {writeFileSync} from 'node:fs'
const sizes=[16,24,32,48,64,128,256]
const head=Buffer.alloc(6+16*sizes.length),icons=[]
head.writeUInt16LE(1,2)
head.writeUInt16LE(sizes.length,4)
let offset=head.length
const A=[16,4],B=[4,21],C=[16,28],D=[28,21]
const segments=[[A,B],[A,C],[A,D],[B,C],[C,D]]
function stroke([x,y],[X,Y],u,v){
  const a=X-x,b=Y-y,t=Math.max(0,Math.min(1,((u-x)*a+(v-y)*b)/(a*a+b*b)))
  return Math.hypot(x+a*t-u,y+b*t-v)
}
for(const [i,n] of sizes.entries()){
  const block=Buffer.alloc(40+n*n*4+Math.ceil(n/32)*4*n)
  const j=6+16*i
  head[j]=head[j+1]=n%256
  head.writeUInt16LE(1,j+4);head.writeUInt16LE(32,j+6)
  head.writeUInt32LE(block.length,j+8);head.writeUInt32LE(offset,j+12)
  offset+=block.length
  for(const [j,v] of [[0,40],[4,n],[8,n*2],[20,n*n*4]])block.writeUInt32LE(v,j)
  block.writeUInt16LE(1,12);block.writeUInt16LE(32,14)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let alpha=0,light=0
    for(let a=0;a<3;a++)for(let b=0;b<3;b++){
      const u=(x+(a+.5)/3)*32/n,v=(y+(b+.5)/3)*32/n
      if(Math.hypot(Math.max(0,Math.abs(u-16)-10),Math.max(0,Math.abs(v-16)-10))>6)continue
      alpha++
      const white=segments.some(([p,q])=>stroke(p,q,u,v)<(n<32?1.05:.78))||[A,B,C,D].some(([x,y])=>Math.max(Math.abs(u-x),Math.abs(v-y))<1.95)
      light+=white?250:stroke(B,D,u,v)<.48&&Math.floor(u/2)%2?126:6
    }
    const j=40+((n-1-y)*n+x)*4
    const brightness=light/(alpha||1)/250
    for(const [channel,dark,paper] of [[0,8,249],[1,8,249],[2,8,249]])
      block[j+channel]=Math.round(dark+(paper-dark)*brightness)
    block[j+3]=Math.round(255*alpha/9)
  }
  icons.push(block)
}
writeFileSync('windows/Epure.ico',Buffer.concat([head,...icons]))

