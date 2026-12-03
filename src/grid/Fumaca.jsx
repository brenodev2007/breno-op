import { useProgress } from '@react-three/drei';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LUZ } from './luzCeu.js';
import { acesa, fumacaViva, CALOR, tochaNaNevoa } from './lanterna.js';
import { celulaParaMundo } from './Boneco.jsx';
import { sorteio } from './mapas.js';
import { CLIMAS } from './clima.js';
import { CINE, TONS } from './cinema.js';
import { ACESAS } from './Fogos.jsx';

// Desenha a cena numa imagem com profundidade e depois compõe: sombra de contato + fumaça volumétrica.
// A fumaça é percorrida em profundidade (raymarching), então contorna objetos e some aos poucos.

const FRAG = `
#include <common>
varying vec2 vUv;
uniform sampler2D tAO; uniform float aoOn, con; uniform vec3 gSom, gCla;
uniform sampler2D tCor, tProf, tMasc, tRuido, tBri; uniform vec4 fogo[7]; uniform vec3 fogoCor[7]; uniform vec3 solDir, solCor; uniform float bri, veu, foco, dof;
uniform mat4 invProj, mundo;
uniform vec3 cam, corF, nebC, tomC, luzCor[6]; uniform vec2 nebP; uniform float abismo; uniform vec4 luzPos[6];
uniform vec2 tam, px; uniform float t, opac, temF, alto, mestre; uniform int nLuz; uniform float calor[6];
// calor da chama no ar: a pluma quente sobe, então o bolsão é mais alto que largo e quase não desce abaixo da chama
float quente(vec3 p){ float h = 0.; for (int k=0;k<6;k++){ if (k>=nLuz) break; if (calor[k] <= 0.) continue; vec3 v = p - luzPos[k].xyz; v.y *= v.y > 0. ? .45 : 1.5; h += calor[k]*exp(-dot(v,v)/4.); } return h; }
vec3 noMundo(vec2 uv, float d){ vec4 c = invProj * vec4(uv*2.-1., d*2.-1., 1.); return (mundo * vec4(c.xyz/c.w, 1.)).xyz; }
// fora do mapa a fumaça da borda continua, para não revelar o que está em volta
float fora(vec2 p){ return length(max(abs(p)-tam*.5, 0.)); }
float masc(vec2 p){ return textureLod(tMasc, clamp(p/tam + .5, .001, .999), 0.).r * smoothstep(420., 300., fora(p)); }
float rn(vec3 p){ float y = p.y*7.; float i = floor(y), f = fract(y); f = f*f*(3.-2.*f);
  vec2 a = p.xz + i*vec2(.37,.17), b = p.xz + (i+1.)*vec2(.37,.17); return mix(textureLod(tRuido,a, 0.).r, textureLod(tRuido,b, 0.).r, f); }
// a borda entre aberto e coberto é esfiapada pelo ruído (e não o contorno das casas)
float mascF(vec2 p){ vec2 o = vec2(rn(vec3(p.x*.31+t*.01, .37, p.y*.31)), rn(vec3(p.y*.29-t*.008, .71, p.x*.33))) - .5; return masc(p + o*1.1); }
float lin(float d){ vec4 c = invProj * vec4(0.,0.,d*2.-1.,1.); return -c.z/c.w; }
// quanto mais perto o foco, mais rasa a nitidez (como numa lente de verdade)
float coc(float z){ float s = z > foco ? max(0., z-foco*1.3)/z : max(0., foco*.55-z)/z*.7; return clamp(s*1.7, 0., 1.)*dof*clamp(7./foco, .1, 1.); }
void main(){
  vec4 cor = textureLod(tCor, vUv, 0.); float d = textureLod(tProf, vUv, 0.).r;
  float ign = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
  if (dof > .01) { // lente de cinema: o que está longe do ponto de foco perde a nitidez
    float z0 = lin(d), c0 = coc(z0); if (c0 > .06) { vec3 soma = min(cor.rgb, vec3(6.)); float peso = 1.;
      for (int i=0;i<18;i++){ float a = float(i)*2.39996+ign*6.283, q = sqrt((float(i)+.5)/18.); vec2 o = vUv + vec2(cos(a)*px.y/px.x, sin(a))*q*c0*.0105; float zs = lin(textureLod(tProf, o, 0.).r), w = smoothstep(q*c0-.25, q*c0+.1, coc(zs)) + (zs > z0 ? .12 : 0.); soma += min(textureLod(tCor, o, 0.).rgb, vec3(6.))*w; peso += w; }
      cor.rgb = mix(cor.rgb, soma/peso, smoothstep(.06,.3,c0)); } }
  // sombra de contato (AO)
  if (d < 1. && aoOn > .5) { // calculada à parte, com a inclinação da superfície; aqui só junta respeitando as bordas
    float z = lin(d), s = 0., p = 0.; vec2 e = vec2(.75)/px;
    for (int i=0;i<4;i++){ vec2 o = vUv + e*vec2(i%2==0 ? -1. : 1., i<2 ? -1. : 1.); float w = 1./(.02 + abs(lin(textureLod(tProf,o,0.).r)-z)/(.02*z)); s += textureLod(tAO,o,0.).r*w; p += w; }
    float ao = mix(s/p, 1., smoothstep(45.,90.,z)); cor.rgb *= mix(ao, 1., smoothstep(.8,2.5,max(cor.r,cor.g))); }
  else if (d < 1.) { float z = lin(d), oc = 0., r = clamp(.5/z, .004, .05);
    for (int i=0;i<14;i++){ float a = float(i)*2.399+ign*6.283, q = sqrt((float(i)+.5)/14.)*r*(i%2==0 ? 1. : .42); float s = z - lin(textureLod(tProf, vUv+vec2(cos(a)*px.y/px.x, sin(a))*q, 0.).r); oc += smoothstep(.02+z*.002,.16,s)*smoothstep(.9,.25,s); }
    cor.rgb *= 1. - min(.62, oc*.07)*(1. - smoothstep(.8, 2.5, max(cor.r, cor.g))); }
  { // neblina do clima: some com a distância e acompanha o horizonte
    vec3 fim = noMundo(vUv, d), dir = normalize(fim - cam); float L = length(fim - cam);
    float f = d < 1. ? (1. - exp(-pow(L*nebP.x, 1.25))) * exp(-max(0., fim.y-3.)*.012) : clamp(nebP.x*34., 0., 1.) * exp(-max(0., dir.y)*mix(9., 2.2, clamp(nebP.x*34., 0., 1.)));
    float so = max(dot(dir, solDir), 0.);
    cor.rgb = mix(cor.rgb, nebC + solCor*(pow(so, 6.)*.13 + pow(so, 40.)*.3), clamp(f, 0., 1.));
    // o ar em volta do fogo acende: quanto mais névoa, maior o halo. Some atrás do que estiver na frente
    for (int k=0;k<7;k++){ if (fogo[k].w <= 0.) continue; vec3 v = fogo[k].xyz - cam; float b = dot(v, dir), hh = sqrt(max(dot(v,v)-b*b, .0)+.05), rr = max(0., 1.-hh/(5.5+fogo[k].w*.2)), hs = hh + .35; cor.rgb += fogoCor[k]*fogo[k].w*(atan((L-b)/hs)+atan(b/hs))/hs*rr*rr*rr*(.0008 + nebP.x*.1)*smoothstep(90., 25., length(v)); }
    // abismo: abaixo da borda, tudo some num escuro com bruma
    if (abismo > 0. && d < 1.) { float q = smoothstep(-.8, -13., fim.y); float nb = rn(vec3(fim.x*.011+t*.004, .4, fim.z*.011-t*.003))*.65 + rn(vec3(fim.x*.037-t*.006, .4, fim.z*.037+t*.004))*.35; cor.rgb = mix(cor.rgb, mix(nebC*.13, nebC*.62, smoothstep(.2,.85,nb)*smoothstep(-22.,-2.,fim.y)), q*(1.-clamp(f,0.,1.)*.55)); } }
  if (temF > 0.) {
    vec3 fim = noMundo(vUv, d), dir = fim - cam; float L = length(dir); dir /= L; if (d >= 1.) L = 1e4;
    // superfície coberta: a fumaça segue até o chão, sem revelar o contorno do que está dentro
    float mf = d < 1. ? mascF(fim.xz) : 0., cob = d < 1. ? smoothstep(.18,.78, mf)*(1.-mestre)*(1.-smoothstep(.35,.95, quente(fim + vec3(0.,.4,0.)))) : 0.;
    if (cob > .5 && dir.y < -.01) L = min((cam.y+1.)/-dir.y, 42.);
    // o que já foi revelado continua visível mesmo com fumaça no meio do caminho
    float vista = d < 1. ? (1.-mestre)*smoothstep(.45,.08, mf) : 0.;
    vec3 inv = 1./dir, A = (vec3(-tam.x*.5-400., -4., -tam.y*.5-400.)-cam)*inv, B = (vec3(tam.x*.5+400., alto, tam.y*.5+400.)-cam)*inv, mi = min(A,B), ma = max(A,B);
    float a = max(max(max(mi.x,mi.y),mi.z),0.), b = min(min(min(min(ma.x,ma.y),ma.z), L), a+60.);
    float T = 1.; vec3 ac = vec3(0.);
    if (b > a) {
      const int N = 48; float antes = a;
      for (int i=0;i<N;i++){
        float q = (float(i)+ign)/float(N), tt = a + (b-a)*pow(q, 1.7), passo = max(.02, tt-antes); antes = tt; vec3 p = cam + dir*tt; float m = masc(p.xz);
        if (m < .01) continue;
        float n = rn(vec3(p.x*.045+t*.006, p.y*.16-t*.03, p.z*.045+t*.004))*.5 + rn(vec3(p.x*.13-t*.012, p.y*.3-t*.05, p.z*.13+t*.009))*.32 + rn(vec3(p.x*.37+t*.02, p.y*.7-t*.09, p.z*.37-t*.017))*.18;
        // perto da chama o ar quente sobe e arrasta a névoa em fiapos (convecção), e o calor a evapora:
        // o bolsão aberto tem borda viva, que respira com a chama, em vez de um círculo liso
        // colada no olho (primeira pessoa) a névoa não tem forma: é um véu liso. Os fiapos só aparecem a alguns passos
        float perto = smoothstep(.3, 3.5, tt);
        float h = quente(p);
        if (h > .02) { float hc = clamp(h, 0., 1.); n = mix(n, rn(vec3(p.x*.3+t*.01, p.y*.3-t*.16, p.z*.3-t*.012))*.65 + rn(vec3(p.x*.7, p.y*.7-t*.3, p.z*.7))*.35, hc*.45*perto); }
        n = mix(.5, n, .35 + .65*perto);
        // a borda é comida pelo ruído: vira fiapo de fumaça em vez de quadrado
        float dens = smoothstep(.0,.5, m*1.6 - (1.-n)*.8) * smoothstep(alto*(.75+.25*n), alto*.6, p.y) * (.7+1.2*n) * (1. - smoothstep(.25, .95, h*(.6+.8*n))) * mix(.25, 1., perto);
        if (dens < .002) continue;
        float cl = mix(.35, smoothstep(.2,.8,n), smoothstep(.03,.2,abs(dir.y))*perto); vec3 l = corF * (.16 + 1.15*cl*cl) * (.6+.4*clamp(p.y/alto,0.,1.));
        for (int k=0;k<6;k++){ if (k>=nLuz) break; vec3 v = p - luzPos[k].xyz; l += luzCor[k]*exp(-dot(v,v)/(luzPos[k].w*luzPos[k].w*.16))*.16; }
        float al = 1. - exp(-dens*passo*mix(5.5, 0.45, mestre)*mix(1., .003, vista)); ac += T*al*l; T *= 1.-al; if (T < .01) break;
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
  if (veu > 0.) { vec2 q = vUv*vec2(px.x/px.y,1.); float n = rn(vec3(q*.9+vec2(t*.03,-t*.02), t*.05).xzy)*.6 + rn(vec3(q*2.3-vec2(t*.05,0.), .4+t*.08).xzy)*.4, v = smoothstep(0.,1., veu*1.75 - (1.-n)*.75); cor.rgb = mix(cor.rgb, nebC*(.55+.65*n), v); }
  if (bri > 0.) cor.rgb += textureLod(tBri, vUv, 0.).rgb*bri;
  { float l = dot(cor.rgb, vec3(.2126,.7152,.0722)); cor.rgb *= mix(gSom, gCla, l/(l+.25)); cor.rgb = pow(max(cor.rgb, 0.)/.18, vec3(con))*.18; }
  cor.rgb = mix(vec3(dot(cor.rgb, vec3(.2126,.7152,.0722))), cor.rgb, nebP.y) * tomC;
  cor.rgb *= 1. - .3*smoothstep(.35,.85,length(vUv-.5));
  gl_FragColor = vec4(cor.rgb, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (ign-.5)/255.; // sem faixas no escuro
}`;
// brilho: só o que passa do branco (chama, brasa, lâmpada) transborda. Reduz a imagem em etapas e soma de volta
const BRI_V = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const BRI_D = `varying vec2 vUv; uniform sampler2D t; uniform vec2 p; uniform float corte; vec3 f(vec2 o){ vec3 c = min(textureLod(t, vUv+o*p, 0.).rgb, vec3(24.)); if (corte > 0.) { float m = max(c.r,max(c.g,c.b)); c *= max(0., m-corte)/max(m,.001); c /= 1. + m*.06; } return c; }
void main(){ vec3 c = f(vec2(0.))*.25 + (f(vec2(1.,1.))+f(vec2(-1.,1.))+f(vec2(1.,-1.))+f(vec2(-1.,-1.)))*.125 + (f(vec2(2.,0.))+f(vec2(-2.,0.))+f(vec2(0.,2.))+f(vec2(0.,-2.)))*.0625; gl_FragColor = vec4(c,1.); }`;
const BRI_U = `varying vec2 vUv; uniform sampler2D t, b; uniform vec2 p; void main(){ vec3 c = textureLod(t, vUv, 0.).rgb*.25; for (int i=0;i<8;i++){ float a = float(i)*.7854; c += textureLod(t, vUv+vec2(cos(a),sin(a))*p*1.5, 0.).rgb*.09375; } gl_FragColor = vec4(textureLod(b, vUv, 0.).rgb + c*.82, 1.); }`;
// oclusão de ambiente: escurece cantos, frestas e o encontro dos objetos com o chão (metade da resolução + borrão que respeita bordas)
const AO_F = `varying vec2 vUv; uniform sampler2D tProf; uniform mat4 invProj, proj; uniform vec2 px;
vec3 pv(vec2 uv){ vec4 c = invProj*vec4(uv*2.-1., textureLod(tProf,uv,0.).r*2.-1., 1.); return c.xyz/c.w; }
void main(){ if (textureLod(tProf,vUv,0.).r >= 1.) { gl_FragColor = vec4(1.); return; }
 vec3 p = pv(vUv), l = p-pv(vUv-vec2(px.x,0.)), r = pv(vUv+vec2(px.x,0.))-p, b = p-pv(vUv-vec2(0.,px.y)), c = pv(vUv+vec2(0.,px.y))-p;
 vec3 n = cross(abs(l.z)<abs(r.z) ? l : r, abs(b.z)<abs(c.z) ? b : c); n /= max(length(n), 1e-9);
 float R = .9, rs = clamp(R*proj[1][1]*.5/-p.z, .004, .14), g = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*6.2831853, oc = 0.;
 for (int i=0;i<14;i++){ float a = float(i)*2.39996+g, q = (float(i)+.5)/14.; vec2 o = vec2(cos(a)*px.x/px.y, sin(a))*rs*q; vec3 v = pv(vUv+o)-p; float vv = dot(v,v), f = max(0., 1.-vv/(R*R)); oc += f*f*max(0., dot(v,n)-.015+p.z*.0015)/(sqrt(vv)+.02); }
 gl_FragColor = vec4(vec3(max(.3, 1.-oc/14.*2.4)), 1.); }`;
