/**
 * 重拍校園地圖：四張空拍圖、小地圖用的縮小版，以及圖上每個地點的位置。
 *
 *   node scripts/map-shots.mjs                       全部重拍（約三分鐘，不用先打包、不用先開伺服器）
 *   node scripts/map-shots.mjs --only uphill-campus  只拍一張（可以寫好幾個，用逗號隔開）
 *   node scripts/map-shots.mjs --check               不拍照，只檢查每個門口現在走不走得到
 *   加 --raw <資料夾> 會另外留下沒調色的大圖
 *
 * 建築、道路或地形改了就重跑一次，把 public/maps/ 和 src/ui/map/*.json 一起 commit。
 *
 * 產生的檔案
 *   public/maps/<地圖>.webp、<地圖>-mini.webp   打開地圖、需要小地圖時才下載
 *   src/ui/map/shots.json    每張圖的大小、公尺怎麼換算成像素（遊戲只讀這裡，不要手改）
 *   src/ui/map/places.json   地名、點得到的範圍、門口。來源是 scripts/map-places.mjs
 *
 * 做法：把遊戲開起來、停住畫面，用正交鏡頭從斜上方拍，縮小一半去鋸齒，再調色。
 * 會走動的東西（人物、奶蛙、警車）和校園故事的水晶都不入鏡：前者會過期，後者會洩漏位置。
 * 門口用遊戲自己的帶路格子（systems/culture/nav）從校門走過去確認，走不到就挪到旁邊走得到的地方；三公尺內都沒有就報錯。
 */
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LABELS, PLACES } from './map-places.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = name => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; };
const check = process.argv.includes('--check'), only = arg('--only')?.split(','), raw = arg('--raw');
const PICS = path.join(root, 'public/maps'), DATA = path.join(root, 'src/ui/map');

/**
 * room 是哪一個場景（山下是 null）；area 是要拍的範圍，不寫就用場景自己的 bounds；wide 是圖寬幾像素；mini 是小地圖一公尺幾像素
 * tilt 俯角，愈大愈像正上方；lift 上下多留幾公尺（屋頂才不會被切掉）；north 是 1 表示遊戲的 +z 朝北，-1 相反（宿舍區），鏡頭從南邊拍、北方才會在上
 * unsure 是實際方位還沒確認，畫面上不寫北方；light、color 調亮度和鮮豔度；kb 是檔案上限
 */
const MAPS = {
  campus: { name: '山下校園', room: null, area: { x0: -275, x1: 235, z0: -232, z1: 60 }, wide: 2800, mini: 2.2, tilt: 62, lift: 12, north: 1, kb: 600, start: [0, 5] },
  'uphill-teaching': { name: '教學區', room: 'uphill-teaching', wide: 1800, mini: 1.6, tilt: 50, lift: 20, north: 1, kb: 250, start: [-100.6, 128.2] },
  'uphill-campus': { name: '宿舍區', room: 'uphill-campus', wide: 1800, mini: 1.8, tilt: 50, lift: 20, north: -1, kb: 250, light: 0.8, color: 0.86, start: [2, 8.2] },
  'dah-hsian': { name: '達賢圖書館', room: 'dah-hsian', wide: 1100, mini: 2.2, tilt: 50, lift: 10, north: 1, unsure: true, kb: 250, start: [25.5, 90.8] },
};

