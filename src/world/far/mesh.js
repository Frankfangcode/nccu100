/**
 * 遠看版的網格與材質。一張地圖一個網格、畫一次；全部共用一個著色程式。
 *
 *   - 房子和路沒有存法線，明暗照每一面的方向現場算（頂點少一半），地形和其他東西照舊。
 *   - 不投影、不接影子。照常吃霧，但跟遠山一樣遠處少吃一點，不會比後面的山先消失（environment/mountains.js 的 farToon）。
 *   - 宿舍區有自己的日夜，霧也近很多：遠看版在那裡用自己的霧距，天黑時房子的窗會亮起來。
 */
import * as THREE from 'three';
import { GRAD } from '../../render/kit.js';

const FOG = {
  day: 'vFogDepth = -mvPosition.z * mix(1.0, 0.58, smoothstep(300.0, 560.0, -mvPosition.z));',
  // 宿舍區的霧 90 公尺開始、320 公尺全白：換算成 150 公尺淡一成、500 公尺淡六成，下面的校園才看得到
  dorm: 'vFogDepth = 78.0 + 232.0 * (1.0 - exp(-max(0.0, -mvPosition.z - 70.0) / 470.0));',
};
export const night = { value: 0 };   // 0 白天、1 深夜；只有宿舍區會動

const made = {};
export function farMaterial(kind) {
  if (made[kind]) return made[kind];
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD }); m.extensions = { derivatives: true };   // 舊手機（WebGL1）要先開啟才能照面的方向算明暗
  m.onBeforeCompile = s => {
    s.uniforms.night = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLamp;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        vLamp = vColor.a * step(0.42, fract(sin(dot(floor(position.xyz / 90.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453));
        vColor = vec4(mix(vColor.rgb / 12.92, pow((vColor.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, vColor.rgb)), 1.0);`)
      .replace('#include <normal_vertex>', 'vNormal = transformedNormal;')
      .replace('#include <fog_vertex>', `#ifdef USE_FOG\n${FOG[kind]}\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLamp;\nuniform float night;')
      .replace('#include <normal_fragment_begin>', `float faceDirection = 1.0;
        vec3 normal = dot(vNormal, vNormal) < 1e-9 ? normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))) : normalize(vNormal);
        vec3 geometryNormal = normal;`)
      .replace('#include <output_fragment>', 'outgoingLight += vec3(1.0, 0.76, 0.42) * vLamp * night * 0.85;\n#include <output_fragment>');
  };
  m.customProgramCacheKey = () => 'far-' + kind; return made[kind] = m;
}

/** 借到宿舍區的木柵市街：換成那裡的霧距，天黑時一半的窗亮起來（貼圖上比牆藍的就是窗） */
export function dormFog(base) {
  const m = base.clone(); m.onBeforeCompile = s => {
    s.uniforms.night = night; s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', `#ifdef USE_FOG\n${FOG.dorm}\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;')
      .replace('#include <output_fragment>', 'outgoingLight += vec3(1.0, 0.76, 0.42) * night * 0.7 * step(0.03, sampledDiffuseColor.b - sampledDiffuseColor.r) * step(0.5, fract(sin(dot(floor(vUv * vec2(4.27, 5.33)), vec2(12.9898, 78.233))) * 43758.5453));\n#include <output_fragment>');
  };
  m.customProgramCacheKey = () => 'far-town-dorm'; return m;
}

const EMPTY = new THREE.BufferGeometry(); EMPTY.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); EMPTY.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
/** decode() 的結果 → 幾何。陣列直接拿來用，不複製 */
export function farGeometry({ position, normal, color, index }) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 4)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 4)); g.setAttribute('color', new THREE.BufferAttribute(color, 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere(); return g;
}
export function farMesh(name, kind, place, unit) {
  const m = new THREE.Mesh(EMPTY, farMaterial(kind)); m.name = '遠看版 ' + name; m.position.set(...place.at); m.rotation.y = place.turn; m.scale.setScalar(unit); m.userData.noOcc = true; m.updateMatrix(); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; return m;
}
export const clearMesh = m => { if (m.geometry !== EMPTY) { m.geometry.dispose(); m.geometry = EMPTY; } };
