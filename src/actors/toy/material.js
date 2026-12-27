/**
 * 公仔角色共用的一個材質：全部角色都用它，差別只在頂點資料。
 *   color：sRGB 顏色，第四個值是烘焙好的轉角暗部
 *   aKind：材質種類（零件檔的 kinds），決定暗部顏色、光澤、布料紋路
 * 光照沿用場景的太陽與天空光，只把卡通色階換成柔和的漸層，暗部往同色系走，不變灰。
 */
import * as THREE from 'three';
import { OUT } from '../../render/kit.js';
import { BONE_COLS } from './bones.js';

const PARS = `
varying float vKind; varying vec3 vRest; varying vec3 vRestN;
vec3 tSh; float tGloss;
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
  float w = smoothstep( -.7, .92, dot( normal, lightDirection ) );
  return mix( tSh, vec3( 1. ), w ) * .97;
}
float tFade( vec2 q ) { vec2 w = fwidth( q ); return 1. - smoothstep( .22, .6, max( w.x, w.y ) ); }
`;
const SURFACE = `
{
  int kd = int( vKind + .5 );
  float ao = vColor.a; vec3 aoT = vec3( .44, .42, .56 );
  tSh = vec3( .36, .38, .52 ); tGloss = 0.;
  vec2 q = abs( vRestN.x ) > abs( vRestN.z ) ? vRest.zy : vRest.xy;
  if ( kd == 1 ) { tSh = vec3( .66, .46, .43 ); aoT = vec3( .82, .52, .45 ); }
  else if ( kd == 2 || kd == 10 ) { tSh = vec3( .44, .36, .38 ); aoT = vec3( .52, .42, .42 ); tGloss = kd == 2 ? .08 : 0.; }
  else if ( kd == 3 ) { vec2 k = q / vec2( .011, .0085 ); float f = tFade( k ); k.x += .5 * step( .5, fract( k.y * .5 ) ); diffuseColor.rgb *= 1. + f * .10 * ( cos( k.x * 6.2832 ) * .5 + cos( k.y * 6.2832 ) * .5 ); }
  else if ( kd == 4 ) { vec2 k = q / vec2( .0095, 1. ); diffuseColor.rgb *= 1. + tFade( k ) * .16 * cos( k.x * 6.2832 ); }
  else if ( kd == 5 ) { vec2 k = vec2( q.x + q.y, q.x - q.y ) / .0075; diffuseColor.rgb *= 1. + tFade( k ) * .07 * cos( k.x * 6.2832 ); }
  else if ( kd == 6 ) tGloss = .22;
  else if ( kd == 7 ) tGloss = .9;
  else if ( kd == 9 ) tGloss = .7;
  diffuseColor.rgb *= mix( aoT, vec3( 1. ), smoothstep( .0, .92, ao ) );
}
`;
const LIT = `
{
  float ndv = saturate( dot( normal, normalize( vViewPosition ) ) );
  outgoingLight += diffuseColor.rgb * pow( 1. - ndv, 3. ) * .34 * ( normal.y * .5 + .6 );
  #if NUM_DIR_LIGHTS > 0
  if ( tGloss > 0. ) { vec3 h = normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) ); outgoingLight += directionalLights[ 0 ].color * tGloss * ( .5 * pow( saturate( dot( normal, h ) ), 90. ) + .10 * pow( saturate( dot( normal, h ) ), 14. ) ); }
  #endif
  if ( int( vKind + .5 ) == 8 ) outgoingLight = max( outgoingLight, vec3( .92 ) );
}
#include <output_fragment>`;

/* 只接收建築、樹的影子：取樣點往太陽推一公尺多，不會被自己的頭和手擋到（自己的暗部已經烘焙在頂點裡） */
const SHADOW = `#include <shadowmap_vertex>
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) { vDirectionalShadowCoord[ i ].z -= 1.25 * length( vec3( directionalShadowMatrix[ i ][ 0 ][ 2 ], directionalShadowMatrix[ i ][ 1 ][ 2 ], directionalShadowMatrix[ i ][ 2 ][ 2 ] ) ); }
  #pragma unroll_loop_end
#endif`;

