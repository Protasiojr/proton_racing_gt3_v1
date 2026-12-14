# Instruções do projeto

## Contexto

- Este projeto é um jogo de corrida em navegador, em português do Brasil, feito com HTML, CSS e JavaScript.
- Preserve os textos da interface em pt-BR e salve os arquivos de texto em UTF-8.
- Consulte `MEMORY.md` para decisões e validações anteriores. Ao mudar regras do jogo, mantenha a memória e as instruções de uso em `README.md` coerentes com as fontes.
- O jogo usa Three.js, Bootstrap e Bootstrap Icons armazenados localmente. Evite adicionar dependências de CDN: a versão independente precisa funcionar offline.
- O multiplayer fica em `multiplayer/` e usa dependências npm próprias. Rapier (`@dimforge/rapier3d-compat`) fornece físicas; Playwright é usado para automação/testes de navegador. Gerencie essas dependências em `multiplayer/package.json` e `multiplayer/package-lock.json`.
- Playwright não instala automaticamente todos os navegadores em qualquer ambiente. Quando precisar executar testes de navegador e faltar um navegador, instale-o a partir de `multiplayer/` com `npx playwright install`.
- Ao integrar Rapier, faça a integração no código do multiplayer e preserve o funcionamento offline do jogo principal. Não adicione dependências de CDN.

## Arquivos-fonte

- `index.html`: interface e estrutura da página.
- `css/style.css`: estilos do jogo, HUD e menu.
- `js/game.js`: lógica de corrida, veículos, física, câmera e efeitos.
- `js/race-control.js` e `js/vehicle-damage.js`: neutralização, boxes, punições e danos.
- `js/tyre-system.js`, `js/rain-effects.js` e `js/race-audio.js`: pneus, clima, água na pista e áudio local.
- `js/track-walls.js`, `js/car-models.js` e `js/drone-system.js`: muros, modelo 3D do jogador e drones.
- `assets/carros/` e `assets/pista/`: imagens e dados do jogo. Mantenha os nomes existentes, inclusive acentos e espaços.
- `css/vendor/` e `js/vendor/`: bibliotecas de terceiros baixadas para uso local. Não altere arquivos minificados de fornecedores para implementar mudanças do jogo.
- `tools/build-game.cjs`: empacota fontes, bibliotecas e assets em `interlagos_gt_racing.html`.
- `interlagos_gt_racing.html`: arquivo gerado e independente. Faça alterações nas fontes e regenere-o em vez de editar esse arquivo manualmente.
- `archive/` e `templates/`: referências antigas e modelos; não são fontes da versão atual, salvo quando a tarefa pedir isso.

## Alterações no jogo

- Proton Park é o único circuito. Use `assets/pista/proton_park_v4.svg` com `assets/pista/proton-park-route.json`. Preserve o alinhamento entre grid, chegada, asfalto, muros, boxes e minimapa. Ignore preferências antigas de pista e mantenha os mapas retirados fora do carregamento e do pacote offline.
- O grid tem 12 equipes de dois carros. No `reset()`, embaralhe uma cópia dos 23 adversários e reserve a última vaga para o jogador. Preserve a ordem de `cars`, os índices, os vínculos com os boxes e a classificação inicial de 24º. O Safety Car não ocupa vaga.
- Acione o Safety Car quando um carro com motor quebrado permanecer abaixo de 3 km/h no asfalto por pelo menos 1 segundo. Uma batida ou um engavetamento com motores funcionando não basta. Recolha apenas os carros com pane. Fora do asfalto, o recolhimento ocorre após 10 segundos sem acionar o Safety Car.
- Na chuva, aplique a perda de aderência nas poças ao jogador e à IA. Preserve a vantagem dos pneus de chuva, as transições de clima, o controle de volume e a preferência de movimento reduzido.
- Preserve IDs usados pelo JavaScript, como `menu`, `carSelect`, `startBtn`, `lap`, `place` e `minimap`; mantenha-os únicos no HTML.
- Ao alterar carros ou competidores, mantenha coerentes a lista `COMPETITOR_COLORS`, `CARS_PER_COLOR`, `TOTAL_RACERS`, a criação do grid, o HUD e os números apresentados no menu.
- Ao adicionar uma pintura, atualize de forma consistente os nomes das imagens, o mapa de assets, as texturas e as opções/preview do seletor.
- Preserve WASD ou setas para dirigir, Espaço para frear, P para pausar, R para reposicionar, C para alternar a câmera, L para faróis, H para alerta e limitador, T para pneus, B para punição e M para som.
- Mantenha a navegação do menu e o HUD utilizáveis em telas estreitas; o jogo depende de elementos com IDs e de estados CSS como `hidden` e `d-none`.

## Executar e gerar

- Para servir os arquivos-fonte localmente, execute `py -m http.server 8000` na raiz do projeto e abra `http://localhost:8000`.
- Depois de alterar fontes, estilos, bibliotecas locais ou assets usados pelo jogo, regenere a versão offline na raiz com `node tools/build-game.cjs`.
- A versão independente incorpora CSS, JavaScript, fontes dos ícones e imagens; confira que o empacotador continua incluindo novos recursos necessários.
- Para pista e grid, use `node tools/verify-circuits-browser.cjs` e `node tools/verify-game.cjs --track`. Para chuva, use `node tools/verify-rain-browser.cjs`. Para neutralização, use `node tools/verify-safety-car.cjs` e `node tools/verify-safety-car-browser.cjs`.
- Esses testes de navegador usam o HTML independente por padrão. Acrescente `--source` para testar as fontes com o servidor na porta 8000. Alterações exclusivas em Markdown dispensam a geração do HTML.
