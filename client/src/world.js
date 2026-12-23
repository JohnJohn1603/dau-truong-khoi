// Renderer, bầu trời, ánh sáng, texture voxel và đấu trường
import * as THREE from 'three';
import { $, clamp } from './config.js';
import { DEFAULT_MAP } from '@dtk/shared';
import { MAP_VISUALS } from './content.gen.js';
/* ---------------- renderer / scene ---------------- */
export const canvas=$('c');
export const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.autoClear=false;
export const scene=new THREE.Scene();
export const HORIZON=new THREE.Color(0xc97f5c);
scene.fog=new THREE.Fog(HORIZON,28,120);
export const camera=new THREE.PerspectiveCamera(75,1,.05,700);
camera.rotation.order='YXZ';
export const vmScene=new THREE.Scene();
export function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

// sky
export const sky=new THREE.Mesh(new THREE.SphereGeometry(500,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:new THREE.Color(0x1c2846)},mid:{value:HORIZON.clone()},bot:{value:new THREE.Color(0x2b2420)},sun:{value:new THREE.Vector3(-.75,.18,.62).normalize()}},
  vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform vec3 top,mid,bot,sun;varying vec3 vP;void main(){vec3 n=normalize(vP);float h=n.y;vec3 c=h>0.0?mix(mid,top,pow(h,0.5)):mix(mid,bot,pow(-h,0.35));float s=max(dot(n,sun),0.0);c+=vec3(1.0,0.7,0.4)*pow(s,60.0)*0.9+vec3(1.0,0.55,0.3)*pow(s,6.0)*0.25;gl_FragColor=vec4(c,1.0);}'}));
scene.add(sky);

// lights
export const hemiL=new THREE.HemisphereLight(0xa9b8d8,0x5a4430,.62);scene.add(hemiL);
export const sunL=new THREE.DirectionalLight(0xffc49a,.95);
sunL.position.set(-30,22,25);sunL.castShadow=true;sunL.shadow.mapSize.set(2048,2048);
Object.assign(sunL.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:90});
sunL.shadow.bias=-.0006;
scene.add(sunL);scene.add(sunL.target);
vmScene.add(new THREE.HemisphereLight(0xb8c4dc,0x5a4430,.85));
export const vmDir=new THREE.DirectionalLight(0xffd2aa,.8);vmDir.position.set(-1,2,1.5);vmScene.add(vmDir);

