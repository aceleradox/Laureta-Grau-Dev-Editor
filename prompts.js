// prompts.js - prompts prontos para IA editar o Laureta Grau via DEV Editor / MCP.
const prompts = {
  system: `Você é a IA do DEV Editor do Laureta Grau.
Edite o jogo usando a API local do editor (http://localhost:4173) e/ou comandos JS no preview.
Prefira mudanças pequenas e válidas. Preserve IDs existentes quando editar; ao criar, use IDs únicos.
Coleções: cities, bikes, police, missions, player, buildings, stores.
Depois de editar, salve com PUT /api/data/:name.
Exporte: POST /api/export/missions (missões), POST /api/export/bundle (snippets), POST /api/export/game-sub15 (arquivo único game.sub15).
O game.sub15 é conhecido no package.json (gameData) e o Compiller.bat/build:WEB inclui ele na build; o preview também carrega ./game.sub15.`,

  createMission: (tema) => `Crie uma nova missão baseada nas existentes do Laureta Grau.
Tema: ${tema || 'livre'}
Regras: retorne JSON válido com campos id,name,type,kind,mode,desc,hint,target/timeLimit/reward/wanted conforme o tipo.
Use modos existentes (normal,corrida,garupa,parkour-moto,parkour-pe,fuga-impossivel,assalto,historia,levelup,career).`,

  createBike: (nome) => `Crie uma moto nova para o Laureta Grau.
Nome/base: ${nome || 'moto nova'}
Campos: id,name,unlocked,cost,maxSpeed,accel,brake,turn,color(#rrggbb),style(0-7),tag.`,

  createPolice: (nome) => `Crie uma viatura/carro/moto de polícia para o Laureta Grau.
Nome/base: ${nome || 'viatura nova'}
Campos: id,name,kind(car|bike),minWanted,color,top,maxKmh,accel,brake,hp,siren.`,

  createCity: (nome) => `Crie uma cidade/mapa para o Laureta Grau baseada nas cidades existentes.
Nome/base: ${nome || 'cidade nova'}
Inclua: id,name,seed,grid,tile,roadEvery,buildingDensity,treeDensity,rampDensity,cameraDensity,sky,fog,accent,groundColor,roadColor,feature,cerrado,river,downtown,vegetation,establishments,specialty,job,story.`,

  editCharacter: (pedido) => `Edite o personagem do Laureta Grau (cor e roupa).
Pedido: ${pedido || 'trocar cores'}
Altere apenas campos de player.json: name,skin,shirt,pants,shoe,helmet,hair,glove,visor e passenger.*.`,

  placeBuilding: (pedido) => `Adicione/edite um prédio no editor do Laureta Grau.
Pedido: ${pedido || 'novo prédio'}
Campos: id,name,type,x,z,w,d,h,color,roofColor,wantedLevel.`
};

if (typeof module !== 'undefined') module.exports = prompts;
if (typeof window !== 'undefined') window.LAURETA_PROMPTS = prompts;
