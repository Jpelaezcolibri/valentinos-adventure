/* =====================================================================
   MÓDULO 3D "CIUDAD TUERCA" — motor WebGL propio, embebido, sin CDN.
   mountWorld({container,progress,saveProgress,voice,onExit,onA1Complete,
   onToggleMute,quality}) / unmountWorld(). No toca globals del juego 2D.
   Correcciones: buffer de 10 componentes (pos3+nor3+col3+alfa1), normales
   sin mat3(mat4), y arranque con try/catch + fallback al mapa.
   ===================================================================== */
window.ValentinoWorld3D=(function(){
"use strict";
var M=null;
function mI(){var o=new Float32Array(16);o[0]=o[5]=o[10]=o[15]=1;return o;}
function mMul(a,b,out){var o=out||new Float32Array(16);
 for(var r=0;r<4;r++)for(var c=0;c<4;c++){var s=0;for(var k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;}
function mPersp(fov,asp,n,f){var t=1/Math.tan(fov/2),o=new Float32Array(16);
 o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o;}
function mT(x,y,z){var o=mI();o[12]=x;o[13]=y;o[14]=z;return o;}
function mS(x,y,z){var o=mI();o[0]=x;o[5]=y;o[10]=z;return o;}
function mRY(a){var o=mI(),c=Math.cos(a),s=Math.sin(a);o[0]=c;o[2]=-s;o[8]=s;o[10]=c;return o;}
function mRX(a){var o=mI(),c=Math.cos(a),s=Math.sin(a);o[5]=c;o[6]=s;o[9]=-s;o[10]=c;return o;}
function mRZ(a){var o=mI(),c=Math.cos(a),s=Math.sin(a);o[0]=c;o[1]=s;o[4]=-s;o[5]=c;return o;}
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function hex(h){return [parseInt(h.substr(1,2),16)/255,parseInt(h.substr(3,2),16)/255,parseInt(h.substr(5,2),16)/255];}
var P={
 grass:"#6FBF52",grass2:"#57A83F",grass3:"#8CD46A",dirt:"#8A6A45",
 path:"#D8C79A",path2:"#C4B187",stone:"#9AA6B2",stone2:"#7C8FA6",
 wall:"#F2D9A8",wall2:"#E0BE85",roof:"#D9563F",roof2:"#B8402C",
 wood:"#B5793F",wood2:"#8A5A2B",copper:"#E08A3C",copper2:"#B96A24",
 brass:"#FFC93C",brass2:"#D99A16",steel:"#8FA3B8",steel2:"#63788E",
 oil:"#22344A",oil2:"#16253A",water:"#2FA8C4",water2:"#1B7E9B",
 leaf:"#3FAE4C",leaf2:"#2F8F46",leaf3:"#7ED957",
 chispa:"#FF7BAC",chispa2:"#D94F86",tico:"#4FC3F7",tico2:"#1E88C9",
 eye:"#FFFFFF",pupil:"#16233A",lamp:"#FFE9A8",red:"#E23D3D",green:"#43C463",
 piece1:"#FFC93C",piece2:"#4FC3F7",piece3:"#7ED957",piece5:"#FF7BAC",
 shadow:"#3C6B33",valShirt:"#2BAED7",valSkin:"#F0BC86",valHair:"#51372B"};
var PC={};Object.keys(P).forEach(function(k){PC[k]=hex(P[k]);});
/* Cada vértice = 10 floats: posX,Y,Z, norX,Y,Z, colR,G,B, alfa */
function Builder(){this.v=[];}
Builder.prototype.box=function(x,y,z,w,h,d,col,shade){
 var c=typeof col==="string"?PC[col]:col,hx=w/2,hy=h/2,hz=d/2,s=shade===undefined?1:shade;
 var faces=[
  [[0,1,0],[[-hx,hy,-hz],[-hx,hy,hz],[hx,hy,hz],[hx,hy,-hz]],1.0],
  [[0,-1,0],[[-hx,-hy,hz],[-hx,-hy,-hz],[hx,-hy,-hz],[hx,-hy,hz]],0.45],
  [[0,0,1],[[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]],0.82],
  [[0,0,-1],[[hx,-hy,-hz],[-hx,-hy,-hz],[-hx,hy,-hz],[hx,hy,-hz]],0.68],
  [[1,0,0],[[hx,-hy,hz],[hx,-hy,-hz],[hx,hy,-hz],[hx,hy,hz]],0.9],
  [[-1,0,0],[[-hx,-hy,-hz],[-hx,-hy,hz],[-hx,hy,hz],[-hx,hy,-hz]],0.74]];
 for(var f=0;f<6;f++){var F=faces[f],n=F[0],q=F[1],lf=F[2]*s;
  var r=clamp(c[0]*lf,0,1),g=clamp(c[1]*lf,0,1),b=clamp(c[2]*lf,0,1),idx=[0,1,2,0,2,3];
  for(var i=0;i<6;i++){var p=q[idx[i]];
   this.v.push(x+p[0],y+p[1],z+p[2],n[0],n[1],n[2],r,g,b,1);}}
 return this;};
Builder.prototype.quad=function(x,y,z,w,d,col,alpha){
 var c=typeof col==="string"?PC[col]:col,hx=w/2,hz=d/2,a=alpha===undefined?1:alpha;
 var q=[[-hx,0,-hz],[-hx,0,hz],[hx,0,hz],[hx,0,-hz]],idx=[0,1,2,0,2,3];
 for(var i=0;i<6;i++){var p=q[idx[i]];this.v.push(x+p[0],y,z+p[2],0,1,0,c[0],c[1],c[2],a);}
 return this;};
Builder.prototype.data=function(){return new Float32Array(this.v);};
Builder.prototype.count=function(){return this.v.length/10;};
var VS=[
"attribute vec3 aPos;attribute vec3 aNor;attribute vec3 aCol;attribute float aAlpha;",
"uniform mat4 uP,uV,uM;uniform float uTime,uWave;",
"varying vec3 vC,vN;varying float vF,vA;",
"void main(){vec3 p=aPos;",
" if(uWave>0.5){p.y+=sin(p.x*0.55+uTime*1.5)*0.075+cos(p.z*0.42+uTime*1.15)*0.06;}",
" vec4 w=uM*vec4(p,1.0);vec4 e=uV*w;gl_Position=uP*e;",
" vN=vec3(dot(uM[0].xyz,aNor),dot(uM[1].xyz,aNor),dot(uM[2].xyz,aNor));",
" vC=aCol;vA=aAlpha;vF=length(e.xyz);}"
].join("\n");
var FS=[
"precision mediump float;",
"varying vec3 vC,vN;varying float vF,vA;",
"uniform vec3 uL,uFog;uniform float uFogN,uFogF,uAmb,uEmis;",
"void main(){vec3 n=normalize(vN);",
" float d=max(dot(n,normalize(uL)),0.0);",
" float rim=pow(1.0-max(dot(n,vec3(0.0,1.0,0.0)),0.0),2.0)*0.10;",
" vec3 c=vC*(uAmb+d*0.72+rim)+vC*uEmis;",
" float f=clamp((vF-uFogN)/(uFogF-uFogN),0.0,1.0);f=f*f;",
" c=mix(c,uFog,f);gl_FragColor=vec4(c,vA);}"
].join("\n");
function compile(gl,type,src){var s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){var log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw new Error("shader: "+log);}return s;}
function program(gl){var p=gl.createProgram(),vs=compile(gl,gl.VERTEX_SHADER,VS),fs=compile(gl,gl.FRAGMENT_SHADER,FS);
 gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);
 gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){var log=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw new Error("link: "+log);}return p;}
var SOLIDS=[],TREES=[],GEARS=[],LAMPS=[],SIGNS=[];
var LOGIC_QUESTS=[{id:"lights",name:"Código de los faroles",icon:"💡",x:8,z:14,coins:25,voice:"Observa la secuencia de luces y repítela en el mismo orden."},{id:"gears",name:"Engranajes alternados",icon:"⚙️",x:-18,z:2,coins:30,voice:"Completa la secuencia alternando engranajes pequeños y grandes."},{id:"balance",name:"Balanza del taller",icon:"⚖️",x:14,z:-16,coins:35,voice:"La balanza debe quedar igual en ambos lados. Encuentra el peso que falta."}];
function buildStatic(){
 var B=new Builder();
 for(var gx=-22;gx<22;gx+=4)for(var gz=-22;gz<22;gz+=4){
  if(gz>-4&&gz<4)continue;
  B.box(gx+2,-0.25,gz+2,4,0.5,4,((gx/4+gz/4)&1)===0?"grass":"grass2");}
 B.box(0,-1.55,0,44,0.3,6,"oil2");
 B.box(0,-0.75,-3.25,44,1.5,0.5,"stone2");
 B.box(0,-0.75,3.25,44,1.5,0.5,"stone2");
 for(var i=-20;i<=20;i+=4){B.box(i,-0.05,-3.25,1.2,0.35,0.6,"stone");B.box(i,-0.05,3.25,1.2,0.35,0.6,"stone");}
 B.box(0,0.02,8.5,3.2,0.08,11,"path");
 B.box(0,0.02,-8.5,3.2,0.08,11,"path");
 for(var z=4.2;z<13;z+=1.6)B.box(0,0.07,z,0.5,0.05,0.5,"path2");
 for(var z2=-4.2;z2>-13;z2-=1.6)B.box(0,0.07,z2,0.5,0.05,0.5,"path2");
 B.box(0,-0.15,3.9,3,0.5,1.4,"stone");
 B.box(0,-0.15,-3.9,3,0.5,1.4,"stone");
 B.box(-1.55,0.35,3.9,0.3,0.9,1.4,"copper2");B.box(1.55,0.35,3.9,0.3,0.9,1.4,"copper2");
 B.box(-1.55,0.35,-3.9,0.3,0.9,1.4,"copper2");B.box(1.55,0.35,-3.9,0.3,0.9,1.4,"copper2");
 B.box(-6.5,1.6,-10.5,7,3.2,6,"wall");
 B.box(-6.5,3.45,-10.5,7.6,0.5,6.6,"roof");
 B.box(-6.5,3.9,-10.5,5,0.5,4.4,"roof2");
 B.box(-6.5,1.1,-7.45,2.2,2.2,0.2,"wood2");
 B.box(-8.6,2.0,-7.45,1.3,1.3,0.16,"lamp");
 B.box(-4.4,2.0,-7.45,1.3,1.3,0.16,"lamp");
 B.box(-6.5,3.05,-7.4,4.6,0.7,0.24,"copper");
 B.box(-9.9,1.0,-10.5,0.4,2.0,5.4,"wall2");
 B.box(-3.1,1.0,-10.5,0.4,2.0,5.4,"wall2");
 SOLIDS.push([-10.2,-13.6,-2.8,-7.3]);
 B.box(-9.0,4.6,-12.0,1.0,2.2,1.0,"stone2");
 B.box(-9.0,5.8,-12.0,1.3,0.3,1.3,"copper2");
 B.box(-2.6,1.2,-11.5,0.5,0.5,4.0,"copper");
 B.box(-2.6,2.2,-13.3,0.5,2.4,0.5,"copper");
 SOLIDS.push([-3.0,-13.6,-2.2,-9.4]);
 B.box(6.5,1.4,-10.0,6,2.8,5.4,"wall2");
 B.box(6.5,3.05,-10.0,6.6,0.5,6.0,"roof");
 B.box(6.5,1.0,-7.25,1.6,2.0,0.2,"wood");
 B.box(4.6,1.8,-7.25,1.2,1.2,0.16,"lamp");
 B.box(8.4,1.8,-7.25,1.2,1.2,0.16,"lamp");
 SOLIDS.push([3.3,-12.9,9.7,-7.1]);
 B.box(9.5,1.5,7.5,3.2,3.0,3.2,"steel");
 B.box(9.5,3.25,7.5,3.8,0.5,3.8,"steel2");
 B.box(9.5,0.4,7.5,4.2,0.8,4.2,"stone2");
 SOLIDS.push([7.6,5.6,11.4,9.4]);
 B.box(-1.0,1.1,-6.4,3.0,2.2,1.2,"steel2");
 B.box(-1.0,2.4,-6.4,3.4,0.4,1.5,"copper");
 SOLIDS.push([-2.6,-7.1,0.6,-5.7]);
 B.box(-3.4,0.45,5.4,2.6,0.9,1.4,"wood");
 B.box(-3.4,0.95,5.4,2.8,0.14,1.6,"wood2");
 SOLIDS.push([-4.8,4.6,-2.0,6.2]);
 [[4.2,6.4],[5.4,6.9],[-8.0,6.0]].forEach(function(c){
  B.box(c[0],0.5,c[1],1.0,1.0,1.0,"wood");B.box(c[0],1.02,c[1],1.05,0.08,1.05,"wood2");
  SOLIDS.push([c[0]-0.6,c[1]-0.6,c[0]+0.6,c[1]+0.6]);});
 for(var fx=-20;fx<=20;fx+=2.5){
  if(Math.abs(fx)<2.2)continue;
  B.box(fx,0.45,4.6,0.18,0.9,0.18,"wood2");B.box(fx,0.45,-4.6,0.18,0.9,0.18,"wood2");
  B.box(fx,0.72,4.6,2.5,0.12,0.1,"wood");B.box(fx,0.72,-4.6,2.5,0.12,0.1,"wood");}
 TREES=[[-14,8],[-17,12],[-11,14],[14,12],[17,8],[-15,-6],[15,-6],[-19,-14],[18,-14],[12,17],[-12,18]];
 TREES.forEach(function(t,i){
  var h=1.6+((i*37)%5)*0.22;
  B.box(t[0],h/2,t[1],0.42,h,0.42,"wood2");
  B.box(t[0],h+0.5,t[1],2.0,1.0,2.0,i%2?"leaf":"leaf2");
  B.box(t[0],h+1.25,t[1],1.4,0.7,1.4,"leaf3");
  SOLIDS.push([t[0]-0.4,t[1]-0.4,t[0]+0.4,t[1]+0.4]);});
 for(var bi=0;bi<26;bi++){
  var bx=((bi*97)%40)-20,bz=((bi*61)%36)-18;
  if(Math.abs(bz)<5.2)continue;
  B.box(bx,0.22,bz,0.7,0.45,0.7,bi%3?"leaf2":"leaf");
  if(bi%4===0)B.box(bx,0.52,bz,0.2,0.2,0.2,bi%8?"piece5":"brass");}
 [[-6,15],[7,16],[-18,2],[19,-2]].forEach(function(r){
  B.box(r[0],0.3,r[1],1.1,0.6,1.0,"stone");B.box(r[0]+0.3,0.65,r[1]-0.2,0.6,0.4,0.6,"stone2");
  SOLIDS.push([r[0]-0.6,r[1]-0.6,r[0]+0.6,r[1]+0.6]);});
 SIGNS=[[2.4,6.2],[-2.4,-5.0]];
 SIGNS.forEach(function(s){
  B.box(s[0],0.7,s[1],0.16,1.4,0.16,"wood2");
  B.box(s[0],1.5,s[1],1.3,0.7,0.14,"brass");
  B.box(s[0],1.5,s[1]-0.09,0.9,0.36,0.06,"copper2");});
 LAMPS=[[-2.6,9.5],[2.6,9.5],[-2.6,-9.0],[2.6,-9.0]];
 LAMPS.forEach(function(l){
  B.box(l[0],1.3,l[1],0.16,2.6,0.16,"steel2");
  B.box(l[0],2.7,l[1],0.5,0.4,0.5,"copper2");});
 LOGIC_QUESTS.forEach(function(q,i){B.box(q.x,0.16,q.z,2.2,0.32,2.2,i===0?"brass":(i===1?"steel":"copper"));B.box(q.x,0.82,q.z,1.05,1.0,0.22,i===0?"lamp":(i===1?"brass":"piece5"));B.box(q.x,1.45,q.z,1.5,0.16,0.3,"steel2");});
 for(var e=-22;e<=22;e+=2){
  B.box(e,0.6,-22.4,2,1.2,0.8,"leaf2");B.box(e,0.6,22.4,2,1.2,0.8,"leaf2");
  B.box(-22.4,0.6,e,0.8,1.2,2,"leaf2");B.box(22.4,0.6,e,0.8,1.2,2,"leaf2");}
 SOLIDS.push([-24,-24,24,-21.6]);SOLIDS.push([-24,21.6,24,24]);
 SOLIDS.push([-24,-24,-21.6,24]);SOLIDS.push([21.6,-24,24,24]);
 return B;}
function buildWater(){var B=new Builder();
 for(var x=-22;x<22;x+=2)for(var z=-3;z<3;z+=1.5)B.quad(x+1,-0.62,z+0.75,2,1.5,"water",0.88);
 return B;}
function buildShadows(){var B=new Builder();B.quad(0,0.03,5.2,2.2,1.6,"shadow",0.22);return B;}
function gearMesh(col,col2){var B=new Builder();
 B.box(0,0,0,1.5,1.5,0.34,col);
 for(var i=0;i<8;i++){var a=i*Math.PI/4;B.box(Math.cos(a)*0.95,Math.sin(a)*0.95,0,0.42,0.42,0.36,col2);}
 B.box(0,0,0.2,0.5,0.5,0.16,"steel2");return B;}
function charParts(kind){
 var body=kind==="tico"?"tico":(kind==="valentino"?"valShirt":"chispa"),body2=kind==="tico"?"tico2":(kind==="valentino"?"valSkin":"chispa2"),parts=[];
 function mk(w,h,d,col,ox,oy,oz,pivot){var B=new Builder();B.box(0,0,0,w,h,d,col);
  return{b:B,ox:ox,oy:oy,oz:oz,pivot:pivot||null};}
 parts.push(mk(0.62,0.62,0.42,body,0,0.72,0));
 parts.push(mk(0.5,0.44,0.42,body2,0,1.24,0));
 parts.push(mk(0.16,0.16,0.06,"eye",-0.13,1.30,0.22));
 parts.push(mk(0.16,0.16,0.06,"eye",0.13,1.30,0.22));
 parts.push(mk(0.07,0.07,0.05,"pupil",-0.13,1.30,0.26));
 parts.push(mk(0.07,0.07,0.05,"pupil",0.13,1.30,0.26));
 parts.push(mk(0.26,0.07,0.05,"pupil",0,1.12,0.23));
 parts.push(mk(0.14,0.34,0.14,body2,-0.40,0.78,0,"armL"));
 parts.push(mk(0.14,0.34,0.14,body2,0.40,0.78,0,"armR"));
 parts.push(mk(0.17,0.36,0.17,"steel2",-0.16,0.24,0,"legL"));
 parts.push(mk(0.17,0.36,0.17,"steel2",0.16,0.24,0,"legR"));
 if(kind==="valentino"){parts.push(mk(0.52,0.14,0.48,"valHair",0,1.48,-0.02));}
 else if(kind==="tico"){parts.push(mk(0.1,0.24,0.1,"brass",0,1.58,0));parts.push(mk(0.16,0.16,0.16,"red",0,1.74,0));}
 else{parts.push(mk(0.3,0.1,0.3,"brass",0,1.5,0));parts.push(mk(0.1,0.2,0.1,"copper",0.2,1.6,0));}
 return parts;}
function pieceMesh(len,col){var B=new Builder();
 B.box(0,0,0,len*0.98,0.26,2.0,col);
 B.box(0,0.16,0,len*0.98,0.06,2.0,"brass2");
 for(var i=0;i<len;i++){var px=-((len-1)/2)+i;B.box(px*0.98,0.24,0,0.22,0.12,0.22,"copper2");}
 B.box(-len*0.49,0,0,0.06,0.3,2.02,"wood2");B.box(len*0.49,0,0,0.06,0.3,2.02,"wood2");
 return B;}
var CELLS=6,PIECES=[{id:1,len:1,c:"piece1"},{id:2,len:2,c:"piece2"},{id:3,len:3,c:"piece3"},{id:4,len:5,c:"piece5"}];
function gridNew(){return [0,0,0,0,0,0];}
function gridCan(g,s,l){if(s<0||s+l>CELLS)return false;for(var i=s;i<s+l;i++)if(g[i])return false;return true;}
function gridPut(g,id,s,l){if(!gridCan(g,s,l))return false;for(var i=s;i<s+l;i++)g[i]=id;return true;}
function gridRemove(g,id){for(var i=0;i<CELLS;i++)if(g[i]===id)g[i]=0;}
function gridGap(g){for(var i=0;i<CELLS;i++)if(!g[i])return i;return -1;}
function gridComplete(g){if(!Array.isArray(g)||g.length!==CELLS||gridGap(g)>=0)return false;var counts={};for(var i=0;i<CELLS;i++){var id=g[i],piece=pieceById(id);if(!piece)return false;if(counts[id]&&g[i-1]!==id)return false;counts[id]=(counts[id]||0)+1;}for(var id in counts){var p=pieceById(+id);if(!p||counts[id]!==p.len)return false;}return true;}
function pieceById(id){for(var i=0;i<PIECES.length;i++)if(PIECES[i].id===id)return PIECES[i];return null;}
function pieceStart(g,id){for(var i=0;i<CELLS;i++)if(g[i]===id)return i;return -1;}
function mountWorld(opts){
 if(M)unmountWorld();
 var canvas=document.getElementById("w3canvas"),gl=null,prog=null;
 try{
  gl=canvas.getContext("webgl",{antialias:false,alpha:true,powerPreference:"high-performance"})||canvas.getContext("experimental-webgl");
  if(!gl)throw new Error("WebGL no disponible");
  prog=program(gl);
 }catch(e){
  if(opts.voice)opts.voice("Este dispositivo no puede mostrar el mundo 3D. Volvemos al mapa.");
  if(opts.onExit)opts.onExit();
  return null;
 }
 var loc={aPos:gl.getAttribLocation(prog,"aPos"),aNor:gl.getAttribLocation(prog,"aNor"),
  aCol:gl.getAttribLocation(prog,"aCol"),aAlpha:gl.getAttribLocation(prog,"aAlpha"),
  uP:gl.getUniformLocation(prog,"uP"),uV:gl.getUniformLocation(prog,"uV"),uM:gl.getUniformLocation(prog,"uM"),
  uL:gl.getUniformLocation(prog,"uL"),uFog:gl.getUniformLocation(prog,"uFog"),
  uFogN:gl.getUniformLocation(prog,"uFogN"),uFogF:gl.getUniformLocation(prog,"uFogF"),
  uAmb:gl.getUniformLocation(prog,"uAmb"),uTime:gl.getUniformLocation(prog,"uTime"),
  uWave:gl.getUniformLocation(prog,"uWave"),uEmis:gl.getUniformLocation(prog,"uEmis")};
 function upload(builder){var data=builder.data(),buf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  return{buf:buf,n:builder.count()};}
 SOLIDS=[];
 var meshes={};
 meshes.static=upload(buildStatic());
 meshes.water=upload(buildWater());
 meshes.shadow=upload(buildShadows());
 meshes.gearA=upload(gearMesh("copper","brass"));
 meshes.gearB=upload(gearMesh("steel","brass2"));
 meshes.tico=charParts("tico").map(function(p){var m=upload(p.b);m.ox=p.ox;m.oy=p.oy;m.oz=p.oz;m.pivot=p.pivot;return m;});
 meshes.chispa=charParts("chispa").map(function(p){var m=upload(p.b);m.ox=p.ox;m.oy=p.oy;m.oz=p.oz;m.pivot=p.pivot;return m;});
 meshes.player=charParts("valentino").map(function(p){var m=upload(p.b);m.ox=p.ox;m.oy=p.oy;m.oz=p.oz;m.pivot=p.pivot;return m;});
 meshes.pieces={};PIECES.forEach(function(p){meshes.pieces[p.id]=upload(pieceMesh(p.len,p.c));});
 var lampB=new Builder();lampB.box(0,0,0,0.42,0.3,0.42,"lamp");meshes.lamp=upload(lampB);
 var gateB=new Builder();gateB.box(0,0,0,2.4,2.0,0.28,"copper");gateB.box(0,0,0.16,1.8,1.4,0.06,"brass2");meshes.gate=upload(gateB);
 var markB=new Builder();markB.box(0,0,0,0.9,0.06,2.1,"brass");meshes.mark=upload(markB);
 var saved=opts.progress||{};
 var st={grid:Array.isArray(saved.grid)&&saved.grid.length===CELLS?saved.grid.slice():gridNew(),sel:0,a1:!!(saved.a1Done||saved.completedA1),tries:(saved.tries==null?saved.attempts:saved.tries)|0,
  stage:clamp((saved.stage|0)||((saved.a1Done||saved.completedA1)?2:1),1,3),speedRank:clamp(saved.speedRank|0,0,3),
  collected:Array.isArray(saved.collected)?saved.collected.slice():[],worldDone:!!saved.worldDone,
  logicDone:Array.isArray(saved.logicDone)?saved.logicDone.filter(function(id){return LOGIC_QUESTS.some(function(q){return q.id===id;});}):[],logicState:saved.logicState&&typeof saved.logicState==="object"?saved.logicState:{},logicActive:false,
  raceActive:false,raceStart:0,raceTime:0,bestTime:Number(saved.bestTime)||0,
  tico:{x:0,z:4.6,y:0,walking:false,phase:0,stop:-1,mood:0},
  chispa:{x:-3.4,z:6.6,y:0,phase:0},
  gate:0,gearSpeed:0.5,lit:!!(saved.a1Done||saved.completedA1),
  px:0,py:1.15,pz:11,yaw:0,pitch:-0.06,cameraMode:saved.cameraMode==="third"?"third":"first",cameraDistance:clamp(Number(saved.cameraDistance)||4.2,2.8,8.5),avatarYaw:Math.PI,vy:0,onGround:true,
  bob:0,near:null,build:false,time:0,dpr:Math.min(window.devicePixelRatio||1,1.35),
  fps:60,frames:0,acc:0,slow:0,sayT:0};
 if(st.a1){if(!gridComplete(st.grid)){st.grid=gridNew();gridPut(st.grid,1,0,5);gridPut(st.grid,2,5,1);}st.stage=Math.max(2,st.stage);st.gate=1;st.gearSpeed=2.2;}
 var keys={},stick={x:0,y:0,active:false,id:-1},look={id:-1,lx:0,ly:0,pointers:{},pinch:0};
 var raf=0,disposed=false,last=0,timers=[];
 function after(fn,ms){var id=window.setTimeout(function(){timers=timers.filter(function(x){return x!==id;});if(!disposed)fn();},ms);timers.push(id);return id;}
 var tmpA=mI(),tmpB=mI(),tmpM=new Float32Array(16),view=new Float32Array(16),proj=mI(),ident=mI();
 function resize(){
  var w=canvas.clientWidth||window.innerWidth,h=canvas.clientHeight||window.innerHeight;
  canvas.width=Math.max(1,Math.floor(w*st.dpr));canvas.height=Math.max(1,Math.floor(h*st.dpr));
  gl.viewport(0,0,canvas.width,canvas.height);
  proj=mPersp(1.16,Math.max(.3,w/h),0.08,120);}
 function cellAt(k){return st.grid[k]!==0;}
 function solidAt(x,z,r){
  for(var i=0;i<SOLIDS.length;i++){var s=SOLIDS[i];
   var cx=clamp(x,s[0],s[2]),cz=clamp(z,s[1],s[3]),dx=x-cx,dz=z-cz;
   if(dx*dx+dz*dz<r*r)return true;}
  if(z>-3.05&&z<3.05){
   if(!(x>-1.15&&x<1.15))return true;
   var k=clamp(Math.floor(3-z),0,CELLS-1);if(!cellAt(k))return true;}
  return false;}
 function groundY(x,z){
  if(z>-3.05&&z<3.05&&x>-1.2&&x<1.2){var k=clamp(Math.floor(3-z),0,CELLS-1);if(cellAt(k))return 0.16;}
  return 0;}
 function tryMove(dx,dz){var r=0.34,nx=st.px+dx;
  if(!solidAt(nx,st.pz,r))st.px=nx;
  var nz=st.pz+dz;if(!solidAt(st.px,nz,r))st.pz=nz;
  st.px=clamp(st.px,-21,21);st.pz=clamp(st.pz,-21,21);}
 function say(who,text){
  var av=document.getElementById("w3sayAv"),tx=document.getElementById("w3sayTx"),box=document.getElementById("w3say");
  av.textContent=who==="tico"?"🤖":(who==="chispa"?"✨":"🦜");
  av.style.background=who==="tico"?"radial-gradient(circle at 34% 28%,#B3E5FC,#1E88C9)":(who==="chispa"?"radial-gradient(circle at 34% 28%,#FFC1DC,#D94F86)":"radial-gradient(circle at 34% 28%,#FFE082,#F5A623)");
  tx.innerHTML="<b>"+(who==="tico"?"Tico":(who==="chispa"?"Chispa":"Paco"))+":</b> "+text;
  box.classList.add("on");clearTimeout(st.sayT);
  st.sayT=after(function(){box.classList.remove("on");},5200);
  if(opts.voice)opts.voice(text);}
 function goal(t){document.getElementById("w3goal").innerHTML=t;}
 function persist(){if(opts.saveProgress)opts.saveProgress({v:2,a1Done:st.a1,tries:st.tries,grid:st.grid.slice(),stage:st.stage,speedRank:st.speedRank,collected:st.collected.slice(),worldDone:st.worldDone,bestTime:st.bestTime,cameraMode:st.cameraMode,cameraDistance:st.cameraDistance,logicDone:st.logicDone.slice(),logicState:st.logicState});}
 function nextLogicQuest(){for(var i=0;i<LOGIC_QUESTS.length;i++)if(st.logicDone.indexOf(LOGIC_QUESTS[i].id)<0)return LOGIC_QUESTS[i];return null;}
 function logicStateFor(id){if(!st.logicState[id])st.logicState[id]={};return st.logicState[id];}
 function updateHud(){var lv=document.getElementById("w3level"),sp=document.getElementById("w3speed"),tm=document.getElementById("w3timer"),money=document.getElementById("w3money"),up=document.getElementById("w3upgrade"),cameraBtn=document.getElementById("w3camera"),nav=document.getElementById("w3waypoint");if(lv)lv.textContent=st.worldDone?"Retos extra "+st.logicDone.length+" / "+LOGIC_QUESTS.length:"Etapa "+st.stage+" / 3";if(sp)sp.textContent="Velocidad "+(1+st.speedRank*.08).toFixed(2)+"×";if(tm)tm.textContent=st.raceActive?"⏱ "+st.raceTime.toFixed(1)+" s":(st.bestTime?"Mejor "+st.bestTime.toFixed(1)+" s":"⏱ Carrera");if(money&&opts.getCoins)money.textContent="🪙 "+opts.getCoins();if(up)up.textContent=st.speedRank>=3?"Velocidad máxima":"🚀 Mejorar · "+(20+st.speedRank*20)+" 🪙";if(cameraBtn){cameraBtn.textContent=st.cameraMode==="first"?"3ª":"1ª";cameraBtn.setAttribute("aria-label",st.cameraMode==="first"?"Cambiar a tercera persona":"Cambiar a primera persona");}if(nav){var target=null,label="";if(st.worldDone){var q=nextLogicQuest();if(q){target=q;label=q.name;}else{nav.textContent="✅ Todos los retos extra completos";return;}}else if(st.stage===1){target={x:-3.4,z:6.6};label=st.a1?"Tico":"Chispa";}else if(st.stage===2){var list=GEAR_PICKUPS.filter(function(p){return st.collected.indexOf(p.id)<0;});list.sort(function(a,b){return Math.hypot(st.px-a.x,st.pz-a.z)-Math.hypot(st.px-b.x,st.pz-b.z);});target=list[0];label="Engranaje";}else{target=st.raceActive?{x:-1,z:-4.6}:{x:-3.4,z:6.6};label=st.raceActive?"Motor":"Chispa";}if(target){var d=Math.atan2(target.x-st.px,st.pz-target.z)-st.yaw;d=((d+Math.PI*2)%(Math.PI*2));var arrows=["⬆","↗","➡","↘","⬇","↙","⬅","↖"];nav.textContent=arrows[Math.round(d/(Math.PI/4))%8]+" "+label+" · "+Math.round(Math.hypot(st.px-target.x,st.pz-target.z))+" m";}else nav.textContent="✅ Engranajes completos";}}
 function finishStage(level,time){if(level===3){st.worldDone=true;if(time>0&&(!st.bestTime||time<st.bestTime))st.bestTime=time;}st.stage=Math.min(3,Math.max(st.stage,level+1));st.raceActive=false;persist();updateHud();if(opts.onLevelComplete)opts.onLevelComplete({level:level,time:time||0,bestTime:st.bestTime,speedRank:st.speedRank});goal(level===3?"🏆 <b>¡Planeta de las Máquinas completado!</b> Puedes volver a jugar y superar tu tiempo.":("🔓 <b>Etapa "+(level+1)+" desbloqueada</b> · Sigue explorando el planeta."));say("chispa",level===3?"¡Completaste el recorrido del planeta! La ciudad está reparada.":"¡Etapa "+(level+1)+" desbloqueada! Sigue la misión y gana más tuercas.");}
 function upgradeSpeed(){if(st.speedRank>=3)return{ok:false,reason:"max"};var cost=20+st.speedRank*20;if(!opts.spendCoins||!opts.spendCoins(cost))return{ok:false,reason:"coins",cost:cost};st.speedRank++;persist();updateHud();return{ok:true,cost:cost,rank:st.speedRank};}
 function onUpgrade(){var r=upgradeSpeed();if(!r.ok)say("chispa",r.reason==="max"?"¡Ya tienes la velocidad máxima!":"Necesitas "+r.cost+" monedas para mejorar la velocidad.");else say("chispa","¡Mejoraste la velocidad! Ahora puedes recorrer el planeta más rápido.");}
 var GEAR_PICKUPS=[{id:"gear-1",x:4.2,z:8.2},{id:"gear-2",x:13,z:8.5},{id:"gear-3",x:-12,z:-12}];
 var slotsEl=document.getElementById("w3slots"),trayEl=document.getElementById("w3tray"),hintEl=document.getElementById("w3hint");
 function renderBuild(){
  slotsEl.innerHTML="";
  for(var i=0;i<CELLS;i++){(function(i){
   var id=st.grid[i],p=id?pieceById(id):null,d=document.createElement("button");
   d.className="w3slot"+(p?" filled":"");
   if(p)d.style.background="linear-gradient(180deg,"+P[p.c]+",rgba(0,0,0,.18))";
   d.innerHTML=p?'<span style="font-size:15px">●</span>':'<span>'+(i+1)+'</span>';
   d.setAttribute("aria-label","Casilla "+(i+1)+(p?" ocupada":" libre"));
   d.onclick=function(){
    if(st.tico.walking)return;
    if(id){gridRemove(st.grid,id);st.sel=id;hint("Pieza devuelta. Puedes volver a colocarla.");renderBuild();persist();return;}
    if(!st.sel){hint("Primero toca una pieza de abajo.");flashSlot(i);return;}
    var pp=pieceById(st.sel);
    if(gridPut(st.grid,pp.id,i,pp.len)){st.sel=0;hint("¡Encajó! Sigue cubriendo el canal.");renderBuild();persist();}
    else{flashSlot(i);hint("Ahí no cabe. Prueba otra casilla o quita una pieza.");}};
   slotsEl.appendChild(d);})(i);}
  trayEl.innerHTML="";
  PIECES.forEach(function(p){
   var used=pieceStart(st.grid,p.id)>=0,b=document.createElement("button");
   b.className="w3piece"+(st.sel===p.id?" sel":"")+(used?" used":"");
   b.style.background="linear-gradient(180deg,"+P[p.c]+",rgba(0,0,0,.2))";
   var pips="";for(var i=0;i<p.len;i++)pips+="<i></i>";
   b.innerHTML='<span class="pl">'+p.len+'</span><span class="pips">'+pips+'</span>';
   b.setAttribute("aria-label","Pieza de largo "+p.len+(used?" ya colocada":""));
   b.onclick=function(){
    if(st.tico.walking)return;
    if(used){gridRemove(st.grid,p.id);st.sel=p.id;hint("Pieza de "+p.len+" retirada del puente.");}
    else{st.sel=st.sel===p.id?0:p.id;hint(st.sel?"Elegiste la pieza de "+p.len+". Ahora toca una casilla.":"Pieza soltada.");}
    renderBuild();persist();};
   trayEl.appendChild(b);});}
 function hint(t){hintEl.textContent=t;}
 function flashSlot(i){var el=slotsEl.children[i];if(!el)return;el.classList.add("bad");after(function(){el.classList.remove("bad");},450);}
 function openBuild(){st.build=true;document.getElementById("w3build").classList.add("on");renderBuild();document.getElementById("w3prompt").classList.remove("on");}
 function closeBuild(){st.build=false;document.getElementById("w3build").classList.remove("on");}
 function runTest(){
  if(st.stage!==1){say("tico","El puente ya está listo. Sigue la misión de la etapa actual.");return;}
  if(st.tico.walking)return;
  st.tries++;persist();
  st.tico.x=0;st.tico.z=4.6;st.tico.walking=true;st.tico.phase=0;st.tico.stop=-1;st.tico.mood=0;
  closeBuild();say("tico","¡Voy a probar el puente! Cruzo de aquí al otro lado.");
  goal("🤖 <b>Tico está probando</b> el puente…");}
 function ticoStep(dt){
  var t=st.tico;
  if(!t.walking){t.phase+=dt*1.4;return;}
  t.phase+=dt*7;
  var nz=t.z-1.55*dt,front=nz-0.28;
  if(front<3&&front>-3){
   var k=Math.floor(3-front);
   if(k>=0&&k<6&&!cellAt(k)){
    t.z=3-k+0.30;t.walking=false;t.stop=k;t.mood=1;
    after(function(){
     say("chispa","¡Alto ahí! Falta un pedazo en la casilla <b>"+(k+1)+"</b>. Coloca una pieza que la cubra.");
     hint("Hueco en la casilla "+(k+1)+". Toca una pieza y luego esa casilla.");
     goal("🌉 <b>Falta la casilla "+(k+1)+"</b> · completa el puente.");
     openBuild();
     var el=slotsEl.children[k];if(el){el.classList.add("hot");after(function(){el.classList.remove("hot");},2600);}
    },260);return;}}
  t.z=nz;
  if(t.z<=-4.4){
   t.walking=false;t.z=-4.4;t.mood=2;
   if(!st.a1){st.a1=true;st.lit=true;if(opts.onA1Complete)opts.onA1Complete({tries:st.tries});finishStage(1,0);}
   st.gearSpeed=2.4;
   say("tico","¡Crucé! El puente está perfecto. ¡Encendiste la máquina de la ciudad!");
   goal(st.stage===2?"⚙️ <b>Etapa 2/3:</b> encuentra los tres engranajes brillantes.":"⚙️ <b>¡Máquina encendida!</b> Explora el taller.");
   after(function(){say("chispa",st.stage===2?"El portón se abrió. Busca los tres engranajes brillantes que hay por la ciudad.":"Las luces se prendieron y el portón se abrió. ¡Buen trabajo, Valentino!");},2200);}}
 function nearest(){var cands=[{id:"chispa",x:st.chispa.x,z:st.chispa.z,r:2.3,name:"Chispa ✨",icon:"💬",label:st.worldDone?"Retos extra":(st.stage===3?"Iniciar carrera":"Hablar")},{id:"bench",x:-3.4,z:5.4,r:2.4,name:"Mesa de piezas 🧰",icon:"🌉",label:"Construir"},{id:"tico",x:st.tico.x,z:st.tico.z,r:2.3,name:"Tico 🤖",icon:"🤖",label:st.a1?"Celebrar":"Probar"},{id:"machine",x:-1.0,z:-4.6,r:2.1,name:"Motor final ⚙️",icon:"🏁",label:st.raceActive?"Terminar":"Revisar"}];if(st.stage===2)GEAR_PICKUPS.forEach(function(p){if(st.collected.indexOf(p.id)<0)cands.push({id:"pickup:"+p.id,x:p.x,z:p.z,r:1.7,name:"Engranaje",icon:"⚙️",label:"Recoger"});});if(st.worldDone){var q=nextLogicQuest();if(q)cands.push({id:"logic:"+q.id,x:q.x,z:q.z,r:2.4,name:q.name,icon:q.icon,label:"Resolver"});}var best=null,bd=1e9;for(var i=0;i<cands.length;i++){var c=cands[i],d=Math.hypot(st.px-c.x,st.pz-c.z);if(d<c.r&&d<bd){bd=d;best=c;}}return best;}
 function interact(){
  var n=st.near;if(!n)return;
  if(n.id.indexOf("logic:")===0){openLogic(n.id.slice(6));return;}
  if(n.id.indexOf("pickup:")===0){var pid=n.id.slice(7);if(st.collected.indexOf(pid)<0){st.collected.push(pid);persist();say("chispa","¡Engranaje recogido! "+st.collected.length+" de "+GEAR_PICKUPS.length+".");if(st.collected.length>=GEAR_PICKUPS.length)finishStage(2,0);updateHud();}return;}
  if(n.id==="chispa"){
   if(st.worldDone){var next=nextLogicQuest();if(next)say("chispa","¡Terminaste la carrera! Busca la estación "+next.name+" para ganar "+next.coins+" monedas.");else say("chispa","¡Completaste todos los retos extra! Puedes repetir la carrera y mejorar tu tiempo.");}
   else if(st.stage===1){say("chispa","El canal tiene seis casillas. Cubre el puente con las piezas y ayuda a Tico a cruzar.");openBuild();}
   else if(st.stage===2)say("chispa","Busca los tres engranajes brillantes por toda la ciudad y tócalos para recogerlos.");
   else{st.raceActive=true;st.raceStart=performance.now();st.raceTime=0;updateHud();goal("🏁 <b>¡Carrera iniciada!</b> Cruza el puente y toca el motor para detener el cronómetro.");say("chispa","¡Empieza la carrera! Cruza el puente y llega al motor. Puedes mejorar tu velocidad con monedas.");}
  }
  else if(n.id==="bench"){if(st.stage===1){openBuild();say("chispa","Elige una pieza y toca una casilla. Si te equivocas, tócala para retirarla.");}else say("chispa","El puente ya está construido. Sigue los engranajes que brillan.");}
  else if(n.id==="tico"){if(st.stage!==1){say("tico","El puente está listo. Chispa tiene la siguiente misión.");return;}if(st.tico.walking)return;if(gridGap(st.grid)<0)runTest();else{say("tico","Todavía hay un hueco. Termina el puente y te cruzo.");openBuild();}}
  else if(n.id==="machine"){
   if(st.stage===3&&st.raceActive){st.raceTime=(performance.now()-st.raceStart)/1000;var doneTime=st.raceTime;finishStage(3,doneTime);say("tico","¡Llegaste! Tu tiempo fue "+doneTime.toFixed(1)+" segundos.");}
   else if(st.stage===3)say("paco","Habla con Chispa para iniciar la carrera.");
   else if(st.a1){st.lit=true;st.gearSpeed=2.6;say("paco","La máquina funciona gracias a tu puente. ¡Ciudad Tuerca volvió a la vida!");}
   else say("paco","Esta máquina necesita energía. Primero construye el puente.");}}
 function jump(){if(st.onGround&&!st.build&&!st.logicActive){st.vy=3.5;st.onGround=false;}}
 function kd(e){var k=e.key.toLowerCase();keys[k]=true;
  if(k==="v"){onCamera();return;}
  if(k==="escape"){if(document.pointerLockElement===canvas)document.exitPointerLock();closeBuild();closeLogic();}
  if(k==="e"||k==="enter"){if(st.logicActive)return;if(st.build)runTest();else interact();}
  if(k===" "){jump();e.preventDefault();}
  if(["arrowup","arrowdown","arrowleft","arrowright"].indexOf(k)>=0)e.preventDefault();}
 function ku(e){keys[e.key.toLowerCase()]=false;}
 function mm(e){if(document.pointerLockElement!==canvas)return;
  st.yaw-=e.movementX*0.0026;st.pitch=clamp(st.pitch-e.movementY*0.0022,-0.85,0.7);}
 function plc(){var locked=document.pointerLockElement===canvas;
  document.getElementById("w3lockHint").classList.toggle("on",locked);
  document.getElementById("w3mouse").classList.toggle("hot",locked);}
 var stickEl=document.getElementById("w3stick"),knob=document.getElementById("w3knob"),lookEl=document.getElementById("w3look");
 function stickStart(e){var t=e.changedTouches?e.changedTouches[0]:e;stick.id=t.identifier!==undefined?t.identifier:"m";stick.active=true;stickMove(e);e.preventDefault();}
 function stickMove(e){if(!stick.active)return;var t=null;
  if(e.changedTouches){for(var i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===stick.id)t=e.changedTouches[i];}else t=e;
  if(!t)return;
  var r=stickEl.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  var dx=t.clientX-cx,dy=t.clientY-cy,max=r.width*0.36,d=Math.hypot(dx,dy);
  if(d>max){dx*=max/d;dy*=max/d;}
  stick.x=dx/max;stick.y=dy/max;
  knob.style.transform="translate(calc(-50% + "+dx+"px), calc(-50% + "+dy+"px))";e.preventDefault();}
 function stickEnd(){stick.active=false;stick.x=0;stick.y=0;stick.id=-1;knob.style.transform="translate(-50%,-50%)";}
 function lookStart(e){if(e.pointerType==="mouse"&&e.button!==0)return;var t=e.changedTouches?e.changedTouches[0]:e;look.id=t.pointerId!==undefined?t.pointerId:(t.identifier!==undefined?t.identifier:"m");look.lx=t.clientX;look.ly=t.clientY;if(t.pointerId!==undefined){look.pointers[t.pointerId]={x:t.clientX,y:t.clientY};var ids=Object.keys(look.pointers);if(ids.length===2){var a=look.pointers[ids[0]],b=look.pointers[ids[1]];look.pinch=Math.hypot(a.x-b.x,a.y-b.y);}if(e.currentTarget&&e.currentTarget.setPointerCapture)try{e.currentTarget.setPointerCapture(t.pointerId);}catch(err){}}if(e.preventDefault)e.preventDefault();}
 function lookMove(e){if(e.pointerId!==undefined){var p=look.pointers[e.pointerId];if(!p)return;var ids=Object.keys(look.pointers);if(ids.length>1&&st.cameraMode==="third"){p.x=e.clientX;p.y=e.clientY;var a=look.pointers[ids[0]],b=look.pointers[ids[1]],dist=Math.hypot(a.x-b.x,a.y-b.y);if(look.pinch)st.cameraDistance=clamp(st.cameraDistance+(look.pinch-dist)*0.018,2.8,8.5);look.pinch=dist;if(e.preventDefault)e.preventDefault();return;}var dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;st.yaw=((st.yaw-dx*0.0055)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);st.pitch=clamp(st.pitch-dy*0.0042,-1.05,1.05);look.lx=e.clientX;look.ly=e.clientY;if(e.preventDefault)e.preventDefault();return;}
  if(look.id===-1)return;var t=null;if(e.changedTouches){for(var i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===look.id)t=e.changedTouches[i];}else t=e;if(!t)return;st.yaw=((st.yaw-(t.clientX-look.lx)*0.0055)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);st.pitch=clamp(st.pitch-(t.clientY-look.ly)*0.0042,-1.05,1.05);look.lx=t.clientX;look.ly=t.clientY;if(e.preventDefault)e.preventDefault();}
 function lookEnd(e){if(e&&e.pointerId!==undefined){delete look.pointers[e.pointerId];var ids=Object.keys(look.pointers);look.id=ids.length?Number(ids[0]):-1;if(ids.length){var p=look.pointers[ids[0]];look.lx=p.x;look.ly=p.y;}look.pinch=0;persist();return;}look.id=-1;}
 function pdownStick(e){if(e.pointerType!=="touch")stickStart(e);}
 function pmoveWin(e){if(e.pointerType!=="touch"&&stick.active)stickMove(e);}
 function pupWin(e){if(e.pointerType!=="touch")stickEnd();}
 window.addEventListener("keydown",kd);window.addEventListener("keyup",ku);
 document.addEventListener("mousemove",mm);document.addEventListener("pointerlockchange",plc);
 stickEl.addEventListener("touchstart",stickStart,{passive:false});
 stickEl.addEventListener("touchmove",stickMove,{passive:false});
 stickEl.addEventListener("touchend",stickEnd);stickEl.addEventListener("touchcancel",stickEnd);
 stickEl.addEventListener("pointerdown",pdownStick);
 window.addEventListener("pointermove",pmoveWin);window.addEventListener("pointerup",pupWin);
 if(window.PointerEvent){lookEl.addEventListener("pointerdown",lookStart);lookEl.addEventListener("pointermove",lookMove);lookEl.addEventListener("pointerup",lookEnd);lookEl.addEventListener("pointercancel",lookEnd);}
 else{lookEl.addEventListener("touchstart",lookStart,{passive:false});lookEl.addEventListener("touchmove",lookMove,{passive:false});lookEl.addEventListener("touchend",lookEnd);lookEl.addEventListener("touchcancel",lookEnd);}
 var onResize=function(){resize();};
 var speedBtn=document.getElementById("w3upgrade");
 window.addEventListener("resize",onResize);window.addEventListener("orientationchange",onResize);
 var logicPanel=document.getElementById("w3logic"),logicTitle=document.getElementById("w3logicTitle"),logicBody=document.getElementById("w3logicBody"),logicFeedback=document.getElementById("w3logicFeedback"),logicClose=document.getElementById("w3logicClose");
 function logicResult(msg){logicFeedback.textContent=msg;}
 function showLightSequence(){var s=logicStateFor("lights");s.round=s.round||0;s.showing=true;s.shownRound=s.round;renderLogic();after(function(){if(s.round===s.shownRound){s.showing=false;if(st.logicActive==="lights")renderLogic();}},1900);}
 function renderLogic(){var q=LOGIC_QUESTS.filter(function(x){return x.id===st.logicActive;})[0],s=logicStateFor(st.logicActive);if(!q)return;logicTitle.textContent=q.icon+" "+q.name;  if(q.id==="lights"){var seqs=[["🔴","🟡","🔵"],["🔵","🔴","🟡","🔵"]],seq=seqs[Math.min(s.round||0,1)],shown=!!s.showing;logicBody.innerHTML="<p>"+(shown?"Memoriza las luces. En un momento se ocultarán.":"Repite las luces en el mismo orden. Ronda "+((s.round||0)+1)+" de 2.")+"</p><div class=\"w3LightSequence\">"+(shown?seq.map(function(c){return "<span>"+c+"</span>";}).join(""):seq.map(function(){return "<span>❔</span>";}).join(""))+"</div>"+(shown?"":"<div class=\"w3LogicChoices\"><button data-lcolor=\"🔴\">🔴 Rojo</button><button data-lcolor=\"🟡\">🟡 Amarillo</button><button data-lcolor=\"🔵\">🔵 Azul</button></div>")+"<button class=\"b ghost sm\" data-lrepeat=\"1\">👁 Ver secuencia otra vez</button>";}
  else if(q.id==="gears"){if(!Array.isArray(s.values))s.values=[0,0,0,0];logicBody.innerHTML="<p>La regla es pequeño, grande, pequeño, grande. Completa los cuatro engranajes.</p><div class=\"w3GearSlots\">"+s.values.map(function(v,i){return "<button data-gslot=\""+i+"\">"+(v===2?"⚙️ Pequeño":v===5?"⚙️ Grande":"Toca para elegir")+"</button>";}).join("")+"</div><div class=\"w3LogicChoices\"><button class=\"b green\" data-gcheck=\"1\">Comprobar secuencia</button></div>";}
  else{logicBody.innerHTML="<p>En el lado izquierdo hay <b>3 + 5</b>. En el derecho ya hay <b>3</b>. ¿Qué peso falta para equilibrar?</p><div class=\"w3LogicChoices\">"+[2,4,5,6].map(function(n){return "<button data-weight=\""+n+"\">"+n+" kg</button>";}).join("")+"</div>";}}
 function closeLogic(){if(!st.logicActive)return;if(st.logicActive==="lights")logicStateFor("lights").showing=false;st.logicActive=false;logicPanel.classList.remove("on");document.getElementById("w3prompt").classList.remove("on");persist();}
 function completeLogic(id){var q=LOGIC_QUESTS.filter(function(x){return x.id===id;})[0];if(!q||st.logicDone.indexOf(id)>=0)return;st.logicDone.push(id);if(id!=="lights")st.speedRank=Math.min(3,st.speedRank+1);if(opts.onLogicQuestComplete)opts.onLogicQuestComplete(id,q.coins,st.speedRank,st.logicDone.slice(),st.logicState);persist();closeLogic();updateHud();goal("🎉 <b>"+q.name+" resuelto.</b> +"+q.coins+" monedas"+(id!=="lights"?" y mejora de velocidad.":"."));say("paco","¡Reto resuelto! Ganaste "+q.coins+" monedas. "+(nextLogicQuest()?"Ahora sigue la siguiente estación.":"¡Completaste los tres retos extra!"));}
 function openLogic(id){if(!st.worldDone)return;var q=LOGIC_QUESTS.filter(function(x){return x.id===id;})[0];if(!q)return;st.logicActive=id;logicFeedback.textContent="";if(id==="lights"){var s=logicStateFor(id);if(s.shownRound!==(s.round||0))showLightSequence();else renderLogic();}else renderLogic();logicPanel.classList.add("on");document.getElementById("w3prompt").classList.remove("on");if(opts.voice)opts.voice(q.voice);}
 function onLogicBody(e){var b=e.target.closest("button");if(!b)return;var id=st.logicActive,s=logicStateFor(id);if(b.dataset.lrepeat){showLightSequence();if(opts.voice)opts.voice("Observa las luces con atención y luego repite el orden.");return;}if(b.dataset.lcolor){if(s.showing)return;var seqs=[["🔴","🟡","🔵"],["🔵","🔴","🟡","🔵"]],seq=seqs[Math.min(s.round||0,1)],input=s.input||[];input.push(b.dataset.lcolor);if(input[input.length-1]!==seq[input.length-1]){s.input=[];logicResult("Esa luz no sigue el orden. Inténtalo de nuevo.");}else if(input.length===seq.length){s.input=[];if((s.round||0)===0){s.round=1;logicResult("¡Bien! Ahora memoriza una secuencia más larga.");persist();showLightSequence();return;}else{renderLogic();completeLogic(id);return;}}else{s.input=input;logicResult("Correcto, sigue con la próxima luz.");}persist();renderLogic();return;}if(b.dataset.gslot!==undefined){var i=Number(b.dataset.gslot);s.values[i]=s.values[i]===0?2:s.values[i]===2?5:0;persist();renderLogic();return;}if(b.dataset.gcheck){if(s.values.join(",")==="2,5,2,5"){completeLogic(id);}else logicResult("Revisa el patrón: pequeño, grande, pequeño, grande.");return;}if(b.dataset.weight){if(Number(b.dataset.weight)===5)completeLogic(id);else logicResult("Todavía no se equilibran los dos lados. Prueba otro peso.");}}
 function onLogicClose(){closeLogic();}
 logicBody.addEventListener("click",onLogicBody);logicClose.addEventListener("click",onLogicClose);
 var actBtn=document.getElementById("w3act"),jumpBtn=document.getElementById("w3jump"),
  bClose=document.getElementById("w3bClose"),bTest=document.getElementById("w3test"),
  bClear=document.getElementById("w3clear"),bSay=document.getElementById("w3bSay"),
  mouseBtn=document.getElementById("w3mouse"),cameraBtn=document.getElementById("w3camera"),muteBtn=document.getElementById("w3mute"),exitBtn=document.getElementById("w3exit");
 function onAct(){interact();}
 function onCamera(){st.cameraMode=st.cameraMode==="first"?"third":"first";if(st.cameraMode==="third"&&Math.abs(st.pitch)<0.14)st.pitch=-0.24;updateHud();persist();say("chispa",st.cameraMode==="third"?"Cámara en tercera persona. Puedes orbitar y acercarte con los dedos.":"Cámara en primera persona.");}
 function onWheel(e){if(st.cameraMode!=="third")return;e.preventDefault();st.cameraDistance=clamp(st.cameraDistance+e.deltaY*0.01,2.8,8.5);persist();}
 function onJump(){jump();}
 function onBClose(){closeBuild();}
 function onBTest(){runTest();}
 function onBClear(){if(st.tico.walking)return;st.grid=gridNew();st.sel=0;renderBuild();persist();hint("Todas las piezas volvieron a la mesa.");}
 function onBSay(){if(opts.voice)opts.voice("El canal tiene seis casillas. Cubre las seis con las piezas. Puedes usar cinco más uno, o tres más dos más uno.");}
 function onMouse(){if(document.pointerLockElement===canvas)document.exitPointerLock();else if(canvas.requestPointerLock)canvas.requestPointerLock();}
 function onMute(){if(opts.onToggleMute)opts.onToggleMute();}
 function onExit(){persist();if(opts.onExit)opts.onExit();}
 actBtn.addEventListener("click",onAct);jumpBtn.addEventListener("click",onJump);speedBtn.addEventListener("click",onUpgrade);
 bClose.addEventListener("click",onBClose);bTest.addEventListener("click",onBTest);
 bClear.addEventListener("click",onBClear);bSay.addEventListener("click",onBSay);
 mouseBtn.addEventListener("click",onMouse);cameraBtn.addEventListener("click",onCamera);lookEl.addEventListener("wheel",onWheel,{passive:false});muteBtn.addEventListener("click",onMute);exitBtn.addEventListener("click",onExit);
 function bind(m){
  gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);
  gl.enableVertexAttribArray(loc.aPos);gl.vertexAttribPointer(loc.aPos,3,gl.FLOAT,false,40,0);
  gl.enableVertexAttribArray(loc.aNor);gl.vertexAttribPointer(loc.aNor,3,gl.FLOAT,false,40,12);
  gl.enableVertexAttribArray(loc.aCol);gl.vertexAttribPointer(loc.aCol,3,gl.FLOAT,false,40,24);
  gl.enableVertexAttribArray(loc.aAlpha);gl.vertexAttribPointer(loc.aAlpha,1,gl.FLOAT,false,40,36);}
 function draw(m,mat,wave,emis){
  bind(m);gl.uniformMatrix4fv(loc.uM,false,mat||ident);
  gl.uniform1f(loc.uWave,wave?1:0);gl.uniform1f(loc.uEmis,emis||0);
  gl.drawArrays(gl.TRIANGLES,0,m.n);}
 function drawChar(parts,x,z,y,yaw,phase,walking,mood){
  var base=mMul(mT(x,y,z),mRY(yaw),tmpA);
  for(var i=0;i<parts.length;i++){var p=parts[i],ox=p.ox,oy=p.oy,oz=p.oz,rot=0;
   var sw=walking?Math.sin(phase)*0.55:Math.sin(phase*0.5)*0.10;
   if(p.pivot==="armL")rot=-sw;else if(p.pivot==="armR")rot=sw;
   else if(p.pivot==="legL")rot=sw;else if(p.pivot==="legR")rot=-sw;
   if(mood===1&&(p.pivot==="armL"||p.pivot==="armR"))rot=-1.1;
   var local;
   if(rot){var piv=mT(ox,oy+0.17,oz),rx=mRX(rot),back=mT(0,-0.17,0);
    local=mMul(piv,mMul(rx,back,tmpB),new Float32Array(16));}
   else local=mT(ox,oy,oz);
   draw(p,mMul(base,local,tmpM),false,mood===2?0.12:0);}}
 function frame(now){
  if(disposed)return;
  raf=requestAnimationFrame(frame);
  var dt=Math.min(.05,(now-last)/1000||.016);last=now;
  st.time+=dt;st.frames++;st.acc+=dt;if(st.raceActive)st.raceTime=(now-st.raceStart)/1000;if(st.frames%8===0)updateHud();
  if(st.acc>=.5){st.fps=Math.round(st.frames/st.acc);st.frames=0;st.acc=0;
   document.getElementById("w3perf").textContent=st.fps+" fps · "+st.dpr.toFixed(2)+"x";
   if(st.fps<34){st.slow++;if(st.slow>=2&&st.dpr>0.8){st.dpr=Math.max(0.8,st.dpr-0.2);st.slow=0;resize();}}else st.slow=0;}
  var fx=0,fz=0;
  if(keys["w"]||keys["arrowup"])fz-=1;
  if(keys["s"]||keys["arrowdown"])fz+=1;
  if(keys["a"]||keys["arrowleft"])fx-=1;
  if(keys["d"]||keys["arrowright"])fx+=1;
  if(stick.active){fx+=stick.x;fz+=stick.y;}
  if(st.build||st.logicActive){fx=0;fz=0;}
  var len=Math.hypot(fx,fz);
  if(len>0.001){fx/=Math.max(1,len);fz/=Math.max(1,len);
   var sy=Math.sin(st.yaw),cy=Math.cos(st.yaw),wx=fx*cy+fz*sy,wz=-fx*sy+fz*cy,sp=3.1*(1+st.speedRank*.08)*dt;
   tryMove(wx*sp,wz*sp);if(st.cameraMode==="third"&&(Math.abs(wx)+Math.abs(wz)>0.0001))st.avatarYaw=Math.atan2(wx,wz);st.bob+=dt*9;}
  else st.bob+=dt*1.6;
  var gy=groundY(st.px,st.pz);
  st.vy-=11*dt;st.py+=st.vy*dt;
  if(st.py<=gy+1.15){st.py=gy+1.15;st.vy=0;st.onGround=true;}else st.onGround=false;
  ticoStep(dt);st.chispa.phase+=dt*1.6;
  if(st.a1){st.gate=Math.min(1,st.gate+dt*0.8);st.gearSpeed=Math.max(1.9,st.gearSpeed);}
  st.near=st.build||st.logicActive?null:nearest();
  var pr=document.getElementById("w3prompt");
  if(st.near&&!st.tico.walking&&!st.logicActive){pr.classList.add("on");
   document.getElementById("w3promptName").textContent=st.near.name;
   document.getElementById("w3actIcon").textContent=st.near.icon;
   document.getElementById("w3actLabel").textContent=st.near.label;}
  else pr.classList.remove("on");
  var eye=st.py+Math.sin(st.bob)*0.022*(len>0.01?1:0.35),cameraX=st.px,cameraY=eye,cameraZ=st.pz;
  if(st.cameraMode==="third"){var targetY=st.py-0.15,camLen=st.cameraDistance,cp=Math.cos(st.pitch),dx=Math.sin(st.yaw)*cp*camLen,dz=Math.cos(st.yaw)*cp*camLen;cameraX=st.px+dx;cameraY=targetY-Math.sin(st.pitch)*camLen;cameraZ=st.pz+dz;
   for(var ci=1;ci<=10;ci++){var ct=ci/10;if(solidAt(st.px+dx*ct,st.pz+dz*ct,0.16)){var safe=Math.max(0.12,(ci-1)/10);cameraX=st.px+dx*safe;cameraY=targetY-Math.sin(st.pitch)*camLen*safe;cameraZ=st.pz+dz*safe;break;}}}
  mMul(mRX(-st.pitch),mMul(mRY(-st.yaw),mT(-cameraX,-cameraY,-cameraZ,tmpA),tmpB),view);
  gl.clearColor(0,0,0,0);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(prog);
  gl.uniformMatrix4fv(loc.uP,false,proj);gl.uniformMatrix4fv(loc.uV,false,view);
  gl.uniform3f(loc.uL,0.45,0.82,0.34);
  gl.uniform3f(loc.uFog,0.72,0.86,0.93);
  gl.uniform1f(loc.uFogN,16);gl.uniform1f(loc.uFogF,62);
  gl.uniform1f(loc.uAmb,st.lit?0.52:0.46);gl.uniform1f(loc.uTime,st.time);
  gl.disable(gl.BLEND);
  draw(meshes.static,ident,false,0);
  GEAR_PICKUPS.forEach(function(p,i){if(st.stage===2&&st.collected.indexOf(p.id)<0){var bob=Math.sin(st.time*3+i)*0.14;draw(meshes.gearA,mMul(mT(p.x,0.72+bob,p.z),mRY(st.time*1.4+i),tmpM),false,0.18);}});
  var ga=st.time*st.gearSpeed;
  draw(meshes.gearA,mMul(mT(9.5,2.1,5.85),mRZ(ga),tmpM),false,st.lit?0.10:0);
  draw(meshes.gearB,mMul(mT(11.0,1.3,5.85),mRZ(-ga*1.4),tmpM),false,0);
  draw(meshes.gearA,mMul(mMul(mT(-2.6,2.9,-11.2),mRY(1.5708),tmpA),mRZ(ga*0.8),tmpM),false,st.lit?0.12:0);
  draw(meshes.gate,mT(-1.0,1.0+st.gate*2.1,-5.72),false,st.lit?0.10:0);
  for(var li=0;li<LAMPS.length;li++)draw(meshes.lamp,mT(LAMPS[li][0],2.72,LAMPS[li][1]),false,st.lit?0.55:0.12);
  for(var pi=0;pi<PIECES.length;pi++){var pp=PIECES[pi],s0=pieceStart(st.grid,pp.id);
   if(s0<0)continue;draw(meshes.pieces[pp.id],mMul(mT(0,0.03,3-(s0+pp.len/2)),mRY(1.5708),tmpM),false,st.a1?0.06:0);}
  var bx=-4.3;
  for(var qi=0;qi<PIECES.length;qi++){var qq=PIECES[qi];
   if(pieceStart(st.grid,qq.id)>=0)continue;
   draw(meshes.pieces[qq.id],mMul(mMul(mT(bx,1.12,5.4),mRY(1.5708),tmpA),mS(0.34,0.5,0.34),tmpM),false,0);bx+=0.62;}
  if(!st.a1){for(var k=0;k<CELLS;k++)if(!st.grid[k])draw(meshes.mark,mT(0,-0.02,3-(k+0.5)),false,0.18+Math.sin(st.time*2.4+k)*0.10);}
  var t=st.tico;
  drawChar(meshes.tico,t.x,t.z,groundY(t.x,t.z),t.walking?0:(t.z<0?Math.PI:0),t.phase,t.walking,t.mood);
  var chYaw=Math.atan2(st.px-st.chispa.x,st.pz-st.chispa.z);
  drawChar(meshes.chispa,st.chispa.x,st.chispa.z,0,chYaw,st.chispa.phase,false,st.a1?2:0);
  if(st.cameraMode==="third")drawChar(meshes.player,st.px,st.pz,st.py-1.15,st.avatarYaw,st.time*8,len>0.01,0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  draw(meshes.shadow,ident,false,0);
  draw(meshes.water,ident,true,st.lit?0.08:0);
  gl.depthMask(true);gl.disable(gl.BLEND);}
 resize();renderBuild();updateHud();
 goal(st.stage===1?"🌉 <b>Etapa 1/3:</b> cubre las seis casillas del puente.":st.stage===2?"⚙️ <b>Etapa 2/3:</b> recoge los tres engranajes brillantes.":"🏁 <b>Etapa 3/3:</b> habla con Chispa y llega al motor.");
 last=performance.now();raf=requestAnimationFrame(frame);
 after(function(){say("chispa",st.a1?"¡Volviste! El puente sigue en pie y la máquina encendida.":"¡Bienvenido a Ciudad Tuerca! Camina con el joystick o WASD. Ven a la mesa y construyamos el puente.");},600);
 M={upgradeSpeed:upgradeSpeed,dispose:function(){
   disposed=true;closeLogic();closeBuild();cancelAnimationFrame(raf);clearTimeout(st.sayT);timers.forEach(clearTimeout);timers=[];
   window.removeEventListener("keydown",kd);window.removeEventListener("keyup",ku);
   document.removeEventListener("mousemove",mm);document.removeEventListener("pointerlockchange",plc);
   window.removeEventListener("resize",onResize);window.removeEventListener("orientationchange",onResize);
   window.removeEventListener("pointermove",pmoveWin);window.removeEventListener("pointerup",pupWin);
   if(document.pointerLockElement===canvas)try{document.exitPointerLock();}catch(e){}
   stickEl.removeEventListener("touchstart",stickStart);stickEl.removeEventListener("touchmove",stickMove);
   stickEl.removeEventListener("touchend",stickEnd);stickEl.removeEventListener("touchcancel",stickEnd);
   stickEl.removeEventListener("pointerdown",pdownStick);
   if(window.PointerEvent){lookEl.removeEventListener("pointerdown",lookStart);lookEl.removeEventListener("pointermove",lookMove);lookEl.removeEventListener("pointerup",lookEnd);lookEl.removeEventListener("pointercancel",lookEnd);}
   else{lookEl.removeEventListener("touchstart",lookStart);lookEl.removeEventListener("touchmove",lookMove);lookEl.removeEventListener("touchend",lookEnd);lookEl.removeEventListener("touchcancel",lookEnd);}
   logicBody.removeEventListener("click",onLogicBody);logicClose.removeEventListener("click",onLogicClose);
   actBtn.removeEventListener("click",onAct);jumpBtn.removeEventListener("click",onJump);
   bClose.removeEventListener("click",onBClose);bTest.removeEventListener("click",onBTest);speedBtn.removeEventListener("click",onUpgrade);
   bClear.removeEventListener("click",onBClear);bSay.removeEventListener("click",onBSay);
   mouseBtn.removeEventListener("click",onMouse);cameraBtn.removeEventListener("click",onCamera);lookEl.removeEventListener("wheel",onWheel);muteBtn.removeEventListener("click",onMute);exitBtn.removeEventListener("click",onExit);
   function del(m){if(m&&m.buf)gl.deleteBuffer(m.buf);}
   del(meshes.static);del(meshes.water);del(meshes.shadow);del(meshes.gearA);del(meshes.gearB);
   del(meshes.lamp);del(meshes.gate);del(meshes.mark);meshes.player.forEach(del);
   meshes.tico.forEach(del);meshes.chispa.forEach(del);
   Object.keys(meshes.pieces).forEach(function(k){del(meshes.pieces[k]);});
   gl.deleteProgram(prog);
   
   document.getElementById("w3build").classList.remove("on");
   document.getElementById("w3say").classList.remove("on");
   document.getElementById("w3prompt").classList.remove("on");
   SOLIDS=[];}};
 return M;
}
function unmountWorld(){if(M){try{M.dispose();}catch(e){}M=null;}}
function upgradeSpeed(){return M?M.upgradeSpeed():{ok:false,reason:"closed"};}
return{mountWorld:mountWorld,unmountWorld:unmountWorld,upgradeSpeed:upgradeSpeed,isMounted:function(){return !!M;}};
})();