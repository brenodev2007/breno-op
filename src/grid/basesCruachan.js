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
  // como na pintura: um salão em forma de cálice, largo no alto (a parede dos nichos), que se estreita ao sul até a saída do riacho
  cruachan_gruta: () => {
    const o = obra(), W = 56, D = 60, CX = 28, CZ = 27, { r, por, espalhar, cada } = kit(o, W, D, 4421);
    Object.assign(o.t, { piso: 'terra', entorno: 'caverna', entAlt: 1, mataDens: 0, vegeta: 0, clima: 'limpo', tom: 'musgo' });
    const ruido = (x, z) => (Math.sin(x * 0.7 + z * 0.3) + Math.sin(z * 0.9 - x * 0.4)) * 0.45;
    // meia largura do salão em cada fileira: topo arredondado, cheio no meio, afunilando para o sul
    const meia = (z) => { if (z <= 24) return 27 * Math.pow(Math.max(0, 1 - Math.pow((24 - z) / 24.6, 4)), 0.25); if (z <= 42) return 27 - (z - 24) * 0.11; const t = Math.min(1, (z - 42) / 17); return 25 + (7.5 - 25) * t * t * (3 - 2 * t); };
    const folga = (x, z) => meia(z) - Math.abs(x - 27.5) + ruido(x, z) - Math.max(0, 1.2 - Math.min(x, W - 1 - x, z, D - 1 - z) * 0.6) * 3; // > 0: dentro
    const salao = (x, z) => folga(x, z) > 1.1;
    const PLAT = (x, z) => Math.hypot(x - 42, z - 15) < 5.3; // 4. a plataforma de 4 m (só escalando)
    const ALCOVA = (x, z) => Math.hypot((x - 14) / 6, (z - 18) / 5) < 1; // 5. o patamar de lajes da alcova
    const DEGRAU = { 21: 1.5, 22: 1, 23: 0.5 }; // a escadaria natural, de três degraus
    const ESCALADA = { 33: 0.7, 34: 1.4, 35: 2.1, 36: 2.75 }; // a subida da plataforma: lajes em degrau no lado oeste (z 14–16)
    const riachoX = (z) => { const a = 35 - (z - 21) * 0.3 + Math.sin(z * 0.45) * 1.3; return z < 44 ? a : 29.2 + (28.5 - 29.2) * Math.min(1, (z - 44) / 10); };
    // a água verde que desce da cascata (ao lado da alcova), passa atrás da escada e vai até a poça ao pé das pedras altas
    const fio = [[19.5, 13.6], [22, 15], [24.5, 15.8], [25.6, 18.5], [25.8, 21], [24.4, 24.5], [21.5, 27.2]];
    const pertoFio = (x, z) => { let m = 9; for (let i = 1; i < fio.length; i++) { const [ax, az] = fio[i - 1], [bx, bz] = fio[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return m; };
    const agua = (x, z) => Math.hypot(x - 21, (z - 28) * 1.3) < 2.2 || Math.hypot(x - 35, (z - 21) * 1.2) < 2.6 || (z > 21 && Math.abs(x - riachoX(z)) < 1.05) || pertoFio(x, z) < 0.62;
    cada((x, z) => {
      const k = K(x, z);
      if (!salao(x, z)) { const d = Math.max(0, 1.1 - folga(x, z)); o.t.relevo[k] = Math.round(Math.min(9, 5 + d * 0.7 + Math.sin(x * 1.3 + z * 0.7) * 0.8) * 4) / 4; o.piso('penedo', x, z, x, z); return; }
      if (PLAT(x, z)) { o.t.relevo[k] = 2.75; return; }
      if (z >= 14 && z <= 16 && ESCALADA[x]) { o.t.relevo[k] = ESCALADA[x]; o.piso('penedo', x, z, x, z); return; }
      if (ALCOVA(x, z)) { o.t.relevo[k] = 2; o.piso('cascalho', x, z, x, z); return; }
      if (z >= 17 && z <= 19 && DEGRAU[x]) { o.t.relevo[k] = DEGRAU[x]; return; }
      if (agua(x, z)) { o.t.agua[k] = 'mistica'; return; }
      // chão de musgo no salão; terra batida no caminho do meio; cascalho na beira da água; pedra nua junto das paredes
      const m = Math.sin(x * 0.55 + z * 0.4) + Math.sin(x * 0.21 - z * 0.33) * 0.8, f = folga(x, z), beira = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => agua(x + a, z + b));
      if (beira) o.piso('cascalho', x, z, x, z); else if (f < 3.2) o.piso(m > 0.2 ? 'penedo' : 'cascalho', x, z, x, z); else if (Math.abs(x - CX) < 2.2 + Math.sin(z * 0.5) && z > 32) o.piso('folhas', x, z, x, z); else if (m < -1.1) o.piso('folhas', x, z, x, z); else if (m > 1.2) o.piso('cascalho', x, z, x, z);
    });
    // as paredes da gruta: paredões altos e recortados ao longo do contorno do salão (a boca do riacho fica aberta)
    const borda = []; cada((x, z) => { if (salao(x, z) && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => !salao(x + a, z + b)) && !(z > D - 5 && Math.abs(x - 28) < 4)) borda.push([x + (x - CX) * 0.04, z + (z - CZ) * 0.04]); });
    const postos = []; borda.sort((a, b) => Math.atan2(a[1] - CZ, a[0] - CX) - Math.atan2(b[1] - CZ, b[0] - CX)).forEach(([x, z]) => { if (postos.every(([a, b]) => Math.hypot(a - x, b - z) > 3.3)) postos.push([x, z]); });
    postos.forEach(([x, z], i) => { const xi = Math.round(Math.max(1, Math.min(W - 2, x + Math.sign(x - CX) * 0.6))), zi = Math.round(Math.max(1, Math.min(D - 2, z + (z < CZ ? -0.6 : 0.4)))); o.por(i % 2 ? 'paredao_gruta' : 'paredao_gruta2', xi, zi, (Math.atan2(CX - xi, CZ - zi) * 180) / Math.PI + r() * 40, { s: 1.1 + r() * 0.4, y: -1.6 }); });
    // a segunda fileira, já em cima da rocha: o contorno sobe em degraus quebrados, sem topo liso
    // (e o resto da rocha, até os cantos do mapa, coberto de lascas: nada de bloco liso)
    const fora = []; cada((x, z) => { const f = folga(x, z); if (f < -1.4 && (x * 7 + z * 3) % 3 === 0) fora.push([x, z, f]); });
    const postos2 = []; fora.sort((a, b) => b[2] - a[2]).forEach(([x, z, f]) => { if (postos2.every(([a, b]) => Math.hypot(a - x, b - z) > (f > -4 ? 3.6 : 4.4))) postos2.push([x, z, f]); });
    postos2.forEach(([x, z, f], i) => o.por(i % 2 ? 'paredao_gruta2' : 'paredao_gruta', x, z, (Math.atan2(CX - x, CZ - z) * 180) / Math.PI + r() * 60, { s: 1.1 + r() * 0.5 + Math.min(0.5, -f * 0.06), y: -1.2 }));
    // 7. a parede dos nichos, com a faixa de runas e o pórtico de fitas à frente; o feixe de sol cai por uma fenda no teto
    por('parede_nichos', CX, 7, 0, { poi: '7', nota: 'Nichos na parede · o enigma das runas: encaixe as seis pedras na ordem certa', poiAlt: 4.4 }); por('portico_fitas', CX, 11, 0, { s: 0.85 }); por('feixe_sol', CX, 12); por('tocha_chao', 22, 11); por('tocha_chao', 34, 11);
    por('cogumelos_ruivos', 23, 9, 20, { s: 2.2 }); por('cogumelos_ruivos', 33, 9, 140, { s: 1.9 }); por('cogumelos_ruivos', 24, 12, 60, { s: 1.2 });
    // 1. altar das vinhas, com o crânio de Muc Druídech e a ferramenta azul entre os dentes; tochas dos dois lados
    por('altar_vinhas', CX, 24, 0, { s: 1.35, poi: '1', nota: 'Altar das vinhas · pedra rúnica (árvore), a tradução das runas e uma cota de malha' }); por('tocha_chao', 25, 25); por('tocha_chao', 31, 25); por('root_cluster_02', 26, 26, 30, { s: 0.9 }); por('root_cluster_01', 30, 22, 200, { s: 0.8 });
    // 2. a laje grande do buraco das raízes · 3. a fogueira apagada, o X e a inscrição em ocre
    por('buraco_raizes', CX, 31, 0, { s: 1.5, poi: '2', nota: 'Buraco das raízes · pedra rúnica (rio)', poiAlt: 1.4 }); por('pilha_cinzas', 39, 38, 20, { s: 1.3, poi: '3', nota: 'Pilha de cinzas · pedra rúnica (sol)', poiAlt: 1.4 }); por('tocha_chao', 42, 36);
    // 4. plataforma elevada (4 m): o baú romano; 4.2 o nicho da névoa congelante, com cristais de gelo
    por('plataforma_gruta', 42, 15, 0, { y: -2.75 });
    por('treasure_chest', 42, 16, -20, { s: 1.2, poi: '4.1', nota: 'Baú romano · gládio e elmo legionário', poiAlt: 1.3 }); por('nicho_nevoa', 42, 12, -20, { poi: '4.2', nota: 'Nicho da névoa · corselete de couro, 6 flechas de pena de águia e a pedra rúnica (nuvem)', poiAlt: 2.6 });
    // a subida: três lajes de rocha em degrau e cipós pendendo da beirada
    [33, 34, 35].forEach((x, i) => por('laje_escalada', x, 15, i * 7 - 7, x === 34 ? { poi: '4', nota: 'Plataforma elevada (4 m) · sobe-se escalando estas lajes; dá acesso ao baú romano e ao nicho da névoa', poiAlt: 1.6 } : {})); por('cipos', 36, 13, 80); por('cipos', 36, 17, 200); por('cristais_gelo', 45, 13, 0, { s: 0.6 }); por('estalagmites', 39, 13, 0, { s: 0.55 }); por('estalagmites', 45, 18, 70, { s: 0.5 }); por('tocha_chao', 40, 12);
    // 5. o patamar de lajes da alcova e a escadaria; o painel (5.1) tem as tochas presas na rocha; os potes (5.2) ao lado; a cascata verde atrás da escada
    por('patamar_lajes', 14, 18, 0, { y: -2 }); por('escada_lajes', 23, 18, 90, { y: -0.45, poi: '5', nota: 'Escadaria natural · leva à inscrição antiga e ao cesto de vime', poiAlt: 2.4 }); por('cascata_verde', 19, 13, 25);
    por('painel_runico', 11, 15, 25, { poi: '5.1', nota: 'Inscrição antiga · a dica da ordem das runas', poiAlt: 3.2 }); por('inscricao_antiga', 16, 14, -10); por('potes_argila', 13, 16, 20, { poi: '5.2', nota: 'Potes de argila · 2 bálsamos restauradores', poiAlt: 1.4 });
    por('wicker_basket_01', 15, 17, 35, { s: 2.4 }); // o cesto de vime por('cogumelos_ruivos', 10, 20); por('cogumelos_ruivos', 17, 21, 80, { s: 1.3 }); por('estalagmites_escuras', 9, 21, 0, { s: 0.6 });
    // as pedras altas e claras junto da escada
    por('monolito', 25, 14, 10, { s: 1.35 }); por('monolito', 22, 22, -20, { s: 1.05 });
    // 6. o monólito pesado: a pedra alta e torta do canto sudoeste, com o losango e as runas (embaixo dele, as pedras da terra e da montanha)
    por('estela_runica', 9, 38, 25, { s: 1.7, poi: '6', nota: 'Monólito pesado · pedras rúnicas (terra e montanha), presas embaixo dele', poiAlt: 3.4 }); por('tocha_chao', 12, 40);
    // as seis pedras rúnicas, nos pontos do livro: 1 altar (árvore), 2 buraco das raízes (rio), 3 cinzas (sol),
    // 4.2 nicho da névoa (nuvem) e 6 monólito pesado (terra e montanha). Quem acha pega e leva até os nichos (7)
    por('runa_arvore', 30, 25, 40, { y: 0 }); por('runa_rio', CX, 31, -15, { y: 0.1 }); por('runa_sol', 39, 38, 70, { y: 0.02 }); por('runa_nuvem', 42, 13, 160, { y: 0 }); por('runa_terra', 10, 39, -30, { y: 0 }); por('runa_montanha', 8, 39, 110, { y: 0 });
    [[22, 28], [35, 29], [18, 33], [24, 42], [33, 43], [46, 28]].forEach(([x, z]) => por('tocha_chao', x, z));
    // a saída do riacho: cristais altos de gelo nas margens e cristais verdes junto da água
    [[25, 49], [32, 47], [24, 53], [33, 52], [23, 57], [32, 56], [26, 45]].forEach(([x, z], i) => por('cristais_gelo', x, z, i * 50, { s: 0.8 + (i % 3) * 0.25 }));
    [[31, 50], [26, 51], [18, 27], [37, 24], [32, 36], [20, 15]].forEach(([x, z], i) => por('cristais', x, z, i * 70, { s: 0.6 + (i % 3) * 0.25 }));
    por('pedregulho', 30, 45, 30, { s: 1.4 });
    // espetos escuros pelo salão (mais para o sul) e encostados nas paredes; cogumelos e pedras soltas
    espalhar(['estalagmites_escuras', 'estalagmites_escuras', 'pedra_pontuda'], 26, (x, z) => salao(x, z) && z > 36 && !o.t.agua[K(x, z)] && Math.abs(x - riachoX(z)) > 2 && Math.abs(x - 25) + Math.max(0, z - 54) > 1, (i) => ({ s: 0.7 + (i % 3) * 0.3 }));
    espalhar(['estalagmites', 'estalagmites_escuras', 'pedregulho'], 34, (x, z) => salao(x, z) && folga(x, z) < 3.4 && !PLAT(x, z) && !ALCOVA(x, z) && !o.t.agua[K(x, z)], (i) => ({ s: 0.6 + (i % 3) * 0.3 }));
    espalhar(['cogumelos_ruivos', 'cogumelos_ruivos', 'cogumelos'], 40, (x, z) => salao(x, z) && !o.t.agua[K(x, z)] && Math.hypot(x - CX, z - 24) > 5 && !PLAT(x, z), (i) => ({ s: 0.7 + (i % 3) * 0.35 }));
    espalhar(['pedras_soltas', 'stone_01', 'rock_07'], 16, (x, z) => salao(x, z) && Math.hypot(x - CX, z - 25) > 8 && !PLAT(x, z) && !ALCOVA(x, z) && !o.t.agua[K(x, z)], (i) => ({ s: 0.7 + (i % 2) * 0.4 }));
    espalhar(['esporos'], 4, (x, z) => salao(x, z) && Math.hypot(x - CX, z - 25) < 14);
    espalhar(['bruma'], 4, (x, z) => salao(x, z) && z > 40, () => ({ s: 1.1 }));
    // a subida da plataforma fica livre (nada espalhado em cima das lajes)
    o.t.pecas = o.t.pecas.filter((p) => !(p.x >= 33 && p.x <= 36 && p.z >= 14 && p.z <= 16) || p.k === 'laje_escalada');
    return o.t;
  }
};

