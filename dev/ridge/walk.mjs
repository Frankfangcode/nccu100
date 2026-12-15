// 測試伺服器只綁定本機。原入口、鍵盤與觸控輸入；僅讀取位置，等時步進並在檢查點繪圖。
import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {line,station,arts,end,offset} from './path.js';
const mobile=process.argv.includes('touch'),plain=process.argv.includes('plain'),full=process.argv.includes('full');
const out=process.env.OUT||'test-results/uphill-'+((process.argv.includes('quest')?'mission':mobile?'touch':'desktop')+(plain?'-plain':''));
const dir=path.resolve(process.env.GAME||'dist/uphill');
fs.mkdirSync(out,{recursive:true});
const log=(...args)=>{console.log(...args);fs.appendFileSync(out+'/events.log',JSON.stringify(args)+'\n')};
const server=createServer((req,res)=>{
  const prefix='/nccu100-uphill-preview';
  const url=new URL(req.url,'http://localhost');
  if(!url.pathname.startsWith(prefix+'/')){res.writeHead(404);return res.end()}
  const pathname=url.pathname.slice(prefix.length);
  const file=path.resolve(dir,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(dir+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.json':'application/json'})[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const url=process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/nccu100-uphill-preview/';
assert.equal(new URL(url).hostname,'127.0.0.1');
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']});
const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:960,height:540},locale:'zh-TW',hasTouch:mobile,isMobile:mobile});
const errors=[],trace=[],shots=[];
let page,cdp;
async function press(selector){
  const b=await page.locator(selector).boundingBox();assert.ok(b,selector);
  const x=b.x+b.width/2,y=b.y+b.height/2;
  if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
}
async function moveInput(on){
  if(!mobile)return on?page.keyboard.down('w'):page.keyboard.up('w');
  const r=await page.locator('#stick').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  const send=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y+dy,id:1}]});
  if(on){await send('touchStart',0);await send('touchMove',-42)}else await send('touchEnd',0);
}
async function launch(again=false){
  page=await ctx.newPage();cdp=await ctx.newCDPSession(page);
  page.setDefaultTimeout(360000);
  page.on('pageerror',e=>{log('ERROR',String(e),e.stack?.slice(0,350));errors.push(String(e))});
  page.on('console',m=>{if(m.type()==='error'){log('ERR',m.text().slice(0,210));errors.push(m.text().slice(0,210))}});
  if(!plain)await page.addInitScript(()=>{
    let t=200,queue=[];
    window.requestAnimationFrame=f=>queue.push(f);
    performance.now=()=>t;
    window.step=(render=false)=>{
      const renderer=window.__game.renderer,real=renderer.render;
      if(!render)renderer.render=()=>{};
      const old=queue;queue=[];t+=50;
      try{for(const f of old)f(t)}finally{renderer.render=real}
    };
  });
  log('loading',new URL(url).pathname);await page.goto(url+(plain?'':'?debug'),{waitUntil:'domcontentloaded'});
  log('loaded');await page.waitForFunction(()=>document.querySelector('#stage canvas')&&!document.querySelector('#go').disabled,null,{polling:200});
  const label=await page.locator('#go').innerText();
  log('title',label,browser.version(),mobile,plain,full,await page.title());
  assert.match(label,again?/繼續冒險/:/開始冒險/);
  if(!process.argv.includes('baseline')){
    assert(await page.locator('#intro a[href="./credits.html"]').isVisible());
    assert.match(await page.locator('#intro .ver').innerText(),/上山試走/);
  }
  await press('#go');await page.locator('#intro.gone').waitFor({state:'attached'});
  if(plain)return;
  await page.evaluate(full=>{
    const g=__game,s=g.state,c=g.renderer.domElement;
    let mx=160,my=185;
    const pointer=k=>c.dispatchEvent(new PointerEvent('pointer'+k,{bubbles:true,pointerId:85,pointerType:matchMedia('(pointer: coarse)').matches?'touch':'mouse',buttons:1,clientX:mx,clientY:my}));
    pointer('down');
    const aim=(yaw,pitch=.23)=>{
      mx-=Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw))/.0055;
      my+=(pitch-s.pitch)/.004;pointer('move');
    };
    let last=null;
    window.trace=[];
    window.tick=(n=1,render=false)=>{
      for(let i=0;i<n;i++){
        step(full||render&&i===n-1);
        const {x,y,z}=g.pos,room=s.room||'outdoor',gap=y-g.heightAt(x,z);
        if(!Number.isFinite(x+y+z+gap)||s.isEagle||s.driving||s.viewCam)throw Error('invalid mode');
        const jump=last&&last.room===room?Math.hypot(x-last.x,z-last.z):0;
        if(jump>.51)throw Error('discontinuous '+JSON.stringify({last,x,y,z,jump}));
        last={x,z,room};
        trace.push([s.time,x,y,z,s.yaw,room,s.zone,s.grounded,gap,s.stickV.y,s.found,s.haveMap,jump]);
      }
    };
    window.summary=()=>[g.pos.toArray(),s.zone,s.near?.label,s.near?.id,s.room,s.haveMap,s.found,s.busy,s.stickV.y];
    window.follow=(pts,idx)=>{
      for(let k=0;k<95;k++){
        if(!document.querySelector('#dlg').hidden||document.querySelector('#choice')||s.busy)return [idx,'dialog'];
        const [x,z]=pts[idx],dx=x-g.pos.x,dz=z-g.pos.z;
        if(Math.hypot(dx,dz)<(idx===pts.length-1?.43:1.17)){
          if(++idx===pts.length)return [idx,'done'];continue;
        }
        aim(Math.atan2(-dx,-dz));tick();
      }
      return [idx,'continue'];
    };
    window.aim=aim;tick(3);
  },full);
  log('start',await summary());
}
const summary=()=>page.evaluate(()=>summary());
async function shot(name,yaw,pitch=.19){
  if(process.argv.includes('seams')&&!name.startsWith('09')&&name!=='fail'&&name!=='q7-shuttle'&&name!=='q8-bus-return')return;
  if(process.argv.includes('facades')&&!['04-bridge','06-entrance','05-jitao','06-facade','06-international','05-climb'].includes(name))return;
  const snap=await page.evaluate(([yaw,pitch])=>{
    if(yaw!=null)aim(yaw,pitch);
    const info=__game.renderer.info,auto=info.autoReset;info.autoReset=false;info.reset();
    tick(12,true);info.autoReset=auto;
    return [summary(),__game.renderer.domElement.toDataURL('image/jpeg',.93),__game.renderer.info.render];
  },[yaw,pitch]);
  fs.writeFileSync(out+'/'+name+'.jpg',Buffer.from(snap[1].split(',')[1],'base64'));
  if(['04-bridge','06-arts','06-international'].includes(name)){
    const t=performance.now();
    await page.evaluate(()=>{for(let i=0;i<3;i++){tick(1,true);__game.renderer.domElement.toDataURL('image/jpeg',.6)}});
    log('3 readbacks ms',name,Math.round(performance.now()-t));
  }
  shots.push([name,snap[0],snap[2]]);log(name,snap[0]);
  if(['06-arts','09-end'].includes(name))await sleep(3000);
  await page.screenshot({path:out+'/'+name+'.png'});
}
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
async function dialog(){
  for(let t=0;t<40;t++){
    const a=await page.evaluate(()=>[!document.querySelector('#dlg').hidden,document.querySelector('#dname').textContent,!!document.querySelector('#choice'),__game.state.busy]);
    if(!a[0]&&!a[2]&&!a[3])return;
    if(!t)log('dialog',a);
    if(a[0])mobile?await press('#dlg'):await page.keyboard.press('e');
    else if(a[2])await press('#choice button:first-child');
    else await sleep(75);
    await page.evaluate(()=>tick(3));
  }
  throw Error('dialog stalled '+JSON.stringify(await summary()));
}
async function walk(pts,name){
  let i=0,last=-1,stuck=0;
  await moveInput(true);
  while(i<pts.length){
    const [j,mode]=await page.evaluate(([points,i])=>follow(points,i),[pts,i]);
    if(mode==='dialog'){await moveInput(false);await dialog();await moveInput(true)}
    if(last===j&&mode!=='dialog')stuck++;else stuck=0;
    if(stuck>3)throw Error('blocked '+name+' '+JSON.stringify([i,pts[i],await summary()]));
    last=i=j;
  }
  await moveInput(false);await page.evaluate(()=>tick(14));log('walk',name,await summary());
}
const xy=p=>[p.x,p.z];
const trail=(a,b)=>line.filter(p=>p.s>=a&&p.s<=b).map(xy);
const gate=[[-2.9,17],[-2.6,12],[-2,7],[-1.5,1],[-1.8,-11],[-1,-20],[-.8,-25.85]];
const pool=[[3,-25],[6,-27],[7.9,-31],[7.6,-35],[5,-39],[3,-43],[2,-52],[2,-59.4]];
const road=[[9,-58.5],[17,-57],[23.3,-56.3],[23.6,-66],[23.6,-76],[23.6,-144],[23.6,-159],[21.6,-171.2],[19.3,-177.755],xy(line[0])];
const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nccu100-save-cine02')));
async function flush(){
  if(!page||page.isClosed()||plain)return;
  trace.push(...await page.evaluate(()=>window.trace?.splice(0)||[]));
  fs.writeFileSync(out+'/trace.json',JSON.stringify(trace));fs.writeFileSync(out+'/shots.json',JSON.stringify(shots));
}
async function interact(pattern){
  await dialog();
  const a=await summary();assert.match(a[2]||'',pattern);
  if(mobile)await press('#act');else await page.keyboard.press('e');
  await page.evaluate(()=>tick(2));
}
async function seam(up){
  const yaw=up?Math.atan2(-end.nz,end.nx):0;
  await page.evaluate(y=>{aim(y);tick(4)},yaw);
  await moveInput(true);
  const busy=await page.evaluate(()=>{for(let i=0;i<50;i++){tick();if(__game.state.busy)return true}return false});
  await moveInput(false);assert(busy,JSON.stringify(await summary()));
  const entry=await page.evaluate(up=>{
    const source=__game.state.room;
    const read=()=>{
      const [time,x,y,z,yaw,room]=trace.at(-1);
      return {time,x,y,z,yaw,room,ground:__game.heightAt(x,z),pitch:__game.state.pitch};
    };
    for(let i=0;i<30;i++){
      const a=read();tick();
      if(source!==__game.state.room){
        const el=document.getElementById('fade');
        return {a,b:read(),radius:el.style.getPropertyValue('--r'),visible:getComputedStyle(el).display!=='none',ride:!document.getElementById('ride').hidden};
      }
    }
    throw Error('missing scene change '+up);
  },up);
  // 另行換算標線兩側實際相鄰幀，不能沿用不同房間忽略距離的一般任務判定。
  const common=p=>{
    const x=p.x-end.x,z=p.z-end.z;
    const [across,along,heading]=p.room==='outdoor'
      ?[x*end.nx+z*end.nz,x*end.nz-z*end.nx+1,p.yaw-Math.atan2(-end.nz,end.nx)]
      :[56.7-p.x,p.z+18,p.yaw-Math.PI];
    return [across,along,p.y-p.ground,Math.atan2(Math.sin(heading),Math.cos(heading)),p.pitch];
  };
  const a0=common(entry.a),b0=common(entry.b);
  const gap=Math.hypot(...a0.slice(0,3).map((x,i)=>x-b0[i]));
  const yawError=Math.abs(Math.atan2(Math.sin(a0[3]-b0[3]),Math.cos(a0[3]-b0[3])));
  log('joint',up,{...entry,a0,b0,gap,yawError});
  assert(gap<.03&&yawError<.001&&a0[4]===b0[4]);
  assert(Math.abs(a0[1])<.9&&Math.abs(a0[0])<2.05);
  assert(entry.visible&&!entry.ride&&parseFloat(entry.radius)===0);
  await page.screenshot({path:out+(up?'/iris-up.png':'/iris-down.png')});
  await dialog();
  await page.evaluate(()=>tick(12));
  const a=await summary();log('seam',up,a);
  assert.equal(a[4],up?'uphill-campus':null);
  const expected=up?Math.PI:Math.atan2(-end.nz,end.nx)+Math.PI;
  assert(Math.cos(expected-await page.evaluate(()=>__game.state.yaw))>.9999);
  if(up){
    const checks=await page.evaluate(()=>{
      let count=0;
      for(const x of [55.3,56.7,58.1])for(let i=0;i<=20;i++){
        const z=-19+i*.35,p={x,z,y:__game.heightAt(x,z)};
        __game.resolve(p);
        if(Math.hypot(p.x-x,p.z-z)>.01||Math.abs(p.y-15)>.01)throw Error('seam contact '+JSON.stringify({x,z,p}));
        count++;
      }
      return count;
    });
    log('upper contact',checks);
    assert(await page.locator('#uphill-time').isVisible());
    await walk([[56.7,-8.9],[61.7,-8.8],[65.7,-9.18]],'original campus ZihCiang 10');
    assert.equal((await summary())[1],'自強十舍');
    await shot('09-hill',-.74,.06);
  }else assert(await page.locator('#uphill-time').isHidden());
}
async function crossAndReturn(reopen){
  await seam(true);
  if(reopen){
    await sleep(3350);
    const before=await save(),prev=await summary();
    assert.equal(before.spot.room,'uphill-campus');
    await flush();await page.close();await launch(true);
    const a=await summary();log('hill resume',a);
    assert(a[4]==='uphill-campus'&&a[5]&&a[6]===3);
    assert(Math.hypot(...a[0].map((v,i)=>v-prev[0][i]))<.025);
    assert(Math.abs(before.spot.yaw-await page.evaluate(()=>__game.state.yaw))<.001);
  }
  await walk([[61.7,-8.8],[56.7,-8.9],[56.7,-11]],'return from ZihCiang 10');
  await shot('09-down',0,.09);
  await seam(false);
}
async function quest(){
  await walk([[-10,21],[-15,18]],'name-stone');await interact(/拾取/);await dialog();
  assert.equal((await summary())[6],1);
  await walk([[-10,21],[-2,21],...gate,...pool,[0,-66],[0,-74]],'hall door');
  await interact(/進入四維堂/);await dialog();
  assert.equal((await summary())[4],'siwei-hall');
  await walk([[300,-11.25]],'principal');await interact(/交談/);
  assert.match(await page.locator('#dname').textContent(),/校長/);
  await shot('q1-principal',0);await dialog();assert.equal((await summary())[5],true);
  await press('#mapItem');assert(await page.locator('#mapw').isVisible());
  await sleep(420);await page.screenshot({path:out+'/q2-map.png'});await press('#mapClose');
  await walk([[300,-19.5]],'hall-crystal');await interact(/拾取/);await dialog();
  await walk([[300,22.5]],'hall exit');await interact(/離開四維堂/);await dialog();
  assert.equal((await summary())[4],null);
  const creek=[[0,-60],[-9,-62],[-15.9,-63],[-15.9,-81],[-15.9,-142],[-15.9,-158.8],[-34,-154.4],[-44,-151.8],[-45,-157.8]];
  await walk(creek,'creek');await interact(/拾取/);await dialog();
  assert.equal((await summary())[6],3);
  await walk([...creek].reverse().slice(1).concat([[0,-66],[0,-74]]),'return to hall');
  await interact(/進入四維堂/);await dialog();await walk([[300,-11]],'report');await interact(/交談/);
  for(let i=0;i<10&&!await page.locator('#choice').count();i++){
    if(mobile)await press('#dlg');else await page.keyboard.press('e');
  }
  assert.match(await page.locator('#choice').innerText(),/我還是當人類好了/);
  await sleep(300);await shot('q3-offer',0);await press('#choice button:last-child');await dialog();
  await walk([[300,22.5]],'exit');await interact(/離開四維堂/);await dialog();
  await walk([[0,-60],...road,...trail(232,657),xy(arts),xy(offset(arts,6.5))],'save at arts');
  await shot('q4-save',Math.atan2(-arts.nx,-arts.nz),.05);
  await sleep(3350);const before=await save(),prev=await summary();
  log('autosave',before);
  assert.equal(prev[1],'藝文中心前庭');assert(before.haveMap&&!before.isEagle);
  assert.deepEqual(before.stories.sort(),['name-stone','siwei-hall','zuimeng-creek']);
  assert(Math.hypot(before.spot.x-prev[0][0],before.spot.z-prev[0][2])<.02);
  await flush();await page.close();await launch(true);
  const after=await summary();log('resume',after);
  assert.equal(after[1],prev[1]);assert.equal(after[6],3);assert(after[5]);
  assert(Math.hypot(...after[0].map((v,i)=>v-prev[0][i]))<.025);
  await shot('q5-resumed',Math.atan2(-arts.nx,-arts.nz),.05);
  await walk([xy(arts),...trail(660,1676),xy(offset(end,0,-2.4))],'to upper seam');
  await crossAndReturn(true);
  await walk([...trail(660,1675).reverse(),xy(arts),...trail(232,658).reverse(),...road.slice(0,-1).reverse(),[2,-59]],'post-load descent');
  await shot('q6-return',0);
  assert.equal((await summary())[6],3);assert((await summary())[5]);assert(!errors.length);
  log('PASS quest, autosave, close tab, continue, descent');
  if(process.argv.includes('bus')){
    await walk([...road.slice(0,5),[23.55,-88.5],[31.8,-88.5]],'bus stop');
    await interact(/搭乘校園公車/);
    await press('.dah-transit-menu button:has-text("前往山上校區")');await dialog();
    assert.equal((await summary())[4],'uphill-campus');await shot('q7-shuttle');
    await walk([[4.55,6.8]],'shuttle down');await interact(/搭公車下山/);await dialog();
    const result=await summary();
    assert(!result[4]&&result[6]===3&&result[5]&&!errors.length);
    await shot('q8-bus-return');log('PASS original shuttle both directions',result);
  }
}

