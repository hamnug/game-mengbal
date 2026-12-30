import * as THREE from 'three';

/** Uniform ayunan kain dan rambut, satu set per karakter. */
export interface ClothUniforms { uSway: { value: THREE.Vector4 }; uClock: { value: number } }
export const clothUniforms = (): ClothUniforms => ({ uSway: { value: new THREE.Vector4(0, 0, 0, 0) }, uClock: { value: 0 } });

/** Peta normal lipatan kain, dibuat sekali dan dipakai semua pemain. */
let folds: THREE.DataTexture | null = null;
export function foldNormal() {
  if (folds) return folds;
  const N = 256, h = new Float32Array(N * N), out = new Uint8Array(N * N * 4), T = Math.PI * 2;
  const ridge = (x: number) => { const s = Math.sin(x); return Math.pow(Math.max(0, s), 1.6) - Math.pow(Math.max(0, -s), 3) * 0.4; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N;
    const warp = Math.sin(u * T * 2 + 1.3) * 0.06 + Math.sin(u * T * 5 + v * 9) * 0.02;
    const waist = Math.exp(-(((v - 0.24) / 0.17) ** 2)), pit = Math.exp(-(((v - 0.72) / 0.16) ** 2)) * (0.5 - 0.5 * Math.cos(u * T * 2));
    h[j * N + i] = ridge((v + warp) * T * 7 + Math.sin(u * T * 3) * 1.4) * waist * 0.9
      + ridge((v * 1.4 + Math.abs(((u * 2) % 1) - 0.5) * 1.5) * T * 5) * pit * 0.8
      + ridge(u * T * 6 + Math.sin(v * T * 1.5 + u * T) * 1.2) * (1 - v) ** 2 * 0.7
      + Math.sin(u * T * 4 + v * 11) * Math.sin(v * T * 2 + u * T) * 0.18
      + (((i >> 1) + (j >> 1)) % 2 ? 0.035 : 0); // tenunan
  }
  const at = (i: number, j: number) => h[Math.min(N - 1, Math.max(0, j)) * N + ((i + N) % N)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const dx = (at(i - 1, j) - at(i + 1, j)) * 2.4, dy = (at(i, j - 1) - at(i, j + 1)) * 2.4, l = 1 / Math.hypot(dx, dy, 1), o = (j * N + i) * 4;
    out[o] = (dx * l * 0.5 + 0.5) * 255; out[o + 1] = (dy * l * 0.5 + 0.5) * 255; out[o + 2] = (l * 0.5 + 0.5) * 255; out[o + 3] = 255;
  }
  folds = new THREE.DataTexture(out, N, N); folds.wrapS = folds.wrapT = THREE.RepeatWrapping;
  folds.magFilter = THREE.LinearFilter; folds.minFilter = THREE.LinearMipmapLinearFilter; folds.generateMipmaps = true; folds.anisotropy = 4; folds.needsUpdate = true;
  return folds;
}

export interface CharacterMaterialOptions { map?: THREE.Texture; vertexColors?: boolean; fabric?: boolean; double?: boolean; skin?: boolean; /** Lambert, untuk grafis Low */ cheap?: boolean; u: ClothUniforms }

/**
 * Bahan PBR karakter. Kekasaran, lipatan, dan ayunan dibaca per titik dari `aSurf`, jadi kulit,
 * kain, dan sepatu cukup satu draw call. Cahaya tepi tipis menjaga siluet terbaca dari kamera laga.
 */
export function characterMaterial(o: CharacterMaterialOptions) {
  const base = { map: o.map ?? null, vertexColors: !!o.vertexColors, side: o.double ? THREE.DoubleSide : THREE.FrontSide } as const;
  const m = o.cheap ? new THREE.MeshLambertMaterial(base) : new THREE.MeshStandardMaterial({
    ...base, roughness: o.skin ? 0.62 : 0.85, metalness: 0,
    normalMap: o.fabric ? foldNormal() : null, normalScale: new THREE.Vector2(0.75, 0.75),
  });
  const surf = !o.skin;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, o.u);
    if (surf) {
      s.vertexShader = 'attribute vec3 aSurf; varying vec2 vSurf; uniform vec4 uSway; uniform float uClock;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vSurf = aSurf.xy;
        transformed += uSway.xyz * aSurf.z;
        transformed.xz += vec2(sin(uClock * 13.0 + position.y * 26.0 + position.z * 18.0), cos(uClock * 11.0 + position.y * 22.0 + position.x * 24.0)) * uSway.w * aSurf.z;`);
      s.fragmentShader = 'varying vec2 vSurf;\n' + s.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * vSurf.y;'));
    }
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
      outgoingLight += rimF * (diffuseColor.rgb * 0.5 + vec3(0.05, 0.055, 0.07))${o.skin ? ' * vec3(1.15, 0.85, 0.72)' : ''};
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `mengbal-${o.skin ? 'skin' : 'surf'}`;
  return m;
}
