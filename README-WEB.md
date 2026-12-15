# Grau e Fuga — v1.1.28

Jogo open world de **moto e fuga da polícia**, estilo arcade (inspirado em Project Grau 2), feito com **Three.js + Laureta JS**.

## Features

- Mundo aberto/freeroam com **objetivos aleatórios**, trânsito e pedestres andando pelas ruas
- **14 modos**: Freeroam, Parkour de Moto, Parkour a Pé, Grau com Garupa, Corrida + Fuga, Assalto, Fuga da Cidade, Entrega, Fuga Impossível, **Maniac**, **Satanic**, **CopBait**, **História** e Carreira
- Carreira mantém os **35 objetivos arcade** (`objectives/1.json` a `35.json`); o **modo História** faz ações de rua em 3 etapas
- **Nível 1 a 99 em todos os modos**, salvo em `gf_progression_v1`: vitória dá 100 XP, falha 25 XP. Cada level up instala uma peça de tuning grátis na moto atual
- **24 motos** com 8 estilos visuais; garagem persistente em `gf_garage_v1` e tuning salvo em `gf_tuning_v1`
- **9 cidades**: Samambaia, Sol Nascente, Ceilândia, Paranoá, Expansão, **Gama Leste**, **Gama Oeste**, **Recanto das Emas** e a **Cidade do Congresso Nacional** (bloqueada: nível 12 do modo normal ou da carreira de empregos)
- **Empregos com nível próprio de 1 a 100**: um por cidade + **Eletricista** (nv 3) e **Policial** (nv 8). XP por tarefa/turno, pagamento e desbloqueios salvos em `gf_jobs_v1` / `gf_jobs_unlocked_v1`. **Sem polícia durante o turno**
- **Estabelecimentos novos**: distribuidoras de bebidas, adegas, lanchonetes de salgados, pastelarias, jantinhas, cantina e restaurantes. Com `G` é possível trabalhar e/ou beber; o hábito fica em `gf_drinks_v1`
- **Vegetação SVG**: folhas em vários planos, madeira modelada com galhos, arbustos SVG e mato animado pelo vento, além de **postes de luz** para o emprego de eletricista
- **História diferente em cada cidade**: três etapas por mapa, com conclusões salvas em `gf_stories_v1`
- Cidades com prédios e casas mais detalhados, janelas, letreiros, **rampas nos tetos** e salto de rampa com a moto. Apenas **Paranoá** tem rio/lago e **ponte**; as demais usam cerrado. O Congresso tem praça com torres gêmeas, cúpulas e espelho d'água
- **Polícia com física melhorada**: a viatura freia e para, os policiais saem com keyframes (`police@keyframe.js`) e perseguem a pé; ao desviar, seguem em frente por um instante antes de voltar para a última posição vista
- **Taser**: o policial pode errar (desvio) ou acertar; se acertar, clique várias vezes no mouse para resistir. Há arco elétrico 3D e HUD de resistência
- Ao remontar na moto com `F`, os policiais voltam para a viatura e a perseguição recomeça
- **Trânsito que denuncia**: carros e pedestres podem avisar a polícia se você andar na contra-mão, acima do limite, provocar pedestres ou bater
- Modo **Assalto** começa com **0 estrelas**: desça da moto com `F`, roube com `G` e fuja. O alarme **não chama a polícia na hora**: há ~8s de vantagem antes da primeira estrela; fachadas de mercado, oficina, lanchonete etc. são mais realistas
- **Câmera**: `C` alterna perto → longe → primeira pessoa (vlog); `V` alterna direto para primeira pessoa; botão direito do mouse segurado ou `M` controla a câmera com o mouse. No vlog aparecem os dois braços segurando o guidão. A lógica foi dividida em `primary@perspective.js`, `third@perspective.js`, `camera@perspectivechange.js` e `camera@cam.js`, então os braços nunca sobram na terceira pessoa. Ao acelerar com Shift na terceira pessoa há um blur leve de 1px; na primeira pessoa não há blur
- Novos sons procedurais mais realistas: motor com modulação, sirene com FM, derrapagem, vento, passos, taser e denúncia. **Não há música na gameplay**: só efeitos sonoros. O rádio FM, quando ligado nas opções, reproduz apenas estática como efeito
- Opções de **fog**, distância de renderização, trânsito, polícia, sensibilidade da câmera, rádio (efeito, sem música) e salto em rampa, salvas em `gf_graphics_v2`
- Pardal/radar, semáforos, rampas, tetos dirigíveis, bounty salvo em `gf_bounty`
- Configuração gráfica própria do Electron (preset `electron`), aplicada antes de criar o WebGL; a web continua com `gf_graphics_v2`
- IA scripts/addons para diagnóstico e captura de console logs

