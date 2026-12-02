import * as THREE from 'three';

// O three escreve por extenso, em todos os materiais, o cálculo de cada luz e cada amostra de sombra: cada material
// levava mais de um segundo para a placa preparar. Aqui isso vira laço, com o mesmo resultado na tela. O limite do laço
// passa por um uniforme (sempre 1) só para o compilador do Windows não desenrolar tudo de novo.
const c = THREE.ShaderChunk, RE = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
const ate = (n) => 'int( viewMatrix[ 3 ][ 3 ] * float( ' + n + ' ) + 0.5 )';

// as luzes sem sombra dos materiais físicos: mesma queda com a distância, com o brilho especular na forma enxuta do GGX.
// Somadas de uma vez só, custam pouco tanto para preparar quanto para desenhar.
const PONTOS = `
#ifdef STANDARD
  { float gA = pow2( material.roughness ), gA2 = gA * gA; vec3 gD = vec3( 0.0 ), gS = vec3( 0.0 );
  for ( int i = LUZ_A; i < NUM_POINT_LIGHTS; i ++ ) {
    vec3 L = pointLights[ i ].position - geometryPosition; float dd = dot( L, L ), al = pointLights[ i ].distance, q = dd / max( al * al, 1e-4 ); q = al > 0.0 ? saturate( 1.0 - q * q ) : 1.0;
    if ( q > 0.0 && pointLights[ i ].color != vec3( 0.0 ) ) {
    float at = q * q * min( pow( max( dd, 1e-4 ), - 0.5 * pointLights[ i ].decay ), 100.0 ); L *= inversesqrt( max( dd, 1e-6 ) );
    vec3 r = pointLights[ i ].color * ( at * saturate( dot( geometryNormal, L ) ) ); gD += r;
    vec3 H = normalize( L + geometryViewDir ); float nh = saturate( dot( geometryNormal, H ) ), vh = saturate( dot( L, H ) ), dn = nh * nh * ( gA2 - 1.0 ) + 1.0;
    gS += r * ( gA2 / ( dn * dn * max( 0.1, vh * vh ) * ( 4.0 * gA + 2.0 ) ) ); }
  }
  reflectedLight.directDiffuse += gD * RECIPROCAL_PI * material.diffuseColor; reflectedLight.directSpecular += gS * RECIPROCAL_PI * material.specularColor; }
#else
  for ( int i = LUZ_A; i < NUM_POINT_LIGHTS; i ++ ) { pointLight = pointLights[ i ]; getPointLightInfo( pointLight, geometryPosition, directLight ); ${RE} }
#endif
`;
export function trocarLuzes(s) {
  const a = s.indexOf('#pragma unroll_loop_start'), FIM = '#pragma unroll_loop_end', b = s.indexOf(FIM, a), laco = a < 0 || b < 0 ? '' : s.slice(a, b);
  if (!laco.includes('i < NUM_POINT_LIGHTS') || !laco.includes(RE)) return s; // outra versão do three: segue como era
  const sombra = laco.replace('i < NUM_POINT_LIGHTS', 'i < NUM_POINT_LIGHT_SHADOWS').replace(RE, 'if ( directLight.visible ) { ' + RE + ' }');
  s = s.slice(0, a) + '\n#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0\n' + sombra + FIM + '\n#define LUZ_A NUM_POINT_LIGHT_SHADOWS\n#else\n#define LUZ_A 0\n#endif\n'
    + PONTOS + s.slice(b + FIM.length);
  const i = s.indexOf('spotLight = spotLights[ i ];'), j = s.indexOf(RE, i);
  return i > 0 && j > 0 ? s.slice(0, j) + 'if ( directLight.visible ) { ' + RE + ' }' + s.slice(j + RE.length) : s;
}
// troca o corpo de uma função do shader
function corpo(s, nome, novo) {
  const a = s.indexOf(nome); if (a < 0) return s; const j = s.indexOf('{', a); let n = 1, k = j + 1; while (n && k < s.length) { if (s[k] === '{') n++; if (s[k] === '}') n--; k++; }
  return n ? s.slice(0, j + 1) + novo + s.slice(k - 1) : s;
}
export function trocarSombras(s) {
  if (!s.includes('float texture2DCompare(') || !s.includes('vec2 cubeToUV(')) return s;
  // 4×4 amostras com peso nas bordas: a mesma média 3×3 suave de antes
  s = corpo(s, 'float getShadow(', `
    shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias; float shadow = 1.0;
    if ( shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0 && shadowCoord.z <= 1.0 ) {
      vec2 p = shadowCoord.xy * shadowMapSize - 0.5, b = floor( p ), w = p - b; shadow = 0.0;
      for ( int k = 0; k < ${ate('16.0')}; k ++ ) { float ky = floor( float( k ) * 0.25 ); vec2 o = vec2( float( k ) - ky * 4.0, ky ); shadow += ( o.x < 0.5 ? 1.0 - w.x : o.x > 2.5 ? w.x : 1.0 ) * ( o.y < 0.5 ? 1.0 - w.y : o.y > 2.5 ? w.y : 1.0 ) * step( shadowCoord.z, unpackRGBAToDepth( textureLod( shadowMap, ( b + o - 0.5 ) / shadowMapSize, 0.0 ) ) ); }
      shadow /= 9.0;
    }
    return mix( 1.0, shadow, shadowIntensity );`);
  return corpo(s, 'float getPointShadow(', `
    float shadow = 1.0, dist = length( shadowCoord.xyz );
    if ( dist <= shadowCameraFar && dist >= shadowCameraNear ) {
      float dp = ( dist - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear ) + shadowBias; vec3 d = normalize( shadowCoord.xyz ); vec2 tx = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) ); float o = shadowRadius * tx.y; shadow = 0.0;
      for ( int k = 0; k < ${ate('9.0')}; k ++ ) { vec3 q = k == 8 ? vec3( 0.0 ) : vec3( ( k & 1 ) == 0 ? - o : o, ( k & 2 ) == 0 ? - o : o, ( k & 4 ) == 0 ? - o : o ); shadow += step( dp, unpackRGBAToDepth( textureLod( shadowMap, cubeToUV( d + q, tx.y ), 0.0 ) ) ); }
      shadow /= 9.0;
    }
    return mix( 1.0, shadow, shadowIntensity );`);
}
if (c) { c.lights_fragment_begin = trocarLuzes(c.lights_fragment_begin); c.shadowmap_pars_fragment = trocarSombras(c.shadowmap_pars_fragment); }
