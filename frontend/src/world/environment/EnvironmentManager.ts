import * as THREE from 'three';
import type { QualityPreset } from '@/contracts';
import { getQualityConfig } from '@/world/core/qualityPresets';
import { ResourceTracker } from '@/world/core/ResourceTracker';
import {
  createMoonGlowTexture,
  createSnowflakeSpriteTexture,
} from '@/world/environment/proceduralTextures';

interface SnowFlakeState {
  x: number;
  y: number;
  z: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
}

const MAX_SNOW_PARTICLES = 1500;
const SNOW_VOLUME_HALF_X = 54;
const SNOW_VOLUME_HEIGHT = 34;

/**
 * Owns atmospheric lighting, twilight IBL environment map, alpine night sky dome,
 * glowing moon & subtle aurora borealis, twinkling starfield, exponential fog,
 * and preset-bounded soft bokeh snowfall.
 */
export class EnvironmentManager {
  private readonly scene: THREE.Scene;
  private readonly tracker = new ResourceTracker();
  private readonly root = new THREE.Group();

  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly plazaWarmLight: THREE.PointLight;
  private readonly northWarmLight: THREE.PointLight;
  private readonly fog: THREE.FogExp2;

  private readonly auroraUniforms: { uTime: { value: number } };
  private readonly snowPoints: THREE.Points;
  private readonly snowPositions: Float32Array;
  private readonly snowStates: SnowFlakeState[] = [];
  private activeSnowCount: number;
  private reducedMotion: boolean;

  constructor(scene: THREE.Scene, initialQuality: QualityPreset, initialReducedMotion: boolean) {
    this.scene = scene;
    this.reducedMotion = initialReducedMotion;
    this.root.name = 'EnvironmentRoot';

    const cfg = getQualityConfig(initialQuality);
    this.activeSnowCount = Math.min(cfg.snowCount, MAX_SNOW_PARTICLES);

    // Rich velvety winter alpine night fog
    this.fog = new THREE.FogExp2(0x07241b, cfg.fogDensity * 0.92);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x041812);

    // Sky dome, twinkling stars, glowing moon, and soft emerald-gold aurora curtain
    this.auroraUniforms = { uTime: { value: 0 } };
    this.root.add(this.createSkyDome());
    this.root.add(this.createStarfield());
    this.root.add(this.createMoonAndCorona());
    this.root.add(this.createAuroraRibbon());

    // Cool alpine twilight hemisphere bounce so warm lanterns & windows glow cinematically
    this.hemiLight = new THREE.HemisphereLight(0x88bfb2, 0x3b352f, 0.72);
    this.hemiLight.position.set(0, 42, 0);
    this.root.add(this.hemiLight);

    // Crisp cool-champagne moonlight directional light (single shadow caster)
    this.keyLight = new THREE.DirectionalLight(0xe5efff, 1.32);
    this.keyLight.position.set(-28, 38, -26);
    this.keyLight.castShadow = cfg.shadowsEnabled;
    this.keyLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
    this.keyLight.shadow.camera.near = 6;
    this.keyLight.shadow.camera.far = 125;
    const shadowBound = 46;
    this.keyLight.shadow.camera.left = -shadowBound;
    this.keyLight.shadow.camera.right = shadowBound;
    this.keyLight.shadow.camera.top = shadowBound;
    this.keyLight.shadow.camera.bottom = -shadowBound;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.035;
    this.root.add(this.keyLight);

    // Warm golden central Christmas Tree candlelight spill across the cobblestone plaza
    this.plazaWarmLight = new THREE.PointLight(0xffb65e, 46, 36, 1.45);
    this.plazaWarmLight.position.set(0, 6.2, 0.6);
    this.root.add(this.plazaWarmLight);

    // Secondary warm invitation light bathing The Letter House avenue
    this.northWarmLight = new THREE.PointLight(0xffbe73, 22, 26, 1.5);
    this.northWarmLight.position.set(0, 4.4, -18.5);
    this.root.add(this.northWarmLight);

    // Soft glowing bokeh snowfall (1 draw call, preset-bounded)
    this.snowPositions = new Float32Array(MAX_SNOW_PARTICLES * 3);
    this.snowPoints = this.createBokehSnowSystem();
    this.snowPoints.geometry.setDrawRange(0, this.activeSnowCount);
    this.root.add(this.snowPoints);

