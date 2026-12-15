# 🚀 Laureta JS Engine

A engine definitiva para criar jogos 3D no navegador com Three.js.

## 📦 Estrutura de Pastas
A engine usa uma arquitetura modular baseada em arquivos:
- **src/**: Onde você coloca seus assets (imagens SVG, scripts JS e estilos CSS).
- **gamelogic/**: Onde você escreve a lógica do seu jogo (Player, Mobs, etc).
- **laureta.js**: O coração da engine (renderizador 3D, luzes, câmera).

## 🎨 Como usar a pasta SRC
A engine é **totalmente compatível** com os arquivos da pasta src.

### 1. Texturas SVG
No seu arquivo `gamelogic/main.js`, você pode carregar o SVG assim:
```javascript
const texLoader = new THREE.TextureLoader();
texLoader.load('src/blocos/grama.svg', (textura) => {
    const material = new THREE.MeshLambertMaterial({ map: textura });
    // Aplica no cubo...
});
```

### 2. Estilos CSS
No seu arquivo `index.html` da engine, basta adicionar:
```html
<link rel="stylesheet" href="src/css/hud.css">
```

### 3. Scripts JS
Você pode importar os scripts da pasta src dentro do seu `gamelogic/main.js`:
```javascript
import { configuracaoGrama } from '../src/blocos/grama.js';
```