export const MAPAS_CRUACHAN = {
  ballynyr: { nome: 'Ballynyr', desc: 'A vila reunida na clareira central, entre montanhas, numa manhã cinzenta (introdução)', editavel: true, missao: 'cruachan', cols: 60, rows: 52, ambiente: 'dia', brilho: 0.95, som: 'vila', entrada: [30, 36],
    npcs: [] },
  cruachan_mata: { nome: 'Mata de Cruachan', desc: 'Cena 1: a borda da mata, o bosque dos espinheiros, o rio de brumas e a encosta escura até a gruta', editavel: true, missao: 'cruachan', cols: 50, rows: 96, ambiente: 'dia', brilho: 0.85, som: 'floresta', entrada: [25, 93], npcs: [] },
  cruachan_gruta: { nome: 'Gruta sagrada de Cruachan', desc: 'Cenas 2 e 3: os enigmas druídicos, as seis runas e as crianças da floresta', editavel: true, missao: 'cruachan', cols: 56, rows: 60, ambiente: 'interior', brilho: 1.45, som: 'vento', entrada: [25, 56], npcs: [] }
};
// a missão inteira: um mapa para cada cena, na ordem
export const MISSOES = {
  cruachan: { nome: 'Missão 1: A Caverna de Cruachan', cenas: [['ballynyr', 'Introdução · Ballynyr'], ['cruachan_mata', 'Cena 1 · Nas profundezas da mata'], ['cruachan_gruta', 'Cenas 2 e 3 · A gruta sagrada']] }
};
