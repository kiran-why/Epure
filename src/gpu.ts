import {type Mesh,meshEdges} from './solid.ts'
import {type V,dot3,add3,norm3,sub3} from './math.ts'
import {type Camera,cameraFrame,dimensions,sectionPairs} from './camera.ts'

const vertex=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 p;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 second;
layout(location=3) in float along;
uniform vec3 center, rightward, downward, toward, scale;
uniform float zoom;
uniform int pass;
out vec3 shade;
out float depthY;
out float distancePx;
void main(){
  vec3 v=p-center;
  vec3 view=vec3(dot(v,rightward),dot(v,downward),dot(v,toward));
  gl_Position=vec4(view*scale,1.);
  if(pass==1||pass==2){
    float a=dot(normal,toward),b=dot(second,toward);
    if(a*b>0.000001) gl_Position=vec4(2.,2.,2.,1.);
    gl_Position.z-=.00018;
  }
  if(pass==3) gl_Position.z-=.004;
  shade=vec3(dot(normal,rightward),dot(normal,downward),dot(normal,toward));
  depthY=p.y;
  distancePx=along*zoom;
}`

const fragment=`#version 300 es
precision highp float;
precision highp int;
uniform int pass;
uniform bool wire;
uniform float cut, dpr;
in vec3 shade;
in float depthY;
in float distancePx;
out vec4 color;
void main(){
  if(pass!=4&&pass!=5&&depthY>cut) discard;
  if(pass==0){
    vec3 n=normalize(shade);
    float diffuse=max(0.,dot(n,normalize(vec3(-.54,-.82,.56))));
    float shine=pow(max(0.,dot(n,normalize(vec3(-.38,-.47,.77)))),18.);
    float light=.145+.62*diffuse+.095*abs(n.z)+.11*shine;
    color=vec4(vec3(wire?.045:n.z<0.?.095:light),1.);
  }else if(pass==2){
    if(mod(distancePx/dpr,11.)>5.5)discard;
    color=vec4(vec3(.39),1.);
  }else if(pass==3){
    color=vec4(1.,1.,1.,1.);
  }else if(pass==4){
    float h=mod((gl_FragCoord.x-gl_FragCoord.y)/dpr,12.);
    color=vec4(wire?vec3(.045):mix(vec3(.25),vec3(.78),smoothstep(.7,2.,h)),1.);
  }else{
    color=vec4(vec3(.97),1.);
  }
}`

type GL=WebGL2RenderingContext
type BufferSet={vao:WebGLVertexArrayObject,buffer:WebGLBuffer,count:number,stride:number}

function programFor(gl:GL){
  const program=gl.createProgram()!
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
    const shader=gl.createShader(type)!
    gl.shaderSource(shader,source);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader)||'GLSL')
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'WebGL')
  gl.useProgram(program)
  return program
}
function makeBuffer(gl:GL,stride:number):BufferSet{
  const vao=gl.createVertexArray()!,buffer=gl.createBuffer()!
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  for(let i=0;i*3<stride;i++){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,stride*4,i*12)
  }
  gl.bindVertexArray(null)
  return {vao,buffer,stride,count:0}
}
function upload(gl:GL,b:BufferSet,points:Float32Array|number[],dynamic=false){
  gl.bindBuffer(gl.ARRAY_BUFFER,b.buffer)
  gl.bufferData(gl.ARRAY_BUFFER,points instanceof Float32Array?points:new Float32Array(points),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)
  b.count=points.length/b.stride
}

function shading(m:Mesh){
  const near=m.v.map(()=>[] as V[])
  m.t.forEach((tri,i)=>{for(const j of tri)near[j].push(m.normals[i])})
  const array=new Float32Array(m.t.length*18)
  let index=0
  for(const [i,tri] of m.t.entries())for(const v of tri){
    const face=m.normals[i]
    let normal:V=[0,0,0]
    for(const n of near[v])if(dot3(n,face)>.986)normal=add3(normal,n)
    array.set(m.v[v],index)
    array.set(norm3(normal),index+3)
    index+=6
  }
  return array
}

function outlines(m:Mesh){
  const edges=meshEdges(m,.16)
  const array=new Float32Array(edges.length*20)
  let index=0
  for(const {i,j,a,b,crease} of edges){
    const d=Math.hypot(...sub3(m.v[i],m.v[j]))
    for(const v of [i,j]){
      array.set(m.v[v],index)
      if(!crease&&b>=0){
        array.set(m.normals[a],index+3);array.set(m.normals[b],index+6)
      }
      array[index+9]=v===i?0:d
      index+=10
    }
  }
  return array
}

export function createAccelerator(gl:GL){
  const prog=programFor(gl)
  const locations=Object.fromEntries(['center','rightward','downward','toward','scale','zoom','pass','cut','dpr','wire']
    .map(name=>[name,gl.getUniformLocation(prog,name)]))
  const faces=makeBuffer(gl,6),edges=makeBuffer(gl,10),marks=makeBuffer(gl,3)
  const triangles=makeBuffer(gl,3),plane=makeBuffer(gl,3),outline=makeBuffer(gl,3)
  let last:Mesh|undefined,previousCut=-1
  const draw=(pass:number,b:BufferSet,mode:number)=>{
    if(!b.count)return
    gl.uniform1i(locations.pass,pass)
    gl.bindVertexArray(b.vao);gl.drawArrays(mode,0,b.count)
  }
  const section=(m:Mesh,level:number)=>{
    const {a,A,c,C}=dimensions(m)
    const p:V=[a,level,c],q:V=[A,level,c],r:V=[A,level,C],s:V=[a,level,C]
    const cap:number[]=[],rim:number[]=[]
    for(const [u,v] of sectionPairs(m,level)){
      cap.push(...p,...u,...v)
      rim.push(...u,...v)
    }
    upload(gl,triangles,cap,true)
    upload(gl,plane,[...p,...q,...r,...r,...s,...p],true)
    upload(gl,outline,rim,true)
  }
  return function drawModel(m:Mesh,cam:Camera,curves:V[][],W:number,H:number,dpr:number){
    if(gl.isContextLost())throw Error('WebGL context lost')
    if(m!==last){
      upload(gl,faces,shading(m));upload(gl,edges,outlines(m))
      const lines:number[]=[]
      for(const path of curves)for(let i=1;i<path.length;i++)lines.push(...path[i-1],...path[i])
      upload(gl,marks,lines)
      last=m;previousCut=-1
    }
    const {right,down,toward,center,factor,radius,limit}=cameraFrame(m,cam,W,H)
    gl.viewport(0,0,W,H)
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT)
    gl.uniform3fv(locations.rightward,right);gl.uniform3fv(locations.downward,down);gl.uniform3fv(locations.toward,toward)
    gl.uniform3fv(locations.center,center)
    gl.uniform3f(locations.scale,2*factor/W,-2*factor/H,-.88/radius)
    gl.uniform1f(locations.zoom,factor)
    gl.uniform1f(locations.cut,cam.cut<100?limit:1e9)
    gl.uniform1f(locations.dpr,dpr)
    gl.uniform1i(locations.wire,+cam.wire)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.1,1)
    draw(0,faces,gl.TRIANGLES)
    if(cam.cut<100&&m.t.length){
      if(previousCut!==cam.cut){section(m,limit);previousCut=cam.cut}
      gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.ALWAYS,1,1)
      gl.stencilOp(gl.KEEP,gl.KEEP,gl.INVERT)
      gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.colorMask(false,false,false,false)
      draw(5,triangles,gl.TRIANGLES)
      gl.colorMask(true,true,true,true);gl.enable(gl.DEPTH_TEST);gl.depthMask(true)
      gl.stencilFunc(gl.EQUAL,1,1);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP)
      draw(4,plane,gl.TRIANGLES)
      gl.disable(gl.STENCIL_TEST)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.depthMask(false)
    if(cam.wire){
      gl.depthFunc(gl.GREATER);draw(2,edges,gl.LINES);gl.depthFunc(gl.LEQUAL)
    }
    draw(1,edges,gl.LINES)
    if(cam.cut<100&&m.t.length)draw(5,outline,gl.LINES)
    draw(3,marks,gl.LINES)
    gl.depthMask(true);gl.bindVertexArray(null)
  }
}

