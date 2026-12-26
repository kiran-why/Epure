import {type Task,type Values,numberOf,type Result,count,pick,field as f} from './task.ts'
import {type V,type P,type Box,check,fmt,seq,clip,plus,mix,norm,times,minus,RAD,edges,corners,bounds} from './math.ts'
import {type Shop,type Solid} from './solid.ts'
import {primitive,primitiveFields,shapes} from './primitives.ts'
import {type Stroke,project,strokes,front,side,plan,to2} from './project.ts'
import {translateAt} from './construction.ts'
import {trio,meshBox,featurePoints,guides,coordinateFrame} from './views.ts'
import {Plot} from './plot.ts'
import {pointer} from './shaft.ts'
import {group} from './contours.ts'

const modes=['Три вида','Фронтальный','½ фронтального','Профильный','½ профильного','Горизонтальный','Ступенчатый','Ломаный','Ломано-ступенчатый','Вынесенное сечение']
const labels=['Вид спереди','Вид сверху','Вид слева']
const materials=['Металл','Неметалл']
const key=(i:number)=>'p'+i+'_'
const cutIndex=(mode:number)=>mode===5?1:mode===3||mode===4?2:0
function partsFields(v:Values={}){
  const n=numberOf(v,'pieces',3,1,12),mode=numberOf(v,'section',1,0,modes.length-1)
  const fs=[count('pieces','Число тел',3,1,12),pick('section','Разрез',modes,1),pick('material','Материал',materials)]
  if(mode===9)fs.push(pick('plane','Плоскость',['XZ','XY','YZ']))
  const index=mode===9?numberOf(v,'plane',0,0,2):cutIndex(mode)
  if(mode)fs.push(f('offset'+index,'Секущая по '+'YZX'[index],index===1?10:0,-3000,3000))
  if(mode===7||mode===8){
    fs.push(f('pivot','Поворот при X',0,-3000,3000),f('angle','Угол от X',-25,-85,85,'°'))
  }
  if(mode===6||mode===8){
    fs.push(f('stepX','Ступень при X',16,-3000,3000),f('secondY','Вторая секущая Y',10,-3000,3000))
  }
  const out=group('Параметры детали',fs,'Сначала задайте заготовку. Следующие тела можно добавлять, вычитать или пересекать.')
  for(let i=0;i<n;i++){
    const seed=i===0?{shape:0,center:[0,0,0] as V,w:80,d:48,h:18}:
      i===1?{shape:1,center:[0,0,18] as V,r:17,h:18,op:0}:
      i===2?{shape:1,center:[0,0,-1] as V,r:8,h:40}:
      {shape:1,center:[[28,-28,28,-28,28,-28,0,0,18][i-3],[0,0,15,15,-15,-15,16,-16,0][i-3],-1] as V,r:4,h:25}
    const title=i?'Тело '+(i+1):'Заготовка'
    out.push(...primitiveFields(v,key(i),title,seed,i>0))
  }
  return out
}
export function combine(s:Shop,v:Values){
  let solid=primitive(s,v,key(0)).solid
  const warnings:string[]=[]
  for(let i=1;i<v.pieces;i++){
    const tool=primitive(s,v,key(i)).solid,op=v[key(i)+'op']
    const prev=solid.volume()
    solid=op===0?s.union(solid,tool):op===1?s.cut(solid,tool):s.intersect(solid,tool)
    check(!solid.isEmpty()&&solid.volume()>1e-6,'После операции с телом '+(i+1)+' ничего не осталось. Проверьте действие и расположение тела.')
    if(Math.abs(solid.volume()-prev)<1e-6)warnings.push('Тело '+(i+1)+' не меняет объём детали.')
    else if(op===0&&Math.abs(solid.volume()-prev-tool.volume())<1e-6){
      const pieces=solid.decompose()
      pieces.forEach(a=>s.keep(a))
      if(pieces.length>1)warnings.push('Тело '+(i+1)+' отделено от заготовки.')
    }
    check(solid.numTri()<=85000,'Слишком сложная деталь. Уменьшите число тел или упростите контур.')
  }
  return {solid,note:warnings.join(' ')}
}