## Versão web (recomendada)

O caminho mais leve é a build HTML5: rode `npm run build:DISTS` (ou `build:WEB` + `build:LAUNCHER` + `build:ITCH`). Isso cria **duas distribuições** versionadas:

- `dist-webappwin/Laureta Grau 1.1.28/` — pacote app Windows (launcher + atalho automático).
- `dist web-itch-io/Laureta Grau 1.1.28/` — pacote browser para o itch.io; o nome do projeto lá é **acelerado DEV**.

**As duas pastas têm a mesma opção de servidor**: `launcher-web.ps1` + `Laureta Grau.bat`. Dê dois cliques no `.bat`: ele sobe um servidor local em `localhost` com PowerShell (sem Electron, sem Node, sem instalação) e abre o Chrome/Edge em **modo app** (`--app`, sem barra de endereço) e **tela cheia**. O launcher também cria sozinho um atalho **`Laureta Grau`** na área de trabalho. Feche a janela do servidor para encerrar.

A build é uma **PWA**: tem `manifest.webmanifest`, service worker (`sw.js`) e o botão **Instalar app** no menu. O Chrome não permite instalar sem um clique do usuário, mas o botão dispara o prompt de instalação em um clique; depois o app abre standalone como qualquer app instalado.

Para publicar online, faça upload do **conteúdo** de `dist web-itch-io/Laureta Grau 1.1.28/` (ou de `game web/`) em modo HTML5, com `index.html` como entrada — detalhes em `ITCH-IO-README.txt` e `UPLOAD-README.txt`. O devlog HTML está em `devlog-descricao.html` (EN + PT-BR), com 35 tags em `devlog-tags.txt` e prompt de capa em `devlog-imagem.txt` (nenhuma imagem é gerada automaticamente). No menu do jogo aparece: “solicitando, caso queira ajudar, mande um donate”.

## Progressão

O nível dos modos vai até **99**. Missões dão XP por modo; no Freeroam, escapar de uma perseguição também rende XP e sortea objetivos aleatórios (distância, empinada, derrapagem, voo de rampa, contra-mão, desvio por pouco, susto de pedestre e fuga). A cada level up uma peça de tuning é instalada de graça e a moto é atualizada na hora.

Em paralelo, **cada emprego tem nível de 1 a 100**: 25 XP por tarefa, 80 XP + 5 por tarefa ao fechar o turno, com xp necessário crescente. O progresso é salvo em `gf_jobs_v1` (nível, XP, turnos, pagamento e último emprego) e os desbloqueios em `gf_jobs_unlocked_v1`. Cidades liberadas ficam em `gf_cities_v1`, histórias concluídas em `gf_stories_v1` e bebidas em `gf_drinks_v1`. Tudo é opcional: se o navegador bloquear `localStorage`, o jogo segue funcionando.

| Modo | Objetivo |
| --- | --- |
| Parkour de Moto / Carreira | Checkpoints estilo Midnight Club com polícia perseguindo |
| Parkour a Pé | Anéis a pé, pulo e fuga correndo |
| Garupa | Garota na garupa, wheelie, drift e fuga |
| Corrida + Fuga | Corrida arcade com perseguição policial |
| Assalto | Comece sem procurado: assalte lojas e depois fuja |
| Fuga da Cidade | Chegue à borda do mapa antes do tempo |
| Entrega | Pegue o pacote no 1º anel e entregue nos seguintes |
| Fuga Impossível | 5★ fixas, 18 viaturas e caça agressiva |
| Maniac | Contra-mão e near clash sem parar |
| Satanic | Alta velocidade provocando pedestres |
| CopBait | Provoque a polícia, junte estrelas e sobreviva |
| História | Assalto, provocação e fuga em três etapas |

## Controles

- `WASD` / `Setas`: pilotar ou correr
- `Shift`: turbo / correr
- `Espaço`: derrapagem na moto; **pulo em rampa** quando está sobre uma rampa; pulo quando está a pé
- `E`: empinar a moto
- `C`: câmera perto → longe → primeira pessoa (vlog)
- `V`: alterna primeira pessoa/vlog
- `M`: liga/desliga câmera com mouse (no menu, libera o cursor/seta)
- Botão direito do mouse segurado: girar a câmera com o mouse
- Clique esquerdo: capturar mouse/iniciar áudio e, quando atingido pelo taser, **clicar várias vezes para resistir**
- `R`: resetar moto
- `1-9` e `0`: trocar rapidamente entre as 10 primeiras motos (as 24 estão no menu)
- `F`: entrar/sair da moto; a pé, entrar no esconderijo para escapar. Ao voltar à moto, a perseguição recomeça
- `G`: trabalhar (empregos), beber em adegas/distribuidoras e assaltar a pé. Durante o turno de emprego a polícia fica desligada
- `ESC` / `P`: pausar

