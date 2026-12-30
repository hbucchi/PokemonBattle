import * as THREE from 'three';

export const ARENA_RADIUS = 26;

export interface ArenaObstacle {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface ArenaScene {
  obstacles: ArenaObstacle[];
  update: (dt: number, time: number) => void;
}

function createSkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(220, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1d78f2) },
      midColor: { value: new THREE.Color(0x4fc3f7) },
      horizonColor: { value: new THREE.Color(0xd9f7ff) },
      bottomColor: { value: new THREE.Color(0x1e3a8a) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        vec3 col;
        if (h >= 0.0) {
          col = mix(horizonColor, midColor, smoothstep(0.0, 0.35, h));
          col = mix(col, topColor, smoothstep(0.35, 0.88, h));
        } else {
          col = mix(horizonColor, bottomColor, smoothstep(0.0, -0.5, h));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

function createGrassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Vibrant Fortnite-style lush meadow green base
  ctx.fillStyle = '#47b849';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle stylized grass patches / low-poly brush strokes
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 10 + Math.random() * 28;
    const h = 10 + Math.random() * 28;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(116, 224, 92, 0.22)' : 'rgba(34, 138, 58, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, w * 0.5, 0, Math.PI * 2);
    ctx.fill();
    if (i % 4 === 0) {
      ctx.fillStyle = 'rgba(187, 247, 130, 0.16)';
      ctx.fillRect(x, y, w * 0.3, h * 0.15);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStylizedTree(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85, flatShading: true });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65, flatShading: true });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.6, flatShading: true });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 2.8, 7), trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const puff1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 0), leafMat1);
  puff1.position.set(0, 3.4, 0);
  puff1.castShadow = true;
  group.add(puff1);

  const puff2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), leafMat2);
  puff2.position.set(0.7, 4.3, 0.35);
  puff2.castShadow = true;
  group.add(puff2);

  const puff3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), leafMat2);
  puff3.position.set(-0.65, 4.05, -0.3);
  puff3.castShadow = true;
  group.add(puff3);

  group.scale.setScalar(scale);
  return group;
}

function createFortniteWoodBuild(): THREE.Group {
  // Iconic Fortnite stylized wooden cover wall + angled ramp prop
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc28547, roughness: 0.78, flatShading: true });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x8d5b2b, roughness: 0.82, flatShading: true });

  const wall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 0.35), woodMat);
  wall.position.y = 1.1;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // Diagonal cross-brace planks
  const brace = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.28, 0.44), trimMat);
  brace.position.y = 1.1;
  brace.rotation.z = 0.46;
  group.add(brace);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(3.95, 0.25, 0.46), trimMat);
  topRail.position.y = 2.22;
  group.add(topRail);

  return group;
}

function createBoulder(radius: number): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.82,
    metalness: 0.05,
    flatShading: true,
  });
  const rock = new THREE.Mesh(geo, mat);
  rock.scale.set(1.1, 0.78, 1.0);
  rock.position.y = radius * 0.55;
  rock.castShadow = true;
  rock.receiveShadow = true;
  return rock;
}

