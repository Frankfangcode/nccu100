const transforms={
  'buildings/main-gate/index.js':[
    ['import { tree }', 'import { tree, FOLIAGE }'],
    ['const bevel=eave();','const bevel=eave(), soffit=passage.soffit(bevel);'],
    ["mk(bevel,toon('#777572'),cx,0,12);","mk(bevel,soffit,cx,0,12);"],
    ['const { pane, finish } = facadePanes();','const { pane, finish } = passage.panes();'],
    ['const TILE=new THREE.MeshToonMaterial({map:tileTex,gradientMap:GRAD});','const TILE=passage.clay();'],
    ['b.scale.set(0.75,0.55,0.55);','b.position.y=.435; b.scale.set(.59,.15,.4);'],
    ['d.scale.setScalar(0.09+Math.random()*0.05);','d.scale.setScalar(.045+Math.random()*.03);'],
    // Static, non-colliding left boom in the open position. The right lane stays closed.
    ['scene.add(arm);','if(d<0){arm.rotation.z=-1.19;arm.position.set(x-l*.5*Math.cos(1.19),1+l*.5*Math.sin(1.19),8.7);}scene.add(arm);'],
    ['  finish();','  finish(); passage.gate(scene,TILE,FOLIAGE);'],
  ],
  'terrain/ground.js':[
    ["block(25,0.08,18.05,370,0.16,0.3,'#bdb3a3');",`
      const curb=block(25,0.08,18.05,370,0.16,0.3,'#bdb3a3');
      passage.afterTerrain(()=>passage.paving(curb));`],
  ],
  'terrain/fountain.js':[
    ['scene.add(fw);','scene.add(fw); passage.afterTerrain(()=>passage.basin(scene,fw,plaza,coping,FZ));'],
  ],
};
const seen=new Set();
export default {name:'gate-water-preview',enforce:'pre',
    transform(code,id){
      const file=id.split('/src/world/')[1];
      if(!Object.hasOwn(transforms,file))return null;
      for(const [before,after] of transforms[file]){
        if(code.split(before).length!==2)throw Error('Stale preview hook: '+before);
        code=code.replace(before,()=>after);
      }
      seen.add(file);
      return "import * as passage from '/dev/gate-water/passage.js';\n"+code;
    },
    generateBundle(){if(seen.size!==3)throw Error('Missing site module');}
  };
