import * as THREE from 'three';
import { BALL_R } from '@/game/constants';

/** Bola klasik: 12 bercak gelap ditempatkan pada titik ikosahedron. */
export function createBall() {
  const g = (1 + Math.sqrt(5)) / 2, v: THREE.Vector3[] = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) v.push(new THREE.Vector3(0, a, b), new THREE.Vector3(a, b, 0), new THREE.Vector3(b, 0, a));
  v.forEach((x) => x.normalize());
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    s.uniforms.uIco = { value: v };
    s.vertexShader = 'varying vec3 vObj;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = position;');
    s.fragmentShader = 'varying vec3 vObj; uniform vec3 uIco[12];\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 n0 = normalize(vObj); float d1 = -1.0, d2 = -1.0;
      for (int i = 0; i < 12; i++) { float d = dot(n0, uIco[i]); if (d > d1) { d2 = d1; d1 = d; } else if (d > d2) d2 = d; }
      vec3 c0 = mix(vec3(0.62, 0.6, 0.56), vec3(0.93, 0.91, 0.86), smoothstep(0.0, 0.03, d1 - d2));
      diffuseColor.rgb = mix(c0, vec3(0.015), smoothstep(0.925, 0.94, d1));`);
  };
  const m = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 20, 14), mat);
  m.castShadow = true;
  return m;
}

export function blobShadow(r: number) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { a: { value: 0.5 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 v; uniform float a; void main(){ gl_FragColor=vec4(0.,0.,0.,a*smoothstep(1.,.15,length(v))); }',
  }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1;
  return m;
}
