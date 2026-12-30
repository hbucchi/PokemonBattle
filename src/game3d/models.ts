import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { SpeciesId } from './data';

export type AnimState = 'idle' | 'run' | 'jump' | 'attack' | 'charge' | 'hurt' | 'faint';

export interface PokemonRig {
  species: SpeciesId;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  shadowDisc: THREE.Mesh;
  update: (dt: number, time: number, state: AnimState, speedRatio: number, hitFlash: number) => void;
}

// Shared 3-band sharp anime cel-shading gradient map
let toonGradientMap: THREE.DataTexture | null = null;
function getAnimeGradientMap(): THREE.DataTexture {
  if (toonGradientMap) return toonGradientMap;
  // Crisp anime 3-step lighting bands: shadow, mid, bright lit
  const data = new Uint8Array([
    115, 115, 115, 255,
    185, 185, 185, 255,
    255, 255, 255, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  toonGradientMap = tex;
  return tex;
}

// Shared GLTF + local Draco loader
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

interface LoadedGlbAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

const glbCache: Partial<Record<SpeciesId, Promise<LoadedGlbAsset>>> = {};

function loadPokemonGlb(species: SpeciesId): Promise<LoadedGlbAsset> {
  if (!glbCache[species]) {
    glbCache[species] = new Promise((resolve, reject) => {
      gltfLoader.load(
        `./models/${species}.glb`,
        (gltf) => {
          resolve({ scene: gltf.scene, animations: gltf.animations || [] });
        },
        undefined,
        (err) => reject(err)
      );
    });
  }
  return glbCache[species]!;
}

// Preload both models immediately on startup
loadPokemonGlb('bulbasaur').catch(() => {});
loadPokemonGlb('charmander').catch(() => {});

function addShadowDisc(root: THREE.Group, radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 24);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0a1929,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(geo, mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.03;
  root.add(disc);
  return disc;
}

/** Converts a loaded GLB's materials into vibrant anime cel-shaded MeshToonMaterial + dark ink outline */
function applyAnimeCelShading(
  model: THREE.Object3D,
  targetHeight: number,
  outlineThickness = 0.024
): { toonMaterials: THREE.MeshToonMaterial[] } {
  const grad = getAnimeGradientMap();
  const toonMaterials: THREE.MeshToonMaterial[] = [];

  // 1. Normalize scale & ground alignment so feet sit cleanly on y = 0
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.001 ? targetHeight / size.y : 1;
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);

  const boxAfter = new THREE.Box3().setFromObject(model);
  const centerAfter = new THREE.Vector3();
  boxAfter.getCenter(centerAfter);
  model.position.x -= centerAfter.x;
  model.position.z -= centerAfter.z;
  model.position.y -= boxAfter.min.y;

  // 2. Convert every mesh material to anime MeshToonMaterial & attach subtle BackSide ink outline
  const meshes: THREE.Mesh[] = [];
  model.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      meshes.push(child as THREE.Mesh);
    }
  });

  for (const mesh of meshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const convertOne = (orig: THREE.Material): THREE.MeshToonMaterial => {
      const std = orig as THREE.MeshStandardMaterial;
      const toon = new THREE.MeshToonMaterial({
        color: std.color ? std.color.clone().multiplyScalar(1.08) : new THREE.Color(0xffffff),
        map: std.map ?? null,
        gradientMap: grad,
        transparent: std.transparent,
        alphaTest: std.alphaTest || (std.transparent ? 0.2 : 0),
        side: std.side,
      });
      if (toon.map) {
        toon.map.colorSpace = THREE.SRGBColorSpace;
      }
      toonMaterials.push(toon);
      return toon;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(convertOne);
    } else if (mesh.material) {
      mesh.material = convertOne(mesh.material);
    }

    // Add anime ink outline (inverted hull extruded along vertex normals — works for static & skinned!)
    const isSkinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh;
    const outlineMat = new THREE.MeshBasicMaterial({
      color: 0x111827,
      side: THREE.BackSide,
    });
    const pushAmt = outlineThickness / Math.max(0.01, scale);
    outlineMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed += normalize(objectNormal) * ${pushAmt.toFixed(5)};`
      );
    };

    if (isSkinned) {
      const skinned = mesh as THREE.SkinnedMesh;
      const outlineMesh = new THREE.SkinnedMesh(skinned.geometry, outlineMat);
      outlineMesh.bind(skinned.skeleton, skinned.bindMatrix);
      outlineMesh.frustumCulled = false;
      if (skinned.parent) skinned.parent.add(outlineMesh);
    } else {
      const outlineMesh = new THREE.Mesh(mesh.geometry, outlineMat);
      outlineMesh.position.copy(mesh.position);
      outlineMesh.quaternion.copy(mesh.quaternion);
      outlineMesh.scale.copy(mesh.scale);
      if (mesh.parent) mesh.parent.add(outlineMesh);
    }
  }

  return { toonMaterials };
}

/** Fast anime-styled placeholder shown only during the ~50ms while the GLB decodes */
function createLoadingPlaceholder(species: SpeciesId): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshToonMaterial({
    color: species === 'bulbasaur' ? 0x4ade80 : 0xff741c,
    gradientMap: getAnimeGradientMap(),
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 14), mat);
  sphere.position.y = 0.9;
  g.add(sphere);
  return g;
}

export function createPokemonRig(species: SpeciesId): PokemonRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const placeholder = createLoadingPlaceholder(species);
  bodyGroup.add(placeholder);

  const shadowDisc = addShadowDisc(root, species === 'bulbasaur' ? 1.45 : 1.25);

  let toonMaterials: THREE.MeshToonMaterial[] = [];
  let mixer: THREE.AnimationMixer | null = null;
  const actions: Partial<Record<AnimState, THREE.AnimationAction>> = {};
  let currentAction: THREE.AnimationAction | null = null;
  let glbReady = false;
  let hasSkeletalAnims = false;

  // Dynamic glowing anime tail light for Charmander
  let tailFlameLight: THREE.PointLight | null = null;
  if (species === 'charmander') {
    tailFlameLight = new THREE.PointLight(0xff7a1a, 2.6, 8);
    tailFlameLight.position.set(0, 1.4, -1.1);
    bodyGroup.add(tailFlameLight);
  }

  const targetHeight = species === 'bulbasaur' ? 1.85 : 2.15;

  loadPokemonGlb(species)
    .then((asset) => {
      const cloned = cloneSkinned(asset.scene);
      const { toonMaterials: mats } = applyAnimeCelShading(cloned, targetHeight, 0.022);
      toonMaterials = mats;

      bodyGroup.remove(placeholder);
      bodyGroup.add(cloned);
      glbReady = true;

      if (asset.animations.length > 0) {
        hasSkeletalAnims = true;
        mixer = new THREE.AnimationMixer(cloned);

        const findClip = (keywords: string[]) =>
          asset.animations.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k)));

        const idleClip = findClip(['idle', 'aidle']) ?? asset.animations[0];
        const runClip = findClip(['run', 'walk']) ?? idleClip;
        const jumpClip = findClip(['jump_l', 'jump_s', 'jump']) ?? runClip;
        const attackClip = findClip(['fight_b', 'fight_d', 'fight']) ?? idleClip;
        const koClip = findClip(['ko', 'faint']) ?? idleClip;

        actions.idle = mixer.clipAction(idleClip);
        actions.run = mixer.clipAction(runClip);
        actions.jump = mixer.clipAction(jumpClip);
        actions.attack = mixer.clipAction(attackClip);
        actions.charge = mixer.clipAction(attackClip);
        actions.hurt = mixer.clipAction(idleClip);
        actions.faint = mixer.clipAction(koClip);
        if (actions.faint) {
          actions.faint.setLoop(THREE.LoopOnce, 1);
          actions.faint.clampWhenFinished = true;
        }

        currentAction = actions.idle ?? null;
        currentAction?.play();
      }
    })
    .catch((err) => {
      console.warn(`Failed to load ${species}.glb:`, err);
    });

  return {
    species,
    root,
    bodyGroup,
    shadowDisc,
    update(dt, time, state, speedRatio, hitFlash) {
      // Hit flash emissive pulse on all cel-shaded materials
      const flashVal = Math.max(0, hitFlash);
      for (const m of toonMaterials) {
        if (state === 'charge') {
          m.emissive.setHex(species === 'bulbasaur' ? 0x84cc16 : 0xf97316);
          m.emissiveIntensity = 0.45 + Math.sin(time * 22) * 0.25;
        } else {
          m.emissive.setHex(flashVal > 0 ? 0xff3b3b : 0x000000);
          m.emissiveIntensity = flashVal * 0.9;
        }
      }

      if (tailFlameLight) {
        const boost = state === 'attack' || state === 'charge' ? 1.55 : 1.0;
        tailFlameLight.intensity = (2.2 + Math.sin(time * 26) * 0.6) * boost;
      }

      if (!glbReady) return;

      // Drive skeletal AnimationMixer if the model has animations (Bulbasaur)
      if (mixer && hasSkeletalAnims) {
        const nextAction = actions[state] ?? actions.idle ?? null;
        if (nextAction && nextAction !== currentAction) {
          currentAction?.fadeOut(0.14);
          nextAction.reset().fadeIn(0.14).play();
          currentAction = nextAction;
        }
        if (currentAction === actions.run) {
          currentAction.timeScale = Math.max(0.85, speedRatio * 1.25);
        } else if (currentAction) {
          currentAction.timeScale = 1.0;
        }
        mixer.update(dt);

        // Subtle anime squash & lunge juice on top of skeletal anim
        if (state === 'attack') {
          bodyGroup.position.z = Math.sin(time * 28) * 0.16;
        } else {
          bodyGroup.position.z = THREE.MathUtils.lerp(bodyGroup.position.z, 0, dt * 12);
        }
        return;
      }

      // Lively procedural anime squash-and-stretch + hop/lean for models without embedded clips (Charmander)
      if (state === 'faint') {
        bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, -Math.PI * 0.48, dt * 6);
        bodyGroup.position.y = THREE.MathUtils.lerp(bodyGroup.position.y, 0.35, dt * 6);
        bodyGroup.scale.set(1, 1, 1);
        return;
      }

      if (state === 'run') {
        const cycle = time * 13.5 * Math.max(0.7, speedRatio);
        bodyGroup.position.y = Math.abs(Math.sin(cycle)) * 0.24;
        bodyGroup.rotation.x = 0.22;
        bodyGroup.rotation.z = Math.sin(cycle) * 0.12;
        const stretch = 1 + Math.sin(cycle * 2) * 0.05;
        bodyGroup.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
      } else if (state === 'jump') {
        bodyGroup.rotation.x = -0.1;
        bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, 0, dt * 10);
        bodyGroup.scale.lerp(new THREE.Vector3(0.92, 1.12, 0.92), Math.min(1, dt * 10));
      } else if (state === 'attack') {
        bodyGroup.rotation.x = 0.32;
        bodyGroup.position.z = Math.sin(time * 30) * 0.22;
        bodyGroup.scale.lerp(new THREE.Vector3(1.08, 0.94, 1.1), Math.min(1, dt * 14));
      } else {
        const breath = Math.sin(time * 3.8);
        bodyGroup.position.y = breath * 0.04;
        bodyGroup.position.z = THREE.MathUtils.lerp(bodyGroup.position.z, 0, dt * 10);
        bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, 0, dt * 10);
        bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, 0, dt * 10);
        bodyGroup.scale.set(1 - breath * 0.02, 1 + breath * 0.035, 1 - breath * 0.02);
      }
    },
  };
}
