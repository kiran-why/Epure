import {widths} from './metrics.ts'
const advance=new Map<string,number>()
for(const [w,letters] of Object.entries(widths))for(const c of letters)advance.set(c,+w/1000)
export const glyphs=(s:string)=>s.replaceAll('Ø','⌀')
export const fontScale=1.26
export const cap=fontScale/1.7
export function textWidth(text:string,size=1){
  let w=0
  for(const c of glyphs(text))w+=advance.get(c)??.47
  return w*size*fontScale
}
export function supported(text:string){
  return [...glyphs(text)].every(c=>advance.has(c))
}
export function fitText(text:string,size:number,max:number){
  return Math.min(size,max/(textWidth(text)||1))
}

