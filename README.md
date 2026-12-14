# Proton Racing GT3

Jogo de corrida para navegador no circuito Proton Park. São 24 pilotos, incluindo o jogador, em 12 equipes. O menu permite escolher de 1 a 99 voltas.

A cada nova corrida, os 23 adversários são sorteados para as primeiras posições do grid. O jogador sempre larga em 24º, independentemente da equipe escolhida.

## Executar o projeto-fonte

Sirva esta pasta por um servidor local para que o navegador carregue as imagens e o jogo sem bloqueios de segurança. Com Python instalado, abra um terminal nesta pasta e execute:

```powershell
py -m http.server 8000
```

Depois acesse `http://localhost:8000`.

## Abrir sem servidor

Abra `interlagos_gt_racing.html` diretamente no navegador. Esse arquivo é a versão independente, com Three.js e imagens incorporados.

## Estrutura

- `index.html`: página de entrada do projeto-fonte.
- `css/style.css`: estilos da interface.
- `js/game.js`: lógica, física e renderização do jogo.
- `js/three.min.js`: biblioteca Three.js.
- `assets/carros/`: imagens e pinturas dos carros.
- `assets/pista/`: mapa vetorial, traçado e cones do Proton Park.
- `tools/build-game.cjs`: gera o HTML independente.
- `previews/`: capturas de tela e imagens de conferência.
- `templates/`: template HTML original da interface.
- `archive/`: versões antigas mantidas como referência.

Para reconstruir a versão independente, execute na pasta do projeto:

```powershell
node tools/build-game.cjs
```

## Porsche Red Bull 3D

O modelo usa sombra dinâmica com o formato da carroceria. A direção acompanha a luz, com atenuação por clima e horário. Em telas estreitas, o mapa de sombra usa resolução reduzida. Os carros em sprites mantêm as sombras simuladas. Consulte [PLANO_SOMBRAS.md](PLANO_SOMBRAS.md) para a configuração e os testes.

Em **Carros → Competição → Carro e pintura**, escolha **Porsche 911 GT3 · Red Bull 3D**. A prévia mostra o asset texturizado e a corrida usa o modelo GLB com UV. A escolha é salva no navegador. A opção ocupa uma das duas vagas da equipe Red Bull e mantém os 24 pilotos, os boxes, os controles e a câmera superior do jogo.

O modelo e a prévia ficam em `assets/carros/porsche-redbull-uv/`. `js/car-models.js` normaliza escala e origem e adapta o segundo canal UV do GLB ao Three.js r149. O carregador oficial está armazenado localmente em `js/vendor/`, com licença e fontes. O HTML independente incorpora o GLB, suas texturas, a prévia e o carregador para funcionar offline.

Verificação de seleção, grid, UV, troca de carro, aceleração e persistência da escolha com `node tools/verify-redbull-3d-browser.cjs`. Para as fontes servidas localmente, acrescente `--source`.

## Corrida na chuva

Em **Clima da corrida**, selecione **Chuva** ou uma das mudanças de clima na metade da prova. Escolha pneus **Molhado** e reduza a velocidade antes de cruzar uma poça. A água reduz a capacidade de frear, acelerar e fazer curvas, principalmente com pneus de seco em alta velocidade. O HUD mostra a aderência atual e indica aquaplanagem. A mesma regra vale para os adversários.

`js/rain-effects.js` usa o Three.js local para desenhar poças, gotas, respingos, nuvens e relâmpagos. Com a preferência de movimento reduzido do sistema, há menos gotas e os clarões são desativados. A chuva, os pneus na água e os trovões usam o volume dos efeitos sonoros e a tecla **M**.

Execute `node tools/verify-rain-browser.cjs` para verificar a versão offline no Chrome com o Playwright de `multiplayer/`. Use `--source` para testar as fontes servidas na porta 8000.

## Efeitos sonoros

Em **Corrida → Efeitos sonoros**, escolha o timbre GT3 normal ou Turbo, ajuste o volume e use **Ouvir** para experimentar uma das 17 prévias. **M** ou o botão de alto-falante alterna o som. O volume inicial é 60%. As preferências ficam salvas no navegador.

