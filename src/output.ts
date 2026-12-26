import {tr} from './language.ts'
import {jsPDF} from 'jspdf'
import {type Item,type Layers,pens} from './plot.ts'
import {round,type P,minus} from './math.ts'
import {type Page,visible} from './task.ts'
import {type Mesh} from './solid.ts'

export const escapeHTML=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
import {glyphs,cap,fontScale} from './lettering.ts'
const num=(x:number)=>round(x,4)
const pair=([x,y]:P)=>num(x)+','+num(y)
// Tracing uses physical paper widths, independent of model scale and screen zoom.
// Leave dashed lines dashed and keep text legible without solid black arrowheads.
export function paperPen(it:Item,density=0) {
  const [width,,color,dash]=pens[it.pen]
  if(!density)return {width:it.type==='line'?it.weight??width:width,color,dash,fill:it.type!=='label'&&it.fill}
  const light=it.pen==='guide'||it.pen==='aux'
  const value=Math.round(255*(1-density/100*(light?.8:1))).toString(16).padStart(2,'0')
  return {width:.12,color:'#'+value.repeat(3),dash,fill:false}
}
export function svgContent(items:Item[],dark=false,thickness=1,density=0){
  return items.map(it=>{
    const {width:w,color:ink,dash,fill}=paperPen(it,density),color=dark?pens[it.pen][1]:ink
    const data=`data-layer="${it.layer}" data-step="${it.step}"`
    if(it.type==='label'){
      const [x,y]=it.p
      const halo=it.pen==='mark'?` stroke="${dark?'#000':'#fff'}" stroke-width="0.9" paint-order="stroke"`:''
      return `<text ${data}${halo} transform="translate(${pair([x,y])}) rotate(${it.angle})" y="${num(it.size*cap/2)}" text-anchor="${it.anchor}" font-size="${num(it.size*fontScale)}" fill="${color}">${escapeHTML(glyphs(it.text))}</text>`
    }
    const style=fill?`fill="${color}"`:`fill="none" stroke="${color}" stroke-width="${num(w*thickness)}"${dash?' stroke-dasharray="'+dash+'"':''}`
    if(it.type==='circle')return `<circle ${data} cx="${num(it.p[0])}" cy="${num(it.p[1])}" r="${num(density&&it.fill?Math.min(.39,it.r):it.r)}" ${style}/>`
    const tag=it.closed?'polygon':'polyline'
    return `<${tag} ${data} ${it.weight?'stroke-linecap="round" ':''}points="${it.pts.map(pair).join(' ')}" ${style}/>`
  }).join('\n')
}
export function svgFile(p:Page,layers:Layers,font:string){
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${p.width}mm" height="${p.height}mm" viewBox="0 0 ${p.width} ${p.height}" font-family="OpenGOST, sans-serif" stroke-linejoin="round">
<title>${escapeHTML(tr(p.task.name))}</title>
<style>@font-face{font-family:OpenGOST;src:url(data:font/ttf;base64,${font}) format('truetype')}</style>
<rect width="100%" height="100%" fill="white"/>
${svgContent(visible(p,layers,4,true),false,1,p.ink)}
</svg>`
}

export function pdf(pages:{page:Page,layers:Layers}[],font:string){
  const opts=(p:Page)=>({orientation:p.width>p.height?'landscape' as const:'portrait' as const,format:[p.width,p.height]})
  const doc=new jsPDF({...opts(pages[0].page),unit:'mm',precision:5,compress:true,putOnlyUsedFonts:true})
  doc.setProperties({title:tr(pages.length===1?pages[0].page.task.name:'Инженерная графика'),creator:'Epure'})
  doc.addFileToVFS('OpenGOST.ttf',font)
  doc.addFont('OpenGOST.ttf','OpenGOST','normal')
  doc.setFont('OpenGOST','normal')
  for(const [i,{page,layers}] of pages.entries()){
    if(i)doc.addPage(opts(page).format,opts(page).orientation)
    doc.setLineJoin('round')
    if(page.task.cover)doc.setLineCap('round')
    else doc.setLineCap('butt')
    let prev=''
    for(const it of visible(page,layers,4,true)){
      const {width:w,color:ink,dash,fill}=paperPen(it,page.ink)
      if(prev!==it.pen+w){
        doc.setDrawColor(ink);doc.setTextColor(ink);doc.setFillColor(ink)
        doc.setLineWidth(w)
        doc.setLineDashPattern(dash?dash.split(' ').map(Number):[],0)
        prev=it.pen+w
      }
      if(it.type==='label'){
        doc.setFontSize(it.size*fontScale*72/25.4)
        const t=glyphs(it.text),w=doc.getTextWidth(t),s=it.anchor==='middle'?w/2:it.anchor==='end'?w:0
        const dy=it.size*cap/2
        const theta=it.angle*Math.PI/180,co=Math.cos(theta),si=Math.sin(theta)
        const x=it.p[0]-s*co-dy*si,y=it.p[1]-s*si+dy*co
        if(it.pen==='mark'&&!it.angle){
          doc.setFillColor('#ffffff')
          doc.rect(x-.35,y-2*dy-.32,w+.7,2*dy+1.1,'F')
          doc.setFillColor(ink)
        }
        doc.text(t,x,y,{angle:-it.angle})
      }else if(it.type==='circle')doc.circle(...it.p,page.ink&&it.fill?Math.min(.39,it.r):it.r,fill?'F':'S')
      else {
        const [first,...pts]=it.pts
        doc.lines(pts.map((p,j)=>minus(p,it.pts[j])),...first,[1,1],fill?'F':'S',it.closed)
      }
    }
  }
  return new Uint8Array(doc.output('arraybuffer'))
}

// DXF model space in mm, 1:1 even for a drawing enlarged on paper.
export function dxf(page:Page,layers:Layers){
  const buf:string[]=[]
  function put(...pairs:(number|string)[]){for(const p of pairs)buf.push(typeof p==='number'?String(num(p)):p)}
  const k=page.scale,point=([x,y]:P,j=0)=>put(10+j,x/k,20+j,(page.height-y)/k,30+j,0)
  const start=(s:string)=>put(0,'SECTION',2,s),end=()=>put(0,'ENDSEC')
  start('HEADER')
  put(9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,9,'$LTSCALE',40,1/k)
  end()
  const items=visible(page,layers)
  const names=[...new Set(items.map(it=>it.layer.toUpperCase()))]
  start('TABLES');put(0,'TABLE',2,'LTYPE',70,3)
  for(const [name,pat] of [['CONTINUOUS',[]],['DASHED',[3.6,-1.6]],['CENTER',[10,-2,1,-2]]] as [string,number[]][]){
    put(0,'LTYPE',2,name,70,0,3,name,72,65,73,pat.length,40,pat.reduce((a,x)=>a+Math.abs(x),0))
    for(const l of pat)put(49,l,74,0)
  }
  put(0,'ENDTAB',0,'TABLE',2,'LAYER',70,names.length+1)
  for(const name of ['0',...names])put(0,'LAYER',2,name,70,0,62,['AUX','GUIDE'].includes(name)?8:7,6,'CONTINUOUS')
  put(0,'ENDTAB',0,'TABLE',2,'STYLE',70,1,0,'STYLE',2,'STANDARD',70,0,40,0,41,1,50,0,71,0,42,2.5,3,'Arial.ttf',4,'',0,'ENDTAB')
  end();start('ENTITIES')
  for(const it of items){
    const meta=(kind:string)=>{
      const width=100*(it.type==='line'?it.weight??pens[it.pen][0]:pens[it.pen][0])
      const lw=[18,20,25,30,35,50,60,70,100,120,140,158,200].reduce((a,b)=>Math.abs(b-width)<Math.abs(a-width)?b:a)
      put(0,kind,100,'AcDbEntity',8,it.layer.toUpperCase(),6,it.pen==='hidden'?'DASHED':it.pen==='axis'?'CENTER':'CONTINUOUS',370,lw)
    }
    if(it.type==='label'){
      meta('TEXT');put(100,'AcDbText');point(it.p)
      const label=it.text.replaceAll('Ø','%%c').replace(/\\/g,'\\\\').replace(/[^\x20-\x7E]/g,ch=>'\\U+'+ch.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0'))
      put(40,it.size*cap/k,1,label,50,-it.angle,7,'STANDARD',72,it.anchor==='middle'?1:it.anchor==='start'?0:2)
      point(it.p,1);put(100,'AcDbText',73,2)
    }else if(it.type==='circle'){
      meta('CIRCLE');put(100,'AcDbCircle');point(it.p);put(40,it.r/k)
    }else if(it.fill&&it.pts.length===3){
      meta('SOLID');put(100,'AcDbTrace');it.pts.forEach((p,j)=>point(p,j));point(it.pts[2],3)
    }else if(it.pts.length===2){
      meta('LINE');put(100,'AcDbLine');point(it.pts[0]);point(it.pts[1],1)
    }else{
      meta('LWPOLYLINE');put(100,'AcDbPolyline',90,it.pts.length,70,Number(it.closed))
      for(const p of it.pts)put(10,p[0]/k,20,(page.height-p[1])/k)
    }
  }
  end();put(0,'EOF')
  return buf.join('\r\n')+'\r\n'
}
export function stl(m:Mesh){
  const buf=new ArrayBuffer(84+m.t.length*50),view=new DataView(buf)
  view.setUint32(80,m.t.length,true)
  m.t.forEach((tri,i)=>{
    const values=[...m.normals[i],...tri.flatMap(j=>m.v[j])]
    values.forEach((x,j)=>view.setFloat32(84+i*50+j*4,x,true))
  })
  return new Uint8Array(buf)
}

