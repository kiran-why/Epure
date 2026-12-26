import {type Task,type Values,type Field,fieldsFor} from './task.ts'
import {type Project} from './store.ts'
import {fmt,check} from './math.ts'

// The modelling kernel continues to receive the original independent values.
// This also keeps pre-existing JSON files and drag handles in model units.
type MapEntry={title:string,read:(v:Values)=>number,write:(v:Values)=>number}
const between=(key:string,title:string):MapEntry=>({title,read:v=>v[key]*2,write:v=>v[key]/2})
const shaft={
  b:{title:'Общая длина',read:v=>v.l+v.m+v.b,write:v=>v.b-v.l-v.m},
  cut:{title:'Высота под пазом',read:v=>v.d-v.cut,write:v=>v.d-v.cut}
} satisfies Record<string,MapEntry>
const base={
  wall:{title:'Просвет между стенками',read:v=>v.d-2*v.wall,write:v=>(v.d-v.wall)/2},
  bottom:{title:'От плиты до дна паза',read:v=>v.bottom-v.floor,write:v=>v.bottom+v.floor},
  p:{title:'Между краями выемок',read:v=>2*v.p-v.u,write:v=>(v.p+v.u)/2},
  outer:between('outer','Между крайними осями'),inner:between('inner','Между ближними осями')
} satisfies Record<string,MapEntry>
const bracket={
  e:between('e','Между левыми осями'),b:between('b','Между правыми осями'),
  h:{title:'Общая высота',read:v=>v.h+v.t,write:v=>v.h-v.t}
} satisfies Record<string,MapEntry>
const mappings:Record<string,Record<string,MapEntry>>={
  shaft,'09-d1':shaft,base,'09-d2':base,bracket,'09-d3':bracket
}
export const mapped=(id:string)=>Object.hasOwn(mappings,id)
export function inputValues(p:Project){
  const source=p.values,out={...source}
  if(p.options.modelInputs||!mapped(p.id))return out
  for(const [key,map] of Object.entries(mappings[p.id]))out[key]=map.read(source)
  return out
}
export function inputFields(t:Task,p:Project):Field[]{
  const fs=fieldsFor(t,p.values)
  if(p.options.modelInputs||!mapped(p.id))return fs
  return fs.map(f=>{
    const map=mappings[p.id][f.id]
    return map?{...f,label:map.title,max:2000}:f
  })
}
export function modelValues(p:Project,shown:Values){
  if(p.options.modelInputs||!mapped(p.id))return shown
  const out={...shown}
  for(const [key,map] of Object.entries(mappings[p.id])){
    const n=map.write(shown)
    out[key]=Math.abs(n-p.values[key])<1e-10?p.values[key]:n
  }
  if(mappings[p.id]===shaft){
    check(out.b>0,'Общая длина должна быть больше суммы длин хвостовика и тела.')
    check(out.cut>0&&out.cut<out.d,'Высота под пазом должна быть больше нуля и меньше диаметра тела.')
  }else if(mappings[p.id]===base){
    check(out.wall>0&&out.wall<out.d/2,'Просвет между стенками должен быть меньше глубины основания.')
    check(out.bottom>out.floor,'Дно паза должно находиться выше плиты.')
  }else check(out.h>0,'Общая высота должна быть больше толщины основания.')
  return out
}

export function legacyShaft(p:Project){
  if(p.id!=='09-d1')return false
  const old={l:30,w:16,h:14,m:56,d:40,n:12,cut:9,start:24,b:20,j:25,hole:6,end:10}
  return Object.entries(old).every(([k,n])=>p.values[k]===n)
}

export function readings(p:Project):{rows:string[][],hint:string}|undefined{
  const v=p.values,m=(n:number)=>fmt(n)+' мм',pair=(a:number,b:number)=>fmt(a)+' / '+m(b)
  switch(p.id){
    case 'shaft':case '09-d1':
      return {rows:[
        ['Длина шейки',m(v.b)],['Высота под пазом',m(v.d-v.cut)],
        ['А–А · раствор циркуля',m(v.j/2)],['А–А · от оси в обе стороны',m(v.hole/2)]],
        hint:'На листе укажите диаметры Ø'+fmt(v.j)+' и Ø'+fmt(v.hole)+'. Половины нужны только для построения.'}
    case 'base':case '09-d2':
      return {rows:[
        ['Просвет между стенками',m(v.d-2*v.wall)],['От плиты до дна паза',m(v.bottom-v.floor)],
        ['Глубина сверху / снизу',pair(v.top,v.under)],['Сверление', '5 × Ø'+fmt(v.hole)]],
        hint:'Размер нижней расточки снимайте от дна полости. Под диаметром укажите число отверстий. Радиус двух скруглений паза подпишите один раз.'}
    case 'bracket':case '09-d3':
      return {rows:[
        ['Ширина прямой части',m(v.e*2)],['Скругление справа','R'+fmt(v.e-v.b)],
        ['Габарит на виде слева',m(2*(v.e+v.r))],['Смещение оси влево',m(Math.hypot(v.e,v.a)-v.a)]],
        hint:'Поворот переносит левое отверстие на разрез. Толщину и справочную ширину основания снимайте на виде слева.'}
    case 'shaft-bevel':case '15-d1':
      return {rows:[['Головка, длина',m(v.length-v.tail-v.body)],['Глубина лыски',m(v.d-v.remain)]],
        hint:'Проверьте размер по лыске и четыре фаски квадратного хвостовика.'}
    case 'lid-arch':case '15-d2':
      return {rows:[['Сквозные','4 × Ø'+fmt(v.hole)],['Глухие','2 × Ø'+fmt(v.blind)],['Глубина сверления',m(v.depth)]],
        hint:'У отверстий с разной глубиной отдельные обозначения, даже если диаметры совпадают.'}
    case 'housing':
      return {rows:[['Боковая стенка',m((v.width-v.open)/2)],['Крыша',m(v.h-v.depth)],['После поворота',m(v.reach)]],
        hint:'Полость открыта снизу. Не штрихуйте продольное ребро.'}
  }
}
