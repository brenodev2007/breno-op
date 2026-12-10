import { obra, casasDaPeca, casasInternas } from './construcao.js';
import { CATALOGO } from './catalogo.js';

// Missão de Cruachan (Ordem Paranormal II, playtest, pág. 51–75): os lugares da aventura.
// Ballynyr (introdução) · a mata (cena 1) · a gruta sagrada (cenas 2 e 3).

const sorte = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const K = (x, z) => x + ',' + z;
function kit(o, W, D, sem) {
  const r = sorte(sem), ocup = new Set(), dentro = (x, z) => x >= 0 && z >= 0 && x < W && z < D;
  const marca = (p) => casasDaPeca(p).concat([[p.x, p.z]]).forEach(([x, z]) => ocup.add(K(x, z)));
  const por = (k, x, z, g = 0, e = {}) => { o.por(k, x, z, g, e); marca(o.t.pecas[o.t.pecas.length - 1]); };
  // espalha n peças onde "onde" deixar, sem encostar no que já está posto
  const espalhar = (ks, n, onde, e = () => ({}), folga = 0) => {
    for (let t = 0, f = 0; t < n * 40 && f < n; t++) {
      const x = Math.floor(r() * W), z = Math.floor(r() * D); if (!onde(x, z)) continue;
      const p = { k: ks[f % ks.length], x, z, r: r() * 6.28, ...e(f) }, cs = casasDaPeca(p).concat([[x, z]]);
      if (cs.some(([a, b]) => !dentro(a, b) || ocup.has(K(a, b)) || (folga && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => ocup.has(K(a + u, b + v)))))) continue;
      o.por(p.k, x, z, (p.r * 180) / Math.PI, e(f)); marca(o.t.pecas[o.t.pecas.length - 1]); f++;
    }
  };
  const cada = (f) => { for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) f(x, z); };
  return { r, por, espalhar, cada, ocup };
}