- O áudio é sintetizado localmente pela Web Audio API. O timbre é inspirado no GT3 e não usa gravações do Porsche. Turbo é uma opção sonora, sem efeito no desempenho. A marcha exibida e a do áudio usam a mesma regra.
- A mistura prioriza o jogador, até três adversários próximos e o Safety Car quando ativo. Distância e posição horizontal controlam intensidade e distribuição estéreo.
- A rotação acompanha a velocidade, marcha e aceleração. Danos no motor produzem falhas e cortes nas trocas. Na pane, entram os sons de fogo. Frenagem, pneu furado e atrito do aro no asfalto dependem do movimento.
- As três intensidades de impacto acompanham os danos. Contatos leves também podem produzir som. Estilhaços e perda de ar são disparados na quebra de luz e na perfuração da roda.
- Os dois drones no Proton Park emitem som de hélices e um bipe duplo com pausa nas proximidades.
- O recolhimento mais próximo simula a operação de apoio pelo som. Incidentes comuns usam trator. Em impacto alto ou pane, entram guincho e ambulância. A sequência inclui aproximação, aviso de ré e hidráulica para o trator ou guincho, além de motor de van e sirene para a ambulância. Esses veículos de apoio não ganharam movimentação visual.
- A pausa, o planejamento de pneus, o reinício, a bandeirada e a ocultação da aba interrompem os efeitos. Se a Web Audio API não estiver disponível, o jogo continua sem som.

## Safety Car e boxes

- O Safety Car é acionado quando um carro com motor quebrado e em chamas permanece abaixo de 3 km/h no asfalto por pelo menos 1 segundo. Batidas e engavetamentos com motores funcionando não acionam o Safety Car. Se um carro em chamas bloquear os demais, só o veículo com pane é recolhido. Os outros podem continuar assim que houver passagem.
- O Safety Car sai dos boxes com giroflex vermelho e azul alternado e quatro flashes brancos em sequência dupla. Flashes apagados anunciam seu recolhimento.
- O Safety Car usa a primeira entrada de boxes disponível e percorre no máximo uma volta. Apaga os flashes quando falta cerca de 15% de volta para a entrada. Incidentes pendentes ainda impedem a bandeira verde.
- A primeira posição na fila é reservada ao líder elegível. O Safety Car aguarda a 35 km/h por até 20 segundos, depois conduz a 80 km/h.
- Os carros ainda à frente do Safety Car ou alcançando a fila têm velocidade liberada. Ao se posicionarem atrás do Safety Car ou de outro carro já na fila, o Pit Lane Limiter de 80 km/h é ativado automaticamente. O HUD distingue aproximação livre de fila neutralizada. Após entrar na fila, ultrapassar o Safety Car não desativa o limite, e H não o cancela. O limitador manual por alerta continua funcionando.
- Os adversários já alinhados na fila mantêm 80 km/h também nas curvas; reduzem abaixo disso somente quando precisam evitar contato com o carro à frente.
- Retardatários recebem autorização no HUD para passar o Safety Car, recuperar as voltas de atraso e alcançar o fim da fila, com velocidade liberada até se posicionarem atrás novamente.
- Uma ultrapassagem irregular abre um prazo de 15 segundos para devolver a posição. Se o prazo expirar, é aplicada uma parada de 10 segundos nos boxes.
- Posições ganhas enquanto um dos carros está nos boxes são permitidas sob bandeira amarela e não exigem devolução. A fila e as posições a respeitar são atualizadas na saída, conforme a ordem real de retorno. Uma ultrapassagem irregular já feita na pista continua sujeita à punição, mesmo se um dos envolvidos entrar nos boxes depois.
- B, ou o botão no HUD, solicita o cumprimento da punição. Ao chegar à entrada, o jogo conduz o carro pelos boxes, mantém a parada completa e aguarda uma saída segura. A aceleração e R ficam bloqueados durante esse procedimento.
- A corrida é liberada após o recolhimento do Safety Car e a passagem do líder pela linha de chegada. Pausar também pausa os temporizadores.
- O Safety Car pertence à categoria de apoio e não ocupa uma das 24 vagas da competição.

O controle das regras está em `js/race-control.js`, carregado antes de `js/game.js` e incorporado à versão offline. Verificações: `node tools/verify-safety-car.cjs` e `node tools/verify-safety-car-browser.cjs`.

## Danos dos GT3 de competição

A velocidade usada é a de aproximação entre os carros na direção do impacto. O freio considerado é o do causador.

| Dano | Sem freio | Com freio |
| --- | --- | --- |
| Baixo | A partir de 90 km/h | A partir de 120 km/h |
| Médio | A partir de 140 km/h | A partir de 180 km/h |
| Alto | A partir de 190 km/h | A partir de 220 km/h |

