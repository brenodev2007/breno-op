import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LUZ } from './luzCeu.js';
import { AGUAS } from './construcao.js';
import { sorteio } from './mapas.js';

// Água: o terreno é escavado (relevo.js) e a superfície fica logo abaixo da margem.
// A cor e a transparência vêm da profundidade real; as ondas correm rio abaixo, com espuma na beira.
let ondas;
export function normalOndas() {
  if (ondas) return ondas;
  const n = 256, r = sorteio(63), w = Array.from({ length: 48 }, () => [Math.round((r() - 0.5) * 30), Math.round((r() - 0.5) * 30), r() * 6.28]), d = new Uint8Array(n * n * 4);
  const DX = new Float32Array(n * n), DY = new Float32Array(n * n), A = new Float32Array(n * n);
  // a soma das ondas sai de tabelas de seno por linha e por coluna (dez vezes mais rápido que calcular cada ponto)
  w.forEach(([a, b, f]) => { const k = 1 / (3 + Math.hypot(a, b)), tab = (c, o) => { const s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const q = ((c * i) / n) * 6.2832 + o; s[i * 2] = Math.sin(q); s[i * 2 + 1] = Math.cos(q); } return s; }, X = tab(a, f), Y = tab(b, 0); for (let y = 0, i = 0; y < n; y++) { const sy = Y[y * 2] * k, cy = Y[y * 2 + 1] * k; for (let x = 0; x < n; x++, i++) { const sx = X[x * 2], cx = X[x * 2 + 1], co = cx * cy - sx * sy; DX[i] += a * co; DY[i] += b * co; A[i] += sx * cy + cx * sy; } } });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const j = y * n + x, dx = DX[j], dy = DY[j], h = A[j], i = j * 4; d[i] = Math.max(0, Math.min(255, 128 + dx * 7)); d[i + 1] = Math.max(0, Math.min(255, 128 + dy * 7)); d[i + 2] = 235; d[i + 3] = Math.max(0, Math.min(255, 128 + h * 60));
  }
  ondas = new THREE.DataTexture(d, n, n); ondas.wrapS = ondas.wrapT = THREE.RepeatWrapping; ondas.magFilter = THREE.LinearFilter; ondas.minFilter = THREE.LinearMipmapLinearFilter; ondas.generateMipmaps = true; ondas.anisotropy = 8; ondas.needsUpdate = true;
  return ondas;
}
const NIVEL = 0.1; // quanto a água fica abaixo da margem
// direção em que o rio corre em cada casa: segue o eixo mais comprido de água
function correnteza(tem, x, z) { let a = 0, b = 0, c = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (tem(x + i, z + j)) { a += i * i; b += j * j; c += i * j; } const t = 0.5 * Math.atan2(2 * c, a - b); return [Math.cos(t), Math.sin(t)]; }