export const BASES_CRUACHAN = {
  // ---------- Ballynyr: a vila reunida na clareira central, numa manhã cinzenta, entre montanhas ----------
  ballynyr: () => {
    const o = obra(), W = 60, D = 52, CX = 30, CZ = 27, { r, por, espalhar, cada } = kit(o, W, D, 1817);
    Object.assign(o.t, { piso: 'grama', entorno: 'montanhas', entAlt: 1.1, mataDens: 2.2, mataTipo: 'coniferas', vegeta: 1.4, clima: 'neblina', tom: 'natural' });
    const clareira = (x, z) => Math.hypot((x - CX) / 1.1, z - CZ) < 8.5 + Math.sin(Math.atan2(z - CZ, x - CX) * 5) * 0.6;
    const estrada = (x, z) => (z > CZ && Math.abs(x - (CX + Math.sin(z * 0.3) * 1.2)) < 1.4) || (z < CZ && z > 4 && Math.abs(x - (CX - 2 + Math.sin(z * 0.4))) < 1.1);
    cada((x, z) => {
      const h = Math.max(0, Math.sin(x * 0.17 + 1) * Math.cos(z * 0.15) * 0.3 + Math.max(0, 9 - z) * 0.14 + Math.max(0, Math.abs(x - CX) - 22) * 0.12);
      if (!clareira(x, z) && h > 0.1) o.t.relevo[K(x, z)] = Math.round(h * 8) / 8;
      if (clareira(x, z)) o.piso(Math.hypot(x - CX, z - CZ) < 4 ? 'cascalho' : 'folhas', x, z, x, z); else if (estrada(x, z)) o.piso('lama', x, z, x, z);
      else if (z > 39 && (x < 15 || x > 45) && Math.floor(x / 3) % 2 === 0) o.piso('palha', x, z, x, z); // roças ao sul
    });
    // a fogueira enorme no meio do círculo de pedras, com bancos e toras para o povo sentar em volta
    por('fogueira_grande', CX, CZ, 0, { s: 1.1 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; if (Math.abs(Math.sin(a) - 1) < 0.2) continue; por('monolito', Math.round(CX + Math.cos(a) * 7.6), Math.round(CZ + Math.sin(a) * 6.8), (a * 180) / Math.PI, { s: 0.75 + (i % 3) * 0.15 }); }
    [0.5, 1.6, 2.7, 3.8, 4.9].forEach((a) => por('painted_wooden_bench', Math.round(CX + Math.cos(a) * 4.6), Math.round(CZ + Math.sin(a) * 4.2), (Math.atan2(CX - (CX + Math.cos(a)), CZ - (CZ + Math.sin(a))) * 180) / Math.PI, { s: 1.15 }));
    por('dead_tree_trunk_02', CX - 5, CZ + 1, 85, { s: 0.7 }); por('oferendas', CX - 4, CZ - 5); por('cranio_cavalo', CX + 4, CZ - 5, 200); por('pote_barro', CX + 5, CZ - 3, 30); por('lenha', CX + 6, CZ + 3, 70); por('wooden_barrels_01', CX + 7, CZ - 1, 20, { s: 0.6 });
    // as casas, todas com interior (dá para entrar), de porta virada para a clareira
    const casas = [['casarao_int', 41, 11, 0], ['casa_int', 15, 18, 90], ['casa_int', 15, 36, 90], ['cabana_int', 11, 27, 90], ['casa_int', 47, 31, -90], ['cabana_int', 49, 21, -90], ['cabana_int', 21, 46, 180], ['cabana_int', 39, 46, 180], ['cabana_int', 21, 8, 0]];
    casas.forEach(([k, x, z, g]) => por(k, x, z, g));
    const dentro = new Set(), porta = new Set(); casasInternas(o.t).forEach((p, k) => { dentro.add(k); o.t.pisos[k] = 'folhas'; delete o.t.relevo[k]; });
    // em volta de cada casa o chão fica plano (senão o piso de dentro fica torto)
    dentro.forEach((k) => { const [x, z] = k.split(',').map(Number); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const q = K(x + a, z + b); delete o.t.relevo[q]; if (Math.abs(a) <= 1 && Math.abs(b) <= 1 && !dentro.has(q)) porta.add(q); } });
    const juntoDeCasa = (x, z) => !dentro.has(K(x, z)) && !porta.has(K(x, z)) && [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, 1], [1, 2], [1, -2]].some(([a, b]) => dentro.has(K(x + a, z + b)));
    por('forja', 23, 21, 70); por('lenha', 21, 24, 10); por('wooden_axe_02', 22, 24, 40); por('celeiro', 52, 42, 0); por('poco', 37, 20); por('wooden_bucket_01', 38, 21, 30); por('torre', 6, 8, 30);
    por('carroca', 42, 38, 35); [[46, 40], [44, 44]].forEach(([x, z], i) => por('feno', x, z, i * 50));
    // um cercado só, com poucos bichos
    [[6, 40], [9, 40], [12, 40], [6, 47], [9, 47], [12, 47]].forEach(([x, z]) => por('cerca', x, z, 0));
    por('vaca', 9, 43, 40, { quieto: 1 }); por('cavalo', 49, 38, 120, { quieto: 1 }); por('cachorro', CX + 4, CZ + 6, 210);
    por('espantalho', 12, 50, 0); por('totem_ossos', 33, 5, 180); por('placa', CX + 2, 49, 0, { texto: 'Ballynyr' });
    // a vida em volta das casas: barris, caixotes, baldes, cestos, floreiras, escadas e ferramentas (modelos de verdade)
    espalhar(['Barrel_01', 'wooden_crate_01', 'wooden_bucket_02', 'wicker_basket_01', 'planter_box_01', 'wooden_crate_02', 'wine_barrel_01', 'wooden_ladder', 'rusted_spade_01', 'WoodenTable_01', 'lenha', 'Barrel_01'], 44, juntoDeCasa, (i) => ({ s: 0.95 + (i % 3) * 0.1 }));
    // mata de verdade: abetos altos ao norte (para onde os escolhidos vão) e bosques nas bordas
    const borda = (x, z) => z < 6 || x < 4 || x > W - 5 || (z > 48 && (x < 18 || x > 42));
    espalhar(['conifera', 'conifera_alta', 'conifera_esguia', 'conifera', 'abeto', 'conifera_jovem'], 80, (x, z) => borda(x, z) && Math.abs(x - (CX - 2)) > 2 && !dentro.has(K(x, z)), (i) => ({ s: 0.85 + (i % 5) * 0.12 }));
    espalhar(['conifera', 'arvore_frondosa', 'conifera_esguia', 'arvore_frondosa', 'conifera_jovem', 'pinheiro'], 28, (x, z) => !borda(x, z) && !clareira(x, z) && !estrada(x, z) && Math.hypot(x - CX, z - CZ) > 11 && !juntoDeCasa(x, z), (i) => ({ s: 0.85 + (i % 4) * 0.15 }), 1);
    espalhar(['moita_grande', 'arbusto2', 'fern_02', 'shrub_03', 'arbusto4', 'fern_02'], 70, (x, z) => !clareira(x, z) && !estrada(x, z) && !juntoDeCasa(x, z), (i) => ({ s: 0.85 + (i % 3) * 0.2 }));
    espalhar(['tree_stump_01', 'tree_stump_02', 'dead_tree_trunk', 'boulder_01', 'tree_stump_01'], 16, (x, z) => !clareira(x, z) && !estrada(x, z) && Math.hypot(x - 30, z - 36) > 3, (i) => ({ s: 0.8 + (i % 3) * 0.2 }), 1);
    espalhar(['capim_alto', 'flores', 'dente_leao', 'celandina', 'capim'], 60, (x, z) => !clareira(x, z) && !estrada(x, z) && z > 7, (i) => ({ s: 0.9 + (i % 4) * 0.2 }));
    espalhar(['bruma'], 6, (x, z) => !clareira(x, z) && (z < 10 || x < 8 || x > W - 8), () => ({ s: 1.3 }));
    // nada atravessando as paredes nem tapando as portas das casas
    o.t.pecas = o.t.pecas.filter((p) => { const c = CATALOGO[p.k], l = [[p.x, p.z], ...casasDaPeca(p)]; return c && (c.oco || !l.some(([x, z]) => dentro.has(K(x, z)) || porta.has(K(x, z)))); });
    void r; return o.t;
  },

  // ---------- Cena 1: a borda da mata, o bosque dos espinheiros, o rio de brumas e a encosta escura ----------
  cruachan_mata: () => {
    const o = obra(), W = 50, D = 96, { r, por, espalhar, cada } = kit(o, W, D, 9157);
    Object.assign(o.t, { piso: 'mata', entorno: 'montanhas', entAlt: 1.25, mataDens: 2.6, mataTipo: 'coniferas', vegeta: 1.3, clima: 'neblina', tom: 'musgo' });
    const RIO = [44, 49], BOS = [62, 83], ENC = [14, 27], FUNDO = 13, ALTO = 2.5;
    const rioZ = (x) => Math.round(Math.sin(x * 0.21) * 0.8);
    const noRio = (x, z) => z >= RIO[0] + rioZ(x) && z <= RIO[1] + rioZ(x);
    const corredor = (x, z) => [19 + Math.sin(z * 0.45) * 1.5, 25 + Math.sin(z * 0.3 + 1) * 2, 31 + Math.cos(z * 0.4) * 1.5].some((c) => Math.abs(x - c) < 0.8);
    const trilha = (x, z) => z > BOS[1] && Math.abs(x - (25 + Math.sin(z * 0.35) * 2.2)) < 1.1; // a picada por onde o grupo entra
    const nicho = (x, z) => x >= 23 && x <= 27 && z >= 1 && z <= 5; // o recuo no paredão, onde fica a boca da gruta
    cada((x, z) => {
      let h = ALTO + Math.sin(x * 0.23 + z * 0.11) * 0.25;
      if (z <= ENC[1]) h = z <= FUNDO ? -3 : -3 + ((z - FUNDO) / (ENC[1] - FUNDO)) * (ALTO + 3) + Math.sin(x * 0.7 + z) * 0.15;
      if (z <= 4) h = 8; if (z === 5) h = 4.5; // o paredão
      if (nicho(x, z)) h = -3;
      o.t.relevo[K(x, z)] = Math.round(h * 8) / 8;
      if (noRio(x, z)) o.t.agua[K(x, z)] = 'rio';
      if (trilha(x, z)) o.piso('terra', x, z, x, z); else if (z <= FUNDO && z > 5) o.piso(Math.sin(x * 0.8 + z) > 0.2 ? 'lama' : 'terra', x, z, x, z); else if (z <= ENC[1] && z > FUNDO) o.piso(Math.sin(x * 1.3 + z * 0.7) > 0.3 ? 'cascalho' : 'terra', x, z, x, z);
    });
    // o rio: só o tronco cruza, por cima da água; névoa em volta
    por('tronco_ponte', 25, Math.round((RIO[0] + RIO[1]) / 2) + rioZ(25), 4);
    for (let x = 2; x < W; x += 5) { if (Math.abs(x - 25) > 5) por('bruma', x, RIO[0] - 1 + rioZ(x), x * 20, { s: 1.2 }); if (x % 10 === 2 && Math.abs(x + 2 - 25) > 7) por('nuvem_grande', x + 2, RIO[1] + 1, x * 9, { y: 0.2 }); }
    espalhar(['rock_moss_set_01', 'rock_moss_set_02', 'pedra_musgo', 'rock_07'], 16, (x, z) => !noRio(x, z) && (noRio(x, z - 1) || noRio(x, z + 1)) && Math.abs(x - 25) > 2, (i) => ({ s: 0.8 + (i % 3) * 0.3 }));
    espalhar(['juncos'], 14, (x, z) => !noRio(x, z) && (noRio(x, z - 1) || noRio(x, z + 1)) && Math.abs(x - 25) > 2);
    // a borda da floresta, ao sul: mata fechada desde o primeiro passo, só a picada aberta
    espalhar(['abeto', 'abeto2', 'pinheiro', 'conifera', 'arvore_frondosa'], 64, (x, z) => z > BOS[1] + 1 && !trilha(x, z) && !trilha(x - 1, z) && !trilha(x + 1, z), (i) => ({ s: 1.05 + (i % 4) * 0.2 }), 1);
    espalhar(['fern_02', 'moita', 'shrub_03', 'arbusto2', 'tree_stump_01', 'fern_02'], 50, (x, z) => z > BOS[1] + 1 && !trilha(x, z), (i) => ({ s: 0.9 + (i % 3) * 0.25 }));
    // o bosque dos espinheiros: corredores estreitos no meio, mais esparso pelas laterais
    for (let z = BOS[0]; z <= BOS[1]; z += 3) for (let x = 15; x <= 35; x += 3) if (!corredor(x, z) && !corredor(x + 1, z) && r() < 0.8) por(r() < 0.5 ? 'espinheiro_seco' : 'espinheiro_torto', x, z, r() * 360, { s: 0.85 + r() * 0.35 });
    espalhar(['espinheiro_seco', 'espinheiro_torto', 'espinheiro', 'arbusto_seco', 'abeto2', 'arvore_morta'], 34, (x, z) => z >= BOS[0] && z <= BOS[1] && (x < 13 || x > 37), (i) => ({ s: 0.8 + (i % 3) * 0.25 }), 1);
    espalhar(['dry_branches_medium_01', 'cascas', 'urtiga'], 26, (x, z) => z >= BOS[0] - 2 && z <= BOS[1], (i) => ({ s: 0.9 + (i % 3) * 0.2 }));
    // a mata fechada entre uma área e outra
    const mata = (x, z) => (z > RIO[1] + 2 && z < BOS[0] - 1) || (z > ENC[1] + 1 && z < RIO[0] - 2);
    espalhar(['conifera', 'abeto', 'conifera_alta', 'pinheiro', 'arvore_frondosa', 'conifera_esguia', 'dead_tree_trunk', 'tree_stump_01'], 70, (x, z) => mata(x, z) && Math.abs(x - 25) > 3, (i) => ({ s: 1 + (i % 4) * 0.2 }), 1);
    espalhar(['fern_02', 'moita', 'shrub_03', 'arbusto2', 'root_cluster_02'], 60, (x, z) => mata(x, z), (i) => ({ s: 0.9 + (i % 3) * 0.25 }));
    espalhar(['olhos'], 7, (x, z) => (mata(x, z) || (z >= BOS[0] && z <= BOS[1])) && Math.abs(x - 25) > 6, () => ({ y: 0.3 }));
    // a encosta escura: raízes expostas e pedras soltas
    espalhar(['root_cluster_01', 'pine_roots', 'single_root', 'raiz_arco'], 26, (x, z) => z > FUNDO && z < ENC[1], (i) => ({ s: 1 + (i % 3) * 0.3 }));
    espalhar(['pedras_soltas', 'stone_01', 'pedras_soltas', 'rock_07'], 22, (x, z) => z > FUNDO && z < ENC[1], (i) => ({ s: 0.9 + (i % 3) * 0.3 }));
    espalhar(['arvore_morta', 'arvore_torta', 'tronco_fino'], 8, (x, z) => z > FUNDO + 2 && z < ENC[1] && Math.abs(x - 25) > 4, (i) => ({ s: 0.9 + (i % 3) * 0.2 }), 1);
    // o fundo: o paredão cinzento coberto de musgo, e o arco de pedra com runas encaixado num recuo da rocha
    por('arco_runico', 25, 5, 0, { s: 1.05 }); por('tocha_chao', 21, 8); por('cipos', 20, 6); por('cipos', 30, 6, 40);
    for (let x = 1; x < W - 3; x += 4) if (Math.abs(x - 25) > 5) por(x % 8 === 1 ? 'rock_face_01' : 'rock_face_02', x, 6, x * 13, { s: 1.1 + (x % 3) * 0.2 });
    espalhar(['cogumelos_ruivos', 'fern_02', 'cogumelos', 'fern_02'], 18, (x, z) => z > 6 && z <= FUNDO && Math.abs(x - 25) > 3);
    espalhar(['bruma'], 6, (x, z) => z > 6 && z <= FUNDO + 3 && Math.abs(x - 25) > 6, () => ({ s: 1.4 }));
    return o.t;
  },

  // ---------- Cenas 2 e 3: a gruta sagrada dos druidas ----------
  cruachan_gruta: () => {
    const o = obra(), W = 56, D = 60, CX = 28, CZ = 27, { r, por, espalhar, cada, ocup } = kit(o, W, D, 4421);
    Object.assign(o.t, { piso: 'rocha', entorno: 'caverna', entAlt: 1, mataDens: 0, vegeta: 0, clima: 'limpo', tom: 'musgo' });
    // a gruta ocupa o mapa inteiro: só uma borda irregular de rocha nas beiradas, com a passagem estreita da entrada ao sul (dois de largura)
    const beira = (x, z) => Math.min(x, z, W - 1 - x, D - 1 - z) - (Math.sin(x * 0.7 + z * 0.3) + Math.sin(z * 0.9 - x * 0.4)) * 0.45;
    const entrada = (x, z) => z >= D - 3 && (x === 27 || x === 28);
    const salao = (x, z) => beira(x, z) >= 1.2;
    const antigo = (x, z) => Math.hypot((x - CX) / 23, (z - CZ) / 21) < 1 || (z > 40 && Math.abs(x - 27.5) < 9 - (z - 40) * 0.62); // o salão principal (o resto são galerias laterais)
    const PLAT = (x, z) => Math.hypot(x - 42, z - 15) < 5.3; // 4. a plataforma de 4 m (só escalando)
    const ALCOVA = (x, z) => Math.hypot((x - 14) / 6, (z - 18) / 5) < 1; // 5. o patamar de lajes da alcova
    const DEGRAU = { 21: 1.5, 22: 1, 23: 0.5 }; // a escadaria natural, de três degraus
    const riachoX = (z) => { const a = 35 - (z - 21) * 0.3 + Math.sin(z * 0.45) * 1.3; return z < 44 ? a : 29.2 + (28 - 29.2) * Math.min(1, (z - 44) / 10); };
    const agua = (x, z) => Math.hypot(x - 21, (z - 27) * 1.3) < 2.3 || Math.hypot(x - 35, (z - 21) * 1.2) < 2.6 || (z > 21 && Math.abs(x - riachoX(z)) < 1.05);
    cada((x, z) => {
      const k = K(x, z);
      if (!salao(x, z) && !entrada(x, z)) { o.t.relevo[k] = 6; o.piso('penedo', x, z, x, z); return; }
      if (PLAT(x, z)) { o.t.relevo[k] = 2.75; return; }
      if (ALCOVA(x, z)) { o.t.relevo[k] = 2; o.piso('cascalho', x, z, x, z); return; }
      if (z >= 17 && z <= 19 && DEGRAU[x]) { o.t.relevo[k] = DEGRAU[x]; return; }
      if (agua(x, z)) { o.t.agua[k] = 'mistica'; return; }
      const d = Math.hypot(x - CX, z - 25), m = Math.sin(x * 0.55 + z * 0.4) + Math.sin(x * 0.21 - z * 0.33) * 0.8;
      if (d < 8 && m > 0) o.piso('terra', x, z, x, z); else if (m > 0.9 || !antigo(x, z)) o.piso(m > 0 ? 'cascalho' : 'penedo', x, z, x, z); else if (m < -1.1) o.piso('penedo', x, z, x, z);
    });
    // as paredes da gruta: paredões altos e recortados ao longo das beiradas do mapa (fora dele não há nada)
    const per = 2 * (W + D);
    for (let s = 0; s < per; s += 3.4) {
      let x, z; if (s < W) { x = s; z = 0; } else if (s < W + D) { x = W - 1; z = s - W; } else if (s < 2 * W + D) { x = W - 1 - (s - W - D); z = D - 1; } else { x = 0; z = D - 1 - (s - 2 * W - D); }
      x = Math.round(Math.max(1, Math.min(W - 2, x))); z = Math.round(Math.max(1, Math.min(D - 2, z)));
      if (z >= D - 3 && Math.abs(x - 27.5) < 4) continue; // a boca da entrada fica aberta
      por(Math.round(s) % 2 ? 'paredao_gruta' : 'paredao_gruta2', x, z, (Math.atan2(CX - x, CZ - z) * 180) / Math.PI + r() * 40, { s: 1.05 + r() * 0.4, y: -1.5 });
    }
    // os cantos e as galerias laterais: estalagmites, blocos caídos e cogumelos
    espalhar(['estalagmites_escuras', 'estalagmites', 'pedregulho', 'estalagmites_escuras', 'pedra_pontuda'], 46, (x, z) => salao(x, z) && !antigo(x, z) && !PLAT(x, z) && !ALCOVA(x, z) && !o.t.agua[K(x, z)], (i) => ({ s: 0.8 + (i % 3) * 0.3 }), 1);
    // 7. a parede dos nichos, com a faixa de runas e o pórtico de fitas à frente; o feixe de sol cai por uma fenda
    por('parede_nichos', CX, 7); por('portico_fitas', CX, 11, 0, { s: 0.85 }); por('feixe_sol', CX, 12); por('tocha_chao', 22, 11); por('tocha_chao', 34, 11);
    // 1. altar das vinhas, com o crânio de Muc Druídech · 2. a laje do buraco das raízes · 3. a pilha de cinzas e o X
    por('altar_vinhas', CX, 24, 0, { s: 1.35 }); por('buraco_raizes', CX, 31, 0, { s: 1.5 }); por('pilha_cinzas', 39, 38, 20, { s: 1.3 }); por('tocha_chao', 42, 36);
    // 4. plataforma elevada (4 m): o baú romano; 4.2 o nicho da névoa congelante na parede do fundo
    por('plataforma_gruta', 42, 15, 0, { y: -2.75 }); por('treasure_chest', 42, 16, -20, { s: 1.2 }); por('nicho_nevoa', 42, 12, -20); por('estalagmites', 39, 13, 0, { s: 0.55 }); por('estalagmites', 45, 18, 70, { s: 0.5 }); por('tocha_chao', 40, 12);
    // 5. o patamar de lajes da alcova e a escadaria: 5.1 o painel e a inscrição antiga, 5.2 os potes de argila
    por('patamar_lajes', 14, 18, 0, { y: -2 }); por('escada_lajes', 23, 18, 90, { y: -0.45 });
    por('painel_runico', 11, 15, 25); por('inscricao_antiga', 16, 14, -10); por('potes_argila', 13, 16, 20); por('tocha_chao', 9, 17); por('tocha_chao', 18, 15); por('cogumelos_ruivos', 10, 20); por('estalagmites', 17, 21, 0, { s: 0.5 });
    // as pedras altas ao lado da alcova
    por('monolito', 21, 13, 10, { s: 1.35 }); por('monolito', 24, 22, -20, { s: 1.05 });
    // 6. o monólito pesado, caído rente à parede (o nicho fica atrás dele)
    por('monolito_caido', 47, 28, 85);
    // pedras rúnicas escondidas nos pontos de interesse (o mestre move para os nichos quando os jogadores acharem)
    por('runa_arvore', 29, 24, 0, { y: 0.5 }); por('runa_rio', CX, 31, 0, { y: -0.3 }); por('runa_sol', 40, 38, 0, { y: -0.3 }); por('runa_nuvem', 42, 12, 0, { y: 1.2 }); por('runa_terra', 49, 27, 0, { y: -0.2 }); por('runa_montanha', 49, 29, 0, { y: -0.2 });
    // a estela da entrada, tochas, cristais junto da água, cogumelos e estalagmites
    por('estela_runica', 10, 35, 30, { s: 1.2 }); por('tocha_chao', 12, 37);
    [[22, 28], [35, 29], [18, 31], [24, 42], [33, 43]].forEach(([x, z]) => por('tocha_chao', x, z));
    [[25, 49], [31, 47], [24, 46], [31, 51], [26, 53], [30, 54], [18, 27], [37, 24], [32, 36]].forEach(([x, z], i) => por('cristais', x, z, i * 70, { s: 0.7 + (i % 3) * 0.3 }));
    espalhar(['estalagmites_escuras'], 12, (x, z) => salao(x, z) && z > 38 && !o.t.agua[K(x, z)] && Math.abs(x - riachoX(z)) > 2, (i) => ({ s: 0.8 + (i % 3) * 0.3 }));
    espalhar(['estalagmites', 'estalagmites_escuras'], 26, (x, z) => salao(x, z) && (!salao(x + 3, z) || !salao(x - 3, z) || !salao(x, z + 3) || !salao(x, z - 3)) && !PLAT(x, z) && !ALCOVA(x, z) && !o.t.agua[K(x, z)], (i) => ({ s: 0.6 + (i % 3) * 0.3 }));
    espalhar(['cogumelos_ruivos', 'cogumelos_ruivos', 'cogumelos'], 34, (x, z) => salao(x, z) && !o.t.agua[K(x, z)] && Math.hypot(x - CX, z - 24) > 6 && !PLAT(x, z), (i) => ({ s: 0.7 + (i % 3) * 0.3 }));
    espalhar(['pedras_soltas', 'stone_01', 'rock_07'], 14, (x, z) => salao(x, z) && Math.hypot(x - CX, z - 25) > 9 && !PLAT(x, z) && !ALCOVA(x, z) && !o.t.agua[K(x, z)], (i) => ({ s: 0.7 + (i % 2) * 0.4 }));
    espalhar(['esporos'], 4, (x, z) => salao(x, z) && Math.hypot(x - CX, z - 25) < 14);
    espalhar(['bruma'], 3, (x, z) => salao(x, z) && z > 38, () => ({ s: 1.1 }));
    void ocup; return o.t;
  }
};

