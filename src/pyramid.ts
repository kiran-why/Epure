import {type Source,type Task,type Values,type Step,photos,field,count,numberOf,pick} from './task.ts'
import {type V,type P, sub3,det,check,fmt,bounds,letter,seq,plus,times,norm,dist,EPS} from './math.ts'
import {front,plan,side,iso,project,strokes,to2,type View,type Stroke} from './project.ts'
import {projectedNames} from './notation.ts'
import {annotate,xyz,place} from './views.ts'
import {pyramidData} from './pyramidData.ts'
import {Plot} from './plot.ts'
import {mesh,type Shop} from './solid.ts'

// Coordinates are reported in the Monge convention. X grows left on the front view.
const seed:V[]=[[90,10,30],[60,72,15],[10,22,40],[46,38,100],[28,48,12],[73,20,65],[55,18,20],[25,70,45]]
const kinds=['Пирамида ABCD','Выпуклый многогранник','Отдельные точки','Ломаная','Замкнутая ломаная','Свои отрезки']
export function coordinateFields(v:Values={}){
  const mode=numberOf(v,'kind',0,0,kinds.length-1)
  const min=mode===1?4:mode===2?1:mode===4?3:2
  const n=mode===0?4:numberOf(v,'count',Math.max(min,mode===1?5:4),min,20)
  const points=seq(n,i=>seed[i]??[Math.round(50+40*Math.cos(i)),Math.round(50+40*Math.sin(i)),8*i])
  const fields=[pick('kind','Построение',kinds)]
  if(mode)fields.push(count('count','Число точек',mode===1?5:4,min,20))
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){
    const a='XYZ'[j]
    fields.push({...field('xyz'[j]+i,letter(i)+' · '+a,points[i][j],-5000,5000),row:letter(i),axis:a})
  }
  if(mode===5){
    const m=numberOf(v,'links',3,1,36)
    fields.push(count('links','Отрезки',3,1,36))
    for(let j=0;j<m;j++)for(const end of [0,1]){
      fields.push(pick('ab'+j+'_'+end,(j+1)+'. '+(end?'Конец':'Начало'),seq(n,letter),(j+end)%n))
    }
  }
  return fields
}

