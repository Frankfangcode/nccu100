/**
 * 公仔角色（src/actors/toy）：每個角色用到的零件都要在零件檔裡，合成出來的網格要完整、面數不超過上限。
 * 改了 looks.js、content 的外觀設定，或重新烘焙零件檔之後，靠這支測試抓出對不上的地方。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), dir = path.join(root, 'src/actors/toy');
const { loadToyParts, loadToyDetail, forgetToyParts, toyLib, toyPart } = await import('../../src/actors/toy/parts.js');
const { toyLook, heroLook, stripLook, HERO_OUTFITS } = await import('../../src/actors/toy/looks.js');
const { buildToyGeometry, emptyToyGeometry } = await import('../../src/actors/toy/build.js');
const { CREATURES } = await import('../../src/actors/toy/creature.js');
const { TOY_CATALOG, heroStyleFrom, validateToyLook } = await import('../../src/actors/toy/wardrobe.js');
const { BONE_COLS, ToySkeleton, nextBoneFrame } = await import('../../src/actors/toy/bones.js');
const file = name => 'data:application/octet-stream;base64,' + fs.readFileSync(path.join(dir, name)).toString('base64');
await loadToyParts(file('toy-far.bin'));
const farOnly = toyPart('head.player', 1) !== null && !toyLib().near;   // 只有遠看版的時候就要能用
await loadToyDetail(file('toy-near.bin'));

/** content 裡所有有外觀設定的人 */
function people() {
  const out = [], walk = (o, id) => { if (Array.isArray(o)) o.forEach(v => walk(v, id)); else if (o && typeof o === 'object') { const me = o.id || id; if (o.look && typeof o.look === 'object') out.push([me, o.look, o.title || o.tag || '']); Object.values(o).forEach(v => walk(v, me)); } };
  const content = path.join(root, 'src/content');
  for (const f of fs.readdirSync(content).filter(f => f.endsWith('.json'))) walk(JSON.parse(fs.readFileSync(path.join(content, f), 'utf8')), f);
  return out;
}
const festival = [...Array.from({ length: 40 }, (_, i) => `bz26-D${String(i + 1).padStart(2, '0')}`), ...Array.from({ length: 13 }, (_, i) => `bz26-C${String(i + 1).padStart(2, '0')}`)];
const missing = look => look.parts.filter(n => !toyLib().parts[n] || !toyLib().near.parts[n]);

/** 面數上限 [近看, 遠看]，不含描邊。主角同一時間只有一個，給多一點 */
const NPC_LIMIT = [14000, 5000], HERO_LIMIT = [23000, 7000];
function checkMesh(look, name, limits = NPC_LIMIT) {
  for (const [lod, limit] of limits.entries()) {
    const g = buildToyGeometry(look, lod), pos = g.getAttribute('position').array, w = g.getAttribute('skinWeight').array, bone = g.getAttribute('skinIndex').array, n = pos.length / 3, tri = g.index.count / 3;
    assert.ok(tri > 300 && tri <= limit, `${name} 精細度 ${lod}：${tri} 個三角形，上限 ${limit}`);
    assert.ok(pos.every(Number.isFinite), `${name}：頂點座標不完整`);
    assert.ok(g.index.array.every(i => i < n), `${name}：索引超出頂點數`);
    assert.ok(bone.every(b => b < toyLib().bones.length), `${name}：骨頭編號超出範圍`);
    for (let i = 0; i < n; i++) if (w[i * 4] + w[i * 4 + 1] !== 255) assert.fail(`${name}：第 ${i} 個頂點的骨頭權重加起來不是 1`);
    g.dispose();
  }
}

test('每個路人用到的零件都在零件檔裡', () => {
  const list = people(); assert.ok(list.length > 25, `只找到 ${list.length} 個人`);
  for (const [id, look, title] of list) if (look.fur === undefined) assert.deepEqual(missing(toyLook(id, look, { title })), [], id);
  for (const id of festival) for (const hat of [false, true]) assert.deepEqual(missing(toyLook(id, {}, { costume: true, hat })), [], id);
});

test('只有老校長有鬍子，其他戴帽子的路人不會拿到他的頭', () => {
  for (const [id, look, title] of people()) if (look.cap) assert.equal(toyLook(id, look, { title }).parts[0] === 'head.oldcap', id === 'old-principal', id);
});

test('路人、主角每套衣服、動物都能合成完整的網格', () => {
  const seen = new Set();
  for (const [id, look, title] of people()) { if (look.fur !== undefined) continue; const l = toyLook(id, look, { title }), key = l.parts.join(); if (!seen.has(key)) { seen.add(key); checkMesh(l, id); } }
  for (const outfit of Object.keys(HERO_OUTFITS)) for (const hat of [false, true]) checkMesh(heroLook({ outfit, hat }), `主角 ${outfit}`, HERO_LIMIT);
  for (const [kind, c] of Object.entries(CREATURES)) checkMesh({ parts: [c.part], palette: c.palette }, kind);
});

