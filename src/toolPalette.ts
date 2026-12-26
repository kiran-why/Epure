import {K,sketchKinds} from './sketchTools.ts'

// The same 24-unit linework is used for the hollow, solid and profile tools.
const ball='M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0'
const icons:Record<number,string>={
  [K.section]:'M5 6h14v12H5zM2 18l6-4m8-4 6-4M2 14v4h4M18 6h4v4M8 14l8-4',
  [K.profile]:'M4 18V5h8v5h8v8zM2 3h4v4H2zM18 16h4v4h-4z',
  [K.line]:'M3 17l5-10 7 8 6-10M2 16h2v2H2zM20 4h2v2h-2z',
  [K.rectangle]:'M3 6h18v12H3z',
  [K.circle]:ball+'M10 12h4m-2-2v4',
  [K.arc]:'M4 16a9 9 0 0 1 16-8M2 15h3v3H2zM19 7h3v3h-3z',
  [K.ellipse]:'M2 12a10 6 0 1 1 20 0a10 6 0 1 1-20 0',
  [K.box]:'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  [K.prism]:'M4 6l4-3h8l4 3v12l-4 3H8l-4-3zM4 6l4 3h8l4-3M8 9v12M16 9v12',
  [K.pyramid]:'M12 3l10 14-11 4-9-5zM12 3l-1 18',
  [K.sphere]:ball+'M3 12c1 5 17 5 18 0M12 3c5 2 5 16 0 18',
  [K.hemisphere]:'M3 15a9 10 0 1 1 18 0c0 6-18 6-18 0zM12 5q4 5 3 14',
  [K.cylinder]:'M4 6a8 3 0 1 1 16 0a8 3 0 1 1-16 0v12a8 3 0 0 0 16 0V6',
  [K.cone]:'M12 3L3 17a9 3.5 0 0 0 18 0z',
  [K.frustum]:'M7 6a5 2 0 1 1 10 0a5 2 0 1 1-10 0L3 17a9 3.5 0 0 0 18 0L17 6',
  [K.ellipsoid]:'M2 12a10 6.5 0 1 1 20 0a10 6.5 0 1 1-20 0M2 12c1 4 19 4 20 0M12 5.5c4 1 4 12 0 13',
  [K.torus]:'M2 12a10 7 0 1 1 20 0a10 7 0 1 1-20 0M7 11a5 2 0 1 0 10 0a5 2 0 1 0-10 0M7 11q5-1 10 0',
  [K.tube]:'M4 7a8 4 0 1 1 16 0a8 4 0 1 1-16 0v10a8 4 0 0 0 16 0V7M8 7a4 1.7 0 1 0 8 0a4 1.7 0 1 0-8 0',
  [K.revolve]:'M12 2v20M12 4h4v5l4 4v6h-8M8 8c-8 1-7 8 1 8l-2-2m2 2-2 2'
}
const back:Record<number,string>={
  [K.sphere]:'M3 12c1-5 17-5 18 0',[K.hemisphere]:'M3 15c0-5 18-5 18 0',
  [K.cylinder]:'M4 18a8 3 0 0 1 16 0',[K.cone]:'M3 17a9 3.5 0 0 1 18 0',[K.frustum]:'M3 17a9 3.5 0 0 1 18 0',
  [K.ellipsoid]:'M2 12c1-4 19-4 20 0',[K.pyramid]:'M2 16l11-4 9 5M13 12L12 3',
  [K.box]:'M3 17l9-4 9 4M12 3v10'
}
export function palette(active:number,full:boolean){
  const row=(k:number)=>{
    const name=sketchKinds[k]
    return `<button type="button" data-a="tool${k}" aria-label="${name}" title="${name}" aria-pressed="${k===active}" ${full?'disabled':''}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round">
        <path d="${icons[k]}"/>${back[k]?`<path d="${back[k]}" stroke-dasharray="2 2" stroke-width="1.1"/>`:''}
      </svg>${k===K.section?'<span>Сечение по двум точкам</span>':''}
    </button>`
  }
  return `<div class="toolShelf">
    <div class="toolCaption">${full?'Все контуры заняты':'Добавить фигуру'}</div>
    <div class="toolRow" role="group" aria-label="Объёмные тела">${[K.sphere,K.hemisphere,K.ellipsoid,K.cylinder,K.cone,K.frustum,K.box,K.prism,K.pyramid,K.torus,K.tube,K.revolve].map(row).join('')}</div>
    <div class="toolRow" role="group" aria-label="Линии и контуры">${[K.profile,K.line,K.rectangle,K.circle,K.ellipse,K.arc].map(row).join('')}</div>
    <div class="sliceTool">${row(K.section)}</div>
  </div>`
}
