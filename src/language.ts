import {english} from './english.ts'
export let lang:'ru'|'en'='ru'
export function setLanguage(locale:'ru'|'en'){
  lang=locale
  if(typeof document!=='undefined')document.documentElement.lang=locale
}
const hasRussian=/[А-Яа-яЁё]/
const dictionary=new Map<string,string>()
for(const row of english.split('\n')){
  if(!row.trim()||row.startsWith('#'))continue
  const [ru,en]=row.split('~')
  if(ru&&en)dictionary.set(ru.trim(),en.trim())
}
const fragments=[...dictionary].filter(([ru])=>hasRussian.test(ru)&&ru.length>=2)
  .sort(([a],[b])=>b.length-a.length)
const cache=new Map<string,string>()
export function tr(s:string){
  if(lang==='ru'||!hasRussian.test(s))return s
  const cached=cache.get(s)
  if(cached!==undefined)return cached
  const exact=dictionary.get(s.trim())
  if(exact)return s.replace(s.trim(),exact)
  let out=s
  for(const [k,v] of fragments){
    if(out.includes(k))out=out.replaceAll(k,v)
    if(!hasRussian.test(out))break
  }
  out=out.replace(/(\d),(\d)/g,'$1.$2')
  if(cache.size<3000)cache.set(s,out)
  return out
}
export function localize(root:Node){
  if(lang!=='en')return
  const visit=(node:Node)=>{
    if(node.nodeType===3){
      const value=node.nodeValue||'',t=tr(value)
      if(t!==value)node.nodeValue=t
      return
    }
    if(!(node instanceof HTMLElement)||node.tagName==='SCRIPT'||node.tagName==='STYLE'||node.hasAttribute('data-literal'))return
    for(const attr of ['placeholder','aria-label','title','label']){
      const value=node.getAttribute(attr)
      if(value&&tr(value)!==value)node.setAttribute(attr,tr(value))
    }
    for(const child of node.childNodes)visit(child)
  }
  visit(root)
}
export function watchLocale(){
  const observer=new MutationObserver(records=>{
    if(lang!=='en')return
    for(const m of records){
      if(m.target instanceof SVGElement)continue
      if(m.type==='attributes')localize(m.target)
      else for(const n of m.addedNodes)localize(n)
    }
  })
  observer.observe(document.body,{subtree:true,childList:true,attributeFilter:['placeholder','aria-label','title','label']})
}

