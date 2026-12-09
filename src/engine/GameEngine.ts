import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../audio/SoundEngine';
import { HERO_CLASSES, NPCS, ZONE_MAP } from '../data/worldData';
import {
  FloatingDamage,
  GameSettings,
  HeroClassId,
  MiniMapEntity,
  PlayerRuntimeStats,
  ZoneId,
} from '../types/game';
import { createWorldMaterials, WorldMaterials } from './materials';
import {
  CharacterRig,
  createCastleStructure,
  createCharacterModel,
  createCloudCluster,
  createCollectibleModel,
  createContactShadowTexture,
  createEnemyModel,
  createHouseModel,
  createNpcModel,
  createTreasureChestModel,
  EnemyKind,
} from './models';
import {
  BRIDGES,
  CircleCollider,
  getGroundHeight,
  getRawTerrainHeight,
  getRiverCenterX,
  getZoneAt,
  resolveObstacleCollisions,
  WATER_LEVEL,
} from './terrain';

// Reusable scratch math objects (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _dummy = new THREE.Object3D();

export interface WorldItemInstance {
  id: string;
  itemId: string;
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
  baseY: number;
}

export interface ChestInstance {
  id: string;
  x: number;
  z: number;
  requiresKey: boolean;
  rewardCoins: number;
  rewardItems: { id: string; quantity: number }[];
  opened: boolean;
  mesh: THREE.Group;
  openProgress: number;
}

export interface EnemyInstance {
  id: string;
  kind: EnemyKind;
  name: string;
  zoneId: ZoneId;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  y: number;
  vy: number;
  yaw: number;
  hp: number;
  maxHp: number;
  attack: number;
  speed: number;
  aggroRadius: number;
  attackRange: number;
  expReward: number;
  coinReward: number;
  mesh: THREE.Group;
  alive: boolean;
  respawnTimer: number;
  attackCooldown: number;
  hitFlash: number;
  patrolAngle: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (stats: PlayerRuntimeStats, entities: MiniMapEntity[]) => void;
  onZoneChanged: (zoneId: ZoneId) => void;
  onInteractNpc: (npcId: string) => void;
  onOpenChest: (chest: ChestInstance) => void;
  onCollectItem: (worldItemId: string, itemId: string) => void;
  onEnemyKilled: (enemy: EnemyInstance) => void;
  onPlayerDamaged: (amount: number) => void;
  onPlayerDied: () => void;
  onFloatingDamage: (dmg: Omit<FloatingDamage, 'id'>) => void;
  onContextLost: (lost: boolean) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public sound: SoundEngine;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private mats!: WorldMaterials;
  private isSoftwareGl = false;

  private pmremTex: THREE.Texture | null = null;
  private shadowTex!: THREE.CanvasTexture;
  private shadowMat!: THREE.MeshBasicMaterial;

  // Lighting & Sky
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private skyMesh!: THREE.Mesh;
  private skyMat!: THREE.MeshBasicMaterial;
  private sunSphere!: THREE.Mesh;
  private moonSphere!: THREE.Mesh;
  private starField!: THREE.Points;
  private clouds: THREE.Group[] = [];
  private fireLight!: THREE.PointLight;

  // Player
  private heroRig!: CharacterRig;
  private heroClassId: HeroClassId = 'knight';
  private playerX = 0;
  private playerZ = 6;
  private playerY = 0;
  private playerVy = 0;
  private playerYaw = 0;
  private isGrounded = true;
  private animPhase = 0;
  private attackTimer = 0;
  private attackHitDone = false;
  private isBlocking = false;
  private footstepTimer = 0;
  private invulnTimer = 0;

  // Player RPG Stats
  private hp = 140;
  private maxHp = 140;
  private stamina = 100;
  private maxStamina = 100;
  private attackPower = 24;
  private weaponBonus = 0;
  private defense = 4;
  private moveSpeed = 9.2;
  private critChance = 0.15;
  private level = 1;
  private exp = 0;
  private expToNext = 100;
  private coins = 0;
  private keys = 0;
  private diamonds = 0;
  private score = 0;
  private enemiesDefeated = 0;
  private chestsOpened = 0;
  private currentZone: ZoneId = 'village';

  // Camera state
  private camYaw = 0;
  private camPitch = 0.42;
  private camDist = 11.5;
  private isDraggingCam = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private shakeTime = 0;

  // Input state
  private keysPressed: Record<string, boolean> = {};
  private mobileMove = { x: 0, y: 0 };
  private mobileSprint = false;
  private paused = false;
  private settings: GameSettings;

  // World entities
  private colliders: CircleCollider[] = [];
  private npcGroups: { id: string; x: number; z: number; group: THREE.Group; marker: THREE.Object3D | null }[] = [];
  private worldItems: WorldItemInstance[] = [];
  private chests: ChestInstance[] = [];
  private enemies: EnemyInstance[] = [];
  private particles: Particle[] = [];
  private particleGeo = new THREE.OctahedronGeometry(0.16, 0);
  private clickables: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Loop management
  private clock = new THREE.Clock();
  private frameId = 0;
  private hudSyncTimer = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    settings: GameSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.sound = sound;
    this.settings = { ...settings };
    this.callbacks = callbacks;

