# Auditoria do Proton Racing GT3

Revisão de 12/12/2026 em Windows com Node.js e Chrome. A revisão cobriu os arquivos-fonte, os módulos de corrida, o empacotador, os recursos gráficos, a documentação e os testes locais.

## Resultado da largada

O espaçamento antigo era uma fração fixa da volta. Nas pistas menores ele deixava carros em contato e atribuía o mesmo progresso a dois pilotos da mesma fila. O novo grid de Interlagos e do Modular usa distância em unidades do jogo, deslocamento lateral e verificação de asfalto e de colisão. O Proton Park continua usando as posições do SVG.

| Pista | Pares sobrepostos antes → depois | Carros fora do asfalto antes → depois | Posição do jogador antes → depois |
| --- | --- | --- | --- |
| Interlagos | 22 → 0 | 9 → 0 | 23º → 24º |
| Circuito Modular GT | 16 → 0 | 0 → 0 | 23º → 24º |
| Proton Park | 0 → 0 | 0 → 0 | 24º → 24º |

A verificação considera o critério de asfalto do próprio jogo e testa os pares de carros no instante da largada.

## Correções no jogo

| Problema | Alteração |
| --- | --- |
| Motor quebrado podia deixar o piloto imobilizado indefinidamente | O recolhimento considera a pane mesmo após quatro segundos. Parado no asfalto, o veículo pode acionar o Safety Car. Fora da pista, o recolhimento ocorre após dez segundos de imobilização. |
| Desempenho excessivo na grama e inversão de velocidade durante a desaceleração | Redução da força motriz em alta velocidade fora do asfalto. Resistência limitada à velocidade que ainda resta antes de aplicar a aceleração. |
| Classificação e chegada podiam exibir posições diferentes | Abandonos vão para o fim. O HUD e a lista usam o mesmo desempate por posição no traçado. A bandeirada atualiza o resultado e verifica novamente uma chegada retida por pendência. |
| Aviso de ultrapassagem podia ficar congelado durante a formação de outra fila | Uma advertência existente continua sendo avaliada enquanto a nova fila se forma. |
| Pedido de pneus ocultava a etapa do serviço | A indicação de punição, troca ou serviço concluído tem prioridade durante a parada. O HUD também mostra fatores de desgaste menores que 1. |
| Textos corrompidos e posição inicial de 25º em um grid de 24 | Corrigidos acentos, setas, símbolos e a posição inicial no HTML. |
| Comandos de direção cobriam o velocímetro no celular | Velocidade e estatísticas ficam no topo. Controles de toque ficam no rodapé e painéis laterais permitem rolagem. Conferência visual em 390 × 844. |
| Diagnóstico de pista mantinha dados do circuito anterior | A interface de testes lê comprimento, escala, pontos, amostras e máscara da pista ativa após a troca. |

## Limpeza e versão independente

- Removidas 82 pastas temporárias do Chrome com 7.446.882.787 bytes em arquivos. Dois processos de testes sem processo pai ainda usavam perfis do projeto e foram encerrados. O histórico do Git foi preservado. Como 41.081 arquivos desses perfis já estavam versionados, aparecem muitas exclusões no Git.
- Os testes criam perfis exclusivos no diretório temporário do sistema e fazem a limpeza ao encerrar. O arquivo de exclusões do Git cobre os antigos nomes de perfil.
- A comparação SHA-256 dos arquivos regulares examinados fora do Git e dos perfis temporários não encontrou cópias idênticas. Havia recursos redundantes ou sem consumidor no jogo.
- Retirados 22 recursos gráficos, com 47.523.703 bytes ao todo. Eram oito recortes de Interlagos, seis imagens de referência ou versões alternativas, duas bases de drones, três variantes de bastão e três arquivos de trator. Permanecem 30 arquivos em assets.
- Antes da retirada, os 22 arquivos foram compactados e conferidos byte a byte. O ZIP está na pasta pai, em `../proton_racing_gt3_v1-recursos-retirados-20261212.zip`. Para restaurar algum recurso, extraia o caminho correspondente na raiz do projeto.
- Preservados os arquivos históricos em archive, os modelos em templates, as imagens de conferência em previews e as bibliotecas locais.
- O pacote deixou de incorporar recortes de mapa sem uso e imagens de apoio não utilizadas. As rotas usam o mapa central de recursos. A prévia do carro deixou de buscar uma imagem externa ao abrir o HTML isolado.
- O HTML independente passou de aproximadamente **103,5 MiB para 75,4 MiB**, redução de cerca de **27%**. Os valores de limpeza são tamanhos lógicos, sem descontar ZIP, histórico do Git ou compressão do sistema de arquivos.

## Testes e evidências

Os verificadores abaixo passaram ao longo da revisão, após as correções pertinentes. A bateria foi executada por etapas. A última verificação do pacote isolado e das fontes repetiu especificamente o teste dos circuitos.

| Grupo | Cobertura |
| --- | --- |
| 6 verificadores de lógica | Danos, carroceria, pneus, boxes individuais, Safety Car e drones |
| 14 verificadores de navegador | Aceleração, carroceria, três circuitos, iluminação e física dos cones, distribuição de cones, danos, drones, boxes individuais, bastões dos boxes, Safety Car, saída do Safety Car, faíscas e pneus |
| 4 modos de verify-game.cjs | Execução geral, Interlagos, ultrapassagem com três carros e colisões/efeitos |
| Distribuição | HTML copiado para uma pasta sem assets e fontes por HTTP local, sem respostas 404 |

O teste dos circuitos também verifica IDs únicos, uma volta simulada por pontos de controle, aplicação de clima nublado, pintura e número, centro das 24 vagas e recolhimento fora da pista. Os testes antigos de dano usavam limites e contadores desatualizados. Foram ajustados aos limites documentados em [MEMORY.md](MEMORY.md), incluindo o terceiro impacto alto para pane e o segundo dano médio na mesma roda para furo.

A verificação de carroceria passou a isolar o brilho do vidro quebrado. O teste de ultrapassagem mede os três carros envolvidos sem colisões de outros grupos. A verificação de efeitos aciona o freio de mão e usa uma nova corrida para separar frenagem e danos acumulados na simulação anterior.

Para repetir os testes principais, execute na raiz do projeto com Node.js e Chrome instalados.

```powershell
node tools/build-game.cjs
node tools/verify-circuits-browser.cjs
node tools/verify-game.cjs
node tools/verify-game.cjs --track
node tools/verify-game.cjs --width
node tools/verify-game.cjs --effects
```

Com o servidor local ativo na porta 8000, use `node tools/verify-circuits-browser.cjs --source`.

## Limites da revisão

A validação combinou testes automatizados no Chrome, inspeção das fontes e conferência visual. Não houve prova completa de 99 voltas, teste em aparelhos físicos ou validação em Firefox e Safari. As simulações de chegada por pontos de controle não substituem uma corrida completa em cada combinação de clima, pneus e horário.
