import {readFileSync} from 'node:fs';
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
    ['m.position.set(x,-0.5,z);','m.position.set(x,-0.5,z< -230&&x>=-40?z-316:z);']
  ],
  'src/world/vegetation.js':[
    ['function tree(x,z,s){','function tree(x,z,s,base=0){'],
    ['    const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=Math.random()*6;','    const g=new THREE.Group(); g.position.set(x,base,z); g.rotation.y=Math.random()*6;'],
    ['y0:1.9*s*canopy,y1:5.8*s*canopy','y0:base+1.9*s*canopy,y1:base+5.8*s*canopy']
  ],
  'src/core/loop.js':[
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
    return html.replace(/<link [^>]*fonts.googleapis.com[^>]*>/g,'')
      .replace('class="ver">v2.15','class="ver">v2.15 ・ 上山試走 01 ・ 渡賢橋上山')
      .replace('<div class="ver">','<a style="font-size:13px;color:white;background:#244744;padding:4px 10px;border-radius:6px" href="./credits.html" target="_blank" rel="noopener">© OpenStreetMap contributors · WorldDEM-30 · 資料授權</a><div class="ver">');
  }},
  generateBundle(){
    this.emitFile({type:'asset',fileName:'credits.html',source:readFileSync(new URL('./credits.html',import.meta.url))});
    if(seen.size!==Object.keys(changes).length)throw Error('模組不齊');}
}]});
