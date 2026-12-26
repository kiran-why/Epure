import {mapped,inputFields,inputValues,legacyShaft,readings} from './measurement.ts'
import {checkPrint,printMessages} from './preflight.ts'
import {netId} from './net.ts'
import {THROUGH,OUTLINE,isMask,viewNames,outlineTool} from './traceViews.ts'
import {palette} from './toolPalette.ts'
import {K,radial,polygonal,openCurve,isBody,usesHeight,elliptic,toolFields,canLean} from './sketchTools.ts'
import {strokeInfo,sketchKinds,planes,inputKey,planeKeys,limit} from './sketch.ts'
import {lang} from './language.ts'
import {icon} from './icons.ts'
import {wordmark} from './wordmark.ts'
import {engraving,plateCount} from './cover.ts'
import {type Task,type Result,type Values,type Field,scales,ratio,frameFor,frames,type Page,fieldsFor,codeOf,embeddedPhoto,photos} from './task.ts'
import {type Project,load,save} from './store.ts'
import {escapeHTML as esc} from './output.ts'
import {entries,quickVariants,variantTitle,find,siblings} from './catalog.ts'
import {type Layer,layers} from './plot.ts'
import {fmt,seq} from './math.ts'

export const byId=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export const button=(act:string,title:string,symbol='',content='',cls='')=>
  `<button type="button" data-a="${act}" aria-label="${title}" title="${title}" class="${cls}">${symbol?icon(symbol):''}${content}</button>`
export const textBtn=(act:string,title:string,cls='link')=>button(act,title,'',title,cls)
const brand=`<a href="#catalog" class="brand" aria-label="Epure. К заданиям">${wordmark}</a>`
const choice=(id:string,value:string,active:boolean)=>`<option value="${esc(id)}" ${active?'selected':''}>${esc(value)}</option>`
export const taskName=(t:Task)=>t.id==='sketch'||t.cover?t.name:t.no+'. '+t.name
const groupTitle=(t:Task)=>t.material||t.cover===2?'Альбом 2':'Альбом 1'
const labelTask=(t:Task)=>t.variant==='own'||t.cover?t.name:variantTitle(t.variant)+' / '+groupTitle(t)+' / '+t.no
export function languageSwitch(){
  return `<div class="languages" aria-label="Язык"><button data-a="ru" lang="ru" aria-label="Русский" aria-pressed="${lang==='ru'}">RU</button><span>/</span><button data-a="en" lang="en" aria-label="English" aria-pressed="${lang==='en'}">EN</button></div>`
}
let plate=-1
export function catalog(variant:string,newVisit=false){
  if(newVisit||plate===-1){
    const last=Number(load('plate')||'-1')
    plate=Number.isInteger(last)&&last>=0?(last+1)%plateCount:0
    save('plate',String(plate))
  }
  const list=entries.filter(t=>t.variant===variant&&t.id!=='sketch')
  const last=find(load('last')),own=variant==='own'
  const previous=load('exampleVariant')
  const current=own?(quickVariants.includes(previous)?previous:'09'):variant
  const section=(part:boolean)=>{
    const tasks=list.filter(t=>!!t.material===part)
    if(!tasks.length)return ''
    const album=part?2:1
    return `<section class="chapter">
      <div class="chapterHeading"><h2>Альбом ${album}<span> / </span>${part?'Детали':'Построения'}</h2>
        <div class="chapterActions"><a href="#title-${album}" class="titleLink" title="${album===1?'Титульный лист · Альбом 1':'Титульный лист · Альбом 2'}">Титульный лист</a>
        ${!own?button('album'+album,'PDF · Альбом '+album,'export','PDF','albumSave'):''}</div></div>
      ${tasks.map(t=>`<a href="#${t.id}" data-id="${t.id}" class="taskRow"><span class="rowNumber">${t.no.padStart(2,'0')}</span><span>${esc(t.name)}</span>${icon('arrow',17)}</a>`).join('')}
    </section>`
  }
  return `<div class="home">
    <header class="homeHead"><div class="identity">${brand}<h1>Инженерная графика</h1></div>
      <nav>
        ${last?`<a class="resume" aria-label="Продолжить" href="#${last.id}" title="${esc(last.variant==='own'?last.name:labelTask(last)+' · '+last.name)}">${icon('arrow',16)}<span>Продолжить</span></a>`:''}
        ${button('help','Как пользоваться','book','<span>Как пользоваться</span>','guideLink')}${languageSwitch()}
      </nav>
    </header>
    <div class="spread">
      <div class="library">
        <nav aria-label="Выбор раздела" class="catalogTabs">
          <button data-v="${current}" aria-pressed="${!own}">Варианты</button>
          <button data-v="own" aria-pressed="${own}">Свои параметры</button>
          <a href="#sketch" class="newSketch">${icon('plus',17)}С нуля</a>
        </nav>
        ${own?'':`<nav class="variantList" aria-label="Выбрать вариант">
          ${quickVariants.map(v=>`<button data-v="${v}" aria-pressed="${v===variant}" aria-label="${variantTitle(v)}">№ ${Number(v)}</button>`).join('')}
        </nav>`}
        <div class="chapters">${section(false)}${section(true)}</div>
        ${!own&&list.some(t=>t.material)&&list.some(t=>!t.material)?button('batch','Скачать оба альбома в PDF','export','Оба альбома №'+Number(variant)+' в PDF','variantPDF'):''}
      </div>
      <div class="plate" aria-hidden="true"><div class="paperGrid">${engraving(plate)}</div></div>
    </div>
  </div>`
}