    this.scene.add(this.root);
  }

  /**
   * Generates a lightweight, warm-candlelight + pine-twilight PMREM environment map
   * so brass trims, metallic ornaments, frosted glass, and snow glints reflect real highlights.
   */
  attachRenderer(renderer: THREE.WebGLRenderer): void {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x0b2c22);

      // Cool moonlight zenith softbox
      const moonPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 18),
        new THREE.MeshBasicMaterial({ color: 0xd8ecff, side: THREE.DoubleSide }),
      );
      moonPanel.position.set(-10, 14, -12);
      moonPanel.lookAt(0, 0, 0);
      envScene.add(moonPanel);

      // Warm amber village lantern bounce softboxes around horizon
      const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffc470, side: THREE.DoubleSide });
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.4;
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), lanternMat);
        panel.position.set(Math.cos(ang) * 14, 2.5, Math.sin(ang) * 14);
        panel.lookAt(0, 2, 0);
        envScene.add(panel);
      }

      // Soft emerald aurora highlight overhead
      const auroraPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 6),
        new THREE.MeshBasicMaterial({ color: 0x2fd690, side: THREE.DoubleSide }),
      );
      auroraPanel.position.set(6, 15, -10);
      auroraPanel.lookAt(0, 0, 0);
      envScene.add(auroraPanel);

      const envTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = envTarget.texture;

      // Dispose temporary bake scene immediately
      envScene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      pmrem.dispose();

      this.tracker.trackCleanup(() => {
        envTarget.dispose();
        this.scene.environment = null;
      });
    } catch {
      // Headless / minimal WebGL contexts gracefully skip PMREM
    }
  }

  applyQualityPreset(preset: QualityPreset): void {
    const cfg = getQualityConfig(preset);
    this.fog.density = cfg.fogDensity * 0.92;

    this.keyLight.castShadow = cfg.shadowsEnabled;
    if (this.keyLight.shadow.mapSize.x !== cfg.shadowMapSize) {
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
      this.keyLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
    }

    this.activeSnowCount = Math.min(cfg.snowCount, MAX_SNOW_PARTICLES);
    this.snowPoints.geometry.setDrawRange(0, this.activeSnowCount);
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  update(dt: number, elapsed: number): void {
    const speedFactor = this.reducedMotion ? 0.16 : 1.0;

    if (!this.reducedMotion) {
      this.auroraUniforms.uTime.value = elapsed;
      this.plazaWarmLight.intensity = 46 + Math.sin(elapsed * 2.1) * 3.2;
      this.northWarmLight.intensity = 22 + Math.cos(elapsed * 1.7) * 1.6;
    } else {
      this.plazaWarmLight.intensity = 46;
      this.northWarmLight.intensity = 22;
    }

    const posAttr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.activeSnowCount; i++) {
      const flake = this.snowStates[i];
      if (!flake) continue;

      flake.y -= flake.speedY * speedFactor * dt;
      if (flake.y < 0.15) {
        flake.y = SNOW_VOLUME_HEIGHT;
      }

      const driftX = Math.sin(elapsed * 0.65 + flake.driftPhase) * flake.driftAmp;
      const driftZ = Math.cos(elapsed * 0.5 + flake.driftPhase) * flake.driftAmp * 0.85;

      const idx = i * 3;
      this.snowPositions[idx] = flake.x + driftX;
      this.snowPositions[idx + 1] = flake.y;
      this.snowPositions[idx + 2] = flake.z + driftZ;
    }
    posAttr.needsUpdate = true;
  }

  dispose(): void {
    this.keyLight.shadow.map?.dispose();
    this.scene.remove(this.root);
    this.scene.fog = null;
    this.tracker.disposeAll();
  }

  private createSkyDome(): THREE.Mesh {
    const skyGeo = this.tracker.trackGeometry(new THREE.SphereGeometry(185, 32, 20));
    const skyMat = this.tracker.trackMaterial(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTopColor: { value: new THREE.Color(0x010e0c) },
          uMidColor: { value: new THREE.Color(0x06251d) },
          uHorizonColor: { value: new THREE.Color(0x144134) },
          uWarmGlow: { value: new THREE.Color(0x284737) },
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
          uniform vec3 uWarmGlow;
          varying vec3 vWorldPosition;
          void main() {
            vec3 dir = normalize(vWorldPosition);
            float h = dir.y;
            float lowMix = smoothstep(-0.06, 0.24, h);
            float highMix = smoothstep(0.18, 0.82, h);
            vec3 col = mix(uHorizonColor, uMidColor, lowMix);
            col = mix(col, uTopColor, highMix);
            float horizonMist = exp(-abs(h) * 14.0) * 0.35;
            col = mix(col, uWarmGlow, horizonMist);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );

    const mesh = new THREE.Mesh(skyGeo, skyMat);
    mesh.name = 'TwilightSkyDome';
    return mesh;
  }

  private createMoonAndCorona(): THREE.Group {
    const moonGroup = new THREE.Group();
    moonGroup.name = 'WinterMoon';
    moonGroup.position.set(-54, 48, -98);

    const moonSphere = new THREE.Mesh(
      this.tracker.trackGeometry(new THREE.SphereGeometry(4.2, 24, 24)),
      this.tracker.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: 0xfff8e6,
          fog: false,
        }),
      ),
    );
    moonGroup.add(moonSphere);

    const coronaTex = createMoonGlowTexture(this.tracker);
    if (coronaTex) {
      const spriteMat = this.tracker.trackMaterial(
        new THREE.SpriteMaterial({
          map: coronaTex,
          color: 0xfff3d4,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      const corona = new THREE.Sprite(spriteMat);
      corona.scale.set(34, 34, 1);
      moonGroup.add(corona);
    }

    return moonGroup;
  }

  private createAuroraRibbon(): THREE.Mesh {
    const geo = this.tracker.trackGeometry(
      new THREE.CylinderGeometry(122, 132, 34, 64, 1, true, Math.PI * 0.72, Math.PI * 0.62),
    );
    const mat = this.tracker.trackMaterial(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: {
          uTime: this.auroraUniforms.uTime,
        },
        vertexShader: `
          varying vec2 vUv;
          uniform float uTime;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float wave = sin(uv.x * 11.0 + uTime * 0.35) * 3.8 + cos(uv.x * 19.0 - uTime * 0.22) * 1.9;
            pos.x += wave;
            pos.z += wave * 0.5;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vUv;
          uniform float uTime;
          void main() {
            float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
            float edgeY = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
            float curtain = 0.55 + 0.45 * sin(vUv.x * 26.0 + uTime * 0.45) * cos(vUv.x * 13.0 - uTime * 0.28);
            float streaks = pow(max(0.0, curtain), 1.6);
            vec3 emerald = vec3(0.11, 0.85, 0.56);
            vec3 champagne = vec3(0.92, 0.78, 0.48);
            vec3 col = mix(emerald, champagne, smoothstep(0.45, 0.92, vUv.y) * 0.38);
            float alpha = edgeX * edgeY * streaks * 0.24;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    );

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 46;
    mesh.name = 'NorthernAuroraCurtain';
    return mesh;
  }

  private createStarfield(): THREE.Points {
    const starCount = 340;
    const positions = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 137.508) % 360) * (Math.PI / 180);
      const phi = Math.acos(0.14 + ((i * 29) % 100) / 122);
      const radius = 158;
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }

    const geo = this.tracker.trackGeometry(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const spriteTex = createSnowflakeSpriteTexture(this.tracker);
    const mat = this.tracker.trackMaterial(
      new THREE.PointsMaterial({
        color: 0xfff8eb,
        map: spriteTex,
        size: 1.55,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );

    const points = new THREE.Points(geo, mat);
    points.name = 'WinterStarfield';
    return points;
  }

  private createBokehSnowSystem(): THREE.Points {
    for (let i = 0; i < MAX_SNOW_PARTICLES; i++) {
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
        speedY: 0.95 + (i % 7) * 0.2,
        driftPhase: r1 * Math.PI * 2,
        driftAmp: 0.55 + r2 * 0.85,
      };
      this.snowStates.push(flake);

      const idx = i * 3;
      this.snowPositions[idx] = flake.x;
      this.snowPositions[idx + 1] = flake.y;
      this.snowPositions[idx + 2] = flake.z;
    }

    const geo = this.tracker.trackGeometry(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));

    const flakeTex = createSnowflakeSpriteTexture(this.tracker);
    const mat = this.tracker.trackMaterial(
      new THREE.PointsMaterial({
        color: 0xf7fbff,
        map: flakeTex,
        size: 0.34,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    const points = new THREE.Points(geo, mat);
    points.name = 'BokehSnowfall';
    points.frustumCulled = false;
    return points;
  }
}