export function buildArena(scene: THREE.Scene): ArenaScene {
  const obstacles: ArenaObstacle[] = [];

  // Bright Fortnite Sky Dome + subtle distance fog
  scene.add(createSkyDome());
  scene.fog = new THREE.FogExp2(0x9be2ff, 0.0042);

  // Vibrant Fortnite Daylight Lighting
  const hemiLight = new THREE.HemisphereLight(0xbbe9ff, 0x3b8c47, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff6dd, 2.15);
  sunLight.position.set(28, 46, 22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 120;
  const d = 34;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // Cool sky rim fill light from opposite side for pop
  const fillLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
  fillLight.position.set(-24, 18, -26);
  scene.add(fillLight);

  // Floating Battle Island (top lush grass cylinder + rocky sculpted underside so 360° below-view looks awesome!)
  const grassTex = createGrassTexture();
  const islandTop = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS + 4.5, ARENA_RADIUS + 3.2, 2.4, 48),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.78 })
  );
  islandTop.position.y = -1.2;
  islandTop.receiveShadow = true;
  scene.add(islandTop);

  // Rocky cliff underside of floating island
  const islandUnderside = new THREE.Mesh(
    new THREE.ConeGeometry(ARENA_RADIUS + 3.1, 14, 18),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true })
  );
  islandUnderside.rotation.x = Math.PI;
  islandUnderside.position.y = -9.4;
  scene.add(islandUnderside);

  // Painted Poké-Arena Battle Court Markings on the Grass
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.52 });
  const outerCourt = new THREE.Mesh(new THREE.RingGeometry(ARENA_RADIUS - 0.5, ARENA_RADIUS, 64), lineMat);
  outerCourt.rotation.x = -Math.PI / 2;
  outerCourt.position.y = 0.025;
  scene.add(outerCourt);

  const centerRing = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.05, 48), lineMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.025;
  scene.add(centerRing);

  const innerDot = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32 })
  );
  innerDot.rotation.x = -Math.PI / 2;
  innerDot.position.y = 0.022;
  scene.add(innerDot);

  // Centerline bars (left & right of center circle)
  for (const side of [-1, 1]) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_RADIUS - 6.0, 0.4), lineMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(side * ((ARENA_RADIUS + 6.0) / 2), 0.025, 0);
    scene.add(bar);
  }

  // Fortnite-Style Translucent Storm Shield Wall around Arena Perimeter
  const stormMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0x9333ea) },
      uColorB: { value: new THREE.Color(0x38bdf8) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        float wave = sin(vUv.x * 42.0 + uTime * 2.2) * 0.5 + 0.5;
        float scan = sin(vUv.y * 26.0 - uTime * 4.5) * 0.5 + 0.5;
        vec3 col = mix(uColorA, uColorB, wave * 0.55 + vUv.y * 0.35);
        float fadeTop = 1.0 - smoothstep(0.18, 1.0, vUv.y);
        float baseGlow = smoothstep(0.14, 0.0, vUv.y) * 0.55;
        float alpha = (0.09 + scan * 0.07) * fadeTop + baseGlow;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const stormWall = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS + 0.15, ARENA_RADIUS + 0.15, 16, 64, 1, true),
    stormMat
  );
  stormWall.position.y = 8;
  scene.add(stormWall);

  // Glowing ground ring at Storm Wall base
  const stormRing = new THREE.Mesh(
    new THREE.RingGeometry(ARENA_RADIUS - 0.15, ARENA_RADIUS + 0.45, 64),
    new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  stormRing.rotation.x = -Math.PI / 2;
  stormRing.position.y = 0.04;
  scene.add(stormRing);

  // Tactical Cover inside the Arena (4 Fortnite wooden builds + 4 boulders on flanks)
  const coverConfigs: { type: 'wood' | 'rock'; x: number; z: number; rot: number; radius: number; height: number }[] = [
    { type: 'wood', x: -13, z: -7, rot: 0.5, radius: 2.0, height: 2.3 },
    { type: 'wood', x: 13, z: 7, rot: 0.5 + Math.PI, radius: 2.0, height: 2.3 },
    { type: 'rock', x: 12, z: -11, rot: 0.8, radius: 1.7, height: 2.0 },
    { type: 'rock', x: -12, z: 11, rot: 2.1, radius: 1.7, height: 2.0 },
  ];

  for (const cfg of coverConfigs) {
    if (cfg.type === 'wood') {
      const build = createFortniteWoodBuild();
      build.position.set(cfg.x, 0, cfg.z);
      build.rotation.y = cfg.rot;
      scene.add(build);
    } else {
      const rock = createBoulder(cfg.radius);
      rock.position.set(cfg.x, cfg.radius * 0.55, cfg.z);
      rock.rotation.y = cfg.rot;
      scene.add(rock);
    }
    obstacles.push({ x: cfg.x, z: cfg.z, radius: cfg.radius, height: cfg.height });
  }

  // Stylized Trees & Boulders decorating the outer rim (outside the storm wall)
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.12;
    const dist = ARENA_RADIUS + 2.2 + (i % 2) * 1.1;
    const tree = createStylizedTree(0.85 + (i % 3) * 0.25);
    tree.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    tree.rotation.y = angle * 1.7;
    scene.add(tree);
  }

  // Stylized Drifting Clouds in the Sky
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Group();
    const parts = 3 + (i % 3);
    for (let p = 0; p < parts; p++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2 + (p % 2) * 1.6, 0), cloudMat);
      puff.position.set((p - 1) * 3.1, (p % 2) * 1.1, (p % 2 - 0.5) * 1.6);
      puff.scale.set(1.2, 0.72, 1.0);
      cloud.add(puff);
    }
    const angle = (i / 14) * Math.PI * 2;
    const rad = 52 + (i % 4) * 18;
    cloud.position.set(Math.cos(angle) * rad, 24 + (i % 3) * 8, Math.sin(angle) * rad);
    cloud.userData = { angle, rad, speed: 0.015 + (i % 3) * 0.008 };
    scene.add(cloud);
    clouds.push(cloud);
  }

  // Distant Floating Mini-Islands for Fortnite horizon richness
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + 0.4;
    const dist = 62 + (i % 2) * 18;
    const mini = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 5.5, 2, 10),
      new THREE.MeshStandardMaterial({ color: 0x3eb44c, roughness: 0.85, flatShading: true })
    );
    const bot = new THREE.Mesh(
      new THREE.ConeGeometry(5.5, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true })
    );
    bot.rotation.x = Math.PI;
    bot.position.y = -5;
    mini.add(top, bot);
    const miniTree = createStylizedTree(0.9);
    miniTree.position.set(1.2, 1, -0.5);
    mini.add(miniTree);
    mini.position.set(Math.cos(angle) * dist, -4 + (i % 3) * 6, Math.sin(angle) * dist);
    scene.add(mini);
  }

  // Floating sunlit dust/pollen motes
  const moteCount = 90;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * ARENA_RADIUS;
    motePos[i * 3] = Math.cos(a) * r;
    motePos[i * 3 + 1] = 0.8 + Math.random() * 11;
    motePos[i * 3 + 2] = Math.sin(a) * r;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfef9c3,
    size: 0.22,
    transparent: true,
    opacity: 0.65,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  return {
    obstacles,
    update(dt, time) {
      stormMat.uniforms.uTime.value = time;
      for (const c of clouds) {
        c.userData.angle += dt * c.userData.speed;
        c.position.x = Math.cos(c.userData.angle) * c.userData.rad;
        c.position.z = Math.sin(c.userData.angle) * c.userData.rad;
      }
      motes.rotation.y = time * 0.03;
    },
  };
}
