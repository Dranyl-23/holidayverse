import * as THREE from 'three';
import type { QualityPreset } from '@/contracts';
import { getQualityConfig } from '@/world/core/qualityPresets';
import { ResourceTracker } from '@/world/core/ResourceTracker';

interface SnowFlakeState {
  x: number;
  y: number;
  z: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
  scale: number;
}

const MAX_SNOW_INSTANCES = 1500;
const SNOW_VOLUME_HALF_X = 52;
const SNOW_VOLUME_HEIGHT = 34;

/**
 * Owns atmospheric lighting, deep pine-emerald twilight sky dome,
 * twinkling starfield, exponential fog, and preset-bounded instanced snowfall.
 */
export class EnvironmentManager {
  private readonly scene: THREE.Scene;
  private readonly tracker = new ResourceTracker();
  private readonly root = new THREE.Group();

  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly plazaWarmLight: THREE.PointLight;
  private readonly fog: THREE.FogExp2;

  private readonly snowMesh: THREE.InstancedMesh;
  private readonly snowStates: SnowFlakeState[] = [];
  private readonly dummyMatrix = new THREE.Object3D();
  private activeSnowCount: number;
  private reducedMotion: boolean;

  constructor(scene: THREE.Scene, initialQuality: QualityPreset, initialReducedMotion: boolean) {
    this.scene = scene;
    this.reducedMotion = initialReducedMotion;
    this.root.name = 'EnvironmentRoot';

    const cfg = getQualityConfig(initialQuality);
    this.activeSnowCount = Math.min(cfg.snowCount, MAX_SNOW_INSTANCES);

    // Deep pine-emerald winter horizon fog matching UI_UX_GUIDELINES.md
    this.fog = new THREE.FogExp2(0x092f1e, cfg.fogDensity);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x032817);

    // Gradient pine-emerald twilight sky dome
    this.root.add(this.createSkyDome());
    this.root.add(this.createStarfield());

    // Soft pine twilight sky bounce + warm cream snow ground bounce
    this.hemiLight = new THREE.HemisphereLight(0xbbe0cc, 0xefe5d5, 0.85);
    this.hemiLight.position.set(0, 40, 0);
    this.root.add(this.hemiLight);

