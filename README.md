# Circuito Modular GT Racing

Projeto do jogo organizado em HTML, CSS, JavaScript e assets.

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
- `assets/pista/`: imagens usadas na composição do Circuito Modular GT (15 curvas, 5 segmentos de reta e 1 retorno).
- `tools/build-game.cjs`: gera o HTML independente.
- `previews/`: capturas de tela e imagens de conferência.
- `templates/`: template HTML original da interface.
- `archive/`: versões antigas mantidas como referência.

Para reconstruir a versão independente, execute na pasta do projeto:

```powershell
node tools/build-game.cjs
```

## Safety Car e boxes

- Uma batida com carro imobilizado no asfalto por pelo menos 1 segundo aciona o Safety Car. Carros apenas estacionados sem acidente não o acionam.
- O Safety Car sai dos boxes com giroflex vermelho e azul alternado e quatro flashes brancos em sequência dupla. Flashes apagados anunciam seu recolhimento.
- Após sair dos boxes, percorre pelo menos uma volta completa. Com os incidentes resolvidos, anuncia o recolhimento e entra na primeira entrada dos boxes disponível; fila incompleta ou retardatários ainda recuperando volta não prolongam a neutralização.
- Na pista, o Safety Car conduz a 80 km/h e pode acelerar gradualmente até 200 km/h se estiver sem fila formada e com carros distantes à frente para alcançar. Com a fila formada, retorna a 80 km/h. Dentro dos boxes, usa velocidade reduzida.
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

- A velocidade da batida é a velocidade relativa de aproximação entre os carros, na direção do impacto. Abaixo de 150 km/h, a colisão não causa dano.
- A partir de 150 km/h, o dano é baixo, salvo quando alcançar os critérios de médio ou alto: quebra a luz do canto atingido. O farol, a lanterna, o freio e o pisca-alerta daquele ponto deixam de emitir luz; os demais continuam funcionando.
- A partir de 200 km/h, com uso do freio pelo veículo que causa o impacto, o dano é médio. Cada roda possui seu próprio contador: a primeira batida registra dano; a segunda faz o carro puxar levemente para esse lado; a terceira fura o pneu, triplica a puxada e gera faíscas enquanto o carro se move.
- A partir de 250 km/h, sem freio, o dano é alto. A primeira batida gera fumaça branca no motor; a segunda quebra o motor, elimina a tração e gera fumaça preta e fogo. Com freio, uma batida nessa velocidade continua sendo média.
- Um contato contínuo conta como uma batida. Os veículos precisam se separar para registrar um novo impacto.
- O HUD mostra motor, pneus e luzes. DE/DD identificam dianteiro esquerdo/direito; TE/TD, traseiro esquerdo/direito.
- R reposiciona carros que ainda podem andar, preservando os danos. Reiniciar a corrida limpa os danos. Um motor quebrado não é reparado pelo recolhimento do Safety Car: o carro é retirado da pista e marcado como abandono.
- Os danos são aplicados somente aos competidores; os veículos de apoio mantêm seu funcionamento.

Regras em `js/vehicle-damage.js`; efeitos e física em `js/game.js`. Verificações: `node tools/verify-damage.cjs` e `node tools/verify-damage-browser.cjs`.

## Pneus, clima e estratégia de boxes

Em **Carros → Competição**, combine o tipo e a durabilidade dos pneus. O card usa a imagem de `assets/pneus/` e mostra a cobertura nominal da corrida, a aderência e a estimativa de voltas no clima escolhido.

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
- Em **Circuitos**, escolha Sol, Chuva ou uma transição no meio da prova. A mudança ocorre quando o líder completa metade da distância programada e não retrocede ao reposicionar um carro. Horário e clima são configurações independentes.
- **T**, ou o botão do HUD, abre o planejamento da troca. A corrida pausa durante a escolha e retoma ao fechar, caso estivesse rodando. Confirme a próxima combinação e dirija até a entrada dos boxes.
- A troca exige **8 segundos completos** parado. Se houver punição, os 10 segundos são cumpridos primeiro e a troca ocorre depois. O pit lane mantém fila e aguarda espaço seguro para a saída.
- A substituição restaura os quatro pneus e remove os danos de pneus furados, preservando danos de motor e luzes. Motor quebrado não pode usar o serviço para voltar à corrida.
- Os adversários também sofrem desgaste e planejam trocas por desgaste, furo ou mudança de clima. Os veículos de apoio não usam compostos de competição. O Safety Car e o limitador manual continuam impondo 80 km/h, independentemente dos bônus.

Regras em `js/tyre-system.js`, serviço em `js/race-control.js` e física/HUD em `js/game.js`. Verificações: `node tools/verify-tyres.cjs` e `node tools/verify-tyres-browser.cjs`.
