import * as THREE from 'three';

interface TimedEffect {
  obj: THREE.Object3D;
  life: number;
  maxLife: number;
  onUpdate?: (dt: number, progress: number) => void;
}

export class VfxManager {
  private effects: TimedEffect[] = [];

  constructor(private scene: THREE.Scene) {}

  public clear(): void {
    for (const e of this.effects) {
      this.scene.remove(e.obj);
    }
    this.effects = [];
  }

  public spawnBurst(pos: THREE.Vector3, colorHex: number, count = 12, speed = 8): void {
    const group = new THREE.Group();
    group.position.copy(pos);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const particles: { mesh: THREE.Mesh; vel: THREE.Vector3 }[] = [];

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.18 + Math.random() * 0.16, 0), mat);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize();
      const vel = dir.multiplyScalar(speed * (0.5 + Math.random() * 0.8));
      group.add(m);
      particles.push({ mesh: m, vel });
    }

    this.scene.add(group);
    this.effects.push({
      obj: group,
      life: 0.42,
      maxLife: 0.42,
      onUpdate: (dt, p) => {
        for (const pt of particles) {
          pt.mesh.position.addScaledVector(pt.vel, dt);
          pt.vel.y -= 18 * dt;
          pt.mesh.rotation.x += dt * 8;
          pt.mesh.rotation.y += dt * 9;
          pt.mesh.scale.setScalar(Math.max(0.01, 1 - p));
        }
      },
    });
  }

  public spawnShockwave(pos: THREE.Vector3, colorHex: number, maxRadius = 4.5, duration = 0.35): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.72, 28), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, Math.max(0.08, pos.y + 0.08), pos.z);
    this.scene.add(ring);

    this.effects.push({
      obj: ring,
      life: duration,
      maxLife: duration,
      onUpdate: (_dt, p) => {
        const s = 1 + p * maxRadius;
        ring.scale.set(s, s, 1);
        mat.opacity = (1 - p) * 0.85;
      },
    });
  }

  public spawnSlashArc(origin: THREE.Vector3, forward: THREE.Vector3, colorHex: number, radius = 2.6): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arc = new THREE.Mesh(new THREE.RingGeometry(radius * 0.45, radius, 20, 1, -Math.PI * 0.45, Math.PI * 0.9), mat);
    const group = new THREE.Group();
    group.position.copy(origin).add(new THREE.Vector3(0, 1.25, 0));
    group.rotation.y = Math.atan2(forward.x, forward.z);
    arc.rotation.x = -Math.PI / 2;
    arc.rotation.z = Math.PI / 2;
    arc.position.z = 1.2;
    group.add(arc);
    this.scene.add(group);

    this.effects.push({
      obj: group,
      life: 0.24,
      maxLife: 0.24,
      onUpdate: (_dt, p) => {
        arc.scale.setScalar(0.75 + p * 0.55);
        arc.rotation.z = Math.PI / 2 + (p - 0.5) * 1.1;
        mat.opacity = (1 - p) * 0.92;
      },
    });
  }

  public spawnVineWhip(origin: THREE.Vector3, forward: THREE.Vector3, range = 7.2): void {
    const group = new THREE.Group();
    group.position.copy(origin).add(new THREE.Vector3(0, 1.35, 0));
    group.rotation.y = Math.atan2(forward.x, forward.z);

    const vineMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x22c55e, emissiveIntensity: 0.35, roughness: 0.4 });
    const vines: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, range, 8), vineMat);
      vine.rotation.x = Math.PI / 2;
      vine.position.set(side * 0.45, 0, range * 0.5);
      vine.rotation.z = side * 0.12;
      group.add(vine);
      vines.push(vine);
    }
    this.scene.add(group);

    this.effects.push({
      obj: group,
      life: 0.28,
      maxLife: 0.28,
      onUpdate: (_dt, p) => {
        const stretch = Math.sin(p * Math.PI);
        vines.forEach((v, idx) => {
          const side = idx === 0 ? -1 : 1;
          v.scale.set(1, Math.max(0.05, stretch), 1);
          v.position.z = range * 0.5 * stretch;
          v.position.x = side * (0.45 + Math.sin(p * Math.PI * 2) * 0.35);
        });
      },
    });
  }

  public spawnSolarBeam(origin: THREE.Vector3, forward: THREE.Vector3, range = 34, duration = 0.72): void {
    const group = new THREE.Group();
    group.position.copy(origin).add(new THREE.Vector3(0, 1.6, 0));
    group.rotation.y = Math.atan2(forward.x, forward.z);

    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.95,
    });

    const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, range, 16, 1, true), outerMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.z = range * 0.5;
    group.add(outer);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.55, range, 12), coreMat);
    core.rotation.x = Math.PI / 2;
    core.position.z = range * 0.5;
    group.add(core);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), coreMat);
    group.add(orb);

    const light = new THREE.PointLight(0xd9f99d, 4.5, 18);
    light.position.z = 3;
    group.add(light);

    this.scene.add(group);
    this.effects.push({
      obj: group,
      life: duration,
      maxLife: duration,
      onUpdate: (_dt, p) => {
        const pulse = (1 - p * 0.75) * (0.9 + Math.sin(p * 35) * 0.14);
        outer.scale.set(pulse, 1, pulse);
        core.scale.set(pulse, 1, pulse);
        orb.scale.setScalar(pulse * 1.1);
        outerMat.opacity = (1 - p) * 0.58;
        coreMat.opacity = (1 - p) * 0.95;
        light.intensity = (1 - p) * 4.5;
      },
    });
  }

  public spawnFireSpin(origin: THREE.Vector3, radius = 6.8, duration = 0.68): void {
    const group = new THREE.Group();
    group.position.copy(origin);

    const matOuter = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });
    const matInner = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 });
    const pillars: THREE.Mesh[] = [];

    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.2, 8), i % 2 === 0 ? matOuter : matInner);
      cone.position.set(Math.cos(angle) * radius * 0.75, 1.5, Math.sin(angle) * radius * 0.75);
      group.add(cone);
      pillars.push(cone);
    }

    const light = new THREE.PointLight(0xff5a1f, 4, 16);
    light.position.y = 2;
    group.add(light);

    this.scene.add(group);
    this.effects.push({
      obj: group,
      life: duration,
      maxLife: duration,
      onUpdate: (dt, p) => {
        group.rotation.y += dt * 11;
        const scale = Math.sin(p * Math.PI) * 1.15;
        group.scale.set(0.55 + p * 0.6, Math.max(0.1, scale), 0.55 + p * 0.6);
        matOuter.opacity = (1 - p) * 0.85;
        matInner.opacity = (1 - p) * 0.92;
        light.intensity = (1 - p) * 4;
      },
    });
  }

  public spawnFlamethrowerStream(origin: THREE.Vector3, forward: THREE.Vector3, range = 18, duration = 0.65): void {
    const group = new THREE.Group();
    group.position.copy(origin).add(new THREE.Vector3(0, 1.55, 0));
    group.rotation.y = Math.atan2(forward.x, forward.z);

    const puffs: { mesh: THREE.Mesh; speed: number; offset: THREE.Vector3; mat: THREE.MeshBasicMaterial }[] = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfef08a : i % 2 === 0 ? 0xf97316 : 0xef4444,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (i % 3) * 0.14, 0), mat);
      const spread = new THREE.Vector3((Math.random() - 0.5) * 0.22, (Math.random() - 0.5) * 0.18, 1);
      mesh.position.z = (i / 16) * 2.5;
      group.add(mesh);
      puffs.push({ mesh, speed: range * (0.9 + Math.random() * 0.5), offset: spread, mat });
    }

    const light = new THREE.PointLight(0xff7a1a, 3.8, 15);
    light.position.z = 4;
    group.add(light);

    this.scene.add(group);
    this.effects.push({
      obj: group,
      life: duration,
      maxLife: duration,
      onUpdate: (dt, p) => {
        for (const pf of puffs) {
          pf.mesh.position.addScaledVector(pf.offset, pf.speed * dt);
          pf.mesh.rotation.x += dt * 7;
          pf.mesh.rotation.y += dt * 6;
          const grow = 0.7 + p * 2.2;
          pf.mesh.scale.setScalar(grow);
          pf.mat.opacity = Math.max(0, (1 - p) * 0.9);
        }
        light.intensity = (1 - p) * 3.8;
      },
    });
  }

  public update(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      const progress = Math.min(1, 1 - e.life / e.maxLife);
      if (e.onUpdate) e.onUpdate(dt, progress);
      if (e.life <= 0) {
        this.scene.remove(e.obj);
        this.effects.splice(i, 1);
      }
    }
  }
}
