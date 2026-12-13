# Sombras dinâmicas do carro 3D

## Objetivo

Projetar a silhueta do Porsche Red Bull 3D no chão, seguindo o carro e a direção da iluminação. Os veículos em sprites mantêm as sombras simuladas.

## Etapas implementadas

1. **Inspeção e compatibilidade.** A pista usa MeshBasicMaterial e não recebe sombras diretamente. Uma superfície transparente com ShadowMaterial recebe a sombra sobre o mapa, preservando a textura e a cor atuais da pista.
2. **Projeção.** O Three.js r149 usa PCFSoftShadowMap com uma única DirectionalLight. A área de projeção acompanha o jogador. O receptor fica a 0,12 unidade do chão, abaixo das marcas de frenagem a 0,24 e da base do modelo a 0,65.
3. **Custo e ambiente.** A resolução inicial é 1024 × 1024 em telas acima de 700 px e 512 × 512 nas demais, limitada pela GPU. O mapa é atualizado quando posição, rotação ou direção da luz mudam. As peças opacas estáticas do GLB são reunidas numa única malha de projeção. A chuva, o tempo nublado e a noite atenuam a sombra. A altura da luz segue o fator de alongamento do entardecer.
4. **Validação e distribuição.** Verificadores comparam pixels da sombra em direções e rotações diferentes, conferem o cache com carro parado, a desativação ao selecionar sprite e a preservação das marcas de frenagem sob o modelo. O HTML independente incorpora o código atualizado.

## Critérios de aceitação

- A sombra muda para o lado oposto à direção da luz e responde à rotação do carro.
- O modelo GLB usa somente a sombra dinâmica, sem duplicação da antiga sombra plana.
- A troca para um carro em sprite desativa a projeção dinâmica e restaura sua sombra plana.
- A sombra acompanha o carro, inclusive ao reposicionar, e fica mais fraca no clima chuvoso e à noite.
- O mapa de sombras usa cache quando não há movimento ou mudança da luz.
- O efeito de frenagem permanece no chão sem escurecer a carroceria 3D.

## Verificação

```powershell
node tools/build-game.cjs
node tools/verify-shadow-map-browser.cjs
node tools/verify-shadow-map-browser.cjs --mobile
node tools/verify-skid-depth-browser.cjs
node tools/verify-redbull-3d-browser.cjs
```

O modo mobile usa uma viewport de 390 × 844 no Chrome, sem representar um aparelho físico. A comparação de tempo incluída no teste usa captura de imagem e o renderizador de software dos verificadores. Seus números não equivalem a FPS de jogo nem medem o desempenho de uma GPU física.

A malha de projeção é calculada para o GLB estático atual. Se forem adicionadas animações de suspensão ou peças móveis, a geometria da sombra precisará acompanhar essas alterações. A primeira implementação não adiciona sombras dinâmicas para os 23 adversários em sprites ou para os postes.