// Each bank is projected independently. This avoids a false edge across the step.
function restrict(lines:Stroke[],lo:number,hi:number){
  const result:Stroke[]=[]
  for(let {a,b,hidden} of lines){
    if(hidden)continue
    if(a[0]>b[0])[a,b]=[b,a]
    if(b[0]<=lo+1e-6||a[0]>=hi-1e-6)continue
    if(a[0]<lo)a=mix(a,b,(lo-a[0])/(b[0]-a[0]))
    if(b[0]>hi)b=mix(a,b,(hi-a[0])/(b[0]-a[0]))
    result.push({a,b,hidden:false})
  }
  return result
}
const axes=[1,2,0] as const
const views=[front,plan,side]
const signs=[-1,-1,1]
function partSection(s:Shop,solid:Solid,index:number,at:number,lo=-Infinity,hi=Infinity,onlySlice=false){
  const axis=axes[index],normal:V=[0,0,0]
  normal[axis]=signs[index]
  const contours=s.section(solid,axis,at)
  const loops=contours.map(path=>{
    let p=path.map(([x,y]):P=>[x,index===1?y:-y])
    if(Number.isFinite(lo))p=clip(p,v=>v[0]-lo)
    if(Number.isFinite(hi))p=clip(p,v=>hi-v[0])
    return p
  }).filter(p=>p.length>2)
  let lines:Stroke[]=[]
  if(!onlySlice){
    const trimmed=s.trim(solid,normal,at*signs[index])
    if(!trimmed.isEmpty())lines=restrict(project(s.read(trimmed),views[index],.12),lo,hi)
  }
  return {loops,lines}
}

