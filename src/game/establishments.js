import * as THREE from 'three';

// Lojas/estabelecimentos da 1.1.28.
// Distribuidoras, adegas, lanchonetes de salgados, pastelarias, jantinhas e restaurantes
// são locais de trabalho e alguns também deixam o jogador beber.
const BASE_STORES = [
  'Mercado Laureta', 'Oficina do Bairro', 'Lanchonete Raio', 'Farmácia Vida',
  'Loja de Peças', 'Padaria Pão Quente', 'Posto Grau', 'Eletrônicos Plus',
  'Supermercado Grande', 'Garagem 24h', 'Açaí da Praça', 'Loja de Roupas',
  'Bicicletaria Mesa', 'Mini Mercado Emas'
];

const NEW_STORES = [
  'Distribuidora Bebidas Samambaia', 'Pastelaria do Parque', 'Jantinha da Quadra',
  'Adega Sol Nascente', 'Distribuidora de Bebidas Sol', 'Lanchonete de Salgados', 'Jantinha da Noite',
  'Pastelaria Central', 'Lanchonete de Salgados Ceilândia', 'Adega Ceilândia', 'Jantinha do Feirante',
  'Jantinha do Lago', 'Restaurante Caseiro Paranoá', 'Distribuidora Paranoá', 'Pastelaria do Lago',
  'Distribuidora Expansão', 'Pastelaria da Obra', 'Jantinha do Trabalhador', 'Lanchonete de Salgados Obra',
  'Jantinha da Praça Leste', 'Pastelaria Gama', 'Adega Leste', 'Distribuidora Gama Leste',
  'Jantinha Oeste', 'Distribuidora de Bebidas Oeste', 'Lanchonete de Salgados Oeste', 'Pastelaria da Feira',
  'Pastelaria das Emas', 'Adega Recanto', 'Distribuidora das Emas',
  'Cantina do Congresso', 'Distribuidora Nacional', 'Jantinha dos Servidores', 'Pastelaria da Esplanada'
];

const TYPE_STYLE = {
  Distribuidora: { color: 0x1b5e20, accent: 0xffeb3b },
  Adega: { color: 0x4a148c, accent: 0xffd54f },
  Pastelaria: { color: 0xbf360c, accent: 0xffe082 },
  Lanchonete: { color: 0xc62828, accent: 0xfff59d },
  Jantinha: { color: 0x6d4c41, accent: 0xffcc80 },
  Restaurante: { color: 0x2e7d32, accent: 0xdcedc8 },
  Cantina: { color: 0x37474f, accent: 0xcfd8dc },
  Mercado: { color: 0x2e7d32, accent: 0xffeb3b },
  Padaria: { color: 0xef6c00, accent: 0xffe0b2 },
  Posto: { color: 0x1565c0, accent: 0xbbdefb },
  Oficina: { color: 0x455a64, accent: 0xff8f00 },
  Farmácia: { color: 0x00897b, accent: 0xb9f6ca },
  Açaí: { color: 0x7b1fa2, accent: 0xce93d8 }
};

const DRINK_WORDS = ['adega', 'distribuidora', 'jantinha', 'lanchonete', 'bar', 'restaurante', 'cantina'];
const WORK_WORDS = ['distribuidora', 'adega', 'lanchonete', 'pastelaria', 'jantinha', 'restaurante', 'cantina', 'mercado', 'padaria', 'posto'];

function inferType(name) {
  const n = name.toLowerCase();
  if (n.includes('distribuidora')) return 'Distribuidora';
  if (n.includes('adega')) return 'Adega';
  if (n.includes('pastelaria')) return 'Pastelaria';
  if (n.includes('jantinha')) return 'Jantinha';
  if (n.includes('cantina')) return 'Cantina';
  if (n.includes('restaurante') || n.includes('caseiro')) return 'Restaurante';
  if (n.includes('lanchonete') || n.includes('salgado')) return 'Lanchonete';
  if (n.includes('mercado')) return 'Mercado';
  if (n.includes('padaria')) return 'Padaria';
  if (n.includes('posto')) return 'Posto';
  if (n.includes('oficina')) return 'Oficina';
  if (n.includes('farmácia') || n.includes('farmacia')) return 'Farmácia';
  if (n.includes('açaí') || n.includes('acai')) return 'Açaí';
  return 'Loja';
}