/* 站在樹蔭或建築陰影裡：角色保留四成日光，臉才看得清楚（地面和建築的陰影不變） */
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap[ i ]', '.42 + .58 * getShadow( directionalShadowMap[ i ]');

/* 骨頭：每個頂點最多跟兩根，three.js 預設算四根，還會多乘兩次矩陣。改成只算兩根、直接讀共用的骨頭貼圖（bones.js），手機的頂點計算少一半以上。
   顏色、影子、描邊三個材質都要換 */
const SKIN = {
  skinning_pars_vertex: `uniform mat4 bindMatrixInverse; uniform highp sampler2D boneTexture; uniform int boneTextureSize;
vec4 boneRow( float bone, float k ) { float s = float( boneTextureSize ), h = floor( s / 1024. ); return texture2D( boneTexture, vec2( ( bone * 3. + k + .5 ) / ${BONE_COLS}., ( s - h * 1024. + .5 ) / h ) ); }`,
  skinbase_vertex: ['A', 'B', 'C'].map((n, k) => `vec4 bone${n} = boneRow( skinIndex.x, ${k}. ) * skinWeight.x + boneRow( skinIndex.y, ${k}. ) * skinWeight.y;`).join('\n'),
  skinnormal_vertex: 'objectNormal = mat3( bindMatrixInverse ) * vec3( dot( boneA.xyz, objectNormal ), dot( boneB.xyz, objectNormal ), dot( boneC.xyz, objectNormal ) );',
  skinning_vertex: '{ vec4 p = vec4( transformed, 1. ); transformed = ( bindMatrixInverse * vec4( dot( boneA, p ), dot( boneB, p ), dot( boneC, p ), 1. ) ).xyz; }',
};
const twoBones = src => Object.entries(SKIN).reduce((s, [n, code]) => s.replace(`#include <${n}>`, code), src);
let depth = null;
/** 影子用的材質 */
export function toyDepthMaterial() {
  if (depth) return depth;
  depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.name = 'toy-depth';
  depth.onBeforeCompile = s => { s.vertexShader = twoBones(s.vertexShader); }; depth.customProgramCacheKey = () => 'toy-depth-2';
  return depth;
}

let line = null;
/** 幫公仔的網格套上描邊殼：共用同一份幾何和骨架，一個角色多畫一次 */
export function addToyLine(mesh, skeleton) {
  const o = new THREE.SkinnedMesh(mesh.geometry, toyOutlineMaterial()); o.name = 'toy-line'; o.userData.toySkip = true; mesh.add(o); o.updateMatrixWorld(); o.bind(skeleton, new THREE.Matrix4()); return o;
}
/**
 * 描邊：從 render/kit.js 的 OUT 複製（同一個顏色、反面外殼），粗細照 docs/art-style.md 第六節的人物 0.01 到 0.014 公尺。
 * 複製一份是因為 OUT 不會跟著骨頭彎。每個頂點要不要描存在 skinWeight.z（build.js）：
 * 五官、鏡框不描，活動服裝照原本有描邊的才描。
 * 外殼沿著視線往後推 3.5 公分（畫面位置不變），領口、扣子、口袋這些衣服上的小起伏才不會被描得碎碎的，只留外輪廓。
 */
export function toyOutlineMaterial() {
  if (line) return line;
  line = OUT.clone(); line.name = 'toy-line';
  line.onBeforeCompile = s => {
    s.vertexShader = twoBones(s.vertexShader).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize( normal ) * skinWeight.z * .0105;')
      .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4( transformed, 1. );\nmvPosition.xyz *= 1. + .035 / length( mvPosition.xyz );\ngl_Position = projectionMatrix * mvPosition;');
  };
  line.customProgramCacheKey = () => 'toy-line-4';
  return line;
}

let shared = null;
export function toyMaterial() {
  if (shared) return shared;
  const m = shared = new THREE.MeshToonMaterial({ vertexColors: true });
  m.shadowSide = THREE.FrontSide;   // 影子用朝太陽那一面算：three.js 預設用背面，矮的角色（小穿的肚子）離地太近，影子會不見
  m.name = 'toy';
  m.onBeforeCompile = s => {
    s.vertexShader = twoBones(s.vertexShader)
      .replace('#include <common>', '#include <common>\nattribute float aKind; varying float vKind; varying vec3 vRest; varying vec3 vRestN;')
      .replace('#include <shadowmap_vertex>', SHADOW)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = vColor.rgb * ( vColor.rgb * ( vColor.rgb * .305306011 + .682171111 ) + .012522878 ); vKind = aKind; vRest = position; vRestN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <gradientmap_pars_fragment>', PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + SURFACE)
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <output_fragment>', LIT);
  };
  m.customProgramCacheKey = () => 'toy-actor-4';
  return m;
}
