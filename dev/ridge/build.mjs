import {readFileSync,writeFileSync} from 'node:fs';
// 僅在上山試走建置套用。原始碼若有變化即停止，避免悄悄失去接縫或碰撞。
import {build} from 'vite';
import gate from '../gate-water/plugin.mjs';
const changes={
  'src/main.js':[
    ["import './world/prefabs/flush.js';","import '/dev/ridge/scene.js';\nimport './world/prefabs/flush.js';"],
    ["import './systems/analytics.js';",""],
  ],
  'src/core/collision.js':[
    ['const colliders=[];', "import {boundary} from '/dev/ridge/path.js';\nconst colliders=[];"],
    ['p.x=Math.max(-265,Math.min(195,p.x)); p.z=Math.max(-230,Math.min(zMax,p.z));','boundary(p,zMax);']
  ],
  'src/core/input.js':[["banner('政大正門')","banner(state.zone||'政大正門')"]],
  'src/world/environment/mountains.js':[
    ['m.position.set(x,-0.5,z);','m.position.set(x,-0.5,z< -230?z-340:z);']
  ],
  'src/world/vegetation.js':[
    ['function tree(x,z,s){','function tree(x,z,s,base=0){'],
    ['    const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=Math.random()*6;','    const g=new THREE.Group(); g.position.set(x,base,z); g.rotation.y=Math.random()*6;'],
    ['y0:1.9*s*canopy,y1:5.8*s*canopy','y0:base+1.9*s*canopy,y1:base+5.8*s*canopy']
  ],
  'src/world/buildings/uphill-campus/map.js':[
    ['export function buildMap() {', "import {arch} from '/dev/ridge/arch.js';\nexport function buildMap() { arch(scene,heightAt,false);"]
  ],
  'src/systems/save.js':[
    ["const KEY = 'nccu100-save';","import {resume} from '/dev/ridge/crossing.js';\nconst KEY = 'nccu100-save-cine02';"],
    ['const VERSION = 1;', 'const VERSION = 2;'],
    ['? { x: s.x,',"? { room:s.room==='uphill-campus' ? s.room : null, x: s.x,"],
    ['if (indoor() || state.busy', "if ((indoor() && state.room!=='uphill-campus') || state.busy"],
    ['lastSpot = { x:', 'lastSpot = { room:state.room, x:'],
    ['if (d.spot) {', "if (d.spot?.room) { $('go').addEventListener('click',()=>resume(d.spot),{once:true}); } else if (d.spot) {"]
  ],
  'src/core/loop.js':[
    ['const RC=roomCameraAtHeight(', 'const RC=!indoor()&&pos.z< -235?{x0:-300,x1:310,z0:-700,z1:100,ceil:140,eyeFloor:pos.y+1.25,lookUpHeight:1.53}:roomCameraAtHeight('],
    ['function update(dt){', "import {walkSeam} from '/dev/ridge/crossing.js';\nfunction update(dt){ const oldX=pos.x,oldZ=pos.z;"],
    ['if(ROOMS.current&&ROOMS.current.def&&ROOMS.current.def.update)', 'if(dlg.hidden&&!mapOpen)walkSeam(oldX,oldZ);\n  if(ROOMS.current&&ROOMS.current.def&&ROOMS.current.def.update)'],
    ['sun.position.set(pos.x+SUN.x*70,SUN.y*70,pos.z+SUN.z*70); sun.target.position.set(pos.x,0,pos.z);',
     'const base=pos.z< -225?groundH(pos.x,pos.z):0;sun.position.set(pos.x+SUN.x*70,base+SUN.y*70,pos.z+SUN.z*70);sun.target.position.set(pos.x,base,pos.z);']
  ],
  'src/systems/feel.js':[
    ['const miniBase=',"import {mini} from '/dev/ridge/mini.js';\nconst miniBase="],
    ['mg.drawImage(miniBase,','if(pos.z< -211)mini(mg,W,pos);else mg.drawImage(miniBase,']
  ],
};
const seen=new Set();
await build({configFile:false,base:'./',build:{target:'es2020',outDir:'dist/uphill',emptyOutDir:true,chunkSizeWarningLimit:3600},
  plugins:[gate,{name:'ridge',enforce:'pre',
  transform(code,id){
    const path=Object.keys(changes).find(k=>id.endsWith('/'+k));if(!path)return;
    for(const [a,b] of changes[path]){
      if(code.split(a).length!==2)throw Error('上山試走版接點不符 '+path+' '+a);
      code=code.replace(a,()=>b);
    }
    seen.add(path);return code;
  },
  transformIndexHtml:{order:'pre',handler(html){
    if(!html.includes('class="ver">v2.15</div>'))throw Error('入口版本不符');
    return html.replace(/<title>.*?<\/title>/,'<title>GaiaCraft 政大百年｜電影感上山試走 02</title>').replace(/<link [^>]*fonts.googleapis.com[^>]*>/g,'')
      .replace(/ https:\/\/(?:gc\.zgo\.at|nccu100\.goatcounter\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)/g,'')
      .replace('class="ver">v2.15','class="ver">v2.15 ・ 電影感上山試走 02 ・ 步行通山上校區')
      .replace('<div class="ver">','<a style="font-size:13px;color:white;background:#244744;padding:4px 10px;border-radius:6px" href="./credits.html" target="_blank" rel="noopener">© OpenStreetMap contributors · WorldDEM-30 · 資料授權</a><div class="ver">');
  }},
  closeBundle(){
    const name='GaiaCraft 政大百年｜電影感上山試走 02',file='dist/uphill/manifest.webmanifest';
    const m=JSON.parse(readFileSync(file,'utf8'));
    writeFileSync(file,JSON.stringify({...m,name,short_name:'上山試走 02'},null,2));
    writeFileSync('dist/uphill/.nojekyll','');
  },
  generateBundle(){
    this.emitFile({type:'asset',fileName:'credits.html',source:readFileSync(new URL('./credits.html',import.meta.url))});
    if(seen.size!==Object.keys(changes).length)throw Error('模組不齊');}
}]});
