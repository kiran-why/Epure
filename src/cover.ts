
import {type P,type V,seq,TAU,plus,times,mix,dist,minus,norm} from './math.ts'
import {development} from './net.ts'

export const plateCount=4

// Orthographic plate of the cut cone from the student's development exercise.
// The miter plane, hatch and every station follow the same generators as the net.
export function engraving(index=0){
  const cone=index%2===0,polygon=index>=2
  const r=40,h=86,z=cone?53:54,angle=cone?34:-24
  const {theta,rim,t}=development({r,h,z,a:angle,type:cone?0:1,n:1})
  const scale=cone?4.05:3.65,sin=cone?.374:.412,cos=Math.sqrt(1-sin*sin),cx=251,cy=cone?369:376
  const project=([x,y,z]:V):P=>[cx+x*scale,cy+(sin*y-cos*z)*scale]
  const tip=project([0,0,h]),center=project([0,0,0]),origin=project([0,0,z])
  const base=(a:number):P=>project([r*Math.cos(a),r*Math.sin(a),0])
  const top=(a:number):P=>project(rim(a))
  const B=(i:number)=>base(theta(i)),T=(i:number)=>top(theta(i))
  const tangent=Math.asin(sin*r/(cos*h))
  const curve=(fn:(a:number)=>P,a=0,b=TAU)=>seq(121,i=>fn(a+(b-a)*i/120))
  const xy=([x,y]:P)=>x.toFixed(2)+' '+y.toFixed(2)
  const path=(pts:P[],type='',close=false)=>`<path d="M${pts.map(xy).join('L')}${close?'Z':''}" class="${type}"/>`
  const dot=(p:P,rad=2.5,cls='')=>`<circle cx="${p[0]}" cy="${p[1]}" r="${rad}" class="${cls} node"/>`
  const text=(p:P,s:string,cls='')=>`<text x="${p[0]}" y="${p[1]}" class="${cls}">${s}</text>`
  const triangle=(a:P,b:P)=>{
    const m=times(norm(minus(b,a)),9),p=plus(a,m),v:P=[-m[1]*.15,m[0]*.15]
    return path([a,plus(p,v),minus(p,v)],'arrowhead',true)
  }
  const dim=(a:P,b:P)=>path([a,b],'dimension')+triangle(a,b)+triangle(b,a)
  const svg=`<svg class="engraving" viewBox="0 0 520 500" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <pattern id="shade" width="5.2" height="5.2" patternUnits="userSpaceOnUse" patternTransform="rotate(34)"><path d="M0 0V6" stroke="#f2f2f2" stroke-width="1.35"/></pattern>
      <pattern id="bodyShade" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(-26)"><path d="M0 0V5" stroke="currentColor" stroke-width=".65"/></pattern>
    </defs>`
  const measure=`${dim([cx-scale*r,465],[cx+scale*r,465])}
    ${text([cx,460],'Ø80','measureNum')}
    ${dim([462,tip[1]],[462,cy])}
    <g transform="translate(452 ${(cy+tip[1])/2}) rotate(-90)">${text([0,0],'86','measureNum')}</g>`
  if(index!==0){
    // On the prism and pyramid the plane intersects each straight edge at rim(a).
    const n=polygon?6:12,step=TAU/n
    const b=(i:number)=>base(i*step),q=(i:number)=>top(i*step)
    const full=(i:number):P=>cone?tip:project([r*Math.cos(i*step),r*Math.sin(i*step),h])
    const span=(fn:(a:number)=>P,i:number,j:number)=>polygon?seq(j-i+1,a=>fn((a+i)*step)):curve(fn,i*step,j*step)
    const section=polygon?seq(n,q):curve(top)
    const ring=(a:number):P=>project([r*Math.cos(a),r*Math.sin(a),h])
    const omit=cone?'':path(polygon?seq(n,full):curve(ring),'dash',true)+
      path([full(0),full(n/2)],'construction')+path([full(1),full(4)],'construction')+
      path([full(5),full(2)],'construction')+dot(tip,2)
    const flank=[...span(base,0,polygon?1:2),...span(top,0,polygon?1:2).reverse()]
    return svg+`<g class="fine">
      ${path([[cx,15],[cx,cy+85]],'axis')}${path([[44,cy],[474,cy]],'axis')}
      ${path([[cx-r*scale,cy-8],[cx-r*scale,478]])}
      ${path([[cx+r*scale,cy-8],[cx+r*scale,478]])}
      ${path([[cx-16,tip[1]],[478,tip[1]]])}
      ${path([project([-49,0,z-49*t]),project([49,0,z+49*t])],'slope')}
      ${path([project([-49,0,z]),project([49,0,z])],'axis')}
      ${omit}
      ${seq(n,i=>path([center,b(i)],'construction')+path([q(i),full(i)],i%(n/2)===0?'dash':'construction')).join('')}
      ${polygon?path(curve(base),'construction',true):path(seq(n,b),'construction',true)}
      ${path(span(base,n/2,n),'dash')}
      </g>
      ${path([...span(base,0,n/2),...span(top,0,n/2).reverse()],'bodyfill',true)}
      ${path(flank,'shade',true)}${path(flank,'shadeLines',true)}
      ${seq(n,i=>path([b(i),q(i)],i>n/2?'guide':polygon?'edge':'generator')).join('')}
      ${path([q(0),...span(base,0,n/2),q(n/2)],'outline')}
      ${path(section,'plane',true)}${path(section,'hatching',true)}
      ${path([q(0),q(n/2)],'slope')}
      ${path([center,tip],'axis')}
      ${seq(n,i=>{
        const a=i*step,c=Math.cos(a),s=Math.sin(a)
        return dot(b(i))+dot(q(i))+text(plus(b(i),[c*15+(Math.abs(c)<.01?12:0),s*17+4+(Math.abs(s)<.01?-10:0)]),String(i+1),'num')
      }).join('')}
      ${dot(center)}${text(plus(center,[-10,17]),'O','letter')}
      ${cone?dot(tip,3)+text(plus(tip,[-13,-8]),'S','letter'):''}
      ${text(plus(q(0),[14,-5]),'A','letter')}${text(plus(q(n/2),[-15,-5]),polygon?'D':'G','letter')}
      ${measure}
    </svg>`
  }
  const front=curve(base,tangent,Math.PI-tangent)
  const left=front.at(-1)!,right=front[0],topLeft=top(Math.PI-tangent),topRight=top(tangent)
  const slice=curve(top)
  return `${svg}
    <g class="fine">
      ${path([[cx,12],[cx,cy+86]],'axis')}
      ${path([[31,cy],[464,cy]],'axis')}
      ${path([[cx-r*scale,cy-8],[cx-r*scale,478]])}
      ${path([[cx+r*scale,cy-8],[cx+r*scale,478]])}
      ${path([[cx-8,tip[1]],[477,tip[1]]])}
      ${path([[cx+20,cy],[477,cy]])}
      ${path([[cx-22,origin[1]],[420,origin[1]]],'construction')}
      ${path([project([-42,0,z-42*t]),project([36,0,z+36*t])],'slope')}
      ${path([left,tip,right],'dash')}
      ${path(curve(base,Math.PI-tangent,TAU+tangent),'dash')}
      ${seq(12,i=>path([tip,T(i)],'construction')+path([center,B(i)],'construction')).join('')}
      ${path(seq(12,B),'construction',true)}
    </g>
    ${path([...front,...curve(top,Math.PI-tangent,tangent)],'bodyfill',true)}
    ${path([...curve(base,tangent,1.04),...curve(top,1.04,tangent)],'shade',true)}
    ${path([...curve(base,tangent,1.04),...curve(top,1.04,tangent)],'shadeLines',true)}
    ${seq(12,i=>path([T(i),B(i)],i>0&&i<6?'generator':'guide')).join('')}
    ${path([topRight,...front,topLeft],'outline')}
    ${path(slice,'plane',true)}
    ${path(slice,'hatching',true)}
    ${path([T(0),T(6)],'slope')}
    ${path([tip,center],'axis')}
    ${seq(12,i=>{
      const p=B(i),x=(p[0]-cx)/(r*scale),y=(p[1]-cy)/(r*scale*sin)
      return dot(p,2.2)+text(plus(p,[14*x+(i===3?-11:i===9?12:0),16*y+4+(i===0||i===6?-8:i===3?-6:0)]),String(i+1),'num')+dot(T(i),2.35,'hot')
    }).join('')}
    ${dot(tip,3)}${text(plus(tip,[-13,-8]),'S','letter')}
    ${dot(center,2.4)}${text(plus(center,[-11,19]),'O','letter')}
    ${text(plus(T(0),[-15,-6]),'A','hot letter')}
    ${text(plus(T(6),[13,-7]),'G','hot letter')}
    ${measure}
    ${path(curve(a=>[origin[0]+135*Math.cos(a),origin[1]-135*cos*Math.sin(a)],0,34*Math.PI/180),'slope')}
    ${text(plus(origin,[148,-39]),'34°','hot letter')}
  </svg>`
}