function makeStore(name) {
  const type = inferType(name);
  const style = TYPE_STYLE[type] || { color: 0x455a64, accent: 0xffd54f };
  const lower = name.toLowerCase();
  return {
    name,
    type,
    color: style.color,
    accent: style.accent,
    // Alguns locais podem ser usados como ponto de trabalho e/ou para beber.
    work: WORK_WORDS.some(w => lower.includes(w)),
    drink: DRINK_WORDS.some(w => lower.includes(w)),
    specialty: NEW_STORES.includes(name)
  };
}

const STORES = [...BASE_STORES, ...NEW_STORES].map(makeStore);

export class Establishments {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.items = [];
    this._create();
  }

  _signTexture(text, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#10151b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = `#${new THREE.Color(color).getHexString()}`;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
    ctx.fillStyle = '#e8f1ff';
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2, canvas.width - 34);
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
  }

  // Mantém as lojas especiais da cidade no começo da lista.
  _orderedStores() {
    const specialty = this.world?.opts?.specialty || [];
    const byName = new Map(STORES.map(s => [s.name, s]));
    const picks = [];
    for (const name of specialty) {
      if (byName.has(name)) picks.push(byName.get(name));
      else picks.push(makeStore(name));
    }
    for (const store of STORES) if (!picks.includes(store)) picks.push(store);
    return picks;
  }

  // Vendedor de bebidas na frente da loja: alvo do sistema de interação (G).
  _createVendor(store, group, d) {
    const vendor = new THREE.Group();
    vendor.position.set(2.2, 0, -d / 2 - 3.15);

    const uniform = new THREE.MeshLambertMaterial({ color: store.accent });
    const skin = new THREE.MeshLambertMaterial({ color: 0xf0b58e });
    const pants = new THREE.MeshLambertMaterial({ color: 0x263238 });
    const bottle = new THREE.MeshLambertMaterial({ color: 0x66bb6a });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.32), uniform);
    torso.position.y = 1.05; vendor.add(torso);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 0.28), pants);
    legs.position.y = 0.35; vendor.add(legs);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 10), skin);
    head.position.y = 1.72; vendor.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 12), uniform);
    cap.position.y = 1.94; vendor.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.22), uniform);
    brim.position.set(0, 1.89, -0.21); vendor.add(brim);

    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.45), pants);
    tray.position.set(0, 0.95, -0.55); vendor.add(tray);
    for (const side of [-0.2, 0.2]) {
      const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.28, 8), bottle);
      drink.position.set(side, 1.13, -0.55); vendor.add(drink);
    }

    group.add(vendor);
    return {
      group: vendor,
      name: `Vendedor ${store.type}`,
      x: group.position.x + vendor.position.x,
      z: group.position.z + vendor.position.z
    };
  }

  _create() {
    const roads = this.world.roads || [];
    if (!roads.length) return;
    const stores = this._orderedStores();
    const desired = Math.max(6, Math.min(22, Number(this.world.opts?.establishments || 12)));
    const target = Math.min(stores.length, Math.max(6, Math.min(desired, roads.length)));
    const step = Math.max(1, Math.floor(roads.length / target));
    const storeDetail = Number(this.world.opts?.storeDetail ?? 0.5);
    let idx = 0;

    for (let i = 0; i < roads.length && this.items.length < target; i += step) {
      const road = roads[i];
      const store = stores[this.items.length % stores.length];
      const side = idx % 2 === 0 ? 1 : -1;
      const x = road.x + side * 9;
      const z = road.z + (idx % 3 === 0 ? 7 : -7);
      const w = 8.5, d = 7, h = 5.2;
      const group = new THREE.Group();
      group.position.set(x, 0, z);

      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshLambertMaterial({ color: store.color })
      );
      wall.position.y = h / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      group.add(wall);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.7, 0.45, d + 0.7),
        new THREE.MeshLambertMaterial({ color: 0x24282e })
      );
      roof.position.y = h + 0.2;
      group.add(roof);

      const glassMat = new THREE.MeshLambertMaterial({
        color: 0x8fd3ff, emissive: 0x16303d, transparent: true, opacity: 0.78
      });
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 0.18), glassMat);
      door.position.set(0, 1.3, -d / 2 - 0.06);
      group.add(door);

      for (const sx of [-2.7, 2.7]) {
        const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 0.16), glassMat);
        windowMesh.position.set(sx, 2.4, -d / 2 - 0.06);
        group.add(windowMesh);
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(2.9, 0.16, 0.22),
          new THREE.MeshLambertMaterial({ color: 0xd7dde3 })
        );
        frame.position.set(sx, 1.5, -d / 2 - 0.1);
        group.add(frame);
      }

      // Marquise listrada: muda a silhueta da fachada.
      const stripes = storeDetail < 0.4 ? 4 : (storeDetail < 0.7 ? 6 : 8);
      for (let s = 0; s < stripes; s++) {
        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(w / stripes, 0.14, 1.5),
          new THREE.MeshLambertMaterial({ color: s % 2 === 0 ? store.accent : 0xf5f5f5 })
        );
        awning.position.set(-w / 2 + (s + 0.5) * (w / stripes), 3.65, -d / 2 - 0.75);
        awning.rotation.x = -0.16;
        group.add(awning);
      }

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(w - 0.8, 1.15),
        new THREE.MeshBasicMaterial({ map: this._signTexture(store.name, store.accent), side: THREE.DoubleSide })
      );
      sign.position.set(0, 4.4, -d / 2 - 0.14);
      group.add(sign);

      const sidewalk = new THREE.Mesh(
        new THREE.BoxGeometry(w + 2, 0.2, 3.2),
        new THREE.MeshLambertMaterial({ color: 0x9e9e9e })
      );
      sidewalk.position.set(0, 0.1, -d / 2 - 1.6);
      sidewalk.receiveShadow = true;
      group.add(sidewalk);

      const marker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.7, 0.16, 14),
        new THREE.MeshBasicMaterial({ color: store.accent })
      );
      marker.position.set(0, 0.2, -d / 2 - 2.4);
      group.add(marker);

      // Mesinha de atendimento: deixa claro que o local aceita trabalho/consumo.
      if (store.work || store.drink) {
        const table = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.12, 0.9),
          new THREE.MeshLambertMaterial({ color: 0x8d6e63 })
        );
        table.position.set(2.2, 0.95, -d / 2 - 2.0);
        group.add(table);
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.9, 0.12),
          new THREE.MeshLambertMaterial({ color: 0x5d4037 })
        );
        leg.position.set(2.2, 0.45, -d / 2 - 2.0);
        group.add(leg);
      }

      const npc = store.drink ? this._createVendor(store, group, d) : null;
      this.scene.add(group);
      // Fachada sólida: a moto para nela, mas o colisor é "soft" (não derruba o piloto).
      this.world.colliders?.push({ x, z, w, d, h, roofY: 0, rideableRoof: false, soft: true, kind: 'store' });
      this.world.markCollidersDirty?.();
      this.items.push({
        x, z: z - d / 2 - 2.4,
        radius: 3.2,
        name: store.name,
        type: store.type,
        work: store.work,
        drink: store.drink,
        specialty: store.specialty,
        npc,
        group,
        door: { x, z: z - d / 2 - 0.2 }
      });
      idx++;
    }
  }

  canHideAt(x, z) {
    for (const e of this.items) {
      const dx = x - e.x, dz = z - e.z;
      if (dx * dx + dz * dz < e.radius * e.radius) return e;
    }
    return null;
  }

  // Ponto de trabalho mais próximo (usado pelo turno de emprego).
  nearest(x, z, maxDist = 8) {
    let best = null, bestD = maxDist * maxDist;
    for (const e of this.items) {
      const dx = x - e.x, dz = z - e.z;
      const d = dx * dx + dz * dz;
      if (d <= bestD) { bestD = d; best = e; }
    }
    return best;
  }

  findByName(name) {
    if (!name) return null;
    return this.items.find(e => e.name === name) || null;
  }

  canWorkAt(x, z) {
    const e = this.nearest(x, z, 4.2);
    return e && e.work ? e : null;
  }

  canDrinkAt(x, z) {
    const e = this.nearest(x, z, 4.2);
    return e && e.drink ? e : null;
  }
}
