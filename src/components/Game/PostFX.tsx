import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const quad = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: quad, fragmentShader: `varying vec2 v;\n${fragmentShader}`, depthTest: false, depthWrite: false, toneMapped: false });

/** Efek grafis Tinggi: AO setengah resolusi, bloom tipis dari sumber terang, dan color grading. */
export function PostFX() {
  const gl = useThree((s) => s.gl);
  const fx = useMemo(() => {
    const depth = new THREE.DepthTexture(1, 1), hdr = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    const main = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2, depthTexture: depth });
    const ao = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), a = new THREE.WebGLRenderTarget(1, 1, hdr), b = new THREE.WebGLRenderTarget(1, 1, hdr);
    const px = { value: new THREE.Vector2() }, inv = { value: new THREE.Matrix4() }, proj = { value: new THREE.Matrix4() }, dir = { value: new THREE.Vector2() }, src = { value: null as THREE.Texture | null };
    const occl = pass({ tDepth: { value: depth }, uInv: inv, uProj: proj, px }, `
      uniform sampler2D tDepth; uniform mat4 uInv, uProj; uniform vec2 px;
      vec3 at(vec2 p) { vec4 q = uInv * vec4(vec3(p, texture2D(tDepth, p).x) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
      void main() {
        vec3 p = at(v);
        if (-p.z > 45.0) { gl_FragColor = vec4(1.0); return; }
        vec3 dx = at(v + vec2(px.x, 0.0)) - p, ex = p - at(v - vec2(px.x, 0.0)), dy = at(v + vec2(0.0, px.y)) - p, ey = p - at(v - vec2(0.0, px.y));
        vec3 n = normalize(cross(abs(dx.z) < abs(ex.z) ? dx : ex, abs(dy.z) < abs(ey.z) ? dy : ey));
        float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, sum = 0.0;
        vec2 r = 0.42 * vec2(uProj[0][0], uProj[1][1]) * 0.5 / -p.z;
        for (int i = 0; i < 8; i++) {
          float k = (float(i) + 0.5) / 8.0, t = spin + float(i) * 2.39996;
          vec3 d = at(v + vec2(cos(t), sin(t)) * r * k) - p; float l = length(d);
          sum += max(0.0, dot(n, d) / (l + 1e-4) - 0.12) * smoothstep(0.6, 0.1, l);
        }
        gl_FragColor = vec4(vec3(1.0 - min(1.0, sum / 8.0 * 2.0) * smoothstep(45.0, 25.0, -p.z)), 1.0);
      }`);
    const bright = pass({ t: src, px }, `
      uniform sampler2D t; uniform vec2 px;
      void main() {
        vec3 c = vec3(0.0);
        for (int i = 0; i < 4; i++) c += min(texture2D(t, v + px * (vec2(float(i % 2), float(i / 2)) * 2.0 - 1.0)).rgb, vec3(4.0));
        c *= 0.25; float l = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(0.85, 1.7, l), 1.0);
      }`);
    const blur = pass({ t: src, dir }, `
      uniform sampler2D t; uniform vec2 dir;
      void main() {
        vec3 c = texture2D(t, v).rgb * 0.227;
        c += (texture2D(t, v + dir * 1.385).rgb + texture2D(t, v - dir * 1.385).rgb) * 0.316;
        c += (texture2D(t, v + dir * 3.231).rgb + texture2D(t, v - dir * 3.231).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.0);
      }`);
    const out = pass({ t: { value: main.texture }, tAO: { value: ao.texture }, tB: { value: a.texture }, px }, `
      uniform sampler2D t, tAO, tB; uniform vec2 px;
      void main() {
        vec3 c = texture2D(t, v).rgb;
        float o = 0.25 * (texture2D(tAO, v + px * vec2(1.5, 0.5)).r + texture2D(tAO, v + px * vec2(-0.5, 1.5)).r + texture2D(tAO, v + px * vec2(-1.5, -0.5)).r + texture2D(tAO, v + px * vec2(0.5, -1.5)).r);
        c = c * mix(vec3(0.34, 0.3, 0.4), vec3(1.0), o) + texture2D(tB, v).rgb * 0.3;
        // grading kota: bayangan ke ungu kebiruan, terang ke jingga, warna sedikit lebih pekat
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(vec3(0.0), mix(vec3(l), c, 1.1)) * mix(vec3(0.95, 0.97, 1.06), vec3(1.03, 1.0, 0.95), smoothstep(0.02, 0.7, l));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`);
    out.toneMapped = true;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), out), sc = new THREE.Scene(); mesh.frustumCulled = false; sc.add(mesh);
    const size = new THREE.Vector2();
    const draw = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { mesh.material = m; gl.setRenderTarget(to); gl.render(sc, cam); };
    return {
      render(scene: THREE.Scene, camera: THREE.Camera) {
        gl.getDrawingBufferSize(size);
        const w = size.x, h = size.y, hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
        if (main.width !== w || main.height !== h) { main.setSize(w, h); ao.setSize(hw, hh); a.setSize(qw, qh); b.setSize(qw, qh); }
        gl.info.autoReset = false; gl.info.reset();
        gl.setRenderTarget(main); gl.render(scene, camera);
        const shadows = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false;
        inv.value.copy(camera.projectionMatrixInverse); proj.value.copy(camera.projectionMatrix);
        px.value.set(1 / hw, 1 / hh); draw(occl, ao);
        px.value.set(1 / w, 1 / h); src.value = main.texture; draw(bright, a);
        for (let i = 1; i <= 2; i++) { src.value = a.texture; dir.value.set(i / qw, 0); draw(blur, b); src.value = b.texture; dir.value.set(0, i / qh); draw(blur, a); }
        px.value.set(1 / hw, 1 / hh); draw(out, null);
        gl.shadowMap.autoUpdate = shadows;
      },
      dispose() { gl.info.autoReset = true; gl.setRenderTarget(null); [main, ao, a, b].forEach((t) => t.dispose()); depth.dispose(); [occl, bright, blur, out].forEach((m) => m.dispose()); mesh.geometry.dispose(); },
    };
  }, [gl]);
  useEffect(() => () => fx.dispose(), [fx]);
  // prioritas 1 mengambil alih render dari R3F
  useFrame(({ scene, camera }) => fx.render(scene, camera), 1);
  return null;
}
