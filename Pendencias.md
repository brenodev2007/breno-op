# Pendências

## Desempenho (evitar travamento)
[x] - Otimizar edições do mapa: trocar o JSON.parse(JSON.stringify(tab)) do editar() e mover() (useTabuleiro.js) por cópia só do que mudou
[x] - Não remontar o 3D ao trocar de cena: tirar o key do <Canvas> (Cena.jsx)
[x] - Sombra mais leve: 3072 → 2048, e 1024 quando o PerformanceMonitor cair

## Bonecos e movimento
[x] - Remover totem preto nos pés dos bonecos (pezinho no Boneco.jsx, ~linha 305) e trocar por disco fino translúcido na cor do token
[x] - Movimento mais suave: acelerar no início e desacelerar no fim do caminho
[x] - Mostrar casas alcançáveis ao selecionar o boneco (usar caminho() do mapas.js), principalmente na fase Final do combate
[] - Melhorar gravidade dos objetos

## Mapas
[x] - Ao criar mapa/cena nova, não colocar bonecos default (só manter os PJs)

## Navegação e interface
[] - Mesa e escudo dentro de campanha (deixar a navegação menos confusa)
[] - Adicionar token do personagem na própria ficha (prévia + trocar imagem)
[] - Melhorar botões e interfaces

## Clima de horror
[] - Furtividade: nível de alerta por NPC (calmo/desconfiado/caçando) + cone de visão; lanterna acesa deixa o personagem mais visível
[] - Efeitos de horror disparados pelo mestre: luz piscando, blackout, tremor de tela
[] - Efeito de pavor na tela do jogador (vinheta/distorção conforme o dado de pavor)
