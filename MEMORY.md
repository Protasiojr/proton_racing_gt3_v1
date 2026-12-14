# Memória do projeto

Última revisão em 14/12/2026. O jogo principal usa exclusivamente o Proton Park. O jogador larga em 24º e os 23 adversários têm a ordem sorteada a cada corrida.

## Dependências do multiplayer

- O pacote npm do multiplayer está em `multiplayer/`. Rapier (`@dimforge/rapier3d-compat`, versão 0.21.0) foi instalado como dependência de execução para a física. A instalação do pacote não significa que ele já esteja integrado à simulação; registre aqui as decisões e mudanças quando essa integração ocorrer.
- Playwright (versão 1.66.0) foi instalado como dependência de desenvolvimento para automação e testes de navegador. Os navegadores são instalados separadamente quando necessário com `npx playwright install` dentro de `multiplayer/`.
- As versões e o lockfile são mantidos em `multiplayer/package.json` e `multiplayer/package-lock.json`. Essas dependências do multiplayer não são incorporadas pelo empacotador offline do jogo principal.

## Shadow map do Porsche Red Bull 3D

- `js/car-models.js` configura PCFSoftShadowMap na DirectionalLight do modelo, com ShadowMaterial sobre a pista para receber a sombra sem modificar o mapa.
- O mapa acompanha o player, usa uma malha de projeção reunindo as peças opacas estáticas do GLB e é recalculado somente com mudança de posição, rotação ou direção da luz. Vidros transparentes não são incluídos na silhueta opaca.
- A resolução inicial é 1024 px por lado para largura de tela acima de 700 px e 512 px nos demais casos. A área de sombra é local. A opacidade varia com chuva, nublado e horário, e a direção acompanha a iluminação já usada pelos cones.
- A sombra plana do player é ocultada ao exibir o GLB. Ao trocar para sprite, a projeção dinâmica é desativada e a sombra plana é restaurada.
- Planejamento, critérios, comandos de verificação e limitações estão em `PLANO_SOMBRAS.md`. Não há medição de desempenho em aparelho físico.

## Correção das marcas de frenagem sobre o carro 3D

- O material de `effects.marks` em `js/game.js` passou a usar `depthTest: true`, mantendo `depthWrite: false`. As marcas continuam no asfalto a 0,24 unidade de altura e ficam ocultas pelas superfícies do modelo 3D que estão acima delas.
- A configuração anterior ignorava a profundidade e permitia que as marcas transparentes fossem desenhadas sobre as malhas opacas do GLB.
- `node tools/verify-skid-depth-browser.cjs` compara pixels com e sem marcas em três orientações do modelo. O teste também reproduz a configuração anterior para confirmar que detecta o defeito. A correção preservou todos os pixels interiores da carroceria amostrados e manteve as marcas visíveis no chão.
- O HTML independente foi regenerado após a correção.

## Visão geral e fontes

