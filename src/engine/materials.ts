import * as THREE from 'three';

export interface WorldMaterials {
  cobble: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  castleStone: THREE.MeshStandardMaterial;
  roofTile: THREE.MeshStandardMaterial;
  goldMetal: THREE.MeshStandardMaterial;
  steelMetal: THREE.MeshStandardMaterial;
  crystalBlue: THREE.MeshPhysicalMaterial;
  crystalPurple: THREE.MeshPhysicalMaterial;
  water: THREE.MeshPhysicalMaterial;
  waterfallFoam: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  runeCrimson: THREE.MeshStandardMaterial;
  waterUniforms: { uTime: { value: number } };
  dispose: () => void;
}

function createCobbleTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(0, 0, 256, 256);

  const colors = ['#78716c', '#64748b', '#94a3b8', '#57534e'];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const offset = (y % 2) * 16;
      ctx.fillStyle = colors[(x * 3 + y * 5) % colors.length];
      ctx.beginPath();
      ctx.roundRect((x * 32 + offset) % 256, y * 32 + 2, 27, 27, 6);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

function createWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7c4a28';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#8a542f' : '#6c3f21';
    ctx.fillRect(0, i * 32, 256, 30);
    ctx.fillStyle = '#4a2912';
    ctx.fillRect(0, i * 32 + 30, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createMasonryTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 32;
    for (let col = 0; col < 4; col++) {
      const shade = 75 + ((row * 7 + col * 13) % 28);
      ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 18})`;
      ctx.fillRect((col * 64 + offset) % 256, row * 32 + 2, 60, 28);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createWorldMaterials(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): WorldMaterials {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const cobbleTex = createCobbleTexture(maxAniso);
  const woodTex = createWoodTexture(maxAniso);
  const masonryTex = createMasonryTexture(maxAniso);

  const cobble = new THREE.MeshStandardMaterial({
    map: cobbleTex,
    roughness: 0.88,
    metalness: 0.05,
  });

  const wood = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.82,
    metalness: 0.04,
  });

  const darkWood = new THREE.MeshStandardMaterial({
    color: 0x452815,
    roughness: 0.86,
    metalness: 0.05,
  });

  const stone = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });

  const castleStone = new THREE.MeshStandardMaterial({
    map: masonryTex,
    roughness: 0.78,
    metalness: 0.12,
  });

  const roofTile = new THREE.MeshStandardMaterial({
    color: 0x3b2d6b,
    roughness: 0.62,
    metalness: 0.14,
    flatShading: true,
  });

  const goldMetal = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.4,
    emissive: 0x78350f,
    emissiveIntensity: 0.18,
  });

  const steelMetal = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.88,
    clearcoat: 0.3,
  });

  const crystalBlue = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.7,
    transparent: true,
    opacity: isSoftwareGl ? 0.8 : 0.95,
    ior: 1.8,
    thickness: 1.2,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
  });

  const crystalPurple = new THREE.MeshPhysicalMaterial({
    color: 0xc084fc,
    roughness: 0.15,
    metalness: 0.12,
    transmission: isSoftwareGl ? 0 : 0.65,
    transparent: true,
    opacity: isSoftwareGl ? 0.82 : 0.95,
    ior: 1.75,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.65,
  });

  const waterUniforms = { uTime: { value: 0 } };
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.84,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  water.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.z += sin(position.x * 0.25 + uTime * 2.2) * 0.12 + cos(position.y * 0.3 + uTime * 1.8) * 0.1;`
      );
  };

  const waterfallFoam = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.85,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.38,
  });

  const lanternGlow = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const runeCrimson = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
    roughness: 0.3,
  });

  const textures = [cobbleTex, woodTex, masonryTex];
  const materials = [
    cobble,
    wood,
    darkWood,
    stone,
    castleStone,
    roofTile,
    goldMetal,
    steelMetal,
    crystalBlue,
    crystalPurple,
    water,
    waterfallFoam,
    lanternGlow,
    runeCrimson,
  ];

  return {
    cobble,
    wood,
    darkWood,
    stone,
    castleStone,
    roofTile,
    goldMetal,
    steelMetal,
    crystalBlue,
    crystalPurple,
    water,
    waterfallFoam,
    lanternGlow,
    runeCrimson,
    waterUniforms,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