    this.initRendererAndScene();
    this.buildWorld();
    this.bindEvents();
  }

  private detectSoftwareGl(): boolean {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initRendererAndScene() {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality === 'high',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio, this.settings.graphicsQuality === 'high' ? 2 : 1.35)
    );
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.callbacks.onContextLost(false);
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.FogExp2(0x9ec5e8, 0.0055);

    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.25, 420);

    // Mandatory Studio PMREM Environment Map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmremTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.pmremTex;
    pmrem.dispose();

    this.mats = createWorldMaterials(this.renderer, this.isSoftwareGl);
    this.shadowTex = createContactShadowTexture();
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });

    this.setupLightingAndSky();
  }

  private setupLightingAndSky() {
    this.hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x3f4d36, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(60, 85, 40);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 200;
    const d = 55;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sky Dome
    this.skyMat = new THREE.MeshBasicMaterial({
      color: 0x7ec8f2,
      side: THREE.BackSide,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), this.skyMat);
    this.scene.add(this.skyMesh);

    // Sun & Moon orbs
    this.sunSphere = new THREE.Mesh(
      new THREE.SphereGeometry(7, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false })
    );
    this.moonSphere = new THREE.Mesh(
      new THREE.SphereGeometry(5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false })
    );
    this.scene.add(this.sunSphere, this.moonSphere);

    // Starfield for night sky
    const starCount = 360;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 290;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 20;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, transparent: true, opacity: 0, fog: false })
    );
    this.scene.add(this.starField);

    // Floating Low-Poly Clouds
    for (let i = 0; i < 16; i++) {
      const c = createCloudCluster();
      c.position.set(
        (Math.random() - 0.5) * 280,
        46 + Math.random() * 18,
        (Math.random() - 0.5) * 280
      );
      c.scale.setScalar(1.2 + Math.random() * 1.1);
      c.userData.speed = 1.2 + Math.random() * 1.6;
      this.clouds.push(c);
      this.scene.add(c);
    }
  }

  private buildWorld() {
    this.buildTerrainMesh();
    this.buildWaterAndWaterfall();
    this.buildBridges();
    this.buildVillageStructures();
    this.buildCastleAndLandmarks();
    this.buildInstancedFoliageAndRocks();
    this.buildNpcs();
  }

  private buildTerrainMesh() {
    const size = 460;
    const segs = 136;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getRawTerrainHeight(x, z);
      pos.setY(i, y);

      const zone = getZoneAt(x, z);
      const riverDist = Math.abs(x - getRiverCenterX(z));
      const lakeDist = Math.hypot(x - 64, z + 8);

      if (y < WATER_LEVEL + 0.35 && (riverDist < 9 || lakeDist < 26)) {
        col.setHex(0xd6b888); // Sandy riverbed/shore
      } else if (y > 9.5) {
        col.setHex(0xe2e8f0); // Snow peak
      } else if (zone === 'enemy_territory') {
        col.setHex(y > 2.2 ? 0x3b1d2e : 0x2a1f32);
      } else if (zone === 'cave') {
        col.setHex(0x4a3a66);
      } else if (zone === 'castle') {
        col.setHex(0x64748b);
      } else if (zone === 'mountain') {
        col.setHex(y > 5.2 ? 0x78716c : 0x576b56);
      } else if (zone === 'forest') {
        col.setHex(0x226947);
      } else if (zone === 'lake') {
        col.setHex(0x348f68);
      } else {
        // Starting Village with dirt paths
        const onRoad =
          Math.abs(z) < 3.5 && x > -30 && x < 28 ||
          Math.abs(x) < 3.5 && z > -65 && z < 45;
        col.setHex(onRoad ? 0xc4a476 : 0x459e58);
      }

      // Subtle low-poly facet tint noise
      const jitter = (Math.sin(x * 0.37) * Math.cos(z * 0.41)) * 0.04;
      col.offsetHSL(0, 0, jitter);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    });
    const terrain = new THREE.Mesh(geo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);
  }

  private buildWaterAndWaterfall() {
    // River & Lake Water surface
    const waterGeo = new THREE.PlaneGeometry(170, 200, 48, 48);
    const waterMesh = new THREE.Mesh(waterGeo, this.mats.water);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(58, WATER_LEVEL, 12);
    waterMesh.receiveShadow = true;
    this.scene.add(waterMesh);

    // Waterfall cascading down cliff at (68, -42) into Magic Lake
    const wfGeo = new THREE.CylinderGeometry(4.2, 5.2, 13.5, 10, 4, true, -0.4, 1.4);
    const wf = new THREE.Mesh(wfGeo, this.mats.waterfallFoam);
    wf.position.set(67.5, 5.2, -31.5);
    wf.rotation.y = Math.PI * 0.8;
    this.scene.add(wf);

    // Splash pool foam ring
    const splash = new THREE.Mesh(new THREE.RingGeometry(2.5, 6.2, 16), this.mats.waterfallFoam);
    splash.rotation.x = -Math.PI / 2;
    splash.position.set(67.5, WATER_LEVEL + 0.08, -28);
    this.scene.add(splash);
  }

  private buildBridges() {
    BRIDGES.forEach((b) => {
      const w = b.maxX - b.minX;
      const d = b.maxZ - b.minZ;
      const cx = (b.minX + b.maxX) / 2;
      const cz = (b.minZ + b.maxZ) / 2;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, d), this.mats.wood);
      deck.position.set(cx, b.y - 0.22, cz);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.scene.add(deck);

      // Side railings along longest axis
      const alongX = w > d;
      if (alongX) {
        [-d / 2 + 0.2, d / 2 - 0.2].forEach((rz) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.75, 0.24), this.mats.darkWood);
          rail.position.set(cx, b.y + 0.35, cz + rz);
          this.scene.add(rail);
        });
      } else {
        [-w / 2 + 0.2, w / 2 - 0.2].forEach((rx) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, d), this.mats.darkWood);
          rail.position.set(cx + rx, b.y + 0.35, cz);
          this.scene.add(rail);
        });
      }
    });
  }

  private buildVillageStructures() {
    // 5 Village houses with collision
    const houses = [
      { x: -13, z: -12, rot: 0.3, roof: 0x991b1b },
      { x: 14, z: -14, rot: -0.4, roof: 0x1d4ed8 },
      { x: -16, z: 12, rot: 1.1, roof: 0x92400e },
      { x: 14, z: 14, rot: -1.2, roof: 0x6d28d9 },
      { x: -24, z: -2, rot: 1.5, roof: 0x065f46 },
    ];
    houses.forEach((h) => {
      const house = createHouseModel(this.mats, h.roof, 1.05);
      const y = getGroundHeight(h.x, h.z);
      house.position.set(h.x, y - 0.08, h.z);
      house.rotation.y = h.rot;
      this.scene.add(house);
      this.colliders.push({ x: h.x, z: h.z, radius: 3.4, label: 'house' });
    });

    // Central Village Stone Fountain
    const fountain = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.42, 8, 16), this.mats.castleStone);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.45;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.35, 16), this.mats.water);
    pool.position.y = 0.3;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.4, 8), this.mats.castleStone);
    spire.position.y = 1.2;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), this.mats.crystalBlue);
    orb.position.y = 2.85;
    fountain.add(rim, pool, spire, orb);
    fountain.position.set(0, getGroundHeight(0, 0), 0);
    this.scene.add(fountain);
    this.colliders.push({ x: 0, z: 0, radius: 2.7, label: 'fountain' });

    // Campfire beside Village Square
    const fireGroup = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.3, 6), this.mats.darkWood);
      log.rotation.z = Math.PI / 2.2;
      log.rotation.y = (i / 6) * Math.PI * 2;
      log.position.y = 0.12;
      fireGroup.add(log);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 6), this.mats.lanternGlow);
    flame.position.y = 0.55;
    fireGroup.add(flame);
    fireGroup.position.set(7.5, getGroundHeight(7.5, -3), -3);
    this.scene.add(fireGroup);

    this.fireLight = new THREE.PointLight(0xf59e0b, 3.2, 22, 1.6);
    this.fireLight.position.set(7.5, getGroundHeight(7.5, -3) + 1.4, -3);
    this.scene.add(this.fireLight);
  }

  private buildCastleAndLandmarks() {
    // Ancient Castle at (0, -124)
    const castle = createCastleStructure(this.mats);
    castle.position.set(0, 7.1, -124);
    this.scene.add(castle);

    // Castle tower colliders (leaving front gateway open!)
    [
      [-12, -138],
      [12, -138],
      [-12, -116],
      [12, -116],
      [-7.5, -116],
      [7.5, -116],
      [0, -130],
    ].forEach(([cx, cz]) => {
      this.colliders.push({ x: cx, z: cz, radius: 3.4, label: 'castle' });
    });

    // Treasure Cave Archway & Glowing Amethyst Crystals at (74, -74)
    const caveCenter = { x: 74, z: -74 };
    const caveBaseY = getGroundHeight(caveCenter.x, caveCenter.z);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 1.45 - Math.PI * 0.22;
      const rx = caveCenter.x + Math.cos(ang) * 14;
      const rz = caveCenter.z + Math.sin(ang) * 14;
      const rockH = 6 + (i % 3) * 2.5;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(3.8, 0),
        this.mats.stone
      );
      rock.scale.set(1.2, rockH / 4, 1.1);
      rock.position.set(rx, getGroundHeight(rx, rz) + rockH * 0.32, rz);
      rock.castShadow = true;
      this.scene.add(rock);
      this.colliders.push({ x: rx, z: rz, radius: 3.2, label: 'cave_wall' });

      // Amethyst crystals inside cave
      if (i % 2 === 0) {
        const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), this.mats.crystalPurple);
        cry.scale.set(0.7, 2.2, 0.7);
        cry.position.set(
          caveCenter.x + Math.cos(ang) * 9.5,
          caveBaseY + 1.1,
          caveCenter.z + Math.sin(ang) * 9.5
        );
        this.scene.add(cry);
      }
    }
    const caveLight = new THREE.PointLight(0xa855f7, 4, 30, 1.4);
    caveLight.position.set(caveCenter.x, caveBaseY + 4, caveCenter.z);
    this.scene.add(caveLight);

    // Magic Lake Wooden Dock
    const dock = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.35, 3.2), this.mats.wood);
    dock.position.set(44, WATER_LEVEL + 0.55, -8);
    dock.castShadow = true;
    this.scene.add(dock);

    // Enemy Territory Obsidian Pillars at (48, 86)
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const px = 48 + Math.cos(ang) * 19;
      const pz = 86 + Math.sin(ang) * 19;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.35, 7.5, 6), this.mats.castleStone);
      pillar.position.set(px, getGroundHeight(px, pz) + 3.6, pz);
      pillar.castShadow = true;
      const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), this.mats.runeCrimson);
      rune.position.set(px, getGroundHeight(px, pz) + 8.1, pz);
      this.scene.add(pillar, rune);
      this.colliders.push({ x: px, z: pz, radius: 1.4, label: 'pillar' });
    }
    const bossLight = new THREE.PointLight(0xef4444, 4.5, 34, 1.4);
    bossLight.position.set(48, getGroundHeight(48, 86) + 5, 86);
    this.scene.add(bossLight);
  }

  private buildInstancedFoliageAndRocks() {
    // Deterministic seeded PRNG for consistent layout
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const treePositions: { x: number; z: number; scale: number }[] = [];
    const rockPositions: { x: number; z: number; scale: number }[] = [];

    for (let i = 0; i < 260; i++) {
      const x = (rand() - 0.5) * 280;
      const z = (rand() - 0.5) * 280;
      const y = getRawTerrainHeight(x, z);
      const zone = getZoneAt(x, z);
      const dVillage = Math.hypot(x, z);
      const dCastle = Math.hypot(x, z + 124);
      const dCave = Math.hypot(x - 74, z + 74);
      const dEnemy = Math.hypot(x - 48, z - 86);

      // Keep plazas, water, castle interior, and boss arena clear
      if (y < WATER_LEVEL + 0.4) continue;
      if (dVillage < 20 || dCastle < 26 || dCave < 16 || dEnemy < 22) continue;
      if (Math.abs(x - getRiverCenterX(z)) < 9) continue;

      if (zone === 'forest' || zone === 'lake' || zone === 'village' || rand() > 0.65) {
        if (zone !== 'enemy_territory' && y < 6.5) {
          treePositions.push({ x, z, scale: 0.85 + rand() * 0.45 });
        } else {
          rockPositions.push({ x, z, scale: 0.85 + rand() * 0.65 });
        }
      } else {
        rockPositions.push({ x, z, scale: 0.85 + rand() * 0.65 });
      }
    }

    // Instanced Pine Trees (Trunk + 2 Foliage Cones)
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 2.6, 6);
    trunkGeo.translate(0, 1.3, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    trunks.castShadow = !this.isSoftwareGl;

    const crownLowerGeo = new THREE.ConeGeometry(2.1, 3.6, 7);
    crownLowerGeo.translate(0, 3.8, 0);
    const crownUpperGeo = new THREE.ConeGeometry(1.5, 2.8, 7);
    crownUpperGeo.translate(0, 5.6, 0);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      flatShading: true,
    });
    const crownsLower = new THREE.InstancedMesh(crownLowerGeo, leafMat, treePositions.length);
    const crownsUpper = new THREE.InstancedMesh(crownUpperGeo, leafMat, treePositions.length);
    crownsLower.castShadow = !this.isSoftwareGl;
    crownsUpper.castShadow = !this.isSoftwareGl;

    treePositions.forEach((tp, idx) => {
      const y = getRawTerrainHeight(tp.x, tp.z);
      _dummy.position.set(tp.x, y - 0.1, tp.z);
      _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      _dummy.scale.setScalar(tp.scale);
      _dummy.updateMatrix();
      trunks.setMatrixAt(idx, _dummy.matrix);
      crownsLower.setMatrixAt(idx, _dummy.matrix);
      crownsUpper.setMatrixAt(idx, _dummy.matrix);

      const zone = getZoneAt(tp.x, tp.z);
      if (zone === 'forest') {
        _c1.setHSL(0.41 + (rand() - 0.5) * 0.04, 0.58, 0.25 + rand() * 0.08);
      } else {
        _c1.setHSL(0.36 + (rand() - 0.5) * 0.04, 0.52, 0.32 + rand() * 0.1);
      }
      crownsLower.setColorAt(idx, _c1);
      _c1.offsetHSL(0, 0, 0.05);
      crownsUpper.setColorAt(idx, _c1);

      this.colliders.push({ x: tp.x, z: tp.z, radius: 0.75 * tp.scale, label: 'tree' });
    });

    trunks.instanceMatrix.needsUpdate = true;
    crownsLower.instanceMatrix.needsUpdate = true;
    crownsUpper.instanceMatrix.needsUpdate = true;
    if (crownsLower.instanceColor) crownsLower.instanceColor.needsUpdate = true;
    if (crownsUpper.instanceColor) crownsUpper.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crownsLower.computeBoundingSphere();
    crownsUpper.computeBoundingSphere();
    this.scene.add(trunks, crownsLower, crownsUpper);

    // Instanced Boulders
    const rockGeo = new THREE.DodecahedronGeometry(1.3, 0);
    rockGeo.translate(0, 0.65, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      flatShading: true,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
    rocks.castShadow = !this.isSoftwareGl;
    rocks.receiveShadow = true;

    rockPositions.forEach((rp, idx) => {
      const y = getRawTerrainHeight(rp.x, rp.z);
      _dummy.position.set(rp.x, y - 0.2, rp.z);
      _dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
      _dummy.scale.set(rp.scale * 1.15, rp.scale * 0.85, rp.scale);
      _dummy.updateMatrix();
      rocks.setMatrixAt(idx, _dummy.matrix);

      const zone = getZoneAt(rp.x, rp.z);
      _c1.setHex(zone === 'enemy_territory' ? 0x3f2e3e : 0x64748b);
      _c1.offsetHSL(0, 0, (rand() - 0.5) * 0.08);
      rocks.setColorAt(idx, _c1);
      this.colliders.push({ x: rp.x, z: rp.z, radius: 1.15 * rp.scale, label: 'rock' });
    });

    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.scene.add(rocks);
  }

  private buildNpcs() {
    NPCS.forEach((npc) => {
      const group = createNpcModel(npc.cloakColor, this.mats, this.shadowMat);
      const y = getGroundHeight(npc.x, npc.z);
      group.position.set(npc.x, y, npc.z);
      group.traverse((obj) => {
        obj.layers.enable(1);
        obj.userData.interactType = 'npc';
        obj.userData.interactId = npc.id;
      });
      this.scene.add(group);
      this.clickables.push(group);
      const marker = group.getObjectByName('questMarker') ?? null;
      this.npcGroups.push({ id: npc.id, x: npc.x, z: npc.z, group, marker });
      this.colliders.push({ x: npc.x, z: npc.z, radius: 0.7, label: 'npc' });
    });
  }

  public initSession(params: {
    heroClass: HeroClassId;
    startZone: ZoneId;
    playerPos?: { x: number; z: number };
    level: number;
    exp: number;
    hp: number;
    coins: number;
    keys: number;
    diamonds: number;
    score: number;
    enemiesDefeated: number;
    chestsOpened: number;
    weaponBonus: number;
    openedChests: string[];
    collectedWorldItems: string[];
  }) {
    this.heroClassId = params.heroClass;
    const heroDef = HERO_CLASSES.find((h) => h.id === params.heroClass) || HERO_CLASSES[0];

    // Remove previous hero rig if restarting
    if (this.heroRig) {
      this.scene.remove(this.heroRig.root);
    }
    this.heroRig = createCharacterModel(heroDef, this.mats, this.shadowMat);
    this.scene.add(this.heroRig.root);

    // Apply stats
    this.level = params.level;
    this.exp = params.exp;
    this.expToNext = 100 + (this.level - 1) * 65;
    this.maxHp = heroDef.baseHp + (this.level - 1) * 20;
    this.hp = Math.min(this.maxHp, Math.max(1, params.hp));
    this.maxStamina = heroDef.baseStamina + (this.level - 1) * 10;
    this.stamina = this.maxStamina;
    this.weaponBonus = params.weaponBonus;
    this.attackPower = heroDef.baseAttack + (this.level - 1) * 5 + this.weaponBonus;
    this.defense = (heroDef.id === 'knight' ? 8 : 4) + (this.level - 1) * 2;
    this.moveSpeed = heroDef.moveSpeed;
    this.critChance = heroDef.critChance;
    this.coins = params.coins;
    this.keys = params.keys;
    this.diamonds = params.diamonds;
    this.score = params.score;
    this.enemiesDefeated = params.enemiesDefeated;
    this.chestsOpened = params.chestsOpened;

    // Spawn Position
    const zDef = ZONE_MAP[params.startZone] || ZONE_MAP.village;
    const spawnX = params.playerPos ? params.playerPos.x : zDef.center.x;
    const spawnZ = params.playerPos ? params.playerPos.z : zDef.center.z + 8;
    this.teleportTo(spawnX, spawnZ);

    // Rebuild dynamic world items, chests, and enemies cleanly
    this.rebuildCollectiblesAndChests(params.collectedWorldItems, params.openedChests);
    this.rebuildEnemies();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.paused = false;
    this.clock.start();
    this.startLoop();
  }

  public teleportTo(x: number, z: number) {
    this.playerX = x;
    this.playerZ = z;
    this.playerY = getGroundHeight(x, z);
    this.playerVy = 0;
    this.isGrounded = true;
    this.currentZone = getZoneAt(x, z);
    this.heroRig.root.position.set(x, this.playerY, z);

    // Snap camera immediately on teleport
    this.camera.position.set(
      x - Math.sin(this.camYaw) * this.camDist,
      this.playerY + 5.5,
      z - Math.cos(this.camYaw) * this.camDist
    );
    this.camera.lookAt(x, this.playerY + 1.5, z);
  }

  private rebuildCollectiblesAndChests(collectedIds: string[], openedChestIds: string[]) {
    this.worldItems.forEach((wi) => this.scene.remove(wi.mesh));
    this.chests.forEach((ch) => this.scene.remove(ch.mesh));
    this.worldItems = [];
    this.chests = [];
    this.clickables = this.npcGroups.map((n) => n.group);

    const itemSpawns: { id: string; itemId: string; x: number; z: number }[] = [
      // Village coins & food
      { id: 'w_coin_1', itemId: 'coin', x: 7, z: 3 },
      { id: 'w_coin_2', itemId: 'coin', x: -6, z: -3 },
      { id: 'w_coin_3', itemId: 'coin', x: 3, z: 11 },
      { id: 'w_coin_4', itemId: 'coin', x: -11, z: -7 },
      { id: 'w_coin_5', itemId: 'coin', x: 11, z: -6 },
      { id: 'w_coin_6', itemId: 'coin', x: 18, z: 2 },
      { id: 'w_food_1', itemId: 'food', x: -12, z: 3 },
      { id: 'w_potion_1', itemId: 'potion', x: 9, z: -10 },

      // Forest items
      { id: 'w_coin_7', itemId: 'coin', x: -42, z: 16 },
      { id: 'w_coin_8', itemId: 'coin', x: -60, z: 34 },
      { id: 'w_food_2', itemId: 'food', x: -50, z: 28 },
      { id: 'w_potion_2', itemId: 'potion', x: -72, z: 18 },
      { id: 'w_diamond_1', itemId: 'diamond', x: -82, z: 32 },

      // Magic Lake Mana Crystals
      { id: 'w_crystal_1', itemId: 'crystal', x: 46, z: -6 },
      { id: 'w_crystal_2', itemId: 'crystal', x: 67, z: -26 },
      { id: 'w_crystal_3', itemId: 'crystal', x: 80, z: -4 },
      { id: 'w_crystal_4', itemId: 'crystal', x: 56, z: 10 },
      { id: 'w_coin_9', itemId: 'coin', x: 42, z: -12 },

      // Mountain Zone
      { id: 'w_coin_10', itemId: 'coin', x: -10, z: -60 },
      { id: 'w_diamond_2', itemId: 'diamond', x: -14, z: -84 },
      { id: 'w_potion_3', itemId: 'potion', x: 4, z: -76 },

      // Treasure Cave (Keys & Diamonds)
      { id: 'w_key_cave', itemId: 'key', x: 74, z: -76 },
      { id: 'w_diamond_3', itemId: 'diamond', x: 70, z: -70 },
      { id: 'w_coin_11', itemId: 'coin', x: 78, z: -72 },
      { id: 'w_coin_12', itemId: 'coin', x: 72, z: -80 },

      // Castle & Enemy Territory
      { id: 'w_potion_4', itemId: 'potion', x: 0, z: -112 },
      { id: 'w_diamond_4', itemId: 'diamond', x: 0, z: -132 },
      { id: 'w_potion_5', itemId: 'potion', x: 34, z: 68 },
      { id: 'w_food_3', itemId: 'food', x: 56, z: 72 },
    ];

    itemSpawns.forEach((sp) => {
      if (collectedIds.includes(sp.id)) return;
      const mesh = createCollectibleModel(sp.itemId, this.mats);
      const y = getGroundHeight(sp.x, sp.z);
      mesh.position.set(sp.x, y, sp.z);
      this.scene.add(mesh);
      this.worldItems.push({
        id: sp.id,
        itemId: sp.itemId,
        x: sp.x,
        z: sp.z,
        mesh,
        collected: false,
        baseY: y,
      });
    });

    const chestSpawns = [
      {
        id: 'chest_forest',
        x: -74,
        z: 36,
        requiresKey: false,
        rewardCoins: 25,
        rewardItems: [{ id: 'potion', quantity: 2 }],
      },
      {
        id: 'chest_cave',
        x: 76,
        z: -78,
        requiresKey: false,
        rewardCoins: 45,
        rewardItems: [
          { id: 'key', quantity: 1 },
          { id: 'diamond', quantity: 1 },
        ],
      },
      {
        id: 'chest_castle',
        x: 0,
        z: -124,
        requiresKey: true,
        rewardCoins: 80,
        rewardItems: [
          { id: 'diamond', quantity: 2 },
          { id: 'potion', quantity: 3 },
        ],
      },
      {
        id: 'chest_mountain',
        x: -20,
        z: -78,
        requiresKey: false,
        rewardCoins: 35,
        rewardItems: [{ id: 'food', quantity: 2 }],
      },
    ];

    chestSpawns.forEach((cs) => {
      const mesh = createTreasureChestModel(this.mats);
      const y = getGroundHeight(cs.x, cs.z);
      mesh.position.set(cs.x, y, cs.z);
      const opened = openedChestIds.includes(cs.id);
      if (opened && mesh.userData.lidPivot) {
        mesh.userData.lidPivot.rotation.x = -Math.PI * 0.6;
      }
      mesh.traverse((obj) => {
        obj.layers.enable(1);
        obj.userData.interactType = 'chest';
        obj.userData.interactId = cs.id;
      });
      this.scene.add(mesh);
      this.clickables.push(mesh);
      this.chests.push({
        ...cs,
        opened,
        mesh,
        openProgress: opened ? 1 : 0,
      });
    });
  }

  private rebuildEnemies() {
    this.enemies.forEach((e) => this.scene.remove(e.mesh));
    this.enemies = [];

    const defs: {
      id: string;
      kind: EnemyKind;
      name: string;
      zoneId: ZoneId;
      x: number;
      z: number;
    }[] = [
      // Mystery Forest
      { id: 'e_slime_1', kind: 'slime', name: 'สไลม์มรกต', zoneId: 'forest', x: -46, z: 18 },
      { id: 'e_slime_2', kind: 'slime', name: 'สไลม์มรกต', zoneId: 'forest', x: -64, z: 16 },
      { id: 'e_wolf_1', kind: 'wolf', name: 'หมาป่าเงา', zoneId: 'forest', x: -72, z: 32 },
      { id: 'e_wolf_2', kind: 'wolf', name: 'หมาป่าเงา', zoneId: 'forest', x: -56, z: 36 },

      // Magic Lake shore
      { id: 'e_slime_3', kind: 'slime', name: 'สไลม์วารี', zoneId: 'lake', x: 48, z: 12 },

      // Mountain Zone
      { id: 'e_wolf_3', kind: 'wolf', name: 'หมาป่าภูผา', zoneId: 'mountain', x: -16, z: -64 },
      { id: 'e_golem_1', kind: 'golem', name: 'โกเลมหินผา', zoneId: 'mountain', x: -8, z: -80 },

      // Treasure Cave
      { id: 'e_golem_2', kind: 'golem', name: 'ผู้พิทักษ์คริสตัล', zoneId: 'cave', x: 68, z: -72 },
      { id: 'e_knight_1', kind: 'dark_knight', name: 'อัศวินเฝ้าถ้ำ', zoneId: 'cave', x: 78, z: -68 },

      // Ancient Castle
      { id: 'e_knight_2', kind: 'dark_knight', name: 'อัศวินทมิฬ', zoneId: 'castle', x: -5, z: -110 },
      { id: 'e_knight_3', kind: 'dark_knight', name: 'อัศวินทมิฬ', zoneId: 'castle', x: 5, z: -118 },

      // Enemy Territory + BOSS
      { id: 'e_knight_4', kind: 'dark_knight', name: 'องครักษ์เงา', zoneId: 'enemy_territory', x: 38, z: 74 },
      { id: 'e_knight_5', kind: 'dark_knight', name: 'องครักษ์เงา', zoneId: 'enemy_territory', x: 58, z: 76 },
      { id: 'e_boss', kind: 'boss', name: 'จอมมารแห่งเงา (Boss)', zoneId: 'enemy_territory', x: 48, z: 88 },
    ];

    const statsMap: Record<
      EnemyKind,
      { hp: number; atk: number; spd: number; aggro: number; range: number; exp: number; coins: number }
    > = {
      slime: { hp: 48, atk: 8, spd: 3.4, aggro: 13, range: 2.1, exp: 32, coins: 8 },
      wolf: { hp: 72, atk: 13, spd: 6.2, aggro: 16, range: 2.3, exp: 52, coins: 12 },
      golem: { hp: 135, atk: 20, spd: 3.2, aggro: 14, range: 2.8, exp: 88, coins: 22 },
      dark_knight: { hp: 165, atk: 24, spd: 5.0, aggro: 17, range: 2.6, exp: 115, coins: 30 },
      boss: { hp: 460, atk: 34, spd: 4.8, aggro: 24, range: 3.8, exp: 500, coins: 150 },
    };

    defs.forEach((d) => {
      const st = statsMap[d.kind];
      const mesh = createEnemyModel(d.kind, this.mats, this.shadowMat);
      const y = getGroundHeight(d.x, d.z);
      mesh.position.set(d.x, y, d.z);
      mesh.traverse((obj) => {
        obj.layers.enable(1);
        obj.userData.interactType = 'enemy';
        obj.userData.interactId = d.id;
      });
      this.scene.add(mesh);
      this.clickables.push(mesh);

      this.enemies.push({
        id: d.id,
        kind: d.kind,
        name: d.name,
        zoneId: d.zoneId,
        homeX: d.x,
        homeZ: d.z,
        x: d.x,
        z: d.z,
        y,
        vy: 0,
        yaw: Math.random() * Math.PI * 2,
        hp: st.hp,
        maxHp: st.hp,
        attack: st.atk,
        speed: st.spd,
        aggroRadius: st.aggro,
        attackRange: st.range,
        expReward: st.exp,
        coinReward: st.coins,
        mesh,
        alive: true,
        respawnTimer: 0,
        attackCooldown: 0,
        hitFlash: 0,
        patrolAngle: Math.random() * Math.PI * 2,
      });
    });
  }

  public updateSettings(newSettings: GameSettings) {
    this.settings = { ...newSettings };
    this.sound.updateSettings(
      newSettings.musicEnabled,
      newSettings.sfxEnabled,
      newSettings.masterVolume
    );
    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, newSettings.graphicsQuality === 'high' ? 2 : 1.35)
      );
    }
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (!paused) {
      this.clock.getDelta(); // reset delta spike
    }
  }

  public setMobileMove(x: number, y: number) {
    this.mobileMove.x = x;
    this.mobileMove.y = y;
  }

  public setMobileSprint(sprint: boolean) {
    this.mobileSprint = sprint;
  }

  public triggerJump() {
    if (this.paused || this.hp <= 0) return;
    if (this.isGrounded) {
      this.playerVy = 11.4;
      this.isGrounded = false;
      this.sound.playJump();
      this.spawnParticles(this.playerX, this.playerY + 0.2, this.playerZ, 0xe2e8f0, 6);
    }
  }

  public triggerAttack() {
    if (this.paused || this.hp <= 0 || this.attackTimer > 0) return;
    this.attackTimer = 0.36;
    this.attackHitDone = false;
    this.sound.playAttack(this.heroClassId === 'mage');
    // Spawn swing arc sparkle
    const arcColor =
      this.heroClassId === 'mage'
        ? 0x38bdf8
        : this.heroClassId === 'ranger'
          ? 0x34d399
          : 0xfbbf24;
    const fx = this.playerX + Math.sin(this.playerYaw) * 1.8;
    const fz = this.playerZ + Math.cos(this.playerYaw) * 1.8;
    this.spawnParticles(fx, this.playerY + 1.2, fz, arcColor, 8);
  }

  public triggerBlock(active: boolean) {
    this.isBlocking = active;
  }

  public triggerInteract() {
    const prompt = this.findNearbyPrompt();
    if (!prompt) return;
    if (prompt.type === 'npc') {
      this.callbacks.onInteractNpc(prompt.id);
    } else if (prompt.type === 'chest') {
      const ch = this.chests.find((c) => c.id === prompt.id);
      if (ch && !ch.opened) {
        this.callbacks.onOpenChest(ch);
      }
    }
  }

  public markChestOpened(chestId: string) {
    const ch = this.chests.find((c) => c.id === chestId);
    if (!ch) return;
    ch.opened = true;
    this.chestsOpened++;
    this.sound.playLevelUp();
    this.spawnParticles(ch.x, getGroundHeight(ch.x, ch.z) + 1.0, ch.z, 0xfbbf24, 18);
  }

  public applyHealing(healHp: number, restoreStamina: number) {
    const prevHp = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + healHp);
    this.stamina = Math.min(this.maxStamina, this.stamina + restoreStamina);
    const healed = Math.round(this.hp - prevHp);
    this.sound.playHeal();
    this.spawnParticles(this.playerX, this.playerY + 1.2, this.playerZ, 0x22c55e, 14);
    if (healed > 0) {
      this.projectFloatingDamage(this.playerX, this.playerY + 2.2, this.playerZ, healed, false, true, false);
    }
  }

  public grantRewards(expGain: number, coinGain: number, weaponBonus?: number) {
    if (coinGain > 0) {
      this.coins += coinGain;
      this.score += coinGain * 10;
    }
    if (typeof weaponBonus === 'number') {
      this.weaponBonus = weaponBonus;
      const heroDef = HERO_CLASSES.find((h) => h.id === this.heroClassId) || HERO_CLASSES[0];
      this.attackPower = heroDef.baseAttack + (this.level - 1) * 5 + this.weaponBonus;
    }
    if (expGain > 0) {
      this.addExp(expGain);
    }
  }

  public syncCurrencyCounts(coins: number, keys: number, diamonds: number) {
    this.coins = coins;
    this.keys = keys;
    this.diamonds = diamonds;
  }

  private addExp(amount: number) {
    this.exp += amount;
    this.score += amount * 5;
    while (this.exp >= this.expToNext) {
      this.exp -= this.expToNext;
      this.level++;
      this.expToNext = 100 + (this.level - 1) * 65;
      this.maxHp += 20;
      this.hp = this.maxHp;
      this.maxStamina += 10;
      this.stamina = this.maxStamina;
      this.attackPower += 5;
      this.defense += 2;
      this.sound.playLevelUp();
      this.spawnParticles(this.playerX, this.playerY + 1.4, this.playerZ, 0xfef08a, 24);
    }
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count: number) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 90) break;
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 6.5,
        vy: 2 + Math.random() * 5.2,
        vz: (Math.random() - 0.5) * 6.5,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.4,
      });
    }
  }

  private projectFloatingDamage(
    wx: number,
    wy: number,
    wz: number,
    amount: number,
    isCrit: boolean,
    isHeal: boolean,
    isPlayerHit: boolean
  ) {
    _v1.set(wx, wy, wz).project(this.camera);
    if (_v1.z > 1) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const sx = ((_v1.x + 1) / 2) * w;
    const sy = ((-_v1.y + 1) / 2) * h;
    this.callbacks.onFloatingDamage({
      x: sx,
      y: sy,
      amount,
      isCrit,
      isHeal,
      isPlayerHit,
    });
  }

  private findNearbyPrompt(): PlayerRuntimeStats['nearbyPrompt'] {
    for (const npc of this.npcGroups) {
      if (Math.hypot(this.playerX - npc.x, this.playerZ - npc.z) < 4.4) {
        const def = NPCS.find((n) => n.id === npc.id);
        return { type: 'npc', id: npc.id, label: `[E] พูดคุยกับ ${def?.name || 'NPC'}` };
      }
    }
    for (const ch of this.chests) {
      if (!ch.opened && Math.hypot(this.playerX - ch.x, this.playerZ - ch.z) < 3.6) {
        return {
          type: 'chest',
          id: ch.id,
          label: ch.requiresKey ? '[E] ไขหีบสมบัติ (ใช้กุญแจ)' : '[E] เปิดหีบสมบัติ',
        };
      }
    }
    return null;
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keysPressed[e.code] = true;
    this.sound.unlock();
    if (this.paused) return;

    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyF') {
      this.triggerAttack();
    } else if (e.code === 'KeyC') {
      this.triggerBlock(true);
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysPressed[e.code] = false;
    if (e.code === 'KeyC') {
      this.triggerBlock(false);
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (this.paused) return;
    if (e.button === 2) {
      this.triggerBlock(true);
      return;
    }
    this.isDraggingCam = true;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam || this.paused) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      this.dragMoved = true;
    }
    this.camYaw -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.005, 0.14, 1.15);
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.button === 2) {
      this.triggerBlock(false);
      return;
    }
    if (!this.isDraggingCam) return;
    this.isDraggingCam = false;

    if (!this.dragMoved && !this.paused && e.target === this.renderer.domElement) {
      // Raycaster check for clicking NPC or Treasure Chest
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      this.raycaster.layers.set(1);
      const hits = this.raycaster.intersectObjects(this.clickables, true);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const type = hitObj.userData.interactType;
        const id = hitObj.userData.interactId;
        if (type === 'npc') {
          const npc = this.npcGroups.find((n) => n.id === id);
          if (npc && Math.hypot(this.playerX - npc.x, this.playerZ - npc.z) < 8) {
            this.callbacks.onInteractNpc(id);
            return;
          }
        } else if (type === 'chest') {
          const ch = this.chests.find((c) => c.id === id);
          if (ch && !ch.opened && Math.hypot(this.playerX - ch.x, this.playerZ - ch.z) < 6.5) {
            this.callbacks.onOpenChest(ch);
            return;
          }
        }
      }
      // Otherwise perform melee/magic attack!
      this.triggerAttack();
    }
  };

  private onWheel = (e: WheelEvent) => {
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.008, 6.5, 22);
  };

  private onResize = () => {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private startLoop() {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.08);

      if (!this.paused) {
        this.update(dt);
      }
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private update(dt: number) {
    const elapsed = this.clock.elapsedTime;
    this.mats.waterUniforms.uTime.value = elapsed;

    this.updateDayNightAndAtmosphere(dt, elapsed);
    this.updatePlayerMovement(dt);
    this.updateCombatAndEnemies(dt, elapsed);
    this.updateWorldObjects(dt, elapsed);
    this.updateParticles(dt);
    this.updateCamera(dt);

    // Sync HUD at ~15Hz so React doesn't over-render every 60fps tick
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.07) {
      this.hudSyncTimer = 0;
      this.emitHudState();
    }
  }

  private updateDayNightAndAtmosphere(dt: number, elapsed: number) {
    if (this.settings.dayNightSpeed > 0) {
      this.settings.timeOfDay =
        (this.settings.timeOfDay + dt * 0.0085 * this.settings.dayNightSpeed) % 1;
    }

    const t = this.settings.timeOfDay; // 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);

    // Orbit sun & moon around player
    const orbitR = 160;
    this.sunSphere.position.set(
      this.playerX + Math.cos(sunAngle) * orbitR,
      Math.sin(sunAngle) * orbitR,
      this.playerZ - 55
    );
    this.moonSphere.position.set(
      this.playerX - Math.cos(sunAngle) * orbitR,
      -Math.sin(sunAngle) * orbitR,
      this.playerZ - 55
    );
    this.sunSphere.visible = sunElev > -0.15;
    this.moonSphere.visible = sunElev < 0.2;

    this.sunLight.position.set(
      this.playerX + Math.cos(sunAngle) * 70,
      Math.max(14, Math.sin(sunAngle) * 90),
      this.playerZ + 35
    );
    this.sunLight.target.position.set(this.playerX, this.playerY, this.playerZ);

    // Sky & Light color transitions
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.15) / 0.65, 0, 1);
    const sunsetFactor = Math.exp(-Math.pow(sunElev / 0.18, 2));

    _c1.setHex(0x0b1124); // midnight sky
    _c2.setHex(0x6ec3f4); // day sky
    _c1.lerp(_c2, dayFactor);
    if (sunsetFactor > 0.05) {
      _c2.setHex(0xf97316);
      _c1.lerp(_c2, sunsetFactor * 0.48);
    }

    const zoneDef = ZONE_MAP[this.currentZone];
    // Blend sky with zone fog tint
    _c2.set(zoneDef.fogColor);
    _c1.lerp(_c2, 0.28);

    this.skyMat.color.copy(_c1);
    this.scene.background = _c1;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_c1);
      const targetDensity = zoneDef.fogDensity + (1 - dayFactor) * 0.002;
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, targetDensity, 2.5, dt);
    }

    this.sunLight.intensity = 0.35 + dayFactor * 1.65;
    this.sunLight.color.setHex(sunsetFactor > 0.35 ? 0xfdba74 : dayFactor < 0.25 ? 0x93c5fd : 0xfff3db);
    this.hemiLight.intensity = 0.32 + dayFactor * 0.45;
    (this.starField.material as THREE.PointsMaterial).opacity = THREE.MathUtils.clamp(
      (0.35 - dayFactor) * 2.5,
      0,
      0.95
    );
    this.starField.position.set(this.playerX, 0, this.playerZ);

    // Campfire flicker
    if (this.fireLight) {
      this.fireLight.intensity = 2.8 + Math.sin(elapsed * 14) * 0.65;
    }

    // Drift clouds
    for (const c of this.clouds) {
      c.position.x += (c.userData.speed || 1.5) * dt;
      if (c.position.x > 160) c.position.x = -160;
    }
  }

  private updatePlayerMovement(dt: number) {
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hp <= 0) return;

    // Optional keyboard camera yaw Q / Comma / Period
    if (this.keysPressed['KeyQ']) this.camYaw += 1.9 * dt;
    if (this.keysPressed['KeyR']) this.camYaw -= 1.9 * dt;

    let moveForward = 0;
    let moveRight = 0;
    if (this.keysPressed['KeyW'] || this.keysPressed['ArrowUp']) moveForward += 1;
    if (this.keysPressed['KeyS'] || this.keysPressed['ArrowDown']) moveForward -= 1;
    if (this.keysPressed['KeyD'] || this.keysPressed['ArrowRight']) moveRight += 1;
    if (this.keysPressed['KeyA'] || this.keysPressed['ArrowLeft']) moveRight -= 1;

    // Combine with mobile joystick
    moveRight += this.mobileMove.x;
    moveForward += -this.mobileMove.y;

    const inputLen = Math.hypot(moveForward, moveRight);
    const isMoving = inputLen > 0.08;
    const wantsSprint =
      this.keysPressed['ShiftLeft'] || this.keysPressed['ShiftRight'] || this.mobileSprint;
    const isSprinting = isMoving && wantsSprint && this.stamina > 2 && !this.isBlocking;

    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 16 * dt);
    }

    let speed = this.moveSpeed;
    if (isSprinting) speed *= 1.52;
    if (this.isBlocking) speed *= 0.48;

    if (isMoving) {
      const nf = moveForward / Math.max(1, inputLen);
      const nr = moveRight / Math.max(1, inputLen);

      // Camera-relative world movement direction
      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      const rightX = -Math.cos(this.camYaw);
      const rightZ = Math.sin(this.camYaw);

      const dirX = fwdX * nf + rightX * nr;
      const dirZ = fwdZ * nf + rightZ * nr;
      const mag = Math.hypot(dirX, dirZ) || 1;
      const wx = dirX / mag;
      const wz = dirZ / mag;

      const nextX = this.playerX + wx * speed * dt;
      const nextZ = this.playerZ + wz * speed * dt;
      const resolved = resolveObstacleCollisions(nextX, nextZ, 0.65, this.colliders);
      this.playerX = resolved.x;
      this.playerZ = resolved.z;

      // Smoothly turn character toward movement direction
      const targetYaw = Math.atan2(wx, wz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, 14 * dt);

      // Footsteps
      if (this.isGrounded) {
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = isSprinting ? 0.24 : 0.38;
          this.sound.playFootstep(isSprinting);
        }
      }
    }

    // Gravity & Grounding
    const groundY = getGroundHeight(this.playerX, this.playerZ);
    const floorY = Math.max(groundY, WATER_LEVEL + 0.05); // shallow wade clamp
    if (!this.isGrounded) {
      this.playerVy -= 28 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= floorY) {
        this.playerY = floorY;
        this.playerVy = 0;
        this.isGrounded = true;
        this.spawnParticles(this.playerX, this.playerY + 0.1, this.playerZ, 0xcbd5e1, 5);
      }
    } else {
      // Smoothly follow slopes
      this.playerY = THREE.MathUtils.damp(this.playerY, floorY, 20, dt);
    }

    // Zone Transition Check
    const newZone = getZoneAt(this.playerX, this.playerZ);
    if (newZone !== this.currentZone) {
      this.currentZone = newZone;
      this.callbacks.onZoneChanged(newZone);
    }

    // Procedural Character Animation
    this.heroRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.heroRig.root.rotation.y = this.playerYaw;

    if (isMoving && this.isGrounded) {
      this.animPhase += dt * (isSprinting ? 14 : 9);
      const swing = Math.sin(this.animPhase) * (isSprinting ? 0.85 : 0.55);
      this.heroRig.leftLeg.rotation.x = swing;
      this.heroRig.rightLeg.rotation.x = -swing;
      this.heroRig.leftArm.rotation.x = -swing * 0.7;
      this.heroRig.rightArm.rotation.x = swing * 0.7;
      this.heroRig.bodyPivot.position.y = Math.abs(Math.sin(this.animPhase)) * 0.09;
      this.heroRig.bodyPivot.rotation.x = isSprinting ? 0.14 : 0.05;
      this.heroRig.cape.rotation.x = isSprinting ? 0.52 : 0.24;
    } else if (!this.isGrounded) {
      this.heroRig.leftLeg.rotation.x = 0.45;
      this.heroRig.rightLeg.rotation.x = -0.35;
      this.heroRig.leftArm.rotation.x = -0.85;
      this.heroRig.rightArm.rotation.x = -0.65;
      this.heroRig.cape.rotation.x = 0.6;
    } else {
      // Idle breathing
      this.animPhase += dt * 2.2;
      this.heroRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.heroRig.leftLeg.rotation.x, 0, 12, dt);
      this.heroRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.heroRig.rightLeg.rotation.x, 0, 12, dt);
      this.heroRig.leftArm.rotation.x = THREE.MathUtils.damp(this.heroRig.leftArm.rotation.x, 0, 12, dt);
      this.heroRig.rightArm.rotation.x = THREE.MathUtils.damp(this.heroRig.rightArm.rotation.x, 0, 12, dt);
      this.heroRig.bodyPivot.position.y = Math.sin(this.animPhase) * 0.025;
      this.heroRig.bodyPivot.rotation.x = 0;
      this.heroRig.cape.rotation.x = 0.1 + Math.sin(this.animPhase) * 0.04;
    }

    // Block Pose
    if (this.isBlocking) {
      this.heroRig.leftArm.rotation.x = -1.15;
      this.heroRig.leftArm.rotation.y = 0.45;
    } else {
      this.heroRig.leftArm.rotation.y = THREE.MathUtils.damp(this.heroRig.leftArm.rotation.y, 0, 14, dt);
    }

    // Attack Swing Animation
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      const p = 1 - this.attackTimer / 0.36;
      this.heroRig.rightArm.rotation.x = -1.9 + p * 2.6;
      this.heroRig.rightArm.rotation.z = -0.35 + Math.sin(p * Math.PI) * 0.55;
    } else {
      this.heroRig.rightArm.rotation.z = THREE.MathUtils.damp(this.heroRig.rightArm.rotation.z, 0, 14, dt);
    }
  }

  private updateCombatAndEnemies(dt: number, elapsed: number) {
    // Player Melee/Magic Attack Hit Registration
    if (this.attackTimer > 0 && !this.attackHitDone && this.attackTimer < 0.24) {
      this.attackHitDone = true;
      const hitReach = this.heroClassId === 'mage' ? 4.6 : 3.4;
      const fwdX = Math.sin(this.playerYaw);
      const fwdZ = Math.cos(this.playerYaw);

      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const dx = enemy.x - this.playerX;
        const dz = enemy.z - this.playerZ;
        const dist = Math.hypot(dx, dz);
        if (dist <= hitReach + (enemy.kind === 'boss' ? 1.4 : 0.4)) {
          const dot = (dx / (dist || 1)) * fwdX + (dz / (dist || 1)) * fwdZ;
          if (dot > -0.15 || dist < 1.8) {
            const isCrit = Math.random() < this.critChance;
            const dmg = Math.round(this.attackPower * (isCrit ? 1.65 : 0.92 + Math.random() * 0.2));
            enemy.hp -= dmg;
            enemy.hitFlash = 0.2;
            // Knockback
            enemy.x += (dx / (dist || 1)) * 0.85;
            enemy.z += (dz / (dist || 1)) * 0.85;
            this.sound.playHit(isCrit);
            this.shakeTime = isCrit ? 0.16 : 0.08;
            this.spawnParticles(enemy.x, enemy.y + 1.2, enemy.z, isCrit ? 0xfbbf24 : 0xf87171, 10);
            this.projectFloatingDamage(enemy.x, enemy.y + 2.2, enemy.z, dmg, isCrit, false, false);

            if (enemy.hp <= 0) {
              enemy.alive = false;
              enemy.mesh.visible = false;
              enemy.respawnTimer = enemy.kind === 'boss' ? 999999 : 35;
              this.enemiesDefeated++;
              this.addExp(enemy.expReward);
              this.coins += enemy.coinReward;
              this.score += enemy.expReward * 8;
              this.sound.playCoin();
              this.spawnParticles(enemy.x, enemy.y + 1.2, enemy.z, 0xf59e0b, 20);
              this.callbacks.onEnemyKilled(enemy);
            }
          }
        }
      }
    }

    // Update Enemies AI
    for (const e of this.enemies) {
      if (!e.alive) {
        if (e.kind !== 'boss') {
          e.respawnTimer -= dt;
          if (e.respawnTimer <= 0) {
            e.alive = true;
            e.hp = e.maxHp;
            e.x = e.homeX;
            e.z = e.homeZ;
            e.mesh.visible = true;
          }
        }
        continue;
      }

      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.mesh.scale.setScalar(1.08);
      } else {
        e.mesh.scale.setScalar(1.0);
      }

      const dx = this.playerX - e.x;
      const dz = this.playerZ - e.z;
      const distToPlayer = Math.hypot(dx, dz);
      const distFromHome = Math.hypot(e.x - e.homeX, e.z - e.homeZ);

      if (distToPlayer < e.aggroRadius && distFromHome < 28 && this.hp > 0) {
        // Chase & Attack
        const dirX = dx / (distToPlayer || 1);
        const dirZ = dz / (distToPlayer || 1);
        e.yaw = Math.atan2(dirX, dirZ);

        if (distToPlayer > e.attackRange) {
          e.x += dirX * e.speed * dt;
          e.z += dirZ * e.speed * dt;
        } else if (e.attackCooldown <= 0) {
          e.attackCooldown = e.kind === 'boss' ? 1.35 : 1.65;
          if (this.invulnTimer <= 0) {
            const rawDmg = Math.max(2, e.attack - this.defense);
            const finalDmg = this.isBlocking ? Math.max(1, Math.round(rawDmg * 0.28)) : rawDmg;
            this.hp = Math.max(0, this.hp - finalDmg);
            this.invulnTimer = 0.55;
            this.sound.playHit(false);
            this.shakeTime = 0.14;
            this.spawnParticles(
              this.playerX,
              this.playerY + 1.2,
              this.playerZ,
              this.isBlocking ? 0x38bdf8 : 0xef4444,
              8
            );
            this.projectFloatingDamage(
              this.playerX,
              this.playerY + 2.3,
              this.playerZ,
              finalDmg,
              false,
              false,
              true
            );
            this.callbacks.onPlayerDamaged(finalDmg);
            if (this.hp <= 0) {
              this.callbacks.onPlayerDied();
            }
          }
        }
      } else {
        // Patrol smoothly around home position
        e.patrolAngle += dt * 0.55;
        const targetX = e.homeX + Math.cos(e.patrolAngle) * 5;
        const targetZ = e.homeZ + Math.sin(e.patrolAngle) * 5;
        const pdx = targetX - e.x;
        const pdz = targetZ - e.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist > 0.3) {
          e.x += (pdx / pdist) * (e.speed * 0.45) * dt;
          e.z += (pdz / pdist) * (e.speed * 0.45) * dt;
          e.yaw = Math.atan2(pdx, pdz);
        }
      }

      e.y = getGroundHeight(e.x, e.z);
      const bob = e.kind === 'slime' ? Math.abs(Math.sin(elapsed * 4.5 + e.homeX)) * 0.35 : 0;
      e.mesh.position.set(e.x, e.y + bob, e.z);
      e.mesh.rotation.y = e.yaw;
    }
  }

  private updateWorldObjects(dt: number, elapsed: number) {
    // Rotate NPC Quest Markers
    for (const npc of this.npcGroups) {
      if (npc.marker) {
        npc.marker.rotation.y = elapsed * 2.2;
        npc.marker.position.y = 2.55 + Math.sin(elapsed * 3) * 0.12;
      }
    }

    // Animate & Auto-Collect World Items
    for (const wi of this.worldItems) {
      if (wi.collected) continue;
      wi.mesh.rotation.y = elapsed * 2.1;
      wi.mesh.position.y = wi.baseY + Math.sin(elapsed * 2.8 + wi.x) * 0.18;

      if (Math.hypot(this.playerX - wi.x, this.playerZ - wi.z) < 1.85) {
        wi.collected = true;
        wi.mesh.visible = false;
        this.sound.playCoin();
        const burstColor = wi.itemId === 'coin' ? 0xfbbf24 : wi.itemId === 'crystal' ? 0x38bdf8 : 0xa855f7;
        this.spawnParticles(wi.x, wi.baseY + 0.8, wi.z, burstColor, 14);
        this.callbacks.onCollectItem(wi.id, wi.itemId);
      }
    }

    // Animate Chest Lids
    for (const ch of this.chests) {
      if (ch.opened && ch.openProgress < 1 && ch.mesh.userData.lidPivot) {
        ch.openProgress = Math.min(1, ch.openProgress + dt * 4);
        ch.mesh.userData.lidPivot.rotation.x = -ch.openProgress * Math.PI * 0.6;
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 5 * dt;
      p.mesh.rotation.y += 5 * dt;
      const alpha = 1 - p.life / p.maxLife;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
      p.mesh.scale.setScalar(alpha);
    }
  }

  private updateCamera(dt: number) {
    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertDist = Math.sin(this.camPitch) * this.camDist;

    const targetCamX = this.playerX - Math.sin(this.camYaw) * horizDist;
    const targetCamZ = this.playerZ - Math.cos(this.camYaw) * horizDist;
    const minGround = getGroundHeight(targetCamX, targetCamZ) + 1.2;
    const targetCamY = Math.max(minGround, this.playerY + 1.6 + vertDist);

    _camGoal.set(targetCamX, targetCamY, targetCamZ);
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      _camGoal.x += (Math.random() - 0.5) * 0.35;
      _camGoal.y += (Math.random() - 0.5) * 0.35;
    }

    const dampFactor = 1 - Math.exp(-12 * dt);
    this.camera.position.lerp(_camGoal, dampFactor);
    _lookGoal.set(this.playerX, this.playerY + 1.65, this.playerZ);
    this.camera.lookAt(_lookGoal);
  }

  private emitHudState() {
    const stats: PlayerRuntimeStats = {
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      level: this.level,
      exp: this.exp,
      expToNext: this.expToNext,
      attack: this.attackPower,
      defense: this.defense,
      coins: this.coins,
      keys: this.keys,
      diamonds: this.diamonds,
      score: this.score,
      enemiesDefeated: this.enemiesDefeated,
      chestsOpened: this.chestsOpened,
      x: this.playerX,
      z: this.playerZ,
      yaw: this.playerYaw,
      currentZone: this.currentZone,
      timeOfDay: this.settings.timeOfDay,
      nearbyPrompt: this.findNearbyPrompt(),
    };

    const entities: MiniMapEntity[] = [];
    for (const n of this.npcGroups) {
      entities.push({ x: n.x, z: n.z, kind: 'npc' });
    }
    for (const e of this.enemies) {
      if (e.alive) {
        entities.push({ x: e.x, z: e.z, kind: e.kind === 'boss' ? 'boss' : 'enemy' });
      }
    }
    for (const ch of this.chests) {
      if (!ch.opened) {
        entities.push({ x: ch.x, z: ch.z, kind: 'chest' });
      }
    }
    for (const wi of this.worldItems) {
      if (!wi.collected) {
        entities.push({ x: wi.x, z: wi.z, kind: 'item' });
      }
    }

    this.callbacks.onHudUpdate(stats, entities);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
      this.renderer.domElement.removeEventListener('wheel', this.onWheel);
      this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    }

    this.mats?.dispose();
    this.shadowTex?.dispose();
    this.shadowMat?.dispose();
    this.pmremTex?.dispose();
    this.particleGeo?.dispose();
    this.renderer?.dispose();
  }
}