export const panels=['Параметры','Ход решения','Лист']
export const modes=['Чертёж','3D','Фото']
export function studio(t:Task){
  const list=siblings(t)
  const sketch=t.id==='sketch'
  const select=`<select id="change" aria-label="Выбрать задание">${[1,2].map(is=>{
    const options=list.filter(a=>(a.cover||(a.material?2:1))===is)
    return options.length?`<optgroup label="${groupTitle(options[0])}">${options.map(a=>choice(a.id,taskName(a),a===t)).join('')}</optgroup>`:''
  }).join('')}</select>`
  return `<div class="studio" id="studio">
    <header class="bar"><div class="bread">${brand}<span class="slash">/</span><a href="#catalog" class="crumb" title="К заданиям">${t.cover?'К заданиям':variantTitle(t.variant)}</a><span class="slash">/</span>
      <label class="selected"><span>${taskName(t)}</span>${icon('down',15)}${select}</label></div>
      <div class="barActions">${languageSwitch()}${button('help','Как пользоваться','book')}${button('save','Сохранить проект JSON','save')}<div class="primary">
      ${button('pdf','Скачать PDF','export','<span>PDF</span>')}${button('export','Все форматы экспорта','down')}</div></div></header>
    <section id="desk" class="desk">
      <nav class="surfaceTools" aria-label="Режим">
        <div class="modeTabs">${sketch?button('mode3','Эскиз','plus','Эскиз','mode'):''}${modes.map((s,i)=>t.cover&&i===1?'':button('mode'+i,s,['draw','cube','camera'][i],s,'mode')).join('')}</div>
        <div class="rightTools">${button('handles','Показать подвижные точки','handles')}${button('measure','Измерить расстояние','ruler')}${button('paper','Лист для печати','file')}${button('layers','Слои чертежа','layers')}${button('expand','Скрыть панели','expand')}</div>
      </nav>
      <div class="viewport" id="viewport" tabindex="0" aria-label="Область чертежа">
        <svg id="drawing" xmlns="http://www.w3.org/2000/svg" font-family="OpenGOST,sans-serif" stroke-linejoin="round"></svg>
        <canvas id="model" hidden aria-label="Вращаемая 3D-модель"></canvas>
        <svg id="modelTags" aria-hidden="true" hidden></svg>
        <svg id="source" xmlns="http://www.w3.org/2000/svg" hidden></svg>
        ${sketch?`<div id="board" hidden><div id="boardGrid" tabindex="0" aria-label="Эскиз на сетке"><svg id="boardSvg"></svg><div id="boardReadout"></div></div><div class="planeTabs">${[1,0,2].map((p,i)=>`<button type="button" data-plane="${p}" data-a="preview${i}">${viewNames[p]} <small>${planes[p]}</small></button>`).join('')}</div>
          <button type="button" data-a="fit" id="fitAllViews" hidden>Вписать все виды · 0</button>
          <div id="stationBar" hidden>
            <div class="stationRow"><strong id="stationName"></strong>${button('markMode','Закончить правку точек','x')}</div>
            <div class="stationPick">${['Ближняя','Дальняя','Пара'].map((name,j)=>textBtn('markBranch'+j,name)).join('')}</div>
            <p>Щёлкните по поверхности или потяните точку. Повторный щелчок выбирает следующую из совпавших.</p>
            <div class="stationRow">${textBtn('markDelete','Удалить точку')}${textBtn('markReset','Вернуть авто')}</div>
          </div></div>`:''}
        <div id="coords"></div>
      </div>
      <div id="subtools"></div>
      <div class="lowerbar"><span id="scale"></span>
      <div class="zoom">${button('minus','Уменьшить','minus')}<button data-a="resetzoom" title="Сбросить масштаб" id="zoom">100%</button>${button('plus','Увеличить','plus')}${button('fit','Вписать в окно','fit')}</div>
      <div class="arrowkeys">${button('prev','Предыдущее задание','prev')}<span id="index">${list.indexOf(t)+1}/${list.length}</span>${button('next','Следующее задание','next')}</div></div>
      <div class="popover" id="flags" hidden></div>
    </section>
    <aside><nav class="panelTabs" aria-label="Панель задания">${panels.map((s,i)=>textBtn('tab'+i,s,'tab')).join('')}</nav>
    <div id="forms"></div><p class="error" role="alert" id="error" hidden></p>
    <div class="asideBottom">${button('undo','Отменить','undo')}${button('redo','Повторить','redo')}${button('reset','Вернуть исходные данные','reset','Сбросить')}</div>
    </aside>
    <div class="sr"><span id="saved" role="status"></span><span id="tip"></span></div>
  </div>`
}
function field(f:Field,v:Values){
  const attr=`aria-label="${esc(f.label)}" data-field="${f.id}"`
  if(f.options)return `<select ${attr}>${f.options.map((s,i)=>choice(String(f.min+i),s,v[f.id]===f.min+i)).join('')}</select>`
  return `<input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" ${attr} value="${fmt(v[f.id],5)}">`
}

