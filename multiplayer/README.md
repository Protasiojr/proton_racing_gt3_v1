# Base web do Proton Racing

Esta pasta é uma base independente para desenvolver o multiplayer. O jogo da raiz permanece com Three.js e Bootstrap locais e com seu empacotador offline original.

## Executar

Use Node.js LTS compatível com `engines` do package.json. Na pasta `multiplayer`, execute `npm ci` após baixar o projeto. As dependências já foram instaladas neste computador.

Em dois terminais, ambos nesta pasta:

```powershell
npm run server
```

```powershell
npm run dev
```

Abra http://127.0.0.1:5173 em duas abas. Entre com nomes diferentes e alterne “Estou pronto”. As duas abas devem refletir a alteração. A prévia usa caixas 3D como representação dos pilotos.

`npm test` verifica validação de mensagens e comunicação entre dois clientes reais. `npm run build` gera `dist/`; `npm run preview` serve esse build para conferência. O servidor é executado separadamente com `npm start`.

## Organização

```text
multiplayer/
  client/             Interface Bootstrap, cena Three.js e SDK Colyseus
  server/             Node.js, sala e testes
  shared/protocol.js  Identificadores de mensagens e limites compartilhados
  vite.config.js      Desenvolvimento e build do cliente
  package.json        Dependências e comandos
  package-lock.json   Versões resolvidas para instalações reproduzíveis
  .env.example        Exemplo de endereço público do servidor
```

O servidor mantém a lista oficial de participantes e valida o estado pronto. Não há corrida, física, login, persistência ou reconexão de partida implementados nesta demonstração. O limite de oito participantes pertence somente ao lobby e não altera o grid do jogo existente.

## Bibliotecas

| Ferramenta | Função |
| --- | --- |
| JavaScript com módulos ES | Linguagem do cliente e servidor |
| Node.js | Executar o servidor |
| Three.js | Renderização 3D |
| Bootstrap | Formulários, botões e layout |
| Colyseus | Salas e sincronização de estado |
| @colyseus/schema | Estrutura do estado sincronizado |
| @colyseus/sdk | Conexão do cliente com o servidor |
| Vite | Servidor de desenvolvimento e empacotamento local |
| node:test | Testes de lógica e conexão |

Nenhum CDN é necessário em execução: Vite inclui as bibliotecas do cliente no build. O lobby precisa do servidor acessível; a versão individual offline continua sendo gerada pelo empacotador da raiz. A versão npm do Three.js desta base é independente da versão antiga usada pelo jogo; migrar o jogo exige verificar compatibilidade dos materiais, loaders e APIs.

## Recomendações para a evolução

1. Extrair física e regras de corrida para módulos compartilhados, sem DOM ou renderização. Servidor valida comandos e mantém o resultado oficial; cliente faz previsão e suavização.
2. Considerar TypeScript para os módulos novos conforme a quantidade de mensagens e estados crescer. Não é necessário converter tudo agora.
3. Avaliar Rapier somente se for desejada uma nova física de corpos rígidos; substituir a física atual exige ajustar dirigibilidade e colisões.
4. Adicionar PostgreSQL quando houver contas, ranking e histórico. Não usar banco como transporte das posições a cada quadro.
5. Adicionar Playwright para testar menus, conexão e reconexão no navegador. ESLint e Prettier podem padronizar o código ao ampliar a equipe.
6. Usar Redis quando for necessário coordenar várias instâncias de servidor. Uma instância inicial não exige Redis.

Não é necessário adicionar React ou outro motor gráfico para esta arquitetura.

## Configuração e publicação

O servidor usa `HOST=127.0.0.1` e `PORT=2567` por padrão. Para um contêiner, configure `HOST=0.0.0.0`. O cliente usa a porta 2567 do mesmo hostname; para outro endereço, copie `.env.example` para `.env.local`, defina `VITE_SERVER_URL` e gere novamente o build. Variáveis `VITE_*` são públicas: nunca coloque senhas nelas.

Antes de publicar, implementar autenticação, restrição de origens, limites de mensagens, HTTPS/WSS e validação das regras da partida. Esta base usa apelidos sem identidade verificada.

A instalação inicial reportou 16 avisos transitivos no npm audit (13 baixos e 3 moderados), relacionados à árvore Colyseus, incluindo autenticação OAuth não usada nesta sala. Não foi aplicado `npm audit fix --force`, que sugere trocar a versão principal do framework. Reavaliar dependências antes da publicação.

Referências: [Colyseus servidor](https://docs.colyseus.io/server), [SDK JavaScript](https://docs.colyseus.io/getting-started/typescript), [Rapier](https://rapier.rs/docs/), [PostgreSQL](https://www.postgresql.org/about/), [Playwright](https://playwright.dev/).