const server = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { include: ['three'] } });
await server.listen(); const port = server.httpServer.address().port;
const chrome = process.env.CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 320 } }); page.setDefaultTimeout(300000);
  page.on('pageerror', e => console.warn('頁面錯誤', String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${port}/?debug&culture=0`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && !document.body.classList.contains('loading'));
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });   // 停在這一刻，機器全部拿來拍照
  await page.waitForTimeout(1500);
  await page.evaluate(studio);

  const shots = read('shots.json'), places = read('places.json');
  for (const [id, map] of Object.entries(MAPS)) {
    if (only && !only.includes(id)) continue;
    const t = Date.now(); await page.evaluate(map => window.__studio.enter(map), map); await page.waitForTimeout(1500);   // 場景裡有些東西是進去之後才接著載入
    const found = await page.evaluate(([map, list, labels]) => window.__studio.survey(map, list, labels), [map, PLACES[id], LABELS[id] || []]);
    problems.push(...found.problems.map(p => `${map.name}：${p}`));
    if (check) { console.log(`${map.name}：${found.places.length} 個地點，最遠沿路 ${Math.max(...found.places.map(p => p.walk || 0))} 公尺`); continue; }
    const pic = await page.evaluate(([map, raw]) => window.__studio.shoot(map, raw), [map, !!raw]);
    const save = (file, url) => { const data = Buffer.from(url.split(',')[1], 'base64'); fs.mkdirSync(PICS, { recursive: true }); fs.writeFileSync(path.join(PICS, file), data); return `${file}?v=${createHash('sha256').update(data).digest('hex').slice(0, 8)}`; };
    if (raw) { fs.mkdirSync(raw, { recursive: true }); fs.writeFileSync(path.join(raw, `${id}.png`), Buffer.from(pic.raw.split(',')[1], 'base64')); }
    const { big, mini } = pic;
    shots[id] = { name: map.name, room: map.room, ...(map.unsure && { unsure: true }), file: save(`${id}.webp`, big.url), edge: big.edge, W: big.W, H: big.H, x: big.x, z: big.z, y: big.y, mini: { file: save(`${id}-mini.webp`, mini.url), W: mini.W, H: mini.H, x: mini.x, z: mini.z } };
    places[id] = { places: found.places, labels: found.labels };
    console.log(`${map.name}：${big.W}×${big.H} ${big.kb} KB（品質 ${big.q}）、小地圖 ${mini.W}×${mini.H} ${mini.kb} KB、${found.places.length} 個地點，${((Date.now() - t) / 1000).toFixed(0)} 秒`);
    if (big.kb > map.kb) problems.push(`${map.name}：${big.kb} KB，超過 ${map.kb} KB`);
  }
  if (!check) {
    const order = o => Object.fromEntries(Object.keys(MAPS).filter(k => o[k]).map(k => [k, o[k]])), write = (file, o) => fs.writeFileSync(path.join(DATA, file), `${JSON.stringify(order(o)).replace(/\},\{/g, '},\n{').replace(/\},"/g, '},\n"')}\n`);
    write('shots.json', shots); write('places.json', places);
  }
} finally { await browser.close(); await server.close(); }
if (problems.length) { console.error(`\n有 ${problems.length} 個問題：\n- ${problems.join('\n- ')}`); process.exitCode = 1; }

function read(file) { try { return JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8')); } catch { return {}; } }

/* ---------- 以下在遊戲頁面裡跑 ---------- */
async function studio() {
  const three = (await (await fetch('/src/core/engine.js')).text()).match(/from\s*"([^"]*three[^"]*)"/)[1];   // 跟遊戲用同一份 three，不要另外載一份
  const T = await import(three), { scene, renderer } = await import('/src/core/engine.js'), { rooms, switchTo } = await import('/src/core/rooms.js');
  const { player, shadowBlob } = await import('/src/actors/player.js'), { NPCS } = await import('/src/actors/npc.js'), { crystals } = await import('/src/systems/stories.js'), { pang } = await import('/src/actors/pangolin.js'), { police } = await import('/src/actors/police-car.js');
  const { world, heightAt } = await import('/src/world/registry.js'), { colliders } = await import('/src/core/collision.js'), { canStand, spots } = await import('/src/core/gameplay.js'), { gridOf } = await import('/src/systems/culture/nav/index.js');
  const { show: showFar } = await import('/src/world/far/index.js'), { mapOf } = await import('/src/world/far/placement.js');
  const { createFlow, FAR } = await import('/src/systems/culture/nav/flow.js'), { state } = await import('/src/core/state.js');
  const movers = () => [player, shadowBlob, pang, police, ...NPCS.map(n => n.g), ...crystals.map(c => c.g), ...scene.children.filter(o => /naiwa|奶蛙/.test(o.name))];
  const ground = map => (map.room ? (x, z) => rooms[map.room].def.heightAt(x, z) : heightAt), areaOf = map => map.area || rooms[map.room].def.bounds;
  const round = (v, n = 1) => +v.toFixed(n);

  /** 換到要拍的場景，天色固定在白天 */
  async function enter(map) {
    if (map.room === 'uphill-campus') (await import('/src/world/buildings/uphill-campus/map.js')).skyClock.setMode('day', 0);
    if (map.room === 'dah-hsian') (await import('/src/world/buildings/dah-hsian/visual-clock.js')).dahClock.setMode('afternoon', 0);
    rooms[state.room]?.def.onExit?.(); switchTo(map.room); state.room = map.room; rooms[map.room]?.def.onEnter?.();
    const viewer = mapOf(map.room); if (viewer) await showFar(viewer);   // 圖的邊緣拍到的是隔壁那張地圖真正的樣子，不是假背景
    await document.fonts.ready;
  }
  /** 鏡頭：正交、從南邊的斜上方看。same 是公尺換成像素的算法，跟鏡頭用同一組數字算出來 */
  function rig(map) {
    const { x0, x1, z0, z1 } = areaOf(map), a = map.tilt * Math.PI / 180, S = Math.sin(a), C = Math.cos(a), hw = (x1 - x0) / 2, hh = ((z1 - z0) * S + map.lift * 2 * C) / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, N = map.north;
    const camera = new T.OrthographicCamera(-hw, hw, hh, -hh, 1, 2400); camera.position.set(cx, S * 800, cz - N * C * 800); camera.lookAt(cx, 0, cz); camera.translateY(map.lift * C); camera.updateMatrixWorld(true);
    const W = map.wide, H = Math.round(W * hh / hw), k = W / hw / 2;
    return { camera, cx, cz, hw, hh, W, H, x: [round(-N * k, 5), round(W / 2 + N * k * cx, 3)], z: [round(-N * S * k, 5), round(H / 2 + N * S * k * cz + map.lift * C * k, 3)], y: round(-C * k, 5), S };
  }
  const sceneOf = map => (map.room ? rooms[map.room].scene : scene);
  /** 藏起會動的、會洩漏的、只有近看才對的東西；回傳還原的函式 */
  function tidy(sc) {
    const undo = [], hide = o => { if (o?.visible) { o.visible = false; undo.push(() => { o.visible = true; }); } };
    movers().forEach(hide); sc.children.forEach(o => { if (Array.isArray(o.userData.far) && o.userData.far.includes('dorm')) hide(o); });   // 宿舍區的遠看版只有朝向另外兩張地圖的那幾面，從正上方看會缺牆
    sc.children.forEach(o => { if (o.isMesh && o.geometry?.type === 'SphereGeometry') hide(o); }); sc.traverse(o => { if (o.isSprite || o.isPoints) hide(o); });
    const { fog, background } = sc; sc.fog = null; sc.background = null; undo.push(() => { sc.fog = fog; sc.background = background; });
    return () => undo.forEach(f => f());
  }

  function shoot(map, wantRaw) {
    const sc = sceneOf(map), r = rig(map), back = tidy(sc), undo = [], R = Math.max(r.hw, r.hh) * 1.3;
    sc.traverse(o => {
      if (o.isHemisphereLight) { const v = o.intensity; o.intensity = v * 1.12; undo.push(() => { o.intensity = v; }); }
      if (o.isDirectionalLight) {   // 影子範圍撐開到整張圖
        const v = o.intensity, c = o.shadow.camera; o.intensity = v * 0.7; undo.push(() => { o.intensity = v; });
        c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 2000; c.updateProjectionMatrix();
        o.target.position.set(r.cx, 0, r.cz); o.target.updateMatrixWorld(); o.position.set(r.cx + map.north * 330, 600, r.cz + map.north * 60); o.updateMatrixWorld(); o.shadow.mapSize.set(8192, 8192); o.shadow.map?.dispose(); o.shadow.map = null;
      }
    });
    renderer.shadowMap.needsUpdate = true; renderer.setPixelRatio(1); renderer.setSize(r.W * 2, r.H * 2, false); renderer.setRenderTarget(null); renderer.setClearColor('#8fc46a', 1); renderer.render(sc, r.camera);
    const half = draw(renderer.domElement, r.W, r.H), rawUrl = wantRaw ? half.toDataURL('image/png') : ''; undo.forEach(f => f()); back(); renderer.setSize(480, 320, false);
    grade(half, map.light ?? 1, map.color ?? 1.12);
    // 小地圖：上下拉回正上方看的比例，走一公尺在哪個方向都一樣長
    const k = map.mini * r.hw * 2 / r.W, w = Math.round(r.W * k), h = Math.round(r.H * k / r.S), kx = w / r.W, kz = h / r.H;
    return { raw: rawUrl, big: { ...encode(half, map.kb), edge: edge(half), W: r.W, H: r.H, x: r.x, z: r.z, y: r.y }, mini: { ...encode(draw(half, w, h), 90, 0.78), W: w, H: h, x: r.x.map(v => round(v * kx, 5)), z: r.z.map(v => round(v * kz, 5)) } };
  }
  function draw(from, W, H) { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, W, H); return c; }
  /** 最下面一排的平均顏色：拉到最南邊時，圖外面塗這個顏色，才不會有一條明顯的邊 */
  function edge(c) { const d = c.getContext('2d').getImageData(0, c.height - 4, c.width, 1).data, sum = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k]; return `#${sum.map(v => Math.round(v / c.width).toString(16).padStart(2, '0')).join('')}`; }
  /** 品質從高往低試，第一個不超過上限的就用 */
  function encode(c, limit, top = 0.86) { for (let q = top; ; q -= 0.03) { const url = c.toDataURL('image/webp', q), kb = Math.round((url.length - 23) * 0.75 / 1024); if (kb <= limit || q < 0.4) return { url, kb, q: round(q, 2) }; } }
  /** 調色：壓一點高光、暗處偏冷亮處偏暖、鮮豔一點，跟遊戲裡經過後製的畫面接近 */
  function grade(c, light, color) {
    const g = c.getContext('2d'), pic = g.getImageData(0, 0, c.width, c.height), d = pic.data, lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; lin[i] = (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * light; }
    const COLD = [0.94, 0.98, 1.05], WARM = [1.03, 1, 0.95], LIFT = [0.03, 0.0291, 0.027];
    for (let i = 0; i < d.length; i += 4) {
      const L = lin[d[i]] * 0.2126 + lin[d[i + 1]] * 0.7152 + lin[d[i + 2]] * 0.0722, u = Math.min(1, Math.max(0, (L - 0.03) / 0.52)), t = u * u * (3 - 2 * u);
      for (let k = 0; k < 3; k++) {
        let v = (L + (lin[d[i + k]] - L) * color) * (COLD[k] * (1 - t) + WARM[k] * t); v = Math.min(1, Math.max(0, v / (1 + v * 0.16) * 1.05));
        d[i + k] = ((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 0.97 + LIFT[k]) * 255;
      }
    }
    g.putImageData(pic, 0, 0);
  }

  /** 從正上方量每半公尺的高度（最上面那一層，也就是屋頂） */
  function roofs(map) {
    const sc = sceneOf(map), { x0, x1, z0, z1 } = areaOf(map), w = Math.ceil((x1 - x0) * 2), h = Math.ceil((z1 - z0) * 2), back = tidy(sc), target = new T.WebGLRenderTarget(w, h), old = sc.overrideMaterial;
    const cam = new T.OrthographicCamera(x0, x1, -z0, -z1, 1, 400); cam.position.set(0, 200, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
    sc.overrideMaterial = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float y;void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\nvec4 w=modelMatrix*p;y=w.y;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying float y;void main(){float v=clamp((y+40.)/200.,0.,1.)*255.;gl_FragColor=vec4(floor(v)/255.,fract(v),0.,1.);}' });
    renderer.shadowMap.enabled = false; renderer.setRenderTarget(target); renderer.setClearColor('#000000', 0); renderer.clear(); renderer.render(sc, cam);
    const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(target, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.shadowMap.enabled = true; sc.overrideMaterial = old; back(); target.dispose();
    return (x, z) => { const i = Math.floor((x - x0) * 2), j = Math.floor((z1 - z) * 2), k = (j * w + i) * 4; return i < 0 || j < 0 || i >= w || j >= h || !px[k + 3] ? null : (px[k] + px[k + 1] / 255) / 255 * 200 - 40; };
  }

  /** 每個地點：圖上的範圍（像素）、門口（公尺）、門口的地面高度，以及從校門走過去幾公尺 */
  async function survey(map, list, labels) {
    const r = rig(map), y = ground(map), top = roofs(map), problems = [], X = x => r.x[1] + r.x[0] * x, Y = (z, h = 0) => r.z[1] + r.z[0] * z + r.y * h, dah = /^dah-/.test(map.room || '');
    let grid = null, flow = null;
    if (!dah) { grid = gridOf(map.room, map.room ? rooms[map.room].colliders : colliders); while (!grid.paint(500)); const from = grid.nearest(...map.start, 3); if (from < 0) return { problems: ['起點站不上去'], places: [], labels: [] }; flow = createFlow(grid); flow.start(from, from); while (!flow.run(1e6, 0)); }
    const walk = c => flow.dist[c] / 5 * 0.5;
    /** 三公尺內走得到的格子裡，離指定位置最近的 */
    const near = ([x, z], reach = 3) => { let best = null, bd = reach; for (let dz = -reach; dz <= reach; dz += 0.5) for (let dx = -reach; dx <= reach; dx += 0.5) { const c = grid.at(x + dx, z + dz); if (c < 0 || flow.dist[c] >= FAR) continue; const d = Math.hypot(grid.xOf(c) - x, grid.zOf(c) - z) + (grid.cells[c] & 1) * 0.3; if (d < bd) { bd = d; best = c; } } return best; };
    /** 沒指定門口：繞著範圍找，近的、靠正中間的優先 */
    const auto = ([x, z, w, d]) => { let best = null, bs = Infinity; for (let b = z - d / 2 - 4; b <= z + d / 2 + 4; b += 0.5) for (let a = x - w / 2 - 4; a <= x + w / 2 + 4; a += 0.5) { const c = grid.at(a, b); if (c < 0 || flow.dist[c] >= FAR || grid.cells[c] & 1) continue; const s = walk(c) / 4 + Math.min(Math.abs(a - x) / w, Math.abs(b - z) / d) * 40; if (s < bs) { bs = s; best = c; } } return best; };
    const layout = map.room === 'uphill-teaching' ? await import('/src/world/buildings/uphill-teaching/layout.js') : map.room === 'uphill-campus' ? await import('/src/world/buildings/uphill-campus/layout.js') : null, seen = new Set();
    const places = list.map(p => {
      if (seen.has(p.id)) problems.push(`${p.id} 重複`); seen.add(p.id);
      const poly = p.poly || p.foot?.flatMap(k => layout.FOOT[k].map(layout.W)) || p.osm?.flatMap(id => layout.footprintOf(layout.LAYOUT.buildings.find(b => b.osm === id)));
      const shape = p.shape && world.mapShapes.find(s => s.label === (p.shape === true ? p.n : p.shape)); if (p.shape && !shape) { problems.push(`${p.n} 沒有登記地圖圖示`); return null; }
      const xs = poly?.map(q => q[0]), zs = poly?.map(q => q[1]), at = p.at || (poly ? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)] : [shape.x, shape.z, shape.w, shape.d]), [x, z, w, d] = at;
      // 門口：指定的、建築登記的入口、或自己找
      const entry = !p.d && Object.values(world.interiors).find(i => (i.id === p.id || i.id === p.id.replace('school', '1f') || i.id === `${p.id}-1f`) && (i.entrance?.room || null) === map.room)?.entrance, want = p.d || (entry ? [entry.x, entry.z] : null);
      let door = want, far = 0;
      if (grid) { const c = want ? near(want) : auto(at); if (c === null) { problems.push(`${p.n} 的門口走不到：${want || '附近都沒有'}`); return null; } door = [grid.xOf(c), grid.zOf(c)]; far = Math.round(walk(c)); if (want && Math.hypot(door[0] - want[0], door[1] - want[1]) < 0.36) door = want; }
      else if (!want || !canStand({ x: want[0], z: want[1] }, map.room)) { problems.push(`${p.n} 的門口站不上去：${want}`); return null; }
      // 圖上的範圍：前緣貼地、後緣到屋頂。取範圍裡第七成高的那一點，不被水塔或樹拉高
      const hs = []; for (let a = -0.4; a <= 0.41; a += 0.1) for (let b = -0.4; b <= 0.41; b += 0.1) { const q = [x + a * w, z + b * d], v = top(...q); if (v !== null && (!poly || inside(poly, q))) hs.push(v); } hs.sort((a, b) => a - b);
      const ends = [z - d / 2, z + d / 2].sort((a, b) => Y(a) - Y(b)), base = Math.min(y(x, ends[1]) || 0, y(...door) ?? 0), roof = p.flat ? base : Math.max(base, hs[Math.floor(hs.length * 0.7)] ?? base), sides = [X(x - w / 2), X(x + w / 2)].sort((a, b) => a - b), py = v => Math.round(v);
      const box = [py(sides[0]), py(Y(ends[0], roof)), py(sides[1]), py(Y(ends[1], base))], h = y(...door) ?? 0;
      if (box[0] < -40 || box[2] > r.W + 40 || box[3] > r.H + 40) problems.push(`${p.n} 不在圖裡 ${box}`);
      return { id: p.id, n: p.n, r: p.r, ...(p.aka && { aka: p.aka }), box, d: door.map(v => round(v)), y: round(h), ...(grid ? { walk: far } : {}) };
    }).filter(Boolean);
    return { problems, places, labels: labels.map(l => ({ n: l.n, kind: l.kind, deg: l.deg || 0, at: [Math.round(X(l.x)), Math.round(Y(l.z, y(l.x, l.z) || 0))] })) };
  }
  function inside(poly, [x, z]) { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) on = !on; } return on; }
  window.__studio = { enter, survey, shoot };
}
