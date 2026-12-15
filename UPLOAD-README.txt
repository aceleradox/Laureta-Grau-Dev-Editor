Laureta Grau Web - build HTML5

Para publicar no itch.io (título do projeto: acelerado DEV):
1) Faça upload do CONTEÚDO da pasta "game web" (index.html, assets, objectives, src, gamelogic, addons, adscomplement.js e demais arquivos).
2) Marque a opção de jogo HTML5 e defina index.html como entrada.
3) Teste localmente com: node web-server.js (ou npm run start:web).
4) A distro pronta para browser fica em "dist web-itch-io/Laureta Grau <versao>/" (npm run build:ITCH).

A build usa three.js local em assets/three.module.js. Se faltar, o index usa o fallback configurado em lauretaweb.sub15.
