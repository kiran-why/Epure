
import {type Task,field as f,photos} from './task.ts'
import {type P,check,fmt,plus,arc,dist,times,minus} from './math.ts'
import {Plot} from './plot.ts'
import {project,side,front,strokes} from './project.ts'
import {axisKey} from './views.ts'
import {pointer} from './shaft.ts'

function tolerance(g:Plot,at:P,to:P,kind:'cylinder'|'square'|'runout',text:string,datum=''){
  const m=1/g.k,F=(u:number,v:number):P=>plus(at,[u*m,v*m])
  const w=datum?34:26
  g.at(4,'spec')
  g.rect(...at,w*m,8*m,'thin')
  g.line(F(8,0),F(8,8),'thin')
  if(datum){g.line(F(26,0),F(26,8),'thin');g.text(F(30,4),datum,4.8)}
  g.text(F(17,4),text,4.65)
  if(kind==='cylinder'){
    g.circle(F(4,4),1.8*m,'thin')
    for(const d of [-1,1])g.line(F(3+1.88*d,6.5),F(5+1.88*d,1.5),'thin')
  }else if(kind==='square'){
    g.line(F(1.5,6),F(6.5,6),'thin');g.line(F(4,1.7),F(4,6),'thin')
  }else{
    for(const x of [1,3.5]){
      g.line(F(x,6),F(x+3.5,2),'thin');g.arrow(F(x+3.5,2),F(x,6),'thin',2.4)
    }
    g.line(F(1,6),F(3.5,6),'thin')
  }
  const right=to[0]>at[0]+w*m
  const foot=F(right?w:0,4)
  const turn:P=kind==='cylinder'?[to[0],foot[1]]:[to[0]+(right?-7:7)*m,to[1]]
  if(kind==='cylinder')g.path([foot,turn,to],'thin')
  else g.path([foot,[turn[0],foot[1]],turn,to],'thin')
  g.arrow(to,turn,'thin')
  g.at(4)
}
function datum(g:Plot,p:P,letter:string,height=14){
  const m=1/g.k,A=(u:number,v:number):P=>plus(p,[u*m,v*m])
  g.at(4,'spec')
  g.path([A(-2,0),A(2,0),A(0,-3.5)],'thin',true,true)
  g.line(A(0,-3.5),A(0,-height),'thin')
  g.rect(...A(-4,-height-8),8*m,8*m,'thin')
  g.text(A(0,-height-4),letter,4.8)
  g.at(4)
}
export const shaft4:Task={
  id:'04-d1',variant:'04',no:'1',name:'Ступенчатый валик',title:'Валик',material:'Сталь 45 ГОСТ 1050-88',scale:1,
  source:[photos.shaft4,[20,203,524,727]],accuracy:'estimate',
  prompt:'Выполнить рабочий чертёж валика с тремя сечениями. Нанести рифление, конусность, фаску, допуски, шероховатость и технические требования.',
  assumption:'Размеров на фото нет. Приняты прямоугольный хвостовик, лыска и открытый паз в квадратной шейке. Рифление и покрытия показаны условно. Предварительный код 715413 проверьте после уточнения формы.',
  fields:[
    f('l','Длина хвостовика',40),f('width','Ширина хвостовика',15),f('flat','Уровень лыски от оси',10),
    f('d','Диаметр тела',40),f('run','Длина лыски',20),f('shoulder','До рифления',10),
    f('collar','Поясок, Ø',42),f('band','Ширина рифления',15),f('step','Уступ до конуса',5),
    f('chamfer','Фаска',1),f('major','Конус, больший Ø',34),f('minor','Конус, малый Ø',30),
    f('slope','Длина конуса',16),f('neck','Сторона квадрата',20),f('end','Длина шейки',25),
    f('slot','Ширина паза',12),f('depth','Глубина паза',18)
  ],
  build({l,width,flat,d,run,shoulder,collar,band,step,chamfer:c,major,minor,slope,neck,end,slot,depth},s){
    const R=d/2,W=width/2,V=collar/2,r=neck/2,b=slot/2,m=major/2,n=minor/2
    const A=l+run,B=A+shoulder,C=B+band,D=C+step,E=D+slope,L=E+end
    check(Math.hypot(flat,W)<R&&l>width&&run>4&&V>R,'Хвостовик должен помещаться внутри тела. Поясок должен выступать за цилиндр.')
    check(c<step&&R-c>m&&m>n&&n>r*Math.SQRT2,'Уменьшите фаску или проверьте диаметры конуса и диагональ шейки.')
    check(b<r&&depth<end,'Паз должен помещаться в квадратной шейке.')
    const base=s.cube([l,width,2*flat],[0,-W,-flat])
    const turned=s.lathe([[0,l],[R,l],[R,B],[V,B],[V,C],[R,C],[R,D-c],[R-c,D],[m,D],[n,E],[0,E]],192)
    const blank=s.union(base,s.rot(turned,[0,90,0]),s.cube([end,neck,neck],[E,-r,-r]))
    const solid=s.cut(blank,s.cube([run,d+2,d],[l,-R-1,flat]),s.cube([depth+1,neck+2,slot],[L-depth,-r-1,-b]))
    const body=s.read(solid),elevation=project(body,front,.12),profile=project(body,side,.12)
    const middle=l+run/2,cut=L-depth/2
    const sections=[l/2,middle,cut].map(x=>s.section(solid,0,x))
    const taper=fmt(slope/(major-minor),3)
    return {body,metrics:[['Длина',fmt(L)+' мм'],['Конусность','1:'+taper],['Снято под лыску',fmt(R-flat)+' мм'],['Объём',fmt(body.volume/1000)+' см³']],
      technical:{ra:3.2,lines:[
        '* Размеры для справок.',
        '35…40 HRC, кроме места, обозначенного особо.',
        'Общие допуски по ГОСТ 30893.1 — H14, h14, ±IT12/2.',
        'Поверхность Г — химическое пассивирование с гидрофобизацией по ГОСТ 9.306-85.'
      ]},
      steps:[
        ['Контур валика','На оси отложите уступы, от них вверх и вниз — радиусы. Соедините концы образующих конуса. Срежьте кромку фаской под 45°. Укажите паз и рифлёный поясок.'],
        ['Хвостовик и лыска','Наложите тонкий прямоугольник поперёк хвостовика. Опустите ось от середины лыски. Начертите круг сечения и проведите хорду на уровне плоскости лыски.'],
        ['Правая шейка','Через середину открытого паза проведите секущую. На свободном поле покажите сечение В–В. Промежуток между ветвями оставьте пустым. Слева видны торец хвостовика и хорда лыски.'],
        ['Обозначения','Укажите плоскость А как базу перпендикулярности, ось цилиндра Б как базу биения. Нанесите на полки допуски и местную обработку. Проверьте общую шероховатость и технические требования.']
      ],

      draw(k,portrait=false){
        const g=new Plot(k),u=1/k,M:P=[middle,2*R+(portrait?58:34)*u]
        const F:P=portrait?[L+18*u,M[1]]:[L+r+51*u,M[1]]
        const Z=portrait?middle:L+V+64*u,zy=portrait?M[1]+R+V+41*u:0
        const hatch=(i:number,o:P)=>g.hatch(sections[i].map(loop=>loop.map(([y,z]):P=>plus(o,[y,-z]))))
        axisKey(g,[middle-R-49*u,M[1]])
        strokes(g,elevation,[0,0])
        g.seg(-3*u,0,L+4*u,0,'axis')
        for(let y=-V+u;y<V;y+=1.4*u)g.seg(B,y,C,y,'thin')
        g.grip([0,-flat],'Хвостовик',(_,dy)=>({flat:flat-dy}))
        g.grip([l,R],'Уступ',(dx,dy)=>({l:l+dx,d:d+2*dy}))
        g.grip([A,-flat],'Лыска',(dx,dy)=>({run:run+dx,flat:flat-dy}))
        g.grip([B,-V],'Поясок',(dx,dy)=>({shoulder:shoulder+dx,collar:collar-2*dy}))
        g.grip([C,V],'Рифление',(dx,dy)=>({band:band+dx,collar:collar+2*dy}))
        g.grip([D,-m],'Конус',(dx,dy)=>({step:step+dx,major:major-2*dy}))
        g.grip([E,-n],'Конус',(dx,dy)=>({slope:slope+dx,minor:minor-2*dy}))
        g.grip([L,r],'Шейка',(dx,dy)=>({end:end+dx,neck:neck+2*dy}))
        g.grip([L-depth,-b],'Паз',(dx,dy)=>({depth:depth-dx,slot:slot-2*dy}))
        g.at(2)
        g.rect(l/2-W,-flat,width,2*flat,'thin')
        g.seg(l/2,-flat-3*u,l/2,flat+3*u,'axis')
        hatch(0,[l/2,0])
        g.grip([l/2+W,0],'Ширина хвостовика',dx=>({width:width+2*dx}))
        g.seg(middle,R+3*u,middle,M[1]+R+3*u,'axis')
        g.seg(middle-R-3*u,M[1],middle+R+3*u,M[1],'axis')
        const phi=Math.asin(flat/R)
        g.path(arc(M,R,-phi,pi+phi),'main',true)
        hatch(1,M)
        g.at(3)
        for(const sign of [-1,1]){
          g.seg(cut,sign*(r+5*u),cut,sign*(r+14*u),'cut')
          pointer(g,[cut,sign*(r+11*u)],[1,0],'В',[portrait&&sign>0?2.5:-1,sign*4])
          g.rect(F[0]-r,F[1]+(sign>0?b:-r),neck,r-b)
        }
        hatch(2,F);g.axes(F,r);g.text([F[0],F[1]-r-9*u],'В–В',6.1)
        g.axes([Z,zy],V)
        strokes(g,profile,[Z,zy])
        if(portrait){
          pointer(g,[-20*u,0],[1,0],'Д',[-5,-4])
          g.text([Z,zy-V-10*u],'Д',6.1)
        }
        g.at(4)
        g.dy([0,-flat],[0,flat],-11*u)
        g.dx([l/2-W,flat],[l/2+W,flat],flat+11*u)
        g.dx([0,flat],[l,R],R+12*u);g.dx([l,R],[A,R],R+12*u)
        g.dx([A,R],[B,V],R+12*u);g.dx([B,V],[C,V],R+12*u)
        g.dx([C,V],[D,R-c],R+(portrait?23:12)*u)
        g.dx([D,m],[E,n],R+12*u)
        g.dx([E,r],[L,r],R+(portrait?23:12)*u)
        g.dx([0,flat],[L,r],R+(portrait?34:22)*u,fmt(L)+'*')
        g.dy([L,-r],[L,r],L+12*u,'□'+fmt(neck))
        g.dx([L-depth,-b],[L,-r],-V-12*u)
        g.dy([F[0]+r,F[1]-b],[F[0]+r,F[1]+b],F[0]+r+11*u)
        g.dy([middle+R,M[1]-flat],[middle+R,M[1]],middle+R+12*u)
        g.dy([Z+V,zy-V],[Z+V,zy+V],Z+V+11*u,'Ø'+fmt(collar))
        g.dy([Z-V,zy-R],[Z-V,zy+R],Z-V-11*u,'Ø'+fmt(d))
        datum(g,[Z-V-11*u,zy-R],'Б',9)
        g.leader([D-.5*c,R-.5*c],[D+3*u,R+(portrait?47:38)*u],fmt(c)+'×45°')
        g.diameter([Z,zy],m,[Z-V-6*u,zy+V+11*u])
        g.diameter([Z,zy],n,[Z+V+6*u,zy+V+11*u])
        const taperMark:P=[D+6*u,-V-12*u]
        const from:P=[(D+E)/2,-(m+n)/2]
        g.path([from,taperMark,[D-11*u,taperMark[1]]],'dim');g.arrow(from,taperMark)
        g.text([D+u,taperMark[1]-3*u],'1:'+taper,4.4,'dim')
        g.at(4,'spec')
        const tri:P=[D-10*u,-V-15*u]
        g.path([plus(tri,[0,-1.4*u]),plus(tri,[5*u,0]),plus(tri,[0,1.4*u])],'thin',true)
        g.roughness([3*u,-flat],.6,true)
        g.leader([l/3,flat],[0,R+3*u],'ТВЧ h 0,8…1,2  40…50 HRC',true)
        g.leader([L-2*u,r],[L+7*u,R+(portrait?34:22)*u],'Г')
        g.leader([B+band/2,-V],[B+band,-V-41*u],'Рифление прямое 1,0 ГОСТ 21474-75')
        datum(g,[l+run*.35,-flat],'А',9)
        tolerance(g,[A-54*u,-V-(portrait?21:15)*u],[A,-(R+flat)/2],'square','0,025','А')
        tolerance(g,[B-35*u,-V-(portrait?34:31)*u],[A+.52*shoulder,-R],'cylinder','0,008')
        tolerance(g,[D+21*u,-V-30*u],[D,-(R-c+m)/2],'runout','0,01','Б')
        return g
      }
    }
  }
}
const pi=Math.PI