Jogo de corrida em navegador, com interface em português do Brasil, Three.js, Bootstrap e Bootstrap Icons locais. Funciona pelas fontes servidas por HTTP e pelo HTML independente. Os arquivos de texto devem permanecer em UTF-8.

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html` | Menu, HUD, seletores, controles e carregamento dos módulos |
| `css/style.css` | Interface, responsividade, vinheta de chuva e elementos visuais dos drones |
| `js/game.js` | Integração dos sistemas, Proton Park, grid, física, IA, câmera, iluminação e HUD |
| `js/track-walls.js` | Muros e colisões com os limites da pista |
| `js/car-models.js` | Modelo 3D do jogador, materiais e sombra dinâmica |
| `js/rain-effects.js` | Poças, perda de aderência, partículas, nuvens e relâmpagos |
| `js/race-control.js` | Safety Car, neutralização, fila, retardatários, punições e serviço de boxes |
| `js/vehicle-damage.js` | Danos de luzes, pneus, motor e carroceria |
| `js/tyre-system.js` | Compostos, aderência, desgaste, previsão e escolhas de pneus da IA |
| `js/race-audio.js` | Síntese, prévias e mistura espacial dos efeitos de corrida |
| `js/drone-system.js` | Detecção dos trechos, acompanhamento e retorno dos drones |
| `tools/build-game.cjs` | Empacotamento da versão independente |
| `interlagos_gt_racing.html` | Arquivo gerado, sem edição manual |
| `AGENTS.md` | Instruções operacionais do projeto |

`archive/` e `templates/` são referências antigas. Bibliotecas minificadas de terceiros não devem receber alterações para implementar funcionalidades do jogo.

## Proton Park e grid

- `initProtonPark()` usa `assets/pista/proton_park_v4.svg` e `assets/pista/proton-park-route.json`, com sentido horário e escala de 1,92. O SVG fornece as vagas do grid, a linha de chegada, os muros, a circulação dos boxes e os 24 colchetes de parada.
- Interlagos e Circuito Modular GT foram retirados do menu, do carregamento e do empacotador. Seus arquivos originais permanecem no projeto. O HTML independente conserva o nome histórico `interlagos_gt_racing.html`.
- `buildStartingGrid()` calcula as posições físicas. Em `reset()`, `shuffle()` embaralha uma cópia dos adversários pelo algoritmo de Fisher–Yates. O jogador é acrescentado ao fim. A ordem simula uma classificação de treino por sorteio, sem tempos de volta classificatórios.
- A lista `cars` e os índices dos pilotos ficam estáveis. Cada piloto recebe posição, progresso e faixa da vaga sorteada. A classificação usa o progresso e os boxes continuam vinculados às equipes.
- São 12 pinturas, com dois carros por pintura, totalizando **24 carros de competição, incluindo o player**. O player disputa contra 23 adversários e larga por último.
- Pinturas disponíveis incluem branco, verde, azul, vermelho, preto, laranja, roxo, ciano, rosa, Monster Energy, Red Bull e amarelo escuro.
- O número do carro pode ser escolhido entre 00 e 99 ou sorteado. Cada largada atribui números únicos aos 24 carros.
- O nick aceita até 20 caracteres e usa Player quando vazio.
- O menu permite de 1 a 99 voltas, com três como valor inicial.
- A categoria Apoio lista Safety Car, caminhão de reboque e duas vans médicas. O Safety Car é instanciado na corrida e não ocupa vaga do grid. A presença dos outros veículos no catálogo não significa que tenham circulação autônoma implementada.

## Menu, HUD e controles

- O menu tem as seções Carros, Circuito e Corrida. Circuito mantém a prévia fixa do Proton Park e as opções de voltas, horário e clima. Carros oferece as categorias Competição e Apoio.
- A seleção de pintura atualiza a prévia, a textura do player e a distribuição dos adversários, preservando dois carros por equipe.
- O HUD exibe volta, posição, tempo, velocidade, marcha, pneus por roda, condições da pista, luzes, danos e mensagens do controle de corrida.
- A classificação mostra os 24 pilotos com posição, cor, nick/número e indicação de abandono.
- O minimapa usa as posições reais, identifica o player e oferece zoom de 1× a 16×. A ampliação permite distinguir números de carros agrupados.
- A câmera ortográfica acompanha o player. C alterna para a visão geral. O enquadramento de acompanhamento mantém o fator de aproximação de 0,8.
- Pintura, número, nick, pneus, clima, voltas, horário e áudio são salvos em `localStorage`, na chave `proton-racing-gt3-settings-v1`. O campo antigo `track` é ignorado na leitura e omitido ao salvar.
- WASD ou setas dirigem. W/↑ acelera, S/↓ dá ré, A/D ou setas laterais esterçam e Espaço aciona o freio de mão.
- P pausa, R reposiciona, C alterna câmera, L alterna faróis, H alterna alerta/limitador manual de 80 km/h, T abre a troca de pneus e B solicita cumprimento de punição.
- Enter inicia a corrida quando permitido. Há botões de reinício, tela cheia, faróis, alerta e serviço.
- Controles de toque incluem direção, aceleração/ré e freio de mão.
- Perder o foco pausa a corrida e limpa as teclas pressionadas. Campos de texto e seletores têm tratamento para evitar comandos de direção durante edição.
- R preserva os danos, acrescenta três segundos ao tempo e fica bloqueado nos boxes, com motor quebrado e fora dos estados permitidos.

## Condições da pista, horário e pneus

- Climas disponíveis são Sol, Nublado, Chuva, Sol → Chuva e Chuva → Sol.
- As transições ocorrem quando o líder alcança 50% da distância programada. O progresso climático é monotônico.
- Horários selecionáveis são Dia, Entardecer e Noite. A previsão apresenta largadas às 14h, 18h e 20h, respectivamente.
- No entardecer, a iluminação passa gradualmente para a noite em 60 segundos de corrida. Faróis são acionados ao entrar no estado noturno.
- `trackConditions()` gera temperatura do ar e do asfalto, vento, umidade, intensidade da chuva, visibilidade e condição seca/quente/molhada/encharcada.
- A amostra aleatória é criada por carregamento da página. Os dados são armazenados por combinação de clima e horário e permanecem estáveis durante os ajustes do menu e reinícios na mesma página.
- A previsão em Circuito mostra a largada e, quando aplicável, o estado após 50% da prova, com aderência, desgaste e vida estimada dos pneus selecionados.
- Temperatura do asfalto e clima afetam aderência e desgaste. A visibilidade altera o contraste. O vento altera a trajetória das gotas, sem aplicar força lateral aos carros.
- O estado da pista muda pelo clima escolhido. Não existe simulação gradual de água acumulada, secagem ou temperatura ao longo das voltas.
- O horário da previsão usa a seleção do menu. A passagem visual de entardecer para noite não recalcula essa seleção.
- Há pneus Seco e Molhado, combinados com Rápido, Médio ou Durável.

| Tipo | Aderência-base no seco | Aderência-base na chuva | Desgaste-base no seco | Desgaste-base na chuva |
| --- | --- | --- | --- | --- |
| Seco | 95% | 20% | 1× | 2× |
| Molhado | 50% | 65% | 3× | 1× |

Os valores finais consideram os fatores ambientais. No nublado, a aderência recebe fator-base de 0,96, além do ajuste por asfalto frio. Asfalto quente aumenta desgaste. A chuva utiliza os valores-base de chuva.

| Composto | Vida nominal sobre a distância total | Bônus nominal com pneus novos |
| --- | --- | --- |
| Rápido | 33% | +90% |
| Médio | 50% | +70% |
| Durável | 80% | +50% |

- Os bônus participam do desempenho. A aceleração e o teto de velocidade também consideram a tração, portanto o bônus nominal não garante o mesmo ganho final em qualquer clima.
- O desgaste usa a distância percorrida. Parado ou pausado, o carro não consome pneus.
- O HUD mostra vida restante DE, DD, TE e TD. Desgaste e furos reduzem a aderência. A estimativa de voltas depende da duração da prova e do clima.
- A IA escolhe o tipo adequado ao clima e solicita trocas com vida mínima de até 15%, furo ou tipo inadequado.
- Veículos de apoio não usam o sistema de compostos da competição.

## Chuva e aquaplanagem

- O Three.js local desenha gotas, anéis de impacto, névoa dos pneus, nuvens, poças com reflexos e relâmpagos. O módulo distribui as poças ao longo do traçado e verifica a máscara de asfalto. A preferência de movimento reduzido diminui a quantidade de gotas e suprime os clarões.
- `tyreDynamics()` aplica a perda local de aderência e tração ao jogador e à IA. Ela cresce com velocidade, profundidade e intensidade da chuva. Pneus Molhado reduzem a perda. O HUD mostra a aderência efetiva e indica aquaplanagem. Entrar na poça não corta instantaneamente a velocidade.
- `js/race-audio.js` sintetiza gotas, vento, água dos pneus e trovões. O atraso entre o relâmpago e o trovão varia de 0,65 a 3,05 segundos de simulação. O áudio respeita volume, tecla M e pausa.

## Boxes individuais do Proton Park

- Cada uma das 12 equipes possui dois boxes, totalizando 24 vagas.
- `pitLane.forCar(car)` atribui a vaga pela pintura e pela ordem dos carros da equipe. Cada percurso possui seu próprio `stopF`, calculado no centro do colchete, e seu ponto de retorno seguro.
- Cada colchete tem um marcador circular central com o número do carro, fundo escuro, número branco e aro na cor da equipe.
- Os marcadores são atualizados na criação dos boxes, troca de pintura e atribuição dos números na largada. São posicionados no chão e podem ficar cobertos pelo carro estacionado.
- Cada vaga possui um bastão de sinalização elevado após o colchete, com sombra no chão. Mostra vermelho durante o serviço e verde na liberação, voltando ao estado apagado após a passagem.
- A circulação usa a faixa própria dos boxes. A entrada simultânea de carros em vagas distintas e o serviço independente por vaga são suportados.
- T abre o planejamento da troca e pausa a corrida durante a escolha. A confirmação solicita serviço, e o player dirige até a entrada.
- Ao entrar, a condução fica automática. A parada exige oito segundos completos para a troca.
- Havendo punição, cumpre dez segundos primeiro e oito segundos de troca depois.
- A troca restaura os quatro pneus e remove danos/furos dos pneus, preservando motor, luzes e carroceria.
- O sistema aguarda espaço seguro para voltar à pista. Aceleração e reposicionamento não encurtam a parada.

## Safety Car e regras de corrida

- `afterStep()` aciona o Safety Car quando um competidor com `damage.engineBroken` permanece abaixo de 3 km/h no asfalto por pelo menos 1 segundo. O carro pode demorar a parar após a pane. Carros nos boxes ou que já abandonaram ficam de fora.
- A pane definitiva gera fogo e elimina a tração. Em engavetamentos, apenas os veículos com pane são registrados para recolhimento. Um carro em chamas parado na pista já basta, mesmo isolado. Os demais podem seguir quando houver passagem.
- O limiar de 12 km/h de `recordCollision()` registra o instante da batida para a pausa breve da IA. Esse registro sozinho não neutraliza a prova.
- O Safety Car parte de uma posição de espera próxima à saída dos boxes, com aceleração de saída de 18 m/s² e teto de 80 km/h.
- Possui giroflex vermelho/azul alternado, quatro flashes brancos em sequência dupla, faróis e luzes de freio.
- Na pista, aguarda a formação da fila a 35 km/h por até 20 segundos. A primeira posição da fila é reservada ao líder elegível. Depois conduz a 80 km/h.
- O recolhimento ocorre na primeira entrada dos boxes após a saída, limitando o percurso na pista a no máximo uma volta. Não há exigência de completar uma volta.
- Aproximadamente 15% de volta antes dessa entrada, muda para `inThisLap`, apaga os flashes e informa o recolhimento no HUD.
- Fila incompleta, retardatários ainda recuperando volta e incidentes pendentes não adiam a entrada do Safety Car nos boxes.
- Incidentes pendentes continuam impedindo a bandeira verde, mesmo depois do recolhimento.
- Uma nova colisão durante o recolhimento não reinicia o percurso do Safety Car.
- Carros alcançando a fila ficam com velocidade liberada. Ao entrar na fila, recebem limitador automático de 80 km/h.
- H não cancela o limite imposto pela neutralização. Ultrapassar o Safety Car depois de entrar na fila também não remove o limite.
- Retardatários recebem autorização para passar, recuperar voltas e retornar ao fim da fila. A autorização pode se repetir se ainda houver uma volta ou mais de atraso.
- A IA usa uma faixa lateral durante a passagem autorizada. Ao reintegrar o carro, a ordem é atualizada para colocá-lo no fim da fila.
- Ultrapassagem irregular abre 15 segundos para devolver a posição. Expirado o prazo, aplica parada de dez segundos.
- Posições ganhas durante serviço nos boxes são tratadas pela ordem real de retorno. Uma infração anterior na pista continua sujeita a punição.
- O recolhimento por pane marca abandono. Na pista, o prazo de 10 segundos começa no registro do incidente. Fora do asfalto, contam-se 10 segundos de imobilização sem acionar o Safety Car. A contagem de imobilização reinicia ao mudar de superfície antes do registro.
- A relargada exige o Safety Car recolhido, ausência de incidentes pendentes e passagem do líder de relargada pela linha. Há tratamento para líder indisponível por abandono ou entrada nos boxes.
- Pausa congela os temporizadores e o movimento.

## Danos, colisões e efeitos

A severidade considera a velocidade relativa de aproximação na direção do impacto e o uso do freio pelo carro identificado como causador.

| Severidade | Sem freio, a partir de | Com freio, a partir de |
| --- | --- | --- |
| Baixa | 90 km/h | 120 km/h |
| Média | 140 km/h | 180 km/h |
| Alta | 190 km/h | 220 km/h |

- Abaixo do limite de dano baixo, o impacto não gera dano pelo módulo.
- Qualquer nível quebra a luz do canto atingido. Farol, lanterna, freio e alerta daquele canto deixam de emitir luz.
- Dano médio incrementa o contador da roda atingida. O primeiro impacto causa puxada lateral e o segundo fura o pneu, triplica a puxada e gera faíscas durante o movimento.
- Dano alto incrementa o motor. Os dois primeiros impactos produzem fumaça branca, e o terceiro quebra o motor, com fumaça preta, fogo e perda de tração.
- O motor quebrado desacelera gradualmente antes do recolhimento. A velocidade do impacto participa dessa desaceleração.
- Contato contínuo não acumula impactos. É necessário separar os carros por pelo menos 0,25 segundo para novo registro.
- A carroceria acumula marcas escuras e riscos na região atingida, incluindo frente, traseira, laterais e cantos. O efeito visual usa máscara de textura, acompanha a rotação do carro e satura com impactos repetidos.
- Trocar pneus preserva marcas da carroceria. Reiniciar limpa os danos.
- Danos de competição não são aplicados aos veículos de apoio.
- A física usa colisões orientadas dos veículos. A IA verifica asfalto, carros à frente e faixas de ultrapassagem.
- Fora da chuva, há poeira fora do asfalto e fumaça em frenagens fortes. Na chuva, essas emissões são suprimidas e os pneus levantam água. As marcas de frenagem permanecem.
- Cones possuem colisão leve, impulso, deslizamento com atrito, rotação e queda, sem se comportarem como barreiras rígidas.
- Os cones são distribuídos nas curvas, com imagens distintas por categoria, evitando o asfalto e as zebras na montagem do Proton Park.
- Cones têm sombra de contato e sombra direcional. A iluminação considera dia, entardecer, chuva e postes próximos à noite.
- O ambiente possui postes, faróis, lanternas, luzes de freio, alerta e mudanças de tonalidade por horário e clima.

## Drones

- Ativos no Proton Park. O branco acompanha o player no trecho superior da reta dos boxes e o preto no trecho inferior.
- Os trechos são detectados pela geometria da pista, incluindo a curva anterior à reta.
- Imagens GIF animadas locais ficam em `assets/drones/`, com projeção sobre a pista e sombras.
- Cada drone espera, acompanha e retorna ao ponto inicial. Só segue o player em movimento para a frente, fora dos boxes e sem abandono.
- O acompanhamento mantém deslocamento lateral e posição à frente do carro, com suavização de direção e velocidade.
- A correção recente adiciona a velocidade do player ao controle de posição e compensa o passo de tempo, reduzindo o atraso em alta velocidade.
- Uma passagem de outra volta pode interromper o retorno à base. Não é mais necessário terminar o retorno para acompanhar novamente.
- A lógica compartilhada beneficia os dois drones. A pausa congela o voo e trocar/reiniciar a pista recalcula os trechos.

## Efeitos sonoros

Em **Corrida → Efeitos sonoros**, escolha o timbre GT3 normal ou Turbo, ajuste o volume e use **Ouvir** para experimentar uma das 17 prévias. **M** ou o botão de alto-falante alterna o som. O volume inicial é 60%. As preferências ficam salvas no navegador.

- O áudio é sintetizado localmente pela Web Audio API. O timbre é inspirado no GT3 e não usa gravações do Porsche. Turbo é uma opção sonora, sem efeito no desempenho. A marcha exibida e a do áudio usam a mesma regra.
- A mistura prioriza o jogador, até três adversários próximos e o Safety Car quando ativo. Distância e posição horizontal controlam intensidade e distribuição estéreo.
- A rotação acompanha a velocidade, marcha e aceleração. Danos no motor produzem falhas e cortes nas trocas. Na pane, entram os sons de fogo. Frenagem, pneu furado e atrito do aro no asfalto dependem do movimento.
- As três intensidades de impacto acompanham os danos. Contatos leves também podem produzir som. Estilhaços e perda de ar são disparados na quebra de luz e na perfuração da roda.
- Os dois drones no Proton Park emitem som de hélices e um bipe duplo com pausa nas proximidades.
- O recolhimento mais próximo simula a operação de apoio pelo som. Incidentes comuns usam trator. Em impacto alto ou pane, entram guincho e ambulância. A sequência inclui aproximação, aviso de ré e hidráulica para o trator ou guincho, além de motor de van e sirene para a ambulância. Esses veículos de apoio não ganharam movimentação visual.
- A pausa, o planejamento de pneus, o reinício, a bandeirada e a ocultação da aba interrompem os efeitos. Se a Web Audio API não estiver disponível, o jogo continua sem som.

O módulo é carregado antes de `js/game.js`. O controle de corrida informa a duração do recolhimento por `recoveryAge`. O sistema de danos informa o resultado de cada impacto por `onImpact`, incluindo os eventos de quebra de luz e furo. A rotina `node tools/verify-audio-browser.cjs` mede o sinal das prévias, a troca de marcha, a batida, as preferências, a pausa e a liberação das fontes de áudio no Chrome.

## Correções registradas

- Corrigida nesta memória a contagem antiga de 25 carros. O total é 24, incluindo o player.
- Registrados Proton Park, escolhas de voltas/horário, persistência, identificação do piloto, minimapa e classificação.
- Registradas previsão automática, condições ambientais, desgaste por roda e estratégia de troca.
- Os testes de parada dos boxes deixaram de exigir `f === 0.45` no Proton Park. Agora usam o `stopF` da vaga atribuída.
- Os prazos de aproximação/saída desses testes passaram a considerar a extensão real do percurso. A falha de parada investigada vinha dessas expectativas antigas.
- O Safety Car deixou de exigir uma volta completa e de perseguir o grupo a até 200 km/h. O teste de navegador da sessão mediu aproximadamente 0,813 volta no Proton Park.
- Incluídos os marcadores de número dos boxes e a correção de atraso/reativação dos drones.
- Registrados bastões dos boxes, danos de carroceria e valores atuais de severidade encontrados nas fontes.

## Verificações de 14/12/2026

- `node tools/verify-circuits-browser.cjs` registrou seis ordens diferentes de pilotos e equipes em seis montagens do grid. O jogador ocupou a mesma vaga em 24º, com 24 vagas distintas. O teste também conferiu asfalto, ausência de sobreposição, volta válida e marcadores dos boxes.
- No Chrome, uma preferência antiga por Interlagos abriu o Proton Park e manteve as sete voltas salvas. A prévia coube na tela de 390 px de largura.
- Após a retirada dos mapas, passaram `verify-game.cjs --track`, `verify-cones-browser.cjs`, `verify-track-walls-browser.cjs` e `verify-rain-browser.cjs` em `tools/`. O pacote independente passou de 87,9 para 68,8 MiB.
- Na revisão do Safety Car, passaram os testes de lógica de neutralização, pneus e danos e os testes de navegador de neutralização, saída dos boxes e danos. Os cenários incluíram engavetamento sem pane, pane com o carro ainda em movimento e imobilização por incêndio.

## Histórico da auditoria de 12/12/2026

- Naquela versão, os três circuitos estavam disponíveis. A auditoria verificou o grid do SVG do Proton Park e os grids calculados de Interlagos e do Modular.
- A resistência ao rolamento não inverte o sentido do veículo ao parar. A força motriz diminui em alta velocidade fora do asfalto. A velocidade ainda depende do composto e da aderência.
- Na época, o tratamento de pane já permitia que o carro demorasse mais de quatro segundos para parar. As regras vigentes estão em **Safety Car e regras de corrida**.
- A classificação posiciona os abandonos no fim. A chegada é reavaliada quando uma pendência é resolvida após cruzar a linha. O HUD do resultado é atualizado antes de exibir a posição.
- O HUD distingue troca agendada, punição, troca em andamento e serviço concluído. Acentos, símbolos, contador inicial e distribuição dos comandos de toque foram corrigidos.
- O pacote independente usa as rotas JSON pelo mapa de assets. A prévia da garagem usa o mesmo recurso da pintura selecionada. O empacotador sinaliza referências externas em imagens, scripts e links HTML.
- Foram retirados 82 perfis temporários do Chrome e 22 recursos gráficos sem uso. Os testes usam uma pasta temporária exclusiva e a removem ao terminar. O arquivo de recuperação dos recursos está na pasta pai do projeto.
- As expectativas de danos foram corrigidas nos testes e no README. A verificação de carroceria isola as marcas da pintura do brilho do vidro quebrado. A verificação de três carros isola o trio para não contar colisões de adversários distantes.
- Passaram seis verificadores de lógica, 14 de navegador e os modos geral, pista, largura e efeitos. O teste dos circuitos foi repetido por HTTP e com o HTML isolado.
- O relatório [RELATORIO_AUDITORIA.md](RELATORIO_AUDITORIA.md) detalha as correções, a limpeza e os limites da validação.

## Executar, gerar e manter

- Para servir as fontes, executar `py -m http.server 8000` na raiz e abrir `http://localhost:8000`.
- Para gerar o arquivo independente, executar `node tools/build-game.cjs`.
- O empacotador incorpora CSS, bibliotecas, módulos do jogo, fontes dos ícones, imagens, SVG, JSON de traçado, pneus, cones, GIFs dos drones e bastão dos boxes.
- Novos recursos precisam estar disponíveis no mapa de assets das fontes e no empacotador, conforme seu uso.
- A versão offline foi regenerada após as últimas mudanças. Alterações exclusivamente na documentação dispensam reconstrução.
- Preservar IDs únicos usados pelo JavaScript, os estados CSS `hidden`/`d-none`, controles existentes e usabilidade em telas estreitas.
- Preservar nomes de assets, inclusive espaços e acentos, e os arquivos locais necessários ao funcionamento offline.
- Atualizar esta memória ao alterar funcionalidades, regras, correções relevantes ou limitações verificadas. Registrar separadamente comportamento implementado, resultados de testes e pendências.

## Preparação do histórico para GitHub em 12/12/2026

- O histórico original foi preservado em um bundle completo na pasta pai, com nome iniciado por `proton_racing_gt3_v1-historico-original-20261212-153221`. O bundle foi verificado antes da reorganização.
- A branch `main` usa como base o primeiro commit sem perfis `.browser-check*` e sem a versão antiga do HTML que ultrapassava 100 MiB.
- A branch `codex/atualizacoes-game-sfx` contém as atualizações posteriores, incluindo o HTML independente atual, abaixo desse limite. Os arquivos atuais do jogo foram preservados.
- A reorganização altera os identificadores dos commits. Referências internas do Codex foram mantidas localmente e não devem ser publicadas.
- Enviar somente as branches de trabalho necessárias. Evitar `git push --mirror` ou `git push --all` durante a publicação.