/* ---------------- không khí theo map (mục "sky" trong manifest) ---------------- */
// top / mid / bot: màu trời đỉnh / chân trời / dưới; fog: [gần, xa] (m), cùng màu chân trời; hemi: [trời, đất, cường độ]; sun: [màu, cường độ, hướng x, y, z]
const SKIES={
  dusk:{top:0x1c2846,mid:0xc97f5c,bot:0x2b2420,fog:[28,120],hemi:[0xa9b8d8,0x5a4430,.62],sun:[0xffc49a,.95,-30,22,25],torch:1.1},
  day:{top:0x2f6fc4,mid:0xb9d3ea,bot:0x5a5040,fog:[45,170],hemi:[0xcfe0ff,0x6a5a40,.62],sun:[0xfff1d6,1.05,-18,40,14],torch:.45},
  mist:{top:0x5d7480,mid:0xa3b3ad,bot:0x39403b,fog:[7,46],hemi:[0xc4d2d6,0x4a5040,.8],sun:[0xe6ecdf,.55,-20,30,10],torch:1.5},
};
export let torchI=1.1;
function applySky(name){
  const s=SKIES[name]||SKIES.dusk,u=sky.material.uniforms;
  u.top.value.setHex(s.top);u.mid.value.setHex(s.mid);u.bot.value.setHex(s.bot);HORIZON.setHex(s.mid);scene.fog.color.setHex(s.mid);scene.fog.near=s.fog[0];scene.fog.far=s.fog[1];
  hemiL.color.setHex(s.hemi[0]);hemiL.groundColor.setHex(s.hemi[1]);hemiL.intensity=s.hemi[2];
  sunL.color.setHex(s.sun[0]);sunL.intensity=s.sun[1];sunL.position.set(s.sun[2],s.sun[3],s.sun[4]);u.sun.value.set(s.sun[2],s.sun[3]*.35,s.sun[4]).normalize();
  torchI=s.torch;
}
/* ---------------- textures ---------------- */
export let seed=1337;export const srand=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
export function hex2rgb(h){return[(h>>16)&255,(h>>8)&255,h&255];}
export function px(g,x,y,h,j){const c=hex2rgb(h);const k=1+(srand()*2-1)*j;g.fillStyle=`rgb(${clamp(c[0]*k,0,255)|0},${clamp(c[1]*k,0,255)|0},${clamp(c[2]*k,0,255)|0})`;g.fillRect(x,y,1,1);}
export function mkTex(fn,repeat){const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');fn(g);const t=new THREE.CanvasTexture(c);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);}return t;}
export const fill=(base,j)=>g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++)px(g,x,y,base,j);};
export const T={
  grassTop:mkTex(fill(0x5b8a3a,.13)),
  grassSide:mkTex(g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const edge=3+((x*7+3)%3===0?1:0);px(g,x,y,y<edge?0x5b8a3a:0x7a5535,.13);}}),
  dirt:mkTex(fill(0x7a5535,.14)),
  sand:mkTex(g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++)px(g,x,y,srand()<.08?0xa38a5a:0xcbb27c,.06);}),
  cobble:mkTex(g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const m=(y%5===0)||((x+(Math.floor(y/5)%2)*3)%6===0);px(g,x,y,m?0x55585c:0x8b8e92,.1);}}),
  brick:mkTex(g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const m=(y%4===3)||((x+(Math.floor(y/4)%2)*4)%8===7);px(g,x,y,m?0x5f5d58:0x9a968c,.07);}}),
  stone:mkTex(fill(0x85878a,.09)),
  log:mkTex(g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++)px(g,x,y,x%4===0?0x4a3520:0x654a2c,.1);}),
  leaves:mkTex(g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++)px(g,x,y,srand()<.18?0x2b4a1c:0x3f6b2a,.15);}),
  ground:mkTex(fill(0x587f38,.12),240)
};
export const lam=m=>new THREE.MeshLambertMaterial({map:m});
export const MATS={
  grass:[lam(T.grassSide),lam(T.grassSide),lam(T.grassTop),lam(T.dirt),lam(T.grassSide),lam(T.grassSide)],
  sand:lam(T.sand),dirt:lam(T.dirt),cobble:lam(T.cobble),brick:lam(T.brick),stone:lam(T.stone),log:lam(T.log),
  leaves:new THREE.MeshLambertMaterial({map:T.leaves,color:0xdddddd})
};

/* ---------------- map (MagicaVoxel, content/maps → npm run assets) ---------------- */
// Khối của map nằm trong file .bin (tools/assets/gen.mjs: packMap); đuốc, cờ, nền nằm trong MAP_VISUALS. Mỗi mặt khối lộ ra là một ô
// vuông, gom theo vật liệu: texture voxel có sẵn (MATS) hoặc màu phẳng lấy từ bảng màu MagicaVoxel.
export const mapRoot=new THREE.Group();scene.add(mapRoot);
export const torches=[];
// màu phẳng: texture xám nhiễu nhẹ nhân với màu đỉnh, để khối cùng màu vẫn có chút vân
const flatMat=new THREE.MeshLambertMaterial({map:mkTex(fill(0xffffff,.07)),vertexColors:true});
// vật liệu của khối map: bản sao của MATS có màu đỉnh (đổ tối góc khối); MATS gốc giữ nguyên cho chỗ khác (preview.js)
const vc=m=>{const c=m.clone();c.vertexColors=true;return c;};
const MAP_MATS=Object.fromEntries(Object.entries(MATS).map(([k,m])=>[k,Array.isArray(m)?m.map(vc):vc(m)]));
// độ sáng theo số khối che quanh một đỉnh (0: góc kẹt giữa hai khối … 3: thoáng)
const AO_LV=[.52,.68,.84,1];
const AXES=[[1,2],[1,2],[0,2],[0,2],[0,1],[0,1]]; // hai trục nằm trong mặt, theo thứ tự BOX_FACES
const BOX_FACES=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]; // thứ tự mặt của BoxGeometry, khớp mảng 6 vật liệu (MATS.grass)
// 4 góc của từng mặt (đơn vị khối, gốc ở góc nhỏ nhất), theo chiều ngược kim đồng hồ khi nhìn từ ngoài; uv kèm theo (v = 1 ở trên)
const FACE_QUADS=[
  [[1,0,1],[1,0,0],[1,1,0],[1,1,1]],[[0,0,0],[0,0,1],[0,1,1],[0,1,0]],
  [[0,1,1],[1,1,1],[1,1,0],[0,1,0]],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]],
  [[0,0,1],[1,0,1],[1,1,1],[0,1,1]],[[1,0,0],[0,0,0],[0,1,0],[1,1,0]]];