    // Primary winter moonlight directional light (single shadow caster)
    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 1.45);
    this.keyLight.position.set(28, 36, 22);
    this.keyLight.castShadow = cfg.shadowsEnabled;
    this.keyLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 115;
    const shadowBound = 46;
    this.keyLight.shadow.camera.left = -shadowBound;
    this.keyLight.shadow.camera.right = shadowBound;
    this.keyLight.shadow.camera.top = shadowBound;
    this.keyLight.shadow.camera.bottom = -shadowBound;
    this.keyLight.shadow.bias = -0.0005;
    this.root.add(this.keyLight);

    // Warm plaza centerpiece tree candlelight fill
    this.plazaWarmLight = new THREE.PointLight(0xffb56b, 28, 34, 1.4);
    this.plazaWarmLight.position.set(0, 6.5, 0);
    this.root.add(this.plazaWarmLight);

    // Bounded instanced snowfall
    this.snowMesh = this.createSnowSystem();
    this.snowMesh.count = this.activeSnowCount;
    this.root.add(this.snowMesh);

    this.scene.add(this.root);
  }

  applyQualityPreset(preset: QualityPreset): void {
    const cfg = getQualityConfig(preset);
    this.fog.density = cfg.fogDensity;

    this.keyLight.castShadow = cfg.shadowsEnabled;
    if (this.keyLight.shadow.mapSize.x !== cfg.shadowMapSize) {
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
      this.keyLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
    }

    this.activeSnowCount = Math.min(cfg.snowCount, MAX_SNOW_INSTANCES);
    this.snowMesh.count = this.activeSnowCount;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  update(dt: number, elapsed: number): void {
    const speedFactor = this.reducedMotion ? 0.18 : 1.0;

    // Subtle warm candlelight breath on central plaza glow
    if (!this.reducedMotion) {
      this.plazaWarmLight.intensity = 28 + Math.sin(elapsed * 2.1) * 2.2;
    } else {
      this.plazaWarmLight.intensity = 28;
    }

    for (let i = 0; i < this.activeSnowCount; i++) {
      const flake = this.snowStates[i];
      if (!flake) continue;

      flake.y -= flake.speedY * speedFactor * dt;
      if (flake.y < 0.2) {
        flake.y = SNOW_VOLUME_HEIGHT;
      }

      const driftX = Math.sin(elapsed * 0.7 + flake.driftPhase) * flake.driftAmp;
      const driftZ = Math.cos(elapsed * 0.55 + flake.driftPhase) * flake.driftAmp * 0.8;

      this.dummyMatrix.position.set(flake.x + driftX, flake.y, flake.z + driftZ);
      this.dummyMatrix.scale.setScalar(flake.scale);
      this.dummyMatrix.updateMatrix();
      this.snowMesh.setMatrixAt(i, this.dummyMatrix.matrix);
    }

    this.snowMesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.keyLight.shadow.map?.dispose();
    this.scene.remove(this.root);
    this.scene.fog = null;
    this.tracker.disposeAll();
  }

  private createSkyDome(): THREE.Mesh {
    const skyGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(185, 24, 16));
    const skyMat = this.tracker.trackMaterial(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTopColor: { value: new THREE.Color(0x021b10) },
          uMidColor: { value: new THREE.Color(0x063621) },
          uHorizonColor: { value: new THREE.Color(0x164f37) },
        },
        vertexShader: `
          varying vec3 vWorldPosition;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPosition = worldPos.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          varying vec3 vWorldPosition;
          void main() {
            float h = normalize(vWorldPosition).y;
            float lowMix = smoothstep(-0.08, 0.28, h);
            float highMix = smoothstep(0.22, 0.85, h);
            vec3 col = mix(uHorizonColor, uMidColor, lowMix);
            col = mix(col, uTopColor, highMix);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );

    const mesh = new THREE.Mesh(skyGeo, skyMat);
    mesh.name = 'TwilightSkyDome';
    return mesh;
  }

  private createStarfield(): THREE.Points {
    const starCount = 260;
    const positions = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 137.508) % 360) * (Math.PI / 180);
      const phi = Math.acos(0.18 + ((i * 29) % 100) / 128);
      const radius = 158;
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }

    const geo = this.tracker.trackGeometry(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = this.tracker.trackMaterial(
      new THREE.PointsMaterial({
        color: 0xf8f5f1,
        size: 1.15,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.78,
        fog: false,
      }),
    );

    const points = new THREE.Points(geo, mat);
    points.name = 'WinterStarfield';
    return points;
  }

  private createSnowSystem(): THREE.InstancedMesh {
    const geo = this.tracker.trackGeometry(new THREE.OctahedronGeometry(0.09, 0));
    const mat = this.tracker.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xf8f5f1,
        transparent: true,
        opacity: 0.85,
      }),
    );

    const mesh = new THREE.InstancedMesh(geo, mat, MAX_SNOW_INSTANCES);
    mesh.name = 'InstancedSnowfall';
    mesh.frustumCulled = false;

    // Deterministic pseudo-random distribution so initial state is balanced
    for (let i = 0; i < MAX_SNOW_INSTANCES; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const r2 = s2 - Math.floor(s2);
      const r3 = s3 - Math.floor(s3);

      const flake: SnowFlakeState = {
        x: (r1 * 2 - 1) * SNOW_VOLUME_HALF_X,
        y: r2 * SNOW_VOLUME_HEIGHT,
        z: (r3 * 2 - 1) * SNOW_VOLUME_HALF_X,
        speedY: 1.1 + (i % 7) * 0.22,
        driftPhase: r1 * Math.PI * 2,
        driftAmp: 0.45 + r2 * 0.8,
        scale: 0.6 + (i % 5) * 0.2,
      };
      this.snowStates.push(flake);

      this.dummyMatrix.position.set(flake.x, flake.y, flake.z);
      this.dummyMatrix.scale.setScalar(flake.scale);
      this.dummyMatrix.updateMatrix();
      mesh.setMatrixAt(i, this.dummyMatrix.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }
}