export const MAPAS_CRUACHAN = {
  ballynyr: { nome: 'Ballynyr', desc: 'A vila reunida na clareira central, entre montanhas, numa manhã cinzenta (introdução)', editavel: true, missao: 'cruachan', cols: 60, rows: 52, ambiente: 'dia', brilho: 0.95, som: 'vila', entrada: [30, 36],
    npcs: [] },
  cruachan_mata: { nome: 'Mata de Cruachan', desc: 'Cena 1: a borda da mata, o bosque dos espinheiros, o rio de brumas e a encosta escura até a gruta', editavel: true, missao: 'cruachan', cols: 50, rows: 96, ambiente: 'dia', brilho: 0.85, som: 'floresta', entrada: [25, 93], npcs: [] },
  cruachan_gruta: { nome: 'Gruta sagrada de Cruachan', desc: 'Cenas 2 e 3: os enigmas druídicos e as crianças da floresta', editavel: true, missao: 'cruachan', cols: 56, rows: 60, ambiente: 'interior', brilho: 1.45, som: 'vento', entrada: [27, 58], npcs: [] }
};
// a missão inteira: um mapa para cada cena, na ordem
export const MISSOES = {
  cruachan: { nome: 'Missão 1: A Caverna de Cruachan', cenas: [['ballynyr', 'Introdução · Ballynyr'], ['cruachan_mata', 'Cena 1 · Nas profundezas da mata'], ['cruachan_gruta', 'Cenas 2 e 3 · A gruta sagrada']] }
};