export function coordinates(a:Values,s:Shop,isometric=false){
  const mode=a.kind||0,n=mode?a.count:4
  const coords=seq(n,(i):V=>[a['x'+i],a['y'+i],a['z'+i]])
  const points=coords.map(([x,y,z]):V=>[-x,y,z])
  const [A,B,C,D]=points
  if(mode<2){
    check(new Set(points.map(p=>p.join())).size===points.length,'Для построения тела задайте разные вершины.')
    if(mode===0)check(Math.abs(det(sub3(B,A),sub3(C,A),sub3(D,A)))>1e-5,
      'Все четыре точки лежат в одной плоскости. Измените хотя бы одну координату.')
  }
  const body=mode<2?s.read(s.hull(points)):mesh(points,[])
  body.xLeft=true
  const joints:P[]=mode===5?seq(a.links,i=>[a['ab'+i+'_0'],a['ab'+i+'_1']]):
    mode===0?[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]]:mode<3?[]:seq(n-(mode===4?0:1),i=>[i,(i+1)%n])
  for(const [u,v] of joints)check(u!==v&&Math.hypot(...sub3(points[u],points[v]))>EPS,'Концы каждого отрезка должны различаться.')
  const projections=(isometric?[iso]:[front,plan,side]).map((view:View):Stroke[]=>mode<2?project(body,view):
    joints.map(([u,v])=>({a:to2(view)(points[u]),b:to2(view)(points[v]),hidden:false})))
  const [X,Y,Z]=seq(3,i=>Math.max(0,...coords.map(c=>c[i])))
  const [x,y,z]=seq(3,i=>Math.min(0,...coords.map(c=>c[i])))
  const signed=x<0||y<0||z<0
  const lengths=joints.map(([u,v])=>[letter(u)+letter(v),fmt(Math.hypot(...sub3(points[u],points[v])))+' мм'])
  const metrics=mode<2?[['Объём',fmt(body.volume,1)+' мм³'],['Площадь',fmt(body.area,1)+' мм²']]:
    [['Точек',String(n)],['Отрезков',String(joints.length)]]
  const rows=seq(3,j=>['XYZ'[j],...coords.map(p=>fmt(p[j]))])
  const table=Array.from({length:Math.ceil(n/10)},(_,l)=>{
    const range=(row:string[])=>[row[0],...row.slice(1+10*l,11+10*l)]
    return [['Точка',...seq(n,letter)],...rows].map(range)
  }).flat()
  if(n>10)for(const row of table)while(row.length<11)row.push('')
  const intro=mode===0?'Соедините все шесть пар вершин.':mode===1?'Соедините рёбра выпуклой оболочки. Внутренние точки не образуют рёбер.':
    mode===2?'Подпишите одноимённые точки.':'Соедините пары точек в заданном порядке.'
  return {
    body,metrics:[...metrics,...lengths],table,title:kinds[mode]+(isometric?'|Изометрия':'|Комплексный чертёж'),
    curves:mode<2?undefined:joints.map(([u,v])=>[points[u],points[v]]),
    vertices:mode>=2?points:undefined,
    note:mode===1&&body.v.length<n?'Часть точек попала внутрь тела или на его грани. Оставлены только рёбра выпуклой оболочки.':undefined,
    steps:(isometric?[
      ['Изометрические оси','Проведите ось Z вверх. Из O проведите X влево и Y вправо под углом 30° к горизонтали. Угол между соседними осями равен 120°.'],
      ['Основания точек','Отложите по оси X абсциссу каждой точки. Через отметку проведите параллель оси Y и отложите на ней глубину точки.'],
      ['Высота каждой точки','Из полученных оснований проведите параллели оси Z и отложите высоты. Отрицательные значения откладывайте в противоположном направлении.'],
      ['Рёбра и видимость',intro+(mode<2?' Рёбра за гранями покажите штриховыми линиями.':'')]
    ]:[
      ['Оси эпюра','От O отложите X влево, Z вверх. Для плана Y идёт вниз, для профиля вправо. '+(signed?'Для отрицательных координат оси видов разнесены.':'Возьмите значения из таблицы.')],
      ['Виды спереди и сверху','На одном перпендикуляре к X отложите вверх z и вниз y каждой точки. '+intro],
      ['Вид слева','Из начала координат проведите вправо вниз прямую под 45°. От точек плана ведите горизонтали до этой прямой. Из точек встречи поднимите вертикали.'+' На пересечениях с горизонталями из фронтального вида отметьте профильные проекции.'],
      [mode<2?'Видимость рёбер':'Проверка проекций',mode<2?'У пересекающихся рёбер сравните координаты по третьей оси. Ближний к наблюдателю участок обведите сплошной линией, закрытый покажите штрихами.':'Сверьте точки с таблицей. У одной вершины на видах спереди и слева одинаковая высота, а сверху и слева одинаковая глубина.']
    ]) as Step[],
    draw(k:number){
      const g=new Plot(k),m=1/k
      function axis(a:P,b:P,name:string,dx=0,dy=0){
        g.line(a,b,'coord');g.arrow(b,a,'coord',3.2)
        g.text(plus(b,[dx*m,dy*m]),name,4.8,'coord','middle',0,b)
      }
      const named=points.map((p,i)=>({p,name:letter(i)}))
      const sizes=new Set<string>()
      function value(p:P,n:number,dx:number,dy:number){
        const key=p.map(v=>v.toFixed(4)).join()
        if(Math.abs(n)<EPS||sizes.has(key)||n>9999)return
        sizes.add(key)
        g.text(plus(p,[dx*m,dy*m]),fmt(n),3.75,'guide','middle',0,p)
      }
      if(isometric){
        const I=to2(iso),o:P=[0,0]
        g.at(1,'coord')
        axis(I([-x,0,0]),I([-X-12*m,0,0]),'X',-4,2)
        axis(I([0,y,0]),I([0,Y+12*m,0]),'Y',4,2)
        axis(I([0,0,z]),I([0,0,Z+12*m]),'Z',4,-1)
        g.text([-4*m,-3.6*m],'O',4.8,'coord','middle',0,o)
        g.at(2)
        for(const [x,y] of points){
          const a=I([x,0,0]),b=I([x,y,0])
          g.line(a,b,'guide')
          g.circle(b,.52*m,'guide',true)
          value(a,-x,-2,4.6)
        }
        g.at(3)
        for(const [i,p] of points.entries()){
          g.line(I([p[0],p[1],0]),I(p),'guide')
          g.grip(I(p),letter(i),(dx,dy)=>({['x'+i]:coords[i][0]-2*dx/Math.sqrt(3),['z'+i]:coords[i][2]-dx/Math.sqrt(3)-dy}))
        }
        annotate(g,projectedNames(named,place(o,iso),0,false))
        g.at(4)
        strokes(g,projections[0],o,'answer')
        return g
      }
      const sx=signed?-x-y+22*m:0,ty=signed?-z-y+22*m:0
      const F=to2(front),T=to2(plan,[0,ty]),S=to2(side,[sx,0])
      g.at(1,'coord')
      if(!signed)xyz(g,[0,0],-X-8*m,Y+8*m,-Z-8*m,Y+8*m)
      else{
        axis([-x,0],[-X-8*m,0],'X',0,4.5)
        axis([0,-z],[0,-Z-8*m],'Z',4,0)
        axis([sx+y,0],[sx+Y+8*m,0],'Y',1,4.5)
        axis([0,ty+y],[0,ty+Y+8*m],'Y',4,0)
        g.text([0,0],'O',4.6,'coord','middle',0,[0,0])
        g.seg(-X-3*m,ty,-x+3*m,ty,'thin')
        g.seg(sx,-Z-3*m,sx,-z+3*m,'thin')
        g.text([sx-4*m,4*m],'O₃');g.text([-4*m,ty+4*m],'O₁')
        g.seg(sx+y-5*m,ty+y-5*m,sx+Y+8*m,ty+Y+8*m,'coord')
      }
      g.at(2)
      for(const p of points){
        g.line(F(p),T(p),'guide')
        value([p[0],0],-p[0],-4,3.4)
        value([0,-p[2]],p[2],4,-3)
        value([0,ty+p[1]],p[1],4,3)
      }
      strokes(g,projections[0],[0,0],'main',false);strokes(g,projections[1],[0,ty],'main',false)
      for(const [i,p] of points.entries()){
        const [x,y,z]=coords[i]
        g.grip(F(p),letter(i)+'₂',(dx,dy)=>({['x'+i]:x-dx,['z'+i]:z-dy}))
        g.grip(T(p),letter(i)+'₁',(dx,dy)=>({['x'+i]:x-dx,['y'+i]:y+dy}))
      }
      annotate(g,[...projectedNames(named,place([0,0],front),0),...projectedNames(named,place([0,ty],plan),1)])
      g.at(3)
      for(const p of points){
        const r=p[1],corner:P=[sx+r,ty+r]
        g.line(F(p),S(p),'guide')
        value([sx+r,0],r,3.7,3.4)
        g.line(T(p),corner,'guide');g.line(corner,S(p),'guide')
      }
      strokes(g,projections[2],[sx,0],'answer',false)
      for(const [i,p] of points.entries()){
        const [,y,z]=coords[i]
        g.grip(S(p),letter(i)+'₃',(dx,dy)=>({['y'+i]:y+dx,['z'+i]:z-dy}))
      }
      annotate(g,projectedNames(named,place([sx,0],side),2))
      g.at(4)
      for(const [i,o] of ([[0,0],[0,ty],[sx,0]] as P[]).entries())
        strokes(g,projections[i].filter(l=>l.hidden),o)
      return g
    }
  }
}
function withIsometry(t:Task):Task[]{
  const shared=t.id
  return [{...t,no:t.no+'.1',shared},{
    ...t,id:t.id+'i',no:t.no+'.2',name:t.grid?'Изометрия пирамиды':'Изометрия по координатам',
    shared,isometric:true,prompt:'Построить прямоугольную изометрию по тем же координатам. Изменения в таблице переносятся и на эпюр.',
    build:(v,s)=>coordinates(v,s,true)
  }]
}
export const coordinateTasks=withIsometry({
  id:'coordinates',variant:'own',no:'1',name:'По координатам',accuracy:'input',
  prompt:'Укажите координаты в миллиметрах. X идёт влево, Y в глубину плана, Z вверх.',
  assumption:'',scale:1,fields:coordinateFields(),schema:coordinateFields,build:coordinates
})
export const coordinateTask=coordinateTasks[0]
const photosByVariant:Record<string,Source>={
  '09':[photos.v9,[230,315,1480,455]],
  '15':[photos.v15,[30,510,1790,480]],
  '21':[photos.v21,[72,50,827,226]],
  '24':[photos.v24,[0,0,960,151]]
}
export const pyramidVariants=Object.keys(pyramidData).sort()
export const pyramids=pyramidVariants.flatMap(variant=>{
  const pts=pyramidData[variant]
  const fields=seq(3,j=>pts.map((p,i)=>field('xyz'[j]+i,letter(i)+' · '+'XYZ'[j],p[j],-5000,5000))).flat()
  return withIsometry({
    id:variant+'-1',variant,no:'1',name:'Пирамида ABCD',
    source:photosByVariant[variant],accuracy:'table',scale:1,fields,grid:['A','B','C','D'],
    prompt:'Построить три проекции пирамиды по декартовым координатам вершин.',
    assumption:variant==='24'?'':'В строке таблицы напечатано «5». Взяты координаты из таблицы на фото и номер в заголовке листа.',
    build:coordinates
  })
})