async function run(){
  await launch();
  if(plain){
    await page.waitForFunction(()=>document.querySelector('#intro').classList.contains('gone')&&!window.__game);
    await moveInput(true);await page.waitForFunction(()=>document.querySelector('#locname').innerText==='正門',null,{polling:200});await moveInput(false);
    await page.screenshot({path:out+'/gate.png'});
    await sleep(3200);const d=await save();assert(d.spot.z<18);log('PASS plain root',d,errors);assert.equal(errors.length,0);return;
  }
  assert.deepEqual((await summary())[0],[-2,0,21]);
  if(process.argv.includes('quest'))return quest();
  if(process.argv.includes('baseline'))return shot('01-gate',0,.12);

  await shot('01-gate',0,.12);
  await walk(gate,'fountain');await shot('02-pool',0);
  await walk(pool,'avenue');await walk(road.slice(0,5),'admin');
  await shot('03-admin',0);
  await walk(road.slice(5,9),'bridge');await shot('04-bridge',.337,.09);
  await walk(trail(232,510),'centennial entrance');
  await shot('05-hall',Math.atan2(station(510).nx,station(510).nz),-.04);
  await walk(trail(510,542),'centennial');await shot('05-climb',-.79);
  await walk([...trail(542,578)],'jitao');await shot('05-jitao',Math.atan2(station(576).nx,station(576).nz),-.05);
  await walk([...trail(578,657),xy(arts)],'arts');await shot('06-arts',Math.atan2(-arts.nx,-arts.nz),.14);
  if(!process.argv.includes('old')){
    await walk([xy(offset(arts,-5)),xy(offset(arts,-12.7))],'international entrance');
    assert.equal((await summary())[1],'國際大樓前庭');
    await shot('06-entrance',Math.atan2(arts.nx,arts.nz),.03);
  }
  await walk([xy(offset(arts,process.argv.includes('old')?-1.85:-3.6))],'opposite arts');await shot('06-facade',Math.atan2(-arts.nx,-arts.nz),-.05);
  await walk([xy(offset(arts,1.78))],'across');await shot('06-international',Math.atan2(arts.nx,arts.nz),-.05);
  if(process.argv.includes('reference'))return;
  await walk([xy(offset(arts,7))],'porch');await shot('07-porch',Math.atan2(-arts.nx,-arts.nz),.04);
  assert.equal((await summary())[1],'藝文中心前庭');
  await walk([xy(arts),...trail(660,1158)],'bend');await shot('08-bend');
  await walk([...trail(1158,1661),xy(offset(end,0,-7))],'dorm');
  await shot('09-approach',Math.atan2(-end.nz,end.nx),.12);
  await walk([xy(offset(end,0,-1.9))],'dorm threshold');
  await shot('09-end',Math.atan2(-end.nz,end.nx),.02);
  assert.equal((await summary())[1],'自強十舍路口');
  await crossAndReturn(false);
  await walk(trail(658,1675).reverse(),'back to arts');await shot('10-return');
  await walk([...trail(232,658).reverse(),...road.slice(0,-1).reverse()],'back to avenue');
  await walk([...pool].reverse(),'pool back');await walk([...gate].reverse().concat([[-2,21]]),'gate back');
  await shot('11-home',0,.16);
  const [x,,z]=(await summary())[0];assert(Math.hypot(x+2,z-21)<.65);
  await flush();
  assert.deepEqual(trace.filter((r,i)=>!i||r[5]!==trace[i-1][5]).map(r=>r[5]),['outdoor','uphill-campus','outdoor']);
  assert(trace.every(r=>r[7]&&Math.abs(r[8])<.08));
  assert(!errors.length);
  log('PASS roundtrip',trace.length,Math.max(...trace.map(r=>r[12])),Math.max(...trace.map(r=>r[8])));
  if(process.argv.includes('probe')){
    const result=await (await import('./contact.mjs')).contact(page);
    log('PASS probe',result);
  }
}
try{await run()}catch(e){log('FAIL',String(e));if(page&&!page.isClosed()&&!plain)await shot('fail').catch(()=>{});throw e}
finally{await flush().catch(()=>{});await browser.close();server.close()}