test('換衣間每個選項都有對應的零件，壞掉的設定會被擋下來', () => {
  const base = { schemaVersion: 1, actorId: 'player', slots: {} };
  for (const [slot, items] of Object.entries(TOY_CATALOG)) for (const { id } of items) assert.deepEqual(missing(heroLook(heroStyleFrom(validateToyLook({ ...base, slots: { [slot]: id } })))), [], `${slot}/${id}`);
  assert.deepEqual(validateToyLook(base).slots.outfit, 'default');
  for (const bad of [null, {}, { ...base, actorId: 'cop' }, { ...base, slots: { wings: 'default' } }, { ...base, slots: { top: 'javascript' } }]) assert.throws(() => validateToyLook(bad));
});

test('卸下頭髮或帽子之後，換上的零件也都存在', () => {
  for (const [id, look, title] of people()) if (look.fur === undefined) for (const gone of [{ hair: true }, { headwear: true }, { accessory: true }]) assert.deepEqual(missing(stripLook(toyLook(id, look, { title }), gone)), [], id);
});

test('手機一開始只要下載遠看版，檔案不能變胖', () => {
  assert.ok(farOnly, '只載遠看版時應該就能組裝角色');
  const kb = n => fs.statSync(path.join(dir, n)).size / 1024;
  assert.ok(kb('toy-far.bin') < 520, `遠看版 ${kb('toy-far.bin').toFixed(0)} KB`); assert.ok(kb('toy-near.bin') < 1600, `近看版 ${kb('toy-near.bin').toFixed(0)} KB`);
});

test('解開的零件丟掉之後，再組一次結果一樣', () => {
  const look = heroLook(), a = buildToyGeometry(look, 1).getAttribute('position').array; forgetToyParts();
  assert.deepEqual(buildToyGeometry(look, 1).getAttribute('position').array, a);
});

test('老校長的褲管收在馬靴裡，不會穿出來', () => {
  const look = toyLook('old-principal', { pants: '#c9b98f' }), pants = toyLib().slots.indexOf('PANTS');
  for (const lod of [0, 1]) {
    const pos = buildToyGeometry(look, lod).getAttribute('position').array; let v = 0;
    for (const n of look.parts) { const p = toyPart(n, lod); for (let i = 0; i < p.v; i++, v++) if (p.slot[i] === pants && pos[v * 3 + 1] < look.tuck - 0.021) assert.ok(Math.hypot(Math.abs(pos[v * 3]) - 0.085, pos[v * 3 + 2]) < 0.088, `精細度 ${lod} 的褲管超出靴筒`); }
  }
});

test('全部角色共用的骨頭貼圖，跟 three.js 自己算的一樣，每個人各佔一列', () => {
  const people = Array.from({ length: 40 }, (_, k) => {
    const root = new THREE.Group(), bones = [0, 1, 2].map(() => new THREE.Bone()), rest = [[0, 0, 0], [0.1, 0.99, 0], [-0.2, 0.65, 0.05]];
    root.position.set(k * 3, 1, -k); root.scale.setScalar(1.2); root.add(...bones); bones.forEach((b, i) => { b.position.set(i * 0.1, i * 0.4, 0); b.rotation.set(k * 0.1, i, 0.3); if (i === 2) b.scale.set(1, 0.1, 1); }); root.updateMatrixWorld(true);
    return { bones, s: new ToySkeleton(bones, rest.map(r => new THREE.Matrix4().makeTranslation(-r[0], -r[1], -r[2]))) };
  });
  nextBoneFrame(); for (const p of people) p.s.update();
  const copy = people[3].s.clone(); copy.update();
  assert.equal(new Set([...people.map(p => p.s.row), copy.row]).size, 41, '每個人要有自己的一列');
  const { data, width, height } = people[0].s.boneTexture.image; assert.equal(width, BONE_COLS); assert.ok(height >= 41);
  for (const { s, bones } of people) {
    assert.equal(s.boneTextureSize, s.row + height * 1024);
    bones.forEach((b, i) => { const e = new THREE.Matrix4().multiplyMatrices(b.matrixWorld, s.boneInverses[i]).elements, o = (s.row * BONE_COLS + i * 3) * 4; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) assert.ok(Math.abs(data[o + r * 4 + c] - e[c * 4 + r]) < 1e-4, `第 ${i} 根骨頭`); });
  }
  people[0].s.dispose(); const next = people[1].s.clone(); next.update(); assert.equal(next.row, 0, '空出來的那一列要給下一個人用');
});

test('還沒組好的人先放空模型，顏色的格式跟組好之後一樣，暖機才會編譯到對的材質', () => {
  const color = g => { const a = g.getAttribute('color'); return [a.itemSize, a.normalized]; };
  assert.deepEqual(color(emptyToyGeometry()), color(buildToyGeometry(heroLook(), 1)));
  for (const f of ['actor.js', 'creature.js']) assert.ok(!/SkinnedMesh\(new THREE\.BufferGeometry/.test(fs.readFileSync(path.join(dir, f), 'utf8')), `${f} 的空模型要用 emptyToyGeometry()`);
});
