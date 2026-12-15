# Laureta Grau 1.1.28 — DEV Editor

Dist de desenvolvimento do **Laureta Grau** com o jogo (preview web) + um **editor local** para criar/editar/remover objetos do jogo.

> Esta pasta foi preparada para uso local e para publicação no GitHub. O editor roda em um servidor local (Node.js + Express) e salva os dados em JSON.

## O que tem aqui

- `index.html` — preview/jogo (build web) para jogar/renderizar.
- `editor.html` — interface do editor (mapas/cidades, prédios, wanted, missões, motos, polícia, personagem, lojas).
- `server.js` — servidor local + API de leitura/salvamento/exportação.
- `data/` — dados editáveis (JSON).
- `IA-MCP.js`, `prompts.js`, `IAcontext.json`, `IAcontext.sub15` — contexto/comandos para IA editar o jogo rápido via API/JS.
- `start editor.bat` — inicia o servidor e abre o editor.
- `start game.bat` — inicia o servidor e abre o jogo.

## Requisitos

- **Node.js** instalado (recomendado 18+).
- Dependência `express`.

## Como rodar (Windows)

### Opção 1 — mais fácil (.bat)

- Dê duplo clique em **`start editor.bat`** para abrir o editor.
- Dê duplo clique em **`start game.bat`** para abrir o jogo/preview.

Os dois usam o servidor local em `http://localhost:4173`.

### Opção 1b — modo janela (.ps1)

- **`start editor.ps1`** — abre o editor em janela de app (Edge/Chrome `--app`) e inicia o servidor local.
- **`start game.ps1`** — abre o jogo em janela de app e inicia o servidor local.

> **Precisa de Node.js?** Sim para o **editor** (API de salvar/exportar). Para o **jogo**, o ideal é usar Node/servidor local também; o `start game.ps1` tenta abrir direto sem Node como fallback, mas recursos como fetch/SW podem falhar em `file://`.

### Opção 2 — terminal

Dentro da pasta `DEV-editor`:

```bash
npm install
npm start
```

Depois abra:

- Editor: `http://localhost:4173/editor.html`
- Jogo: `http://localhost:4173/index.html`

## O que dá para editar

- **Mapas/Cidades** (`data/cities.json`): grid, cores, densidades, estabelecimentos, emprego, história, etc. (base: `src/game/cities.js`)
- **Prédios / Wanted** (`data/buildings.json`): posição/tamanho/cor e `wantedLevel` por prédio/área.
- **Missões** (`data/missions.json`): criar/duplicar/editar missões com base nas existentes ou objetivo próprio. (base: `objectives/`)
- **Motos** (`data/bikes.json`): stats, preço, cor, estilo. (base: `src/game/constants.js` / `BIKE_DATA`)
- **Polícia** (`data/police.json`): carros e motos policiais (inclui ROCAM/intercept/tática), `minWanted`, velocidade, HP. (base: `src/game/police.js`)
- **Personagem** (`data/player.json`): cores/roupa do piloto e garupa. (base: `src/game/player.js`)
- **Lojas/Catálogo** (`data/stores.json`): nomes/tipos de lojas. (base: `src/game/establishments.js`)

## Salvar e exportar

- **Salvar**: grava o JSON em `DEV-editor/data/`.
- **Exportar missões**: gera `DEV-editor/objectives/index.json` e `DEV-editor/objectives/<id>.json` (formato do jogo).
- **Exportar bundle**: gera arquivos em `DEV-editor/export/` (snippets/JSON para aplicar no código-fonte).

### Importante (como aplicar no jogo real)

O DEV Editor edita **dados JSON** e exporta arquivos de apoio. Ele **não reescreve automaticamente** o código runtime minificado/buildado.

Para aplicar as mudanças no jogo de verdade (código-fonte):

1. Edite/salve no editor.
2. Exporte o bundle/missões.
3. Copie/adapte os exports para o código-fonte do projeto:
   - `export/cities.export.js` -> `src/game/cities.js`
   - `export/bikes.export.js` -> `src/game/constants.js` (`BIKE_DATA`)
   - `export/police.export.js` -> `src/game/police.js` (`POLICE_TYPES`)
   - `export/player.export.json` -> aplicar cores em `src/game/player.js`
   - `objectives/*.json` -> `objectives/` do projeto
4. Rebuild das dists no projeto principal:

```bash
npm run check
npm run build:DISTS
```

## API local (para IA / scripts)

- `GET /api/health`
- `GET /api/data` (todas as coleções)
- `GET /api/data/:name` (`cities|bikes|police|missions|player|buildings|stores`)
- `PUT /api/data/:name` body: `{ "value": ... }`
- `POST /api/export/missions`
- `POST /api/export/bundle`

Exemplo (PowerShell):

```powershell
Invoke-RestMethod http://localhost:4173/api/health
```

## IA / MCP (edição rápida)

Arquivos incluídos:

- `IA-MCP.js` — helper MCP/JS para ler/salvar coleções pela API e rodar comandos JS no preview.
- `prompts.js` — prompts prontos para criar missões/motos/polícia/cidades/personagem/prédios.
- `IAcontext.json` — contexto completo (API, coleções, comandos).
- `IAcontext.sub15` — contexto compacto.

Exemplo de comando JS no console do preview (`index.html`):

```js
window.__GAME__.police.addWanted(2, 'editor')
window.__GAME__.player.group.position.set(0, 0, 0)
window.__GAME__.ui.showMessage('Editado pela IA', 1500)
```

## Compilar dist WEBAPPWIN

Dentro da pasta `DEV-editor`, use:

- `Compiller.bat` (Windows), ou
- `node build-webappwin.js`

Isso gera a dist em:

`DEV-editor/dist-webappwin/Laureta Grau 1.1.28/`

A dist inclui o `game.sub15` exportado (se existir). O compilador da raiz do repo fonte também funciona (`npm run build:WEB && npm run build:LAUNCHER`).

## GitHub

Sugestão para publicar esta pasta como repositório:

```bash
git init
git add .
git commit -m "DEV Editor Laureta Grau 1.1.28"
```

Antes de publicar, confira:

- `node_modules/` não deve ir pro Git (já está no `.gitignore`).
- `data/` contém seus dados editados (normalmente deve ir pro Git).
- `export/` é gerado (ignorado por padrão).

## Observações

- Porta padrão: `4173` (pode mudar com `PORT=xxxx`).
- Se a porta já estiver em uso, feche o servidor anterior ou abra a URL já ativa.
- Este editor foi feito para acelerar iteração de conteúdo do Laureta Grau 1.1.28.
