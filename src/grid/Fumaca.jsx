import { useProgress } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { acesa } from './lanterna.js';
import { celulaParaMundo } from './Boneco.jsx';
import { sorteio } from './mapas.js';
import { CLIMAS } from './clima.js';

// Desenha a cena numa imagem com profundidade e depois compõe: sombra de contato + fumaça volumétrica.
// A fumaça é percorrida em profundidade (raymarching), então contorna objetos e some aos poucos.

const FRAG = `
#include <common>
varying vec2 vUv;
uniform sampler2D tCor, tProf, tMasc, tRuido;
uniform mat4 invProj, mundo;
uniform vec3 cam, corF, nebC, tomC, luzCor[6]; uniform vec2 nebP; uniform float abismo; uniform vec4 luzPos[6];
uniform vec2 tam, px; uniform float t, opac, temF, alto, mestre; uniform int nLuz;
vec3 noMundo(vec2 uv, float d){ vec4 c = invProj * vec4(uv*2.-1., d*2.-1., 1.); return (mundo * vec4(c.xyz/c.w, 1.)).xyz; }
// fora do mapa a fumaça da borda continua, para não revelar o que está em volta
float fora(vec2 p){ return length(max(abs(p)-tam*.5, 0.)); }
float masc(vec2 p){ return textureLod(tMasc, clamp(p/tam + .5, .001, .999), 0.).r * smoothstep(420., 300., fora(p)); }
float rn(vec3 p){ float y = p.y*7.; float i = floor(y), f = fract(y); f = f*f*(3.-2.*f);
  vec2 a = p.xz + i*vec2(.37,.17), b = p.xz + (i+1.)*vec2(.37,.17); return mix(textureLod(tRuido,a, 0.).r, textureLod(tRuido,b, 0.).r, f); }
float lin(float d){ vec4 c = invProj * vec4(0.,0.,d*2.-1.,1.); return -c.z/c.w; }
void main(){
  vec4 cor = textureLod(tCor, vUv, 0.); float d = textureLod(tProf, vUv, 0.).r;
  float ign = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
  // sombra de contato (AO)
  if (d < 1.) { float z = lin(d), oc = 0., r = clamp(.5/z, .004, .05);
    for (int i=0;i<10;i++){ float a = float(i)*2.399+ign*6.283, q = sqrt((float(i)+.5)/10.)*r; float s = z - lin(textureLod(tProf, vUv+vec2(cos(a)*px.y/px.x, sin(a))*q, 0.).r); oc += smoothstep(.02+z*.002,.16,s)*smoothstep(.9,.25,s); }
    cor.rgb *= 1. - min(.55, oc*.085); }
  { // neblina do clima: some com a distância e acompanha o horizonte
    vec3 fim = noMundo(vUv, d), dir = normalize(fim - cam); float L = length(fim - cam);
    float f = d < 1. ? (1. - exp(-pow(L*nebP.x, 1.25))) * exp(-max(0., fim.y-3.)*.012) : clamp(nebP.x*34., 0., 1.) * exp(-max(0., dir.y)*mix(9., 2.2, clamp(nebP.x*34., 0., 1.)));
    cor.rgb = mix(cor.rgb, nebC, clamp(f, 0., 1.));
    // abismo: abaixo da borda, tudo some num escuro com bruma
    if (abismo > 0. && d < 1.) { float q = smoothstep(-.8, -13., fim.y); float nb = rn(vec3(fim.x*.011+t*.004, .4, fim.z*.011-t*.003))*.65 + rn(vec3(fim.x*.037-t*.006, .4, fim.z*.037+t*.004))*.35; cor.rgb = mix(cor.rgb, mix(nebC*.13, nebC*.62, smoothstep(.2,.85,nb)*smoothstep(-22.,-2.,fim.y)), q*(1.-clamp(f,0.,1.)*.55)); } }
  if (temF > 0.) {
    vec3 fim = noMundo(vUv, d), dir = fim - cam; float L = length(dir); dir /= L; if (d >= 1.) L = 1e4;
    // superfície coberta: a fumaça segue até o chão, sem revelar o contorno do que está dentro
    float cob = d < 1. ? smoothstep(.3,.6, masc(fim.xz))*(1.-mestre) : 0.;
    if (cob > .5 && dir.y < -.01) L = min((cam.y+1.)/-dir.y, 42.);
    // o que já foi revelado continua visível mesmo com fumaça no meio do caminho
    float vista = d < 1. ? (1.-mestre)*smoothstep(.3,.1, masc(fim.xz)) : 0.;
    vec3 inv = 1./dir, A = (vec3(-tam.x*.5-400., -4., -tam.y*.5-400.)-cam)*inv, B = (vec3(tam.x*.5+400., alto, tam.y*.5+400.)-cam)*inv, mi = min(A,B), ma = max(A,B);
    float a = max(max(max(mi.x,mi.y),mi.z),0.), b = min(min(min(min(ma.x,ma.y),ma.z), L), a+60.);
    float T = 1.; vec3 ac = vec3(0.);
    if (b > a) {
      const int N = 48; float antes = a;
      for (int i=0;i<N;i++){
        float q = (float(i)+ign)/float(N), tt = a + (b-a)*pow(q, 1.7), passo = max(.02, tt-antes); antes = tt; vec3 p = cam + dir*tt; float m = masc(p.xz);
        if (m < .01) continue;
        float n = rn(vec3(p.x*.045+t*.006, p.y*.16-t*.03, p.z*.045+t*.004))*.5 + rn(vec3(p.x*.13-t*.012, p.y*.3-t*.05, p.z*.13+t*.009))*.32 + rn(vec3(p.x*.37+t*.02, p.y*.7-t*.09, p.z*.37-t*.017))*.18;
        // a borda é comida pelo ruído: vira fiapo de fumaça em vez de quadrado
        float dens = smoothstep(.0,.5, m*1.6 - (1.-n)*.8) * smoothstep(alto*(.75+.25*n), alto*.6, p.y) * (.7+1.2*n);
        if (dens < .002) continue;
        float cl = mix(.35, smoothstep(.2,.8,n), smoothstep(.03,.2,abs(dir.y))); vec3 l = corF * (.16 + 1.15*cl*cl) * (.6+.4*clamp(p.y/alto,0.,1.));
        for (int k=0;k<6;k++){ if (k>=nLuz) break; vec3 v = p - luzPos[k].xyz; l += luzCor[k]*exp(-dot(v,v)/(luzPos[k].w*luzPos[k].w*.16))*.16; }
        float al = 1. - exp(-dens*passo*mix(5.5, 1.5, mestre)*mix(1., .003, vista)); ac += T*al*l; T *= 1.-al; if (T < .01) break;
      }
    }
    // nada do que está sob a fumaça escapa para o jogador
    {
      float m = cob; vec3 fim = cam + dir*L;
      // olhando rente ao chão, a fumaça fecha o horizonte inteiro
      if (d >= 1. && temF > 0.) m = (1.-mestre)*smoothstep(.22, .02, dir.y)*smoothstep(.3,.6, masc(cam.xz + dir.xz*40.));
      if (m > 0.) { float n = rn(vec3(fim.x*.05+t*.005, .3, fim.z*.05)); float al = m; float m2 = rn(vec3(fim.x*.13-t*.01, .2, fim.z*.13)); n = mix(.42, smoothstep(.2,.8,n*.6+m2*.4), smoothstep(.03,.2,abs(dir.y))); ac += T*al*corF*(.16+1.*n*n); T *= 1.-al; }
    }
    float alfa = (1.-T)*opac; cor.rgb = mix(cor.rgb, ac/max(1.-T,.001), alfa);
  }
  cor.rgb = mix(vec3(dot(cor.rgb, vec3(.2126,.7152,.0722))), cor.rgb, nebP.y) * tomC;
  cor.rgb *= 1. - .3*smoothstep(.35,.85,length(vUv-.5));
  gl_FragColor = vec4(cor.rgb, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const ruido = () => { // ruído que repete sem emenda
  const n = 128, d = new Uint8Array(n * n * 4), r = sorteio(19), os = [4, 8, 16, 32].map((k) => [k, Array.from({ length: k * k }, r)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, a = 0.53;
    os.forEach(([k, g]) => { const fx = (x / n) * k, fy = (y / n) * k, i = Math.floor(fx), j = Math.floor(fy), s = (q) => q * q * (3 - 2 * q), u = s(fx - i), w = s(fy - j), p = (c, e) => g[(e % k) * k + (c % k)]; v += a * ((p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - w) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * w); a /= 2; });
    const q = Math.max(0, Math.min(255, (v - 0.22) * 455)), k = (y * n + x) * 4; d[k] = d[k + 1] = d[k + 2] = q; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
};

const NEBC = { dia: '#b3bcc1', interior: '#1a140f', entardecer: '#a08d80', noite: '#161e27', masmorra: '#060606', sobrenatural: '#271838', pantano: '#3d8f8d' };
export default function Fumaca({ tab, H, mestre, escuro }) {
  const { gl, scene, camera, size, viewport } = useThree();
  const { cols, rows } = tab;
  const alvo = useMemo(() => {
    const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); return t;
  }, []);
  useEffect(() => () => { alvo.depthTexture.dispose(); alvo.dispose(); }, [alvo]);
  useEffect(() => { alvo.setSize(Math.max(1, Math.floor(size.width * viewport.dpr)), Math.max(1, Math.floor(size.height * viewport.dpr))); }, [alvo, size, viewport.dpr]);
  const masc = useMemo(() => { const t = new THREE.DataTexture(new Uint8Array(cols * rows), cols, rows, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; return { t, v: new Float32Array(cols * rows), q: new Float32Array(cols * rows), nova: true }; }, [cols, rows]);
  useEffect(() => {
    masc.q.fill(0); masc.vivo = true;
    (tab.nevoa || []).forEach((k) => { const [x, z] = k.split(',').map(Number); if (x < cols && z < rows) masc.q[z * cols + x] = 1; });
    if (masc.nova) { masc.v.set(masc.q); masc.nova = false; } // ao abrir o mapa, sem transição
  }, [tab.nevoa, masc, cols, rows]);
  const { cena, cam, m } = useMemo(() => {
    const mt = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, fragmentShader: FRAG, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      uniforms: { tCor: { value: null }, tProf: { value: null }, tMasc: { value: null }, tRuido: { value: ruido() }, invProj: { value: new THREE.Matrix4() }, mundo: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, corF: { value: new THREE.Color() }, nebC: { value: new THREE.Color() }, tomC: { value: new THREE.Vector3(1, 1, 1) }, nebP: { value: new THREE.Vector2() }, abismo: { value: 0 }, tam: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, t: { value: 0 }, opac: { value: 1 }, temF: { value: 0 }, alto: { value: 3.6 }, mestre: { value: 0 }, nLuz: { value: 0 }, luzPos: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, luzCor: { value: Array.from({ length: 6 }, () => new THREE.Color()) } } });
    const c = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mt); q.frustumCulled = false; c.add(q);
    return { cena: c, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: mt };
  }, []);
  useEffect(() => () => { m.uniforms.tRuido.value.dispose(); m.dispose(); }, [m]);
  const ultimo = useRef(0), prep = useRef({ fase: 0, t0: 0, quieto: 0 });
  // espera os modelos e deixa a placa de vídeo compilar os shaders em paralelo, sem travar a página
  const preparado = () => {
    const p = prep.current, agora = performance.now();
    if (p.fase === 2) return true;
    if (!p.t0) p.t0 = p.quieto = agora;
    if (p.fase === 0) {
      if (useProgress.getState().active) p.quieto = agora;
      if (agora - p.quieto < 500 && agora - p.t0 < 40000) return false;
      gl.setRenderTarget(alvo); gl.compile(scene, camera); gl.setRenderTarget(null); gl.compile(cena, cam);
      p.fase = 1; p.t0 = agora; return false;
    }
    if (!gl.info.programs.every((q) => q.isReady()) && agora - p.t0 < 30000) return false;
    p.fase = 2; return true;
  };
  const aviso = useRef(0);
  useEffect(() => () => { window.dispatchEvent(new CustomEvent('rpg:cena', { detail: false })); }, []);
  useFrame((s, dt) => {
    if (!preparado()) return;
    if (aviso.current < 2 && ++aviso.current === 2) window.dispatchEvent(new CustomEvent('rpg:cena', { detail: true }));
    const u = m.uniforms, d = masc.t.image.data; let mudou = false, algum = 0;
    // dissipa devagar; volta um pouco mais rápido
    if (!masc.vivo) algum = masc.algum; else { for (let i = 0; i < masc.v.length; i++) { const dif = masc.q[i] - masc.v[i]; if (dif) { const p = Math.min(dt, 0.1) * (dif < 0 ? 0.45 : 0.8); masc.v[i] += Math.sign(dif) * Math.min(Math.abs(dif), p); mudou = true; } if (masc.v[i] > 0.01) algum = 1; d[i] = masc.v[i] * 255; } masc.vivo = mudou; masc.algum = algum; }
    if (mudou || !ultimo.current) { masc.t.needsUpdate = true; ultimo.current = 1; }
    let n = 0;
    tab.tokens.forEach((t) => { const l = acesa(t); if (!l || n >= 6) return; const [x, z] = celulaParaMundo(t.x, t.z, cols, rows), f = l.cone ? 2.2 : 0; u.luzPos.value[n].set(x + Math.sin(t.olhar || 0) * f, H.em(x, z) + 1, z + Math.cos(t.olhar || 0) * f, l.alcance * 0.75); u.luzCor.value[n].set(l.cor); n++; });
    u.nLuz.value = n;
    gl.setRenderTarget(alvo); gl.render(scene, camera); gl.setRenderTarget(null);
    u.tCor.value = alvo.texture; u.tProf.value = alvo.depthTexture; u.tMasc.value = masc.t; u.invProj.value.copy(camera.projectionMatrixInverse); u.mundo.value.copy(camera.matrixWorld); u.cam.value.setFromMatrixPosition(camera.matrixWorld);
    u.corF.value.set(escuro ? '#5b636f' : '#b9bcc0'); u.tam.value.set(cols, rows); u.px.value.set(size.width, size.height); u.t.value = s.clock.elapsedTime; u.opac.value = mestre ? 0.62 : 1; u.mestre.value = mestre ? 1 : 0; u.temF.value = algum;
    const c = CLIMAS[tab.clima] || CLIMAS.limpo, amb = tab.ambiente || 'dia', dentro = amb === 'interior' || amb === 'masmorra';
    u.nebC.value.set(NEBC[amb] || NEBC.dia).multiplyScalar(0.55 + 0.45 * (tab.brilho ?? 1)); u.nebP.value.set(c.neb * (dentro ? 0.35 : 1), c.sat); u.tomC.value.set(...c.tom); u.abismo.value = tab.entorno === 'abismo' ? 1 : 0; u.alto.value = H.topo + 8.5;
    gl.render(cena, cam);
  }, 1);
  return null;
}
