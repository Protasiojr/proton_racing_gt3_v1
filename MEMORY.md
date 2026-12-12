# Memória do projeto

## Resumo

Jogo de corrida de navegador com duas pistas selecionáveis: Interlagos e o Circuito Modular GT, montado a partir das imagens de peças em `assets/pista/pecas/`. A renderização usa Three.js, e a interface está em português do Brasil. O projeto mantém os arquivos-fonte e um HTML independente.

## Estado atual

- O menu lateral tem as seções **Carros**, **Circuitos** e **Corrida**. A seleção de pintura atualiza a prévia e a textura do carro do jogador.
- O menu **Circuitos** permite selecionar Interlagos ou Circuito Modular GT. A escolha atualiza o traçado de corrida, a textura do mapa, a máscara de asfalto, o minimapa e a prévia.
- O Circuito Modular GT tem 15 curvas, 3 segmentos de reta longa, 2 segmentos de reta curta e 1 retorno. `createTrackMap()` em `js/game.js` compõe seu mapa usando as quatro imagens de `assets/pista/pecas/`; Interlagos usa o mapa e os pontos alinhados de `assets/pista/`.
- O jogo tem 12 pinturas. A corrida usa dois competidores de cada pintura, além do carro do jogador: 24 competidores e 25 carros no total.
- O jogador larga na última posição.
- Controles: W/↑ acelera, S/↓ dá ré, A/D ou setas viram, Espaço aciona o freio de mão, P pausa, R reposiciona e C alterna a câmera.
- A câmera que acompanha o jogador usa enquadramento 20% mais fechado que o valor inicial; o menu e a visão geral do circuito mantêm o enquadramento completo.
- Poeira e marcas de pneus foram reforçadas. Fumaça branca aparece nas rodas durante frenagens que deixam marcas no asfalto. As partículas de fumaça dos freios usam o mesmo tamanho, opacidade, duração e densidade da poeira; a emissão cresce gradualmente até o máximo após 1 segundo de freio contínuo.
- Bootstrap e Bootstrap Icons, incluindo as fontes dos ícones, são arquivos locais para permitir uso offline.

## Fontes e versão independente

- `index.html`, `css/style.css` e `js/game.js` são as fontes da interface e da lógica do jogo.
- `tools/build-game.cjs` incorpora as bibliotecas locais, os arquivos da pasta `assets/` e as fontes no `interlagos_gt_racing.html`.
- Edite as fontes e reconstrua o HTML independente com `node tools/build-game.cjs`; não faça alterações manuais persistentes no HTML gerado.
- Se adicionar uma imagem usada pelo jogo, atualize também o mapa de arquivos em `tools/build-game.cjs`.
- `README.md` contém instruções para servir a versão-fonte. `AGENTS.md` contém as regras operacionais para futuras alterações.