const FACE_UV=[[0,0],[1,0],[1,1],[0,1]];
let mapId=null,mapLoad=null;const mapCache=new Map();
async function loadMapFile(url){
  if(!mapCache.has(url))mapCache.set(url,fetch(url).then(r=>{if(!r.ok)throw new Error('không tải được map '+url);return r.arrayBuffer();}).then(buf=>{
    const dv=new DataView(buf),hl=dv.getUint32(4,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,hl)).replace(/\0+$/,''));
    const data=new Int16Array(buf,8+hl),groups=[];let o=0;
    for(const[key,n]of head.groups){groups.push([key,data.subarray(o,o+n*3)]);o+=n*3;}
    return groups;}));
  return mapCache.get(url);
}
function buildMapMeshes(groups,s){
  // khối nửa (nhóm có đuôi ~h, bậc thang 0,5 m): vẽ nửa dưới, và không che mặt khối bên cạnh
  const occ=new Set();for(const[key,c]of groups)if(!key.endsWith('~h'))for(let i=0;i<c.length;i+=3)occ.add(c[i]+','+c[i+1]+','+c[i+2]);
  const out=[];
  for(const[gk,c]of groups){
    const half=gk.endsWith('~h'),key=half?gk.slice(0,-2):gk,hy=half?.5:1;
    const multi=Array.isArray(MAP_MATS[key]),mat=MAP_MATS[key]||flatMat,col=MAP_MATS[key]?null:new THREE.Color(key);
    const pos=[],nor=[],uv=[],clr=[],idx=[],byFace=[[],[],[],[],[],[]];
    for(let i=0;i<c.length;i+=3){const x=c[i],y=c[i+1],z=c[i+2];
      BOX_FACES.forEach((n,f)=>{if(!occ.has((x+n[0])+','+(y+n[1])+','+(z+n[2]))||(half&&f===2))byFace[f].push(x,y,z);});}
    const geo=new THREE.BufferGeometry();let vtx=0;
    byFace.forEach((L,f)=>{const start=idx.length,n=BOX_FACES[f];
      const [ua,va]=AXES[f];
      for(let i=0;i<L.length;i+=3){
        const ao=[];
        for(let k=0;k<4;k++){const q=FACE_QUADS[f][k];pos.push((L[i]+q[0])*s,(L[i+1]+q[1]*hy)*s,(L[i+2]+q[2])*s);nor.push(...n);uv.push(FACE_UV[k][0],f===2||f===3?FACE_UV[k][1]:FACE_UV[k][1]*hy);
          // khối ở phía trước mặt, lệch về phía góc này theo hai trục trong mặt
          const b=[L[i]+n[0],L[i+1]+n[1],L[i+2]+n[2]],du=[0,0,0],dv=[0,0,0];du[ua]=q[ua]?1:-1;dv[va]=q[va]?1:-1;
          const has=(a,c)=>occ.has((b[0]+a[0]+c[0])+','+(b[1]+a[1]+c[1])+','+(b[2]+a[2]+c[2]));
          const s1=has(du,[0,0,0]),s2=has(dv,[0,0,0]),cn=has(du,dv),lv=s1&&s2?0:3-(s1+s2+cn);ao.push(lv);
          const br=AO_LV[lv];if(col)clr.push(col.r*br,col.g*br,col.b*br);else clr.push(br,br,br);}
        // lật đường chéo của ô vuông theo độ tối để vệt tối không bị méo
        if(ao[0]+ao[2]<ao[1]+ao[3])idx.push(vtx+1,vtx+2,vtx+3,vtx+1,vtx+3,vtx);else idx.push(vtx,vtx+1,vtx+2,vtx,vtx+2,vtx+3);vtx+=4;}
      if(multi&&idx.length>start)geo.addGroup(start,idx.length-start,f);});
    if(!vtx)continue;
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(clr,3));
    geo.setIndex(idx);geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,mat);mesh.castShadow=key!=='sand'&&key!=='grass';mesh.receiveShadow=true;out.push(mesh);
  }
  return out;
}
const bannerTexs=[];
/** Dựng map theo id (MAP_VISUALS): khối, đuốc, cờ, nền. Trả về Promise khi xong; gọi lại với map đang có thì không làm gì. */
export function setMap(id){
  const v=MAP_VISUALS[id]||MAP_VISUALS[DEFAULT_MAP];id=MAP_VISUALS[id]?id:DEFAULT_MAP;
  if(id===mapId&&mapLoad)return mapLoad;
  mapId=id;
  return mapLoad=loadMapFile(v.url).then(groups=>{
    if(mapId!==id)return; // người chơi đã chọn map khác trong lúc tải
    applySky(v.sky);
    for(const o of [...mapRoot.children]){mapRoot.remove(o);o.traverse(x=>{if(x.geometry)x.geometry.dispose();});}
    torches.length=0;
    for(const m of buildMapMeshes(groups,v.voxel))mapRoot.add(m);
    if(v.plane==='meadow'){const g=new THREE.Mesh(new THREE.PlaneGeometry(480,480),lam(T.ground));g.rotation.x=-Math.PI/2;g.position.y=-.02;g.receiveShadow=true;mapRoot.add(g);}
    // đuốc: que gỗ, ngọn lửa, đèn (main.js làm lửa lập loè)
    const wood=new THREE.MeshLambertMaterial({color:0x5a3d22}),flameM=new THREE.MeshBasicMaterial({color:0xffb050});
    for(const[x,y,z]of v.torches){const st=new THREE.Mesh(new THREE.BoxGeometry(.14,.5,.14),wood);st.position.set(x,y+.25,z);mapRoot.add(st);
      const f=new THREE.Mesh(new THREE.BoxGeometry(.2,.22,.2),flameM);f.position.set(x,y+.6,z);mapRoot.add(f);
      const l=new THREE.PointLight(0xff9a48,1.1,13,1.6);l.position.set(x,y+.9,z);mapRoot.add(l);torches.push({l,f,ph:srand()*10});}
    // cờ: huy hiệu gốc (chữ V vàng trên hai sọc), style 0 đỏ, 1 xanh
    if(!bannerTexs.length)bannerTexs.push(bannerTex('#7d1f1a','#3b0d0b'),bannerTex('#27355a','#10182c'));
    for(const b of v.banners){const m=new THREE.Mesh(new THREE.PlaneGeometry(1.2,3),new THREE.MeshLambertMaterial({map:bannerTexs[b.style||0],side:THREE.DoubleSide,transparent:true,alphaTest:.5}));
      m.position.set(b.at[0],b.at[1],b.at[2]);m.rotation.y=(b.rot||0)*Math.PI/180;mapRoot.add(m);}
    // vùng bóng đổ của mặt trời phủ vùng đánh nhau (tối đa 60 m mỗi phía để bóng không quá nhoè)
    const half=Math.min(60,Math.max(26,...v.bounds.map(Math.abs)));Object.assign(sunL.shadow.camera,{left:-half,right:half,top:half,bottom:-half});sunL.shadow.camera.updateProjectionMatrix();
  });
}
/** Map đang hiện. */
export const currentMap=()=>mapId;
// banners: original crest (gold chevron over two stripes)
export function bannerTex(c1,c2){const c=document.createElement('canvas');c.width=16;c.height=40;const g=c.getContext('2d');g.fillStyle=c1;g.fillRect(0,0,16,40);g.fillStyle=c2;g.fillRect(0,30,16,3);g.fillRect(0,35,16,2);g.fillStyle='#d6ae48';for(let i=0;i<8;i++){g.fillRect(i,12+i,2,2);g.fillRect(14-i,12+i,2,2);}g.fillRect(7,6,2,4);for(let x=0;x<16;x+=4){g.clearRect(x,38,2,2);}const t=new THREE.CanvasTexture(c);t.magFilter=t.minFilter=THREE.NearestFilter;return t;}