- Vale o nível mais alto atingido. Todos os níveis afetam a luz e a carroceria no local do impacto.
- O primeiro dano médio na roda causa desvio lateral. O segundo fura o pneu e triplica o desvio. Em movimento, o pneu furado solta faíscas.
- Os dois primeiros danos altos geram fumaça branca. O terceiro quebra o motor, com fumaça preta, fogo e desaceleração gradual. Se parar fora da pista, o carro é recolhido após dez segundos sem acionar o Safety Car por esse motivo.
- É preciso separar os carros por pelo menos 0,25 segundo para registrar outro impacto.
- O HUD mostra motor, pneus e luzes. DE/DD identificam dianteiro esquerdo/direito; TE/TD, traseiro esquerdo/direito.
- R reposiciona carros que ainda podem andar, preservando os danos. Reiniciar a corrida limpa os danos. Um motor quebrado não é reparado pelo recolhimento do Safety Car: o carro é retirado da pista e marcado como abandono.
- Os danos são aplicados somente aos competidores; os veículos de apoio mantêm seu funcionamento.

Regras em `js/vehicle-damage.js`; efeitos e física em `js/game.js`. Verificações: `node tools/verify-damage.cjs` e `node tools/verify-damage-browser.cjs`.

## Pneus, clima e estratégia de boxes

Em **Carros → Competição**, combine o tipo e a durabilidade dos pneus. O card usa a imagem de `assets/pneus/` e mostra a cobertura nominal da corrida, a aderência e a estimativa de voltas no clima escolhido.

A tabela mostra os valores de referência. Temperatura do asfalto e tempo nublado alteram a estimativa. A previsão inclui vento e umidade como dados informativos.

| Tipo | Aderência no sol | Aderência na chuva | Desgaste no sol | Desgaste na chuva |
| --- | --- | --- | --- | --- |
| Seco | 95% | 20% | Normal | 2× |
| Molhado | 50% | 65% | 3× | Normal |

| Durabilidade | Vida nominal em condição adequada | Bônus de velocidade e aceleração com pneus novos |
| --- | --- | --- |
| Rápido | 33% da distância total da corrida | +90% |
| Médio | 50% | +70% |
| Durável | 80% | +50% |

- O desgaste depende da distância percorrida. Ficar parado ou pausar não consome pneus. O desgaste reduz a aderência e o desempenho; os percentuais do HUD indicam **vida restante**, por roda.
- Em **Circuito**, escolha Sol, Nublado, Chuva ou uma transição no meio da prova. A mudança ocorre quando o líder completa metade da distância programada e não retrocede ao reposicionar um carro. Horário e clima são configurações independentes.
- **T**, ou o botão do HUD, abre o planejamento da troca. A corrida pausa durante a escolha e retoma ao fechar, caso estivesse rodando. Confirme a próxima combinação e dirija até a entrada dos boxes.
- A troca exige **8 segundos completos** parado. Se houver punição, os 10 segundos são cumpridos primeiro e a troca ocorre depois. O Proton Park tem 24 vagas individuais numeradas e permite serviço simultâneo. A saída aguarda espaço seguro.
- A substituição restaura os quatro pneus e remove os danos de pneus furados, preservando danos de motor e luzes. Motor quebrado não pode usar o serviço para voltar à corrida.
- Os adversários também sofrem desgaste e planejam trocas por desgaste, furo ou mudança de clima. Os veículos de apoio não usam compostos de competição. O Safety Car e o limitador manual continuam impondo 80 km/h, independentemente dos bônus.

Regras em `js/tyre-system.js`, serviço em `js/race-control.js` e física/HUD em `js/game.js`. Verificações: `node tools/verify-tyres.cjs` e `node tools/verify-tyres-browser.cjs`.


## Verificação

Para verificar o áudio do HTML independente no Chrome, execute `node tools/verify-audio-browser.cjs`. Com o servidor ativo, acrescente `--source` para testar as fontes.

Os testes de navegador usam Chrome no Windows e um perfil temporário descartável. Na raiz do projeto, execute `node tools/verify-circuits-browser.cjs` para testar a versão independente no Proton Park. Com o servidor local na porta 8000, use `node tools/verify-circuits-browser.cjs --source` para testar as fontes.

Consulte [MEMORY.md](MEMORY.md) para os módulos e regras de jogo e [RELATORIO_AUDITORIA.md](RELATORIO_AUDITORIA.md) para o diagnóstico, as correções e os testes da revisão.