export function fieldGroups(t:Task,p:Project){
  const v=inputValues(p),schema=inputFields(t,p)
  if(t.id==='sketch')return sketchPanel(v,schema)
  const fs=schema.filter(f=>!f.internal)
  if(t.grid)return `<table class="matrix"><thead><tr><th>мм</th>${t.grid.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>
    ${seq(3,j=>`<tr><th>${'XYZ'[j]}</th>${t.grid!.map((_,i)=>`<td>${field(fs[i+t.grid!.length*j],v)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${textBtn('paste','Вставить таблицу')}`
  let html=mapped(p.id)?`<div class="printType inputSource">
      <button type="button" data-a="measurePaper" aria-pressed="${!p.options.modelInputs}">По чертежу</button>
      <button type="button" data-a="measureModel" aria-pressed="${!!p.options.modelInputs}">По модели</button>
    </div>`:''
  html+='<div class="inputs">'
  for(let j=0;j<fs.length;){
    const f=fs[j]
    if(f.section)html+=`<div class="fieldGroup"><h3>${esc(f.section)}</h3>${f.hint?`<p class="note">${esc(f.hint)}</p>`:''}</div>`
    if(f.row){
      const start=j,axes:string[]=[]
      while(j<fs.length&&fs[j].row&&(!fs[j].section||j===start)){
        if(!axes.includes(fs[j].axis!))axes.push(fs[j].axis!)
        j++
      }
      const rows=fs.slice(start,j)
      html+=`<div class="pairgrid"><table class="matrix"><thead><tr><th>мм</th>${axes.map(a=>`<th>${a}</th>`).join('')}</tr></thead><tbody>`
      for(let i=0;i<rows.length;i+=axes.length){
        html+=`<tr><th>${rows[i].row}</th>${rows.slice(i,i+axes.length).map(el=>`<td>${field(el,v)}</td>`).join('')}</tr>`
      }
      html+=`</tbody></table>${textBtn('paste-'+start,'Вставить таблицу')}</div>`
      continue
    }
    html+=`<label><span>${esc(f.label)}</span>${field(f,v)}${f.options?'':`<small>${f.unit}</small>`}</label>`
    j++
  }
  return html+'</div>'
}
function titleFields(t:Task,p:Project){
  const o=p.options,c=o.cover!
  const line=(id:'school'|'department'|'heading'|'subject'|'authorLabel'|'teacherLabel'|'year',name:string)=>
    `<label class="titleField">${name}<input data-cover="${id}" maxlength="${id==='year'?12:90}" value="${esc(c[id])}"></label>`
  const person=(id:'author'|'group'|'teacher',name:string)=>
    `<label class="titleField">${name}<input data-opt="${id}" maxlength="52" value="${esc(o[id])}" placeholder="Не заполнено"></label>`
  const toggle=(id:'slant'|'ruling'|'include',name:string)=>
    `<label class="printLayer"><input data-cover="${id}" type="checkbox" ${c[id]?'checked':''}>${name}</label>`
  return `<div class="pageOpts titleForm">
    <div class="titleTools">${embeddedPhoto(t.source)?textBtn('source','Образец'):''}<a class="link" href="#title-${3-t.cover!}">${t.cover===1?'Альбом 2':'Альбом 1'}${icon('arrow',14)}</a></div>
    ${toggle('include','Включать в PDF альбома '+t.cover)}
    <p class="note">${esc(t.prompt)}</p>
    ${line('school','Вуз')}${line('department','Кафедра')}${line('heading','Название')}${line('subject','Тема')}
    <div class="signaturePair">${line('authorLabel','Подпись студента')}${person('group','Группа')}</div>
    ${person('author','Фамилия и инициалы')}
    ${line('teacherLabel','Подпись преподавателя')}${person('teacher','Преподаватель')}
    ${line('year','Год')}
    <h2>Чертёжный шрифт</h2>
    <label>Высота<select data-cover="height">${[10,14,20].map(n=>choice(String(n),n+' мм',c.height===n)).join('')}</select></label>
    <label>Начертание<select data-cover="style">${['По образцу','Тип А','Тип Б'].map((name,i)=>choice(String(i),name,c.style===i)).join('')}</select></label>
    ${toggle('slant','Наклон 75°')}${toggle('ruling','Разлиновка для букв')}
    <p class="note" id="titleFit"></p>
  </div>`
}
export function fields(t:Task,p:Project,r:Result){
  if(t.cover)return titleFields(t,p)
  const custom=t.accuracy==='input'
  const netPhotos=netId(t.id)?(embeddedPhoto(photos.netInput)?textBtn('givenPhoto','Данные из тетради'):'')+(custom&&embeddedPhoto(t.example)?textBtn('example','Образец'):''):''
  if(t.id==='sketch')return `<div id="parameters">${fieldGroups(t,p)}</div><div id="extras">${metrics(r)}</div>`
  return `<p class="taskText">${esc(t.prompt)}</p>
    ${custom?'':`<div class="sourceLine">${embeddedPhoto(t.source)?button('source','Смотреть оригинал','camera','Исходник','link'):''}${embeddedPhoto(t.example)?textBtn('example','Образец'):''}<span class="quality">${t.accuracy==='table'?'Из таблицы':t.accuracy==='partial'?(t.example?'По образцу':'Неполное фото'):'Размеры ≈'}</span></div>`}
    ${netPhotos?`<div class="sourceLine">${netPhotos}</div>`:''}
    ${r.seed?button('toSketch','Редактировать в «С нуля»','plus','Редактировать в «С нуля»','link seedSketch'):''}
    ${t.assumption?`<p class="note">${esc(t.assumption)}</p>`:''}
    ${t.shared?`<a class="link switchDrawing" href="#${t.isometric?t.shared:t.shared+'i'}">${icon('arrow',15)}${t.isometric?'Открыть эпюр':'Открыть изометрию'}</a>`:''}
    ${mapped(p.id)?`<div id="dimensionSummary">${dimensionSummary(p)}</div>`:''}
    <div id="parameters">${fieldGroups(t,p)}</div>
    <div id="extras">${metrics(r)}</div>`
}
export function metrics(r:Result){
  return `${r.note?`<p class="note">${r.note}</p>`:''}<details class="stats"><summary>Результаты расчёта</summary><dl>${r.metrics.map(([label,v])=>`<div><dt>${label}</dt><dd>${v}</dd></div>`).join('')}</dl></details>`
}
export function steps(r:Result,step:number){
  return `<div class="steps">${r.steps.map(([title,text],i)=>`<button data-step="${i+1}" aria-pressed="${i+1===step}"><b>${i+1}</b><span>${title}<small>${text}</small></span></button>`).join('')}</div>
  <div class="stepper">${button('stepprev','Предыдущий шаг','prev')}<span>Шаг ${step} из 4</span>${button('stepnext','Следующий шаг','next')}</div>
  <p class="note">В файл попадёт полное решение с выбранными слоями.</p>${r.metrics.length?metrics(r):''}`
}
export function dimensionSummary(p:Project){
  const data=readings(p)
  if(!data)return ''
  const previous=legacyShaft(p)?`<p>В проекте прежняя оценка с отверстием Ø6. На рукописном листе указано Ø7.</p>${textBtn('useSheetValues','Взять размеры с рукописного листа')}`:''
  return `<section class="readings"><h3>Сверка размеров</h3><dl>${data.rows.map(([name,value])=>`<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><p>${esc(data.hint)}</p>${previous}</section>`
}
export function paperReview(p:Project,page:Page){
  if(!page.task.material)return ''
  const report=checkPrint(page,p.layers),messages=printMessages(report)
  const recover=!!(report.missing.length||report.extras.length)
  return `<section class="paperReview"><h3>Перед печатью</h3>
    ${messages.map(message=>`<p class="attention">${esc(message)}</p>`).join('')}
    ${recover?textBtn('sheetLayers','Включить слои для сдачи'):''}
    ${report.scale&&page.task.scale===1&&p.options.format==='A4'?textBtn('sheetA3','Попробовать А3 в масштабе 1:1'):''}
    ${report.missing.length||report.clashes.length?'':'<p>Пересечений подписей с контурами и размерами не найдено.</p>'}
    ${page.task.accuracy==='estimate'?'<p>Числа взяты с фото. Сверьте их с оригиналом до обводки.</p>':''}
    </section>${dimensionSummary(p)}`
}
export function printer(p:Project,page:Page){
  const o=p.options,frame=frameFor(page.task,o)
  const names={auto:'По альбому',blank:'Пустой штамп',stamp:'Заполненный штамп',outline:'Только рамка',none:'Без рамки'}
  const printBox=(option:'printGuides'|'printAux',layer:'guide'|'aux',name:string)=>{
    if(!page.items.some(i=>i.layer===layer))return ''
    const off=p.layers[layer]===false
    return `<label class="printLayer"><input type="checkbox" data-opt="${option}" ${!off&&o[option]?'checked':''} ${off?'disabled':''}>${name}${off?'<small>Скрыто в слоях</small>':''}</label>`
  }
  return `<div class="pageOpts">
    <h2>Печать</h2>
    <div class="printType">${['Обычный лист','Для обводки'].map((txt,i)=>`<button type="button" data-a="printMode${i}" aria-pressed="${o.trace===!!i}">${txt}</button>`).join('')}</div>
    ${o.trace?`<div class="traceSettings">
      <label for="density">Насыщенность <output id="inkLevel" for="density">${o.density}%</output></label>
      <input type="range" id="density" min="20" max="85" value="${o.density}" data-opt="density">
      <p class="note">Все линии тонкие, 0,12 мм. Проведите карандашом по серым линиям. Чем выше значение, тем темнее печать.</p>
    </div>`:page.task.cover?'':'<p class="note">Толстый контур, тонкие линии связи и построения.</p>'}
    ${page.task.cover?`<label class="printLayer"><input type="checkbox" data-cover="ruling" ${o.cover!.ruling?'checked':''}>Разлиновка для букв</label>`:printBox('printGuides','guide','Печатать линии связи')}
    ${printBox('printAux','aux','Печатать доп. построения')}
    <label>Формат<select data-opt="format">${['A4','A3','A2'].map(s=>choice(s,s,s===o.format)).join('')}</select></label>
    <label>Рамка<select data-opt="frame">${frames.filter(key=>!page.task.cover||key==='none'||key==='outline').map(key=>choice(key,names[key],key===(page.task.cover?frame:o.frame))).join('')}</select></label>
    ${page.task.cover?'':`${o.frame==='auto'?`<p class="note">${frame==='stamp'?'Альбом 2 · Заполненный штамп':'Альбом 1 · Пустой штамп'}</p>`:''}
    <label class="printLayer"><input type="checkbox" data-opt="table" ${o.table?'checked':''}>Таблица данных и примечания</label>`}
    ${page.task.cover?'':`<label>Масштаб<select data-opt="scale">${choice('0','Авто',!o.scale)}${scales.slice(0,13).map(k=>choice(String(k),ratio(k),o.scale===k)).join('')}</select></label>`}
    <p id="paperMsg" class="note">${printNote(page)}</p>
    ${page.task.material?`<div id="paperReview" aria-live="polite">${paperReview(p,page)}</div>`:''}
    ${frame!=='stamp'?'':`<h2>Основная надпись</h2>
    ${(['code','author','group','teacher','organization','material'] as const).map((id,i)=>`<label>${['Обозначение','Разработал','Группа','Проверил','Организация','Материал'][i]}
      <input data-opt="${id}" maxlength="${id==='code'?36:id==='material'?44:id==='organization'?30:22}" value="${esc(o[id]??'')}" placeholder="${esc(id==='code'?codeOf(page.task):id==='material'?(page.task.material||'Инженерная графика'):'Не заполнено')}"></label>`).join('')}`}
    <p class="note">Печатайте PDF на бумаге выбранного формата при 100%, без подгонки под страницу.</p></div>
    <div class="paperActions">
      ${button('pdf','Сохранить лист PDF','export','Сохранить PDF','white')}
      ${button('print','Печать листа','printer','Печать','sheetPrint')}
    </div>
    ${textBtn('layers','Настроить слои')}
    ${page.task.variant==='own'||page.task.cover?'':`<div class="applyAll">${textBtn('applyToGroup','Применить ко всему варианту')}<p class="note">Общие формат, рамка, настройки печати, ФИО и группа. Масштаб, обозначение и рабочие слои у каждого листа свои.</p></div>`}`
}
export function printNote(page:Page){
  if(page.task.cover)return `${page.width} × ${page.height} мм. ${page.adjusted?'Размер букв в длинных строках уменьшен.':'Надписи помещаются в рамку.'}`
  return `${page.width} × ${page.height} мм. ${page.adjusted?'Для размещения на листе масштаб уменьшен до ': 'Масштаб '}${ratio(page.scale)}.`
}
export function toggles(p:Project,page:Page){
  const used=new Set(page.items.map(it=>it.layer))
  return `<div><b>Слои</b>${button('closeflags','Скрыть слои','x')}</div>${(Object.keys(layers) as Layer[]).filter(k=>used.has(k)&&k!=='main'&&k!=='answer').map(k=>`<label><input type="checkbox" data-layer="${k}" ${p.layers[k]!==false?'checked':''}>${page.task.cover?(k==='frame'?'Рамка':'Разлиновка для букв'):layers[k]}</label>`).join('')}
  <div>${textBtn('clean','Убрать построения')}${textBtn('showall','Все слои')}</div>`
}
export function exportsUI(t:Task,noBody=false){
  const numbered=quickVariants.includes(t.variant)
  return `<div class="exportList">${[['pdf','PDF','Лист для печати'],['svg','SVG','Векторный чертёж'],['dxf','DXF','Слои САПР, 1:1 в мм'],['png','PNG','Изображение 300 dpi'],['stl','STL','Модель в миллиметрах'],['save','JSON','Редактируемый проект'],['album1','PDF','Альбом 1'],['album2','PDF','Альбом 2'],['batch','PDF','Альбомы варианта']].filter(([a])=>a!=='stl'||!noBody&&!t.cover).filter(([a])=>a!=='batch'||numbered).filter(([a])=>!a.startsWith('album')||t.variant!=='own'&&entries.some(c=>c.variant===t.variant&&!!c.material===(a==='album2'))).map(([a,key,d])=>
    `<button data-a="${a}"><b>${key}</b><span>${d}</span>${icon('export')}</button>`).join('')}</div>
    <p class="note">${labelTask(t)}. Для экспорта используются значения полей и выбранные слои. ${t.cover?'':t.variant==='own'?'Размеры в экспортированных моделях указаны в миллиметрах.':'Неполные условия и оценочные размеры проверьте перед печатью.'}</p>`
}

function sketchPanel(v:Values,fs:Field[]){
  const current=strokeInfo(v)
  const {plane,kind,pts,prefix,i,radius,op}=current
  const outlines=seq(v.paths,j=>strokeInfo(v,j)).filter(t=>t.op===OUTLINE&&t.closed)
  const ready=(p:number)=>outlines.some(o=>o.plane===p)
  const masked=isMask(current),outer=op===OUTLINE
  const order=[1,0,2],another=order.find(j=>j!==plane&&!ready(j))
  const labelOf=(j:number)=>{
    const t=strokeInfo(v,j)
    const name=t.op===OUTLINE?'Вид':t.op===THROUGH?'Вырез':sketchKinds[t.kind]
    return (j+1)+'. '+name+' · '+(isMask(t)?viewNames[t.plane]:planes[t.plane])
  }
  const get=(id:string)=>fs.find(f=>f.id===id)!
  const row=(id:string,label='')=>{
    const f=get(id)
    return `<label><span>${label||f.label}</span>${field(label?{...f,label}:f,v)}${f.options?'':'<small>'+f.unit+'</small>'}</label>`
  }
  const axes=planes[plane],normal='XYZ'[planeKeys[plane][2]]
  const hint=current.draft?'Продолжайте контур. Как только его можно замкнуть, проекции обновятся.':kind===K.section?'Проведите секущую через тело. Стороны считаются по ходу от точки 1 к точке 2. Выберите «Чертёж», чтобы увидеть сечение.':
    kind===K.profile?'Ставьте точки по порядку. Контур замыкается сам.':
    kind===K.line?'Ставьте точки по порядку. Ломаная остаётся открытой.':
    kind===K.revolve?'Обведите профиль по одну сторону от штрихпунктирной оси. Профиль замкнётся автоматически.':
    kind===K.arc?'Укажите центр и начало дуги. Задайте угол со знаком.':
    polygonal(kind)?'Укажите центр и первую вершину основания.':
    elliptic(kind)?'Укажите центр и конец первой полуоси.':
    radial(kind)?'Потяните от центра к краю или введите радиус.':'Укажите два противоположных угла.'
  const info=outer?(current.closed?(outlines.length<2?'Задайте второй вид. Пунктир покажет общие границы.':'Виды связаны. Проверьте третий вид и добавьте отверстия.'):'Обведите внешний силуэт. '+hint):
    op===THROUGH?(current.cutMode===3?'Обведите паз один раз. Встречный паз и перемычка появятся автоматически. ':current.cutMode?'Обведите вырез. Глубина отсчитывается от выбранной стороны детали. ':'Выберите вид и обведите отверстие. Глубина определяется по детали. ')+hint:hint
  const centered=kind===K.sphere||kind===K.ellipsoid||kind===K.torus
  const radiusTitle=polygonal(kind)?'Радиус до вершины':elliptic(kind)?'Первая полуось':kind===K.torus?'Радиус кольца':kind===K.tube?'Внешний радиус':'Радиус'
  const heightTitle=kind===K.ellipsoid?'Третья полуось':(isBody(kind)?'Высота по ':'Вытянуть по ')+normal
  const canAdd=pts.length<limit(kind)
  const last=fs.findIndex(f=>f.id===prefix+'count')
  return `<div class="sketchPanel">
    <div class="workType">
      <button data-a="bodies" aria-pressed="${!masked}">Фигуры</button>
      <button data-a="byViews" aria-pressed="${outer}">По видам</button>
      <button data-a="through" aria-pressed="${op===THROUGH}">Сквозной вырез</button>
    </div>
    ${masked?`<div class="traceTypes">${[K.profile,K.rectangle,K.circle,K.ellipse,K.prism].map((id,j)=>
        `<button data-a="mask${id}" aria-pressed="${id===kind}" title="${sketchKinds[id]}">${['Контур','Прямоугольник','Круг','Эллипс','Многоугольник'][j]}</button>`).join('')}</div>`:palette(kind,!!pts.length&&v.paths===16)} 
    ${masked?`<div class="sketchPlanes named">${order.map(j=>`<button data-a="${outer?'outline':'plane'}${j}" aria-pressed="${j===plane}">${viewNames[j]}<small>${planes[j]}${outer&&ready(j)?' ✓':''}</small></button>`).join('')}</div>`:''}
    ${op===THROUGH?`<div class="inputs cutSettings">${row(prefix+'cutMode')}${current.cutMode?row(prefix+'reach'):''}</div>`:''}
    ${masked?`<p class="note traceNote">${info}</p>`:''}
    ${outer&&current.closed&&outlines.length===1&&another!==undefined?button('outline'+another,'Второй вид','plus','Второй вид','insertShape'):
      op===THROUGH&&current.closed?button('through','Ещё один вырез','plus','Ещё один вырез','insertShape'):''}
    <div class="projectionTools">${button('showViews','Три проекции','draw','Три проекции','showViews')}${button('markMode','Править точки','plus','Точки','editMarks')}</div>
    ${v.netSheet!==undefined?`<div id="netControls" hidden>
      <button type="button" data-a="showNet" class="insertShape" aria-pressed="${!!v.netSheet}">${icon('draw')} Развёртка</button>
      <div class="inputs">${row('netN')}${row('netMethod')}</div>
    </div>`:''}
    <div class="sketchPaths">
      <select data-field="current" aria-label="Активный контур">${seq(v.paths,n=>choice(String(n),labelOf(n),n===i)).join('')}</select>
      <button data-a="newStroke" title="Новый контур" aria-label="Новый контур" ${v.paths===16?'disabled':''}>${icon('plus')}</button>
      ${button('dropStroke','Удалить контур','x')}
    </div>
    ${masked?'':`<div class="sketchPlanes named">${order.map(j=>`<button data-a="plane${j}" aria-pressed="${j===plane}">${viewNames[j]}<small>${planes[j]}</small></button>`).join('')}</div>`}
    <div class="inputs">
      ${!masked&&!openCurve(kind)&&(i>0||outlineTool(kind))?row(prefix+'op'):''}
      ${kind===K.section||masked?'':row(prefix+'level',(centered?'Центр по ':kind===K.revolve?'Плоскость по ':'Начало по ')+normal)}
      ${radial(kind)?`<label><span>${radiusTitle}</span><input type="text" inputmode="decimal" autocomplete="off" id="sketchRadius" aria-label="${radiusTitle}" placeholder="R" value="${radius?fmt(radius,5):''}"><small>мм</small></label>`:''}
      ${toolFields(kind,prefix).filter(f=>!f.id.includes('lean')).map(f=>row(f.id)).join('')}
      ${canLean(kind)&&!masked?`<details class="lean" ${current.lean.some(n=>n)?'open':''}><summary>Наклон оси</summary>
        ${row(prefix+'leanU','Сдвиг по '+axes[0])}${row(prefix+'leanV','Сдвиг по '+axes[1])}
        <p class="note">Задайте смещение вершины или центра верхнего основания относительно нижнего.</p></details>`:''}
      ${!masked&&usesHeight(kind)?row(prefix+'depth',heightTitle):''}
      ${outer?row('alignViews')+row('viewMethod'):''}
      ${fs.some(f=>f.id==='meetN')?`<div id="meetControls" hidden>${row('meetN','Интервалы сечений')}</div>`:''}
      ${row('labels')}
      ${row('snap')}
    </div>
    ${masked?'':`<p class="note">${info}${isBody(kind)||openCurve(kind)?'':' Глубина 0 оставит контур плоским.'}</p>`}
    ${kind===K.section?button('throughCenter','Провести через центр','plus','Через центр тела','insertShape'):pts.length<2&&limit(kind)===2||kind===K.revolve&&!pts.length?button('sampleStroke',pts.length?'Задать размер':'Построить в центре','plus',pts.length?'Задать размер':'Построить в центре','insertShape'):''}
    <div class="pointHead"><h3>Точки</h3>${textBtn('paste-'+(last+1),'Вставить таблицу')}</div>
    <table class="matrix"><thead><tr><th>№</th><th>${axes[0]}</th><th>${axes[1]}</th><th></th></tr></thead>
    <tbody>${pts.map((p,j)=>`<tr><th>${j+1}</th>${[0,1].map(a=>`<td>${field(get(inputKey(i,j,a)),v)}</td>`).join('')}<td>${button('dropPoint'+j,'Удалить точку '+(j+1),'x')}</td></tr>`).join('')}
    ${canAdd?`<tr class="newPoint"><th>${pts.length+1}</th>${[0,1].map(a=>`<td><input autocomplete="off" id="insert${a}" aria-label="Новая точка · ${axes[a]}" inputmode="decimal" placeholder="${axes[a]}"></td>`).join('')}<td>${button('insertPoint','Добавить точку','plus')}</td></tr>`:''}
    </tbody></table>
    ${pts.length&&v.paths<16?button('newStroke','Новый контур','plus','Новый контур','link'):''}
  </div>`
}

