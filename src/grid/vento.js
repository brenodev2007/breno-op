import { useFrame } from '@react-three/fiber';

// Vento na vegetação: o balanço é calculado na placa de vídeo (quase não pesa).
// A base da planta fica presa; a ponta balança mais. Cada planta tem seu próprio ritmo.
// ritmos definidos pelo mestre em Ambiente → Movimento
export const RITMO = { respira: 1 };
export const VENTO = { uT: { value: 0 }, uVento: { value: 0.5 } };

// força do vento por clima (multiplicada pelo ajuste do mestre)
export const VENTO_CLIMA = { limpo: 0.45, chuvoso: 1, tempestade: 2.3, neblina: 0.32, quente: 0.3, frio: 0.7, nevando: 0.55, mofo: 0.4, cinzas: 0.8, sangue: 0.9 };

// alt: altura da planta na geometria (para a ponta balançar mais); amp: quanto ela verga
export function comVento(m, { alt = 1, amp = 0.1 } = {}) {
  if (!m || m.userData.vento) return m;
  m.userData.vento = true;
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    if (antes) antes.call(m, s, r);
    s.uniforms.uT = VENTO.uT; s.uniforms.uVento = VENTO.uVento;
    s.uniforms.uVAlt = { value: alt }; s.uniforms.uVAmp = { value: amp };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT, uVento, uVAlt, uVAmp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float hV = clamp(position.y / uVAlt, 0., 1.4);
          vec3 pI = vec3(0.);
          #ifdef USE_INSTANCING
            pI = instanceMatrix[3].xyz;
          #endif
          vec2 w = (modelMatrix * vec4(pI, 1.)).xz;
          float fase = dot(w, vec2(.37, .23));
          float rajada = .55 + .45 * sin(uT * .45 + w.x * .04 + w.y * .03);
          float onda = sin(uT * 1.6 + fase) * .7 + sin(uT * 3.3 + fase * 1.9) * .2 * uVento;
          float d = uVento * uVAmp * uVAlt * hV * hV * onda * rajada;
          transformed.x += d; transformed.z += d * .45;
          // folhas e flores tremem por conta própria, cada uma num tempo
          float fl = sin(uT * 5.3 + dot(position, vec3(9.1, 13.7, 7.3)) + fase * 3.) * min(1., uVento) * uVAmp * uVAlt * hV * .16;
          transformed.x += fl; transformed.y += fl * .5; transformed.z -= fl * .7;
        }`);
  };
  m.customProgramCacheKey = () => (chave ? chave.call(m) : '') + 'vento';
  m.needsUpdate = true;
  return m;
}

// fica dentro do <Canvas>: avança o tempo e suaviza a troca de força do vento
export function Vento({ clima, forca = 1, vel = 1, respira = 1 }) {
  useFrame((_, dt) => {
    VENTO.uT.value += Math.min(dt, 0.1) * vel; RITMO.respira = respira;
    const alvo = (VENTO_CLIMA[clima] ?? VENTO_CLIMA.limpo) * forca;
    VENTO.uVento.value += (alvo - VENTO.uVento.value) * Math.min(1, dt * 0.8);
  });
  return null;
}
