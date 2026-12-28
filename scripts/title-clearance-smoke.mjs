// 用開發伺服器完整載入校園模型，只在測試時建構屋頂索引。
import { createServer } from 'vite';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const server = await createServer({ logLevel:'error', server:{port:0,host:'127.0.0.1',hmr:false} });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const page = await browser.newPage({ viewport: { width: 1024, height: 700 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(120000);
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  await page.route(url => url.origin !== origin && url.protocol.startsWith('http'), r=>r.abort());
  page.on('pageerror', e=>console.error(e.message));
  await page.goto(origin+'/?savePreview=1&debug',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#saveLogin');
  const result = await page.evaluate(async () => {
    const { RoofScan } = await import('/src/core/roof-scan.js');
    const { RoofIndex } = await import('/src/core/roof-index.js');
    const index = new RoofIndex({x0:-85,x1:85,z0:-125,z1:45});
    const scan = new RoofScan(__game.scene,index,{low:9});
    while (!scan.idle) scan.work(1000,0,-38);
    const { orbitSeconds, setTitleCamera } = await import('/src/core/title-orbit.js');
    const pos = __game.camera.position.clone(), target = pos.clone(), direction = pos.clone();
    const camera = { position: pos, lookAt: (x, y, z) => target.set(x, y, z) };
    const samples = 3600;
    let clearance = Infinity, hits = 0, lowest = Infinity, highest = 0;
    const blocked = new Set();
    for (let i = 0; i < samples; i++) {
      const time = i * orbitSeconds / samples;
      setTitleCamera(camera, time);
      lowest = Math.min(lowest, pos.y);
      highest = Math.max(highest, pos.y);
      // 檢查鏡頭四周的牆、屋頂與近裁切面，並另外看畫面中心會不會撞上高樓。
      const { x, y, z } = pos;
      for (let dx = -3; dx <= 3; dx += 0.5) {
        for (let dz = -3; dz <= 3; dz += 0.5) {
          clearance = Math.min(clearance, y - index.floor(x+dx, z+dz, Infinity));
        }
      }
      if (index.touch(x, z, 2, y-2, y+2, -Infinity)) hits++;
      const distance = direction.subVectors(target, pos).length();
      direction.normalize();
      const hit = index.ray(x, y, z, direction.x, direction.y, direction.z, distance);
      if (hit < distance - 0.1) blocked.add(Math.floor(time));
    }
    return { samples, triangles: index.count, clearance, lowest, highest, hits, blocked: [...blocked] };
  });
  console.log(result);
  assert.ok(result.triangles > 5000, '未載入完整的校園建築');
  assert.ok(result.clearance > 5, '環視路線離屋頂過近');
  assert.equal(result.hits, 0, '鏡頭周圍兩公尺內有建築');
  assert.deepEqual(result.blocked, [], '環視中心視線被建築阻擋');
  if (process.argv.includes('--shots')) {
    // 停在原先會穿過大樓的角度，方便檢查實際畫面。
    for (const time of [25, 58, 76]) {
      await page.evaluate(async seconds => {
        const { setTitleCamera } = await import('/src/core/title-orbit.js');
        const { POST } = await import('/src/render/post.js');
        const { sky } = await import('/src/world/environment/sky.js');
        const { camera, scene, renderer, state } = __game;
        setTitleCamera(camera, seconds);
        sky.position.copy(camera.position);
        if (POST) POST.render(scene, camera, state.time, false);
        else renderer.render(scene, camera);
      }, time);
      await page.screenshot({path: `test-results/cloud-save/roof-${time}.png`, animations:'disabled'});
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