// brejo em volta do mapa (entorno "Pântano"): mesma água, do limite do mapa até a névoa
function geoBrejo(H, cols, rows) {
  const eixo = (n) => { const d = []; for (let v = -n / 2; v <= n / 2 + 0.01; v += 1) d.push(v); const f = []; let p = 1, v = n / 2; while (v < 330) { v += p; f.push(v); p *= 1.07; } return [...f.map((k) => -k).reverse(), ...d, ...f]; };
  const X = eixo(cols), Z = eixo(rows), V = [], P = [], F = [], I = [], nx = X.length;
  Z.forEach((z) => X.forEach((x) => { V.push(x, -NIVEL, z); P.push(-NIVEL - H.em(x, z)); F.push(0.85, 0.52); }));
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < nx - 1; i++) { if (X[i] >= -cols / 2 - 0.01 && X[i + 1] <= cols / 2 + 0.01 && Z[j] >= -rows / 2 - 0.01 && Z[j + 1] <= rows / 2 + 0.01) continue; const a = j * nx + i; I.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('aProf', new THREE.Float32BufferAttribute(P, 1)); g.setAttribute('aFluxo', new THREE.Float32BufferAttribute(F, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((V.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const BREJO = [];
function Superficie({ tipo, casas, H, cols, rows }) {
  const c = AGUAS[tipo];
  const geo = useMemo(() => {
    if (casas === BREJO) return geoBrejo(H, cols, rows);
    const set = new Set(casas), tem = (x, z) => set.has(Math.max(0, Math.min(cols - 1, x)) + ',' + Math.max(0, Math.min(rows - 1, z)));
    const viz = new Set(); casas.forEach((k) => { const [x, z] = k.split(',').map(Number); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) viz.add((x + i) + ',' + (z + j)); if (!H.alagado && (x === 0 || z === 0 || x === cols - 1 || z === rows - 1)) for (let q = 2; q < 15; q++) for (let w = -1; w <= 1; w++) { if (x === 0) viz.add(-q + ',' + (z + w)); if (x === cols - 1) viz.add((x + q) + ',' + (z + w)); if (z === 0) viz.add((x + w) + ',' + -q); if (z === rows - 1) viz.add((x + w) + ',' + (z + q)); } });
    if (H.alagado) viz.forEach((k) => { const [x, z] = k.split(',').map(Number); if (x < 0 || z < 0 || x >= cols || z >= rows) viz.delete(k); });
    const V = [], P = [], F = [], I = [], id = new Map(), fl = new Map(), N = casas.length > 4000 ? 1 : casas.length > 900 ? 2 : 3, cheio = casas.length >= cols * rows * 0.98;
    // no canto do mapa, a água continua na diagonal também
    if (!H.alagado) [[0, 0, -1, -1], [cols - 1, 0, 1, -1], [0, rows - 1, -1, 1], [cols - 1, rows - 1, 1, 1]].forEach(([x, z, a, b]) => { if (set.has(x + ',' + z)) for (let i = 1; i < 15; i++) for (let j = 1; j < 15; j++) viz.add((x + a * i) + ',' + (z + b * j)); });
    // direção sempre coerente entre casas vizinhas
    const fluxo = (x, z) => { const k = x + ',' + z; if (cheio) return [0.85, 0.52]; if (!fl.has(k)) { let [a, b] = correnteza(tem, x, z); if (Math.abs(a) > Math.abs(b) ? a < 0 : b < 0) { a = -a; b = -b; } fl.set(k, [a, b]); } return fl.get(k); };
    const ponto = (x, z) => { const k = x + '/' + z; if (id.has(k)) return id.get(k); const wx = x / N - cols / 2, wz = z / N - rows / 2, s = H.solo(wx, wz), prof = s - H.em(wx, wz), f = fluxo(Math.floor(x / N), Math.floor(z / N)); V.push(wx, s - NIVEL, wz); P.push(prof - NIVEL); F.push(...f); id.set(k, V.length / 3 - 1); return V.length / 3 - 1; };
    viz.forEach((k) => { const [x, z] = k.split(',').map(Number); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = ponto(x * N + i, z * N + j), b = ponto(x * N + i + 1, z * N + j), e = ponto(x * N + i, z * N + j + 1), d = ponto(x * N + i + 1, z * N + j + 1); I.push(a, e, b, b, e, d); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('aProf', new THREE.Float32BufferAttribute(P, 1)); g.setAttribute('aFluxo', new THREE.Float32BufferAttribute(F, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((V.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }, [casas, H, cols, rows]);
  useEffect(() => () => geo.dispose(), [geo]);
  const m = useMemo(() => {
    const x = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: c.rug, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.5, specularIntensity: 1, ior: 1.33 });
    const u = { tO: { value: normalOndas() }, tT: { value: 0 }, raso: { value: new THREE.Color(c.raso) }, fundo: { value: new THREE.Color(c.cor) }, par: { value: new THREE.Vector4(c.vel, c.onda, c.opaca, c.espuma) } };
    x.userData.u = u;
    x.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aProf; attribute vec2 aFluxo; varying float vP; varying vec2 vF; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aProf; vF = aFluxo; vW = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying float vP; varying vec2 vF; varying vec3 vW; uniform sampler2D tO; uniform float tT; uniform vec3 raso, fundo; uniform vec4 par; vec3 nAg;
          // duas fases alternadas: as ondas descem o rio sem esticar nem dar salto
          vec4 corre(vec2 p, float e, float v){ float a = fract(tT*v), b = fract(tT*v+.5); vec2 f = vF/max(.05,length(vF)); return mix(texture2D(tO, (p - f*a/v*par.x)*e), texture2D(tO, (p - f*b/v*par.x)*e + .37), abs(a*2.-1.)); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec4 o1 = corre(vW.xz, .16, .14), o2 = corre(vW.xz*1.07+3.1, .43, .23), o3 = texture2D(tO, vW.xz*.06 + tT*.006);
          vec2 n2 = ((o1.xy-.5)*1.1 + (o2.xy-.5)*.75 + (o3.xy-.5)*.7)*par.y;
          float borda = vP + (o2.a-.5)*.07; if (borda < -.02) discard;
          float prof = clamp(vP, 0., 1.4); n2 *= mix(.35, 1., smoothstep(0.,.3,prof));
          nAg = normalize(vec3(n2.x, 1., n2.y));
          float ab = 1. - exp(-prof*par.z*4.5);
          // espuma em fiapos: só na beira e onde a onda quebra
          float esp = par.w*(smoothstep(.16, .0, borda)*smoothstep(.42,.72,o1.a*.5+o2.a*.5) + smoothstep(.63,.8,o1.a*.6+o2.a*.4)*.5);
          diffuseColor.rgb = mix(mix(raso, fundo, ab), vec3(.82,.86,.86), clamp(esp,0.,.8));
          vec3 vd = normalize(cameraPosition - vW); float fr = pow(1.-clamp(dot(vd, nAg),0.,1.), 4.);
          diffuseColor.a = smoothstep(-.02,.05,borda)*clamp(max(mix(.25, .97, ab), max(fr*.9, esp)), 0., 1.);`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(nAg,0.)).xyz);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .8, clamp(esp,0.,1.));');
    };
    x.customProgramCacheKey = () => 'agua2';
    return x;
  }, [tipo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => m.dispose(), [m]);
  useEffect(() => { if (tipo === 'pantano') m.specularIntensity = 0.5; }, [m, tipo]);
  useFrame((st) => { m.userData.u.tT.value = st.clock.elapsedTime; m.envMapIntensity = (1.7 - 0.6 * LUZ.escuro) * (tipo === 'pantano' ? 0.45 : 1); });
  return <mesh geometry={geo} material={m} receiveShadow raycast={() => null} renderOrder={1} />;
}
// mar em volta, no entorno "Ilha"
const MAR_DIA = new THREE.Color('#1b4d5a'), MAR_NOITE = new THREE.Color('#0c222b');
function Mar({ cols, rows }) {
  const m = useMemo(() => { const t = normalOndas().clone(); t.needsUpdate = true; t.repeat.set(90, 90); return new THREE.MeshPhysicalMaterial({ color: '#17414d', roughness: 0.12, transparent: true, opacity: 0.9, normalMap: t, normalScale: new THREE.Vector2(0.6, 0.6), depthWrite: false }); }, []);
  useEffect(() => () => { m.normalMap.dispose(); m.dispose(); }, [m]);
  useFrame((_, dt) => { m.color.copy(MAR_DIA).lerp(MAR_NOITE, LUZ.escuro); m.normalMap.offset.x += dt * 0.012; m.normalMap.offset.y += dt * 0.008; });
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.85, 0]} material={m} raycast={() => null}><planeGeometry args={[920 + cols, 920 + rows]} /></mesh>;
}
export default function Agua({ agua, H, cols, rows, entorno }) {
  const tipos = useMemo(() => { const r = {}; Object.entries(agua || {}).forEach(([k, t]) => { if (AGUAS[t]) (r[t] = r[t] || []).push(k); }); return Object.entries(r); }, [agua]);
  return <>{tipos.map(([t, casas]) => <Superficie key={t} tipo={t} casas={casas} H={H} cols={cols} rows={rows} />)}{entorno === 'pantano' && <Superficie tipo="pantano" casas={BREJO} H={H} cols={cols} rows={rows} />}{entorno === 'ilha' && <Mar cols={cols} rows={rows} />}</>;
}
