# Instruções do projeto

## Contexto

- Este projeto é um jogo de corrida em navegador, em português do Brasil, feito com HTML, CSS e JavaScript.
- Preserve os textos da interface em pt-BR e salve os arquivos de texto em UTF-8.
- O jogo usa Three.js, Bootstrap e Bootstrap Icons armazenados localmente. Evite adicionar dependências de CDN: a versão independente precisa funcionar offline.
- O multiplayer fica em `multiplayer/` e usa dependências npm próprias. Rapier (`@dimforge/rapier3d-compat`) fornece físicas; Playwright é usado para automação/testes de navegador. Gerencie essas dependências em `multiplayer/package.json` e `multiplayer/package-lock.json`.
- Playwright não instala automaticamente todos os navegadores em qualquer ambiente. Quando precisar executar testes de navegador e faltar um navegador, instale-o a partir de `multiplayer/` com `npx playwright install`.
- Ao integrar Rapier, faça a integração no código do multiplayer e preserve o funcionamento offline do jogo principal. Não adicione dependências de CDN.

## Arquivos-fonte

- `index.html`: interface e estrutura da página.
- `css/style.css`: estilos do jogo, HUD e menu.
- `js/game.js`: lógica de corrida, veículos, física, câmera e efeitos.
- `assets/carros/` e `assets/pista/`: imagens e dados do jogo. Mantenha os nomes existentes, inclusive acentos e espaços.
- `css/vendor/` e `js/vendor/`: bibliotecas de terceiros baixadas para uso local. Não altere arquivos minificados de fornecedores para implementar mudanças do jogo.
- `tools/build-game.cjs`: empacota fontes, bibliotecas e assets em `interlagos_gt_racing.html`.
- `interlagos_gt_racing.html`: arquivo gerado e independente. Faça alterações nas fontes e regenere-o em vez de editar esse arquivo manualmente.
- `archive/` e `templates/`: referências antigas e modelos; não são fontes da versão atual, salvo quando a tarefa pedir isso.

## Alterações no jogo

- Preserve IDs usados pelo JavaScript, como `menu`, `carSelect`, `startBtn`, `lap`, `place` e `minimap`; mantenha-os únicos no HTML.
- Ao alterar carros ou competidores, mantenha coerentes a lista `COMPETITOR_COLORS`, `CARS_PER_COLOR`, `TOTAL_RACERS`, a criação do grid, o HUD e os números apresentados no menu.
- Ao adicionar uma pintura, atualize de forma consistente os nomes das imagens, o mapa de assets, as texturas e as opções/preview do seletor.
- Preserve os controles existentes: WASD ou setas para dirigir, P para pausar, R para reposicionar o carro e C para alternar a câmera.
- Mantenha a navegação do menu e o HUD utilizáveis em telas estreitas; o jogo depende de elementos com IDs e de estados CSS como `hidden` e `d-none`.

## Executar e gerar

- Para servir os arquivos-fonte localmente, execute `py -m http.server 8000` na raiz do projeto e abra `http://localhost:8000`.
- Depois de alterar fontes, estilos, bibliotecas locais ou assets usados pelo jogo, regenere a versão offline na raiz com `node tools/build-game.cjs`.
- A versão independente incorpora CSS, JavaScript, fontes dos ícones e imagens; confira que o empacotador continua incluindo novos recursos necessários.
- Os utilitários de verificação existentes ficam em `tools/`. Use os apropriados quando a tarefa pedir verificação.