## Como rodar (web)

```bash
npm install
npm start
```

Abra: `http://localhost:3000`

## Scripts

```bash
npm start            # servidor do jogo
npm run start:ia     # servidor com IA_FORCE=1 (Windows)
npm run ia:test      # diagnóstico IA-script
npm run ia:daw       # gera música WAV procedural
npm run electron     # roda app Electron
npm run build:EXE    # gera instalador Windows (NSIS)
npm run build:WEB    # gera build HTML5 em "game web" (inclui objectives/)
npm run build:LAUNCHER # gera dist-webappwin/Laureta Grau 1.1.28/
npm run build:ITCH   # gera "dist web-itch-io/Laureta Grau 1.1.28/"
npm run build:DISTS  # WEB + LAUNCHER + ITCH de uma vez
npm run start:web    # testa a build web em http://localhost:3100
npm run objectives:build # regenera as 35 missões da carreira
npm run logs:check   # resume erros/avisos capturados em IA agent/consolelog-erros.txt
npm run check        # checagem de sintaxe
```

## Build HTML Web / itch.io

Rode `npm run build:WEB`. A build é criada em `game web/`; faça upload do **conteúdo** dessa pasta (modo HTML5), mantendo `index.html`, as pastas `assets/`, `objectives/`, `src/`, `gamelogic/`, `addons/` e o arquivo `adscomplement.js`. Configurações em `lauretaweb.sub15` e `lauretaWEB.conf`. Teste localmente com `npm run start:web`.

## Electron / EXE

O build gera o instalador em `dist/Grau e Fuga Setup 1.1.28.exe`.

O `appId` permanece `com.laureta.grauefuga` e o `productName` continua `Grau e Fuga`: ao instalar por cima da versão anterior, o instalador **atualiza/substitui** a instalação existente sem duplicar atalhos. O atalho criado é `Laureta Grau`.

O Electron usa servidor interno com fallback de porta, mantém WebGL ativo, desativa throttling em segundo plano e captura os logs do renderer em `IA agent/consolelog-erros.txt`. Para evitar lag, o Electron tem configuração separada da web: aplica o preset `electron` (resolução 50%, sem antialias/sombras, cena 120 m, tráfego 2, 45 FPS) **antes** de criar o renderer, e salva a escolha do jogador em `gf_graphics_electron`. A web continua usando `gf_graphics_v2`. No menu de gráficos do EXE aparece a opção `Electron (máx. FPS)`.

Launcher low-end: `npm run electron:lowend` usa `electronlowend.js` + `electronlowend.sub15` e força o preset `electron` mesmo que exista config salva. A config é passada ao renderer pelo preload (`window.electronAPI.lowEnd`) antes do WebGL nascer. Instalador separado: `npm run build:EXE:lowend` gera `dist-lowend/Grau e Fuga Low End Setup 1.1.28.exe` com `appId` `com.laureta.grauefuga.lowend` e atalho `Laureta Grau Low End` (config em `electronlowend-builder.json`); ele inicia pelo `electronlowend.js` via `extraMetadata.main`.

Arquivos principais: `electron-main.js`, `electron.js`, `electronlowend.js`, `electron-ia.js`, `preload.js`, `electron.sub15`, `electronlowend.sub15`, `icon.svg`, `icon.png`.

## IA / MCP / Addons

- `IA-script.js`: diagnóstico/teste e medição de endpoints (ativa com OpenCode ou `IA_FORCE=1`)
- `ia-script-electron.js`: diagnóstico Electron sem rebuild indireta; usa `promptlog.txt`
- `IA agent/iaagentmcp.js`: API para ler/escrever logs/txt do agente
- `IA agent/`: `prompt.txt`, `promptlists.txt`, `consolelog-erros.txt`, `corrections.txt`, `syntaxerros.txt`, `graphicsmypccompatilility.js`
- `check-console-logs.js`: detecta erros e avisos; `npm run logs:check [marcador]` filtra por timestamp/texto
- `addons/vibecoding.js`: base para addons criados pela IA

## Estrutura

```text
IA agent/
addons/
assets/
game web/
gamelogic/
src/
  audio/
  css/
  game/
  tunning/
electron-main.js
server.js
index.html
```

## Licença

MIT