const AO_B = `varying vec2 vUv; uniform sampler2D t, tProf; uniform mat4 invProj; uniform vec2 dir; float lin(vec2 u){ vec4 c = invProj*vec4(0.,0.,textureLod(tProf,u,0.).r*2.-1.,1.); return -c.z/c.w; }
void main(){ float z = lin(vUv), s = 0., p = 0.; for (int i=-3;i<=3;i++){ vec2 u = vUv+dir*float(i); float w = exp(-float(i*i)*.16)*(1.-smoothstep(0., .06*z+.05, abs(lin(u)-z))); s += textureLod(t,u,0.).r*w; p += w; } gl_FragColor = vec4(vec3(p > 0. ? s/p : 1.), 1.); }`;
const ruido = () => { // ruído que repete sem emenda
  const n = 128, d = new Uint8Array(n * n * 4), r = sorteio(19), os = [4, 8, 16, 32].map((k) => [k, Array.from({ length: k * k }, r)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, a = 0.53;
    os.forEach(([k, g]) => { const fx = (x / n) * k, fy = (y / n) * k, i = Math.floor(fx), j = Math.floor(fy), s = (q) => q * q * (3 - 2 * q), u = s(fx - i), w = s(fy - j), p = (c, e) => g[(e % k) * k + (c % k)]; v += a * ((p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - w) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * w); a /= 2; });
    const q = Math.max(0, Math.min(255, (v - 0.22) * 455)), k = (y * n + x) * 4; d[k] = d[k + 1] = d[k + 2] = q; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
};

const FUMO_DIA = new THREE.Color('#b9bcc0'), FUMO_NOITE = new THREE.Color('#5b636f');
const NIVEIS = 5;
export default function Fumaca({ tab, H, mestre, leve, chave }) {
  const viva = fumacaViva(tab);
  const { gl, scene, camera, size, viewport } = useThree();
  const { cols, rows } = tab;
  const alvo = useMemo(() => {
    const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); return t;
  }, []);
  useEffect(() => () => { alvo.depthTexture.dispose(); alvo.dispose(); }, [alvo]);
  useEffect(() => { alvo.setSize(Math.max(1, Math.floor(size.width * viewport.dpr)), Math.max(1, Math.floor(size.height * viewport.dpr))); }, [alvo, size, viewport.dpr]);
  const masc = useMemo(() => { const t = new THREE.DataTexture(new Uint8Array(cols * rows), cols, rows, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; return { t, v: new Float32Array(cols * rows), q: new Float32Array(cols * rows), b: new Float32Array(cols * rows), nova: true, calor: -1 }; }, [cols, rows]);
  // b: a névoa que o mestre pôs, menos o que a chama deixa ver na hora; q: isso menos o que o calor já evaporou
  const comCalor = () => { masc.q.set(masc.b); CALOR.m.forEach((e, k) => { const [x, z] = k.split(',').map(Number); if (x < cols && z < rows) { const i = z * cols + x; masc.q[i] = Math.min(masc.q[i], 1 - e * e * (3 - 2 * e)); } }); masc.calor = CALOR.v; masc.vivo = true; };
  useEffect(() => {
    masc.b.fill(0);
    (tab.nevoa || []).forEach((k) => { const [x, z] = k.split(',').map(Number); if (x < cols && z < rows) masc.b[z * cols + x] = 1 - (viva.abertas[k] || 0); });
    comCalor();
    if (masc.nova) { masc.v.set(masc.q); masc.nova = false; } // ao abrir o mapa, sem transição
  }, [tab.nevoa, viva, masc, cols, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const { cena, cam, m } = useMemo(() => {
    const mt = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, fragmentShader: FRAG, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      uniforms: { tAO: { value: null }, aoOn: { value: 0 }, con: { value: 1 }, gSom: { value: new THREE.Color(1, 1, 1) }, gCla: { value: new THREE.Color(1, 1, 1) }, tCor: { value: null }, tProf: { value: null }, tMasc: { value: null }, tRuido: { value: ruido() }, tBri: { value: null }, bri: { value: 0 }, veu: { value: 0 }, foco: { value: 10 }, dof: { value: 0 }, fogo: { value: Array.from({ length: 7 }, () => new THREE.Vector4()) }, fogoCor: { value: Array.from({ length: 7 }, () => new THREE.Color()) }, solDir: { value: new THREE.Vector3(0, 1, 0) }, solCor: { value: new THREE.Color() }, invProj: { value: new THREE.Matrix4() }, mundo: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, corF: { value: new THREE.Color() }, nebC: { value: new THREE.Color() }, tomC: { value: new THREE.Vector3(1, 1, 1) }, nebP: { value: new THREE.Vector2() }, abismo: { value: 0 }, tam: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, t: { value: 0 }, opac: { value: 1 }, temF: { value: 0 }, alto: { value: 3.6 }, mestre: { value: 0 }, nLuz: { value: 0 }, calor: { value: [0, 0, 0, 0, 0, 0] }, luzPos: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, luzCor: { value: Array.from({ length: 6 }, () => new THREE.Color()) } } });
    const c = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mt); q.frustumCulled = false; c.add(q);
    return { cena: c, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: mt };
  }, []);
  useEffect(() => () => { m.uniforms.tRuido.value.dispose(); m.dispose(); }, [m]);
  const B = useMemo(() => {
    const alvoB = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), mat = (f, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: BRI_V, fragmentShader: f, uniforms: u });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), c = new THREE.Scene(); q.frustumCulled = false; c.add(q);
    return { d: Array.from({ length: NIVEIS }, alvoB), u: Array.from({ length: NIVEIS - 1 }, alvoB), c, q, desce: mat(BRI_D, { t: { value: null }, p: { value: new THREE.Vector2() }, corte: { value: 0 } }), a: [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })), ao: mat(AO_F, { tProf: { value: null }, invProj: { value: new THREE.Matrix4() }, proj: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() } }), borra: mat(AO_B, { t: { value: null }, tProf: { value: null }, invProj: { value: new THREE.Matrix4() }, dir: { value: new THREE.Vector2() } }), sobe: mat(BRI_U, { t: { value: null }, b: { value: null }, p: { value: new THREE.Vector2() } }) };
  }, []);
  useEffect(() => () => { [...B.d, ...B.u, ...B.a].forEach((x) => x.dispose()); B.ao.dispose(); B.borra.dispose(); B.desce.dispose(); B.sobe.dispose(); B.q.geometry.dispose(); }, [B]);
  useEffect(() => { let w = Math.floor(size.width * viewport.dpr / 2), h = Math.floor(size.height * viewport.dpr / 2); B.a.forEach((x) => x.setSize(Math.max(2, w), Math.max(2, h))); for (let i = 0; i < NIVEIS; i++) { B.d[i].setSize(Math.max(2, w >> i), Math.max(2, h >> i)); if (i < NIVEIS - 1) B.u[i].setSize(Math.max(2, w >> i), Math.max(2, h >> i)); } }, [B, size, viewport.dpr]);
  const brilhar = () => {
    const passa = (mt, dest) => { B.q.material = mt; gl.setRenderTarget(dest); gl.render(B.c, cam); };
    let de = alvo.texture, w = alvo.width, h = alvo.height;
    for (let i = 0; i < NIVEIS; i++) { B.desce.uniforms.t.value = de; B.desce.uniforms.p.value.set(1 / w, 1 / h); B.desce.uniforms.corte.value = i ? 0 : 1.05; passa(B.desce, B.d[i]); de = B.d[i].texture; w = B.d[i].width; h = B.d[i].height; }
    for (let i = NIVEIS - 2; i >= 0; i--) { const f = i === NIVEIS - 2 ? B.d[i + 1] : B.u[i + 1]; B.sobe.uniforms.t.value = f.texture; B.sobe.uniforms.b.value = B.d[i].texture; B.sobe.uniforms.p.value.set(1 / f.width, 1 / f.height); passa(B.sobe, B.u[i]); }
    gl.setRenderTarget(null);
  };
  const ocluir = () => {
    const w = B.a[0].width, h = B.a[0].height, passa = (mt, dest) => { mt.uniforms.tProf.value = alvo.depthTexture; mt.uniforms.invProj.value.copy(camera.projectionMatrixInverse); B.q.material = mt; gl.setRenderTarget(dest); gl.render(B.c, cam); };
    B.ao.uniforms.proj.value.copy(camera.projectionMatrix); B.ao.uniforms.px.value.set(1 / w, 1 / h); passa(B.ao, B.a[0]);
    B.borra.uniforms.t.value = B.a[0].texture; B.borra.uniforms.dir.value.set(1 / w, 0); passa(B.borra, B.a[1]);
    B.borra.uniforms.t.value = B.a[1].texture; B.borra.uniforms.dir.value.set(0, 1 / h); passa(B.borra, B.a[0]);
    gl.setRenderTarget(null);
  };
  const ultimo = useRef(0), prep = useRef({ fase: 0, t0: 0, quieto: 0 });
  // manda as texturas para a placa aos poucos enquanto a tela de carregamento está no ar: de uma vez só, travava segundos
  const enviar = (ms) => {
    const p = prep.current, agora = performance.now();
    if (!p.texs) { p.texs = new Map(); p.mats = new Map(); p.varre = 0; }
    if (agora - p.varre > 500) { p.varre = agora; scene.traverse((o) => { const l = o.material; if (!l) return; (Array.isArray(l) ? l : [l]).forEach((mt) => { if (p.mats.get(mt) === mt.version) return; p.mats.set(mt, mt.version); for (const k in mt) { const t = mt[k]; if (t && t.isTexture && !t.isRenderTargetTexture && !p.texs.has(t)) p.texs.set(t, -1); } }); }); }
    for (const [t, v] of p.texs) { if (!t.image || t.version === v) continue; if (performance.now() - agora > ms) return false; p.texs.set(t, t.version); try { gl.initTexture(t); } catch { /* envia no desenho */ } }
    return true;
  };
  // espera os modelos e deixa a placa de vídeo compilar os shaders em paralelo, sem travar a página
  const preparado = () => {
    const p = prep.current, agora = performance.now();
    if (p.fase === 2) return true;
    if (!p.t0) { p.t0 = p.quieto = agora; p.cedo = agora - 1400; }
    if (p.fase === 0) {
      if (useProgress.getState().active) p.quieto = agora;
      const tudo = enviar(9);
      // os materiais já na cena vão sendo preparados enquanto o resto ainda está baixando
      if (agora - p.cedo > 1600) { p.cedo = agora; gl.setRenderTarget(alvo); gl.compile(scene, camera); gl.setRenderTarget(null); if (!p.fog) { p.fog = 1; gl.compile(cena, cam); } }
      if ((agora - p.quieto < 250 || !tudo) && agora - p.t0 < 25000) return false;
      gl.setRenderTarget(alvo); gl.compile(scene, camera); gl.setRenderTarget(null); gl.compile(cena, cam);
      p.fase = 1; p.t0 = agora; return false;
    }
    if (!gl.info.programs.every((q) => q.isReady()) && agora - p.t0 < 30000) return false;
    p.fase = 2; return true;
  };
  const aviso = useRef(0);
  // outro mapa: a cortina fecha e a cena nova é preparada antes de aparecer
  const mapaDe = useRef(chave);
  useLayoutEffect(() => { if (mapaDe.current === chave) return; mapaDe.current = chave; prep.current = { fase: 0, t0: 0, quieto: 0 }; aviso.current = 0; ultimo.current = 0; window.dispatchEvent(new CustomEvent('rpg:cena', { detail: false })); }, [chave]);
  useEffect(() => () => { window.dispatchEvent(new CustomEvent('rpg:cena', { detail: false })); }, []);
  useFrame((s, dt) => {
    if (!preparado()) return;
    if (aviso.current < 2 && ++aviso.current === 2) window.dispatchEvent(new CustomEvent('rpg:cena', { detail: true }));
    const u = m.uniforms, d = masc.t.image.data; let mudou = false, algum = 0;
    if (masc.calor !== CALOR.v) comCalor();
    // abre quando a luz chega e torna a fechar, mais devagar, quando ela passa
    if (!masc.vivo) algum = masc.algum; else { for (let i = 0; i < masc.v.length; i++) { const dif = masc.q[i] - masc.v[i]; if (dif) { const p = Math.min(dt, 0.1) * (dif < 0 ? 1.7 : 0.75); masc.v[i] += Math.sign(dif) * Math.min(Math.abs(dif), p); mudou = true; } if (masc.v[i] > 0.01) algum = 1; d[i] = masc.v[i] * 255; } masc.vivo = mudou; masc.algum = algum; }
    if (mudou || !ultimo.current) { masc.t.needsUpdate = true; ultimo.current = 1; }
    let n = 0;
    // a chama tremula: o calor (e o buraco que ele abre na névoa) pulsa junto
    const tr = s.clock.elapsedTime, pulso = 1 + 0.06 * Math.sin(tr * 8.3) + 0.04 * Math.sin(tr * 21.7 + 1.3) + 0.03 * Math.sin(tr * 3.1);
    tab.tokens.forEach((t) => { const l = acesa(t); if (!l || n >= 6) return; const [x, z] = celulaParaMundo(t.x, t.z, cols, rows), f = l.cone ? 1.6 : 0, fogo = tochaNaNevoa(tab) && l.calor; u.luzPos.value[n].set(x + Math.sin(t.olhar || 0) * f, H.em(x, z) + (l.altura || 1) + 0.3, z + Math.cos(t.olhar || 0) * f, (fogo ? 2.9 * pulso : l.alcance * 0.42)); u.luzCor.value[n].set(l.cor); u.calor.value[n] = fogo ? l.calor * pulso : 0; n++; });
    u.nLuz.value = n;
    gl.setRenderTarget(alvo); gl.render(scene, camera); gl.setRenderTarget(null);
    if (!leve) { const auto = gl.autoClear; gl.autoClear = false; brilhar(); ocluir(); u.tAO.value = B.a[0].texture; gl.autoClear = auto; u.tBri.value = B.u[0].texture; } u.aoOn.value = leve ? 0 : 1; u.bri.value = leve ? 0 : LUZ.bri; u.con.value = LUZ.con; u.gSom.value.copy(LUZ.gSom); u.gCla.value.copy(LUZ.gCla);
    ACESAS.forEach((a, i) => { u.fogo.value[i].set(a.v.x, a.v.y, a.v.z, a.ar ? a.forca : 0); u.fogoCor.value[i].copy(a.cor); });
    { u.solDir.value.copy(LUZ.solPos).normalize(); u.solCor.value.copy(LUZ.sol).multiplyScalar(Math.min(1.2, LUZ.forca * 0.28) * (CLIMAS[tab.clima] || CLIMAS.limpo).sol); }
    u.tCor.value = alvo.texture; u.tProf.value = alvo.depthTexture; u.tMasc.value = masc.t; u.invProj.value.copy(camera.projectionMatrixInverse); u.mundo.value.copy(camera.matrixWorld); u.cam.value.setFromMatrixPosition(camera.matrixWorld);
    u.corF.value.copy(FUMO_DIA).lerp(FUMO_NOITE, LUZ.escuro); u.tam.value.set(cols, rows); u.px.value.set(size.width, size.height); u.t.value = s.clock.elapsedTime; u.opac.value = mestre ? 0.4 : 1; u.mestre.value = mestre ? 1 : 0; u.temF.value = algum;
    const c = CLIMAS[tab.clima] || CLIMAS.limpo;
    u.nebC.value.copy(LUZ.neb).multiplyScalar(0.55 + 0.45 * LUZ.brilho); const tom = TONS[tab.tom] || TONS.natural; u.veu.value = CINE.veu; u.foco.value = CINE.foco; u.dof.value = leve ? 0 : CINE.filme; u.nebP.value.set(c.neb * (1 - 0.65 * LUZ.dentro), c.sat * tom.sat * LUZ.satG); u.tomC.value.set(c.tom[0] * tom.tom[0], c.tom[1] * tom.tom[1], c.tom[2] * tom.tom[2]); u.abismo.value = tab.entorno === 'abismo' ? 1 : 0; u.alto.value = H.topo + 8.5;
    gl.render(cena, cam);
  }, 1);
  return null;
}