function sections(v:Values,s:Shop):Result{
  const {solid,note}=combine(s,v),body=s.read(solid)
  const box=meshBox(body),[x,X,y,Y,z,Z]=box
  const mode=v.section,half=mode===2||mode===4,removed=mode===9,broken=mode===7||mode===8,stepped=mode===6||mode===8
  const idx=removed?v.plane:cutIndex(mode),axis=axes[idx],off=v['offset'+idx]
  const minX=idx===2?y:x,maxX=idx===2?Y:X,mid=(minX+maxX)/2
  const lines=views.map(q=>project(body,q,.12))
  const pieces:ReturnType<typeof partSection>[]=[]
  if(mode){
    check(off>box[axis*2]&&off<box[axis*2+1],'Секущая плоскость должна пройти внутри детали по оси '+'XYZ'[axis]+' от '+fmt(box[axis*2])+' до '+fmt(box[axis*2+1])+' мм.')
    if(half){
      const sym=idx===2?1:0,normal:V=[0,0,0],shift:V=[0,0,0]
      normal[sym]=1;shift[sym]=2*mid
      const flipped=s.move(s.keep(solid.mirror(normal)),shift)
      check(s.cut(solid,flipped).volume()<body.volume*.0001,'Полуразрез требует симметричной детали. Выберите полный разрез или восстановите симметрию.')
      pieces.push({lines:restrict(lines[idx],-Infinity,mid),loops:[]})
    }
    if(broken){
      check(v.pivot>x&&v.pivot<X&&Math.abs(v.angle)>.01,'Укажите центр поворота внутри длины детали и ненулевой угол.')
      const unbent=s.move(s.rot(s.move(solid,[-v.pivot,-off,0]),[0,0,-v.angle]),[v.pivot,off,0])
      pieces.push(partSection(s,unbent,idx,off,-Infinity,v.pivot))
    }
    if(stepped){
      check(v.stepX>(broken?v.pivot:x)&&v.stepX<X&&v.secondY>y&&v.secondY<Y&&Math.abs(v.secondY-off)>.01,
        'Проверьте границы ступени. Она должна проходить внутри детали и соединять разные уровни Y.')
      pieces.push(partSection(s,solid,idx,v.secondY,v.stepX))
    }
    pieces.push(partSection(s,solid,idx,off,half?mid:broken?v.pivot:-Infinity,stepped?v.stepX:Infinity,removed))
    check(pieces.some(p=>p.loops.length),'Секущая не пересекла материал. Сдвиньте её внутрь детали.')
  }
  const geo=pieces.flatMap(p=>p.loops)
  const area=Math.abs(geo.reduce((A,path)=>A+edges(path).reduce((a,[p,q])=>a+p[0]*q[1]-p[1]*q[0],0)/2,0))
  const [u,w,U,W]=removed?bounds(geo.flat()):[0,0,0,0]
  const cutTitle=(mode?modes[mode]:'Три вида')
  const axial=axis===0?'X':axis===1?'Y':'Z'
  return {body,note,title:mode?'Деталь|'+cutTitle:'Деталь|Три вида',material:materials[v.material],
    metrics:[['Габариты',[X-x,Y-y,Z-z].map(q=>fmt(q)).join(' × ')+' мм'],['Объём',fmt(body.volume/1000)+' см³'],['Площадь поверхности',fmt(body.area/100)+' см²'],
      ...(mode?[[half?'Площадь половины':'Площадь сечения',fmt(area)+' мм²']]:[])],
    steps:[
      ['Исходные тела','Заготовка — '+shapes[v[key(0)+'shape']].toLowerCase()+'. Последовательно примените все операции. Совместите план и главный вид по X.'],
      ['Линии связи',mode?'Отложите по оси '+axial+' от начала координат '+fmt(off)+' мм и проведите секущую.'+(broken?' Левую часть поверните вокруг вертикальной оси через точку излома.':'')+(stepped?' Справа отложите по Y '+fmt(v.secondY)+' мм и проведите вторую секущую параллельно первой.':''):'Перенесите высоты с главного вида, а глубины с плана.'],
      [mode?'Секущая плоскость':'Вид слева',mode?(removed?'Оставьте только материал в секущей плоскости. Вынесите сечение А–А на свободное поле.':'Уберите часть перед секущей. Сохраните видимые кромки за ней.'+(half?' Половины отделяет осевая линия.':'')+(stepped?' Линию перехода на изображении разреза не показывайте.':'')):'Определите, какие рёбра закрыты от наблюдателя. Невидимые рёбра нанесите штрихами.'],
      [mode?'Штриховка и размеры':'Габаритные размеры',mode?'Заштрихуйте материал с учётом свободных полостей. В конструкторе штрихуются все пересечённые участки, в том числе рёбра. Для продольного ребра используйте отдельный шаблон.':'Проверьте ширину, высоту и глубину по смежным видам.']
    ],
    draw(k){
      const g=new Plot(k),m=1/k,all=trio(k,box,46),[F,T,S]=all
      const origins=all.map(a=>a.o)
      const lowerGap=mode&&idx===2&&!half?27:12
      const titlePos:P[]=[[(x+X)/2,-Z-23*m],[(x+X)/2,T.o[1]+Y+(lowerGap+11)*m],[S.o[0]+(y+Y)/2,-Z-23*m]]
      coordinateFrame(g,all,box)
      for(const [i,q] of all.entries()){
        for(let j=0;j<v.pieces;j++){
          const prefix=key(j),center:V=[v[prefix+'x'],v[prefix+'y'],v[prefix+'z']]
          translateAt(g,q,i,center,'Тело '+(j+1),prefix,v)
        }
      }
      g.at(2)
      guides(g,all,featurePoints(body,15))
      const dst:P=[S.o[0]+Y+32*m-u,(T.o[1]+Y-Z-w-W)/2]
      for(let i=0;i<3;i++){
        const cut=mode&&!removed&&i===idx
        g.at(cut||i===2?3:1)
        g.text(titlePos[i],cut&&!half?'А–А':labels[i],cut&&!half?6:5,cut&&!half?'text':'title')
        if(!cut)strokes(g,lines[i],origins[i])
        else{
          for(const p of pieces)strokes(g,p.lines,origins[i])
          if(half)g.seg(origins[i][0]+mid,-Z-5*m,origins[i][0]+mid,-z+5*m,'axis')
        }
      }
      if(mode){
        g.at(2)
        const marker=(p:P,d:P,dir:P,shift:P)=>{
          const a=plus(p,times(d,4*m)),b=plus(a,times(d,10*m))
          g.line(a,b,'cut')
          const shiftRight=stepped&&d[0]>0
          const change=(dx:number,dy:number)=>({[shiftRight?'secondY':'offset'+idx]:shiftRight?v.secondY+dy:off+(idx===0?dy:idx===1?-dy:dx)})
          for(const pos of [a,mix(a,b),b,p])g.grip(pos,'Секущая',change)
          pointer(g,plus(a,times(d,7*m)),dir,'А',shift)
        }
        if(!half){
          if(idx===0){
            const tangent=broken?Math.tan(v.angle*RAD):0
            const d=norm([-1,-tangent]),at=broken?v.pivot:x
            const left=Math.max(x,Math.min(at,...(tangent?[at+(y-off)/tangent,at+(Y-off)/tangent].filter(k=>k<at):[x])))
            const p:P=[left,T.o[1]+off+(left-at)*tangent]
            marker(p,d,[-d[1],d[0]],[-5,-6])
            if(broken){
              const c:P=[v.pivot,T.o[1]+off]
              g.grip(c,'Излом',(dx,dy)=>({pivot:v.pivot+dx,offset0:off+dy}))
              g.path([plus(c,times(d,7*m)),c,plus(c,[7*m,0])],'cut')
            }
            if(stepped){
              const a=T.o[1]+off,b=T.o[1]+v.secondY
              g.grip([v.stepX,a],'Ступень',(dx,dy)=>({stepX:v.stepX+dx,offset0:off+dy}))
              g.grip([v.stepX,b],'Ступень',(dx,dy)=>({stepX:v.stepX+dx,secondY:v.secondY+dy}))
              g.path([[v.stepX-7*m,a],[v.stepX,a],[v.stepX,b],[v.stepX+7*m,b]],'cut')
            }
            marker([X,T.o[1]+(stepped?v.secondY:off)],[1,0],[0,-1],[5,2])
          }else if(idx===1){
            marker([x,-off],[-1,0],[0,1],[-4,0]);marker([X,-off],[1,0],[0,1],[4,0])
          }else{
            marker([off,T.o[1]+y],[0,-1],[1,0],[-3,-4]);marker([off,T.o[1]+Y],[0,1],[1,0],[-3,4])
          }
        }
        if(removed){
          g.at(3);g.text([dst[0]+(u+U)/2,dst[1]+w-10*m],'А–А',6)
          for(const loop of geo)g.path(loop.map(p=>plus(p,dst)),'answer',true)
        }
        g.at(4)
        g.hatch(geo.map(loop=>loop.map(p=>plus(p,removed?dst:origins[idx]))),!!v.material)
      }
      g.at(4)

      const locate=(axis:number,value:number,component:number,dir=1)=>body.v.filter(p=>Math.abs(p[axis]-value)<1e-5).reduce((a,b)=>a[component]*dir<b[component]*dir?a:b)
      g.dx(T.pt(locate(0,x,1,-1)),T.pt(locate(0,X,1,-1)),T.o[1]+Y+lowerGap*m)
      g.dy(T.pt(locate(1,y,0)),T.pt(locate(1,Y,0)),x-(mode&&idx===0?26:12)*m)
      g.dy(S.pt(locate(2,z,1,-1)),S.pt(locate(2,Z,1,-1)),S.o[0]+Y+12*m)
      return g
    }
  }
}
export const partsTask:Task={
  id:'part',variant:'own',no:'7',name:'Конструктор деталей',accuracy:'input',assumption:'',scale:1,material:'Металл',
  prompt:'Соберите деталь из тел. Выберите вид разреза и положение плоскости.',
  fields:partsFields(),schema:partsFields,build:sections
}

