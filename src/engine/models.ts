import * as THREE from 'three';
import { HeroClassDef } from '../types/game';
import { WorldMaterials } from './materials';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cape: THREE.Mesh;
  shieldGroup: THREE.Group;
  weaponGroup: THREE.Group;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCharacterModel(
  heroDef: HeroClassDef,
  mats: WorldMaterials,
  shadowMat: THREE.MeshBasicMaterial
): CharacterRig {
  const root = new THREE.Group();

  // Contact shadow disc grounded at y=0.03
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: heroDef.primaryColor,
    roughness: 0.45,
    metalness: heroDef.id === 'knight' ? 0.65 : 0.15,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: heroDef.accentColor,
    roughness: 0.28,
    metalness: 0.85,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf1c27d,
    roughness: 0.72,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x3b2616,
    roughness: 0.8,
    metalness: 0.08,
  });

  // Legs (pivoted at hip y=0.72)
  const makeLeg = (offsetX: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(offsetX, 0.72, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.26), primaryMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.32), bootMat);
    boot.position.set(0, -0.56, 0.03);
    boot.castShadow = true;
    legPivot.add(thigh, boot);
    bodyPivot.add(legPivot);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.19);
  const rightLeg = makeLeg(0.19);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.76, 0.4), primaryMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Chest belt & buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.43), bootMat);
  belt.position.y = 0.82;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.06), accentMat);
  buckle.position.set(0, 0.82, 0.22);
  bodyPivot.add(belt, buckle);

  // Cape on back
  const capeGeo = new THREE.BoxGeometry(0.56, 0.88, 0.06);
  capeGeo.translate(0, -0.42, 0);
  const cape = new THREE.Mesh(capeGeo, accentMat);
  cape.position.set(0, 1.46, -0.23);
  cape.rotation.x = 0.12;
  cape.castShadow = true;
  bodyPivot.add(cape);

  // Head group
  const head = new THREE.Group();
  head.position.y = 1.54;
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), skinMat);
  cranium.position.y = 0.23;
  cranium.castShadow = true;
  head.add(cranium);

  // Eyes
  const eyeMat = new THREE.MeshStandardMaterial({
    color: heroDef.id === 'mage' ? 0x38bdf8 : 0x0f172a,
    emissive: heroDef.id === 'mage' ? 0x0284c7 : 0x000000,
    emissiveIntensity: heroDef.id === 'mage' ? 1.2 : 0,
  });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), eyeMat);
  eyeL.position.set(-0.1, 0.24, 0.23);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  head.add(eyeL, eyeR);

  // Class headgear
  if (heroDef.id === 'knight') {
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.52), mats.steelMetal);
    helm.position.y = 0.35;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.42), accentMat);
    crest.position.set(0, 0.56, -0.02);
    head.add(helm, crest);
  } else if (heroDef.id === 'ranger') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.46, 6), primaryMat);
    hood.position.set(0, 0.46, -0.03);
    head.add(hood);
  } else {
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.06, 8), primaryMat);
    hatBrim.position.y = 0.46;
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.54, 7), primaryMat);
    hatCone.position.set(0, 0.72, -0.04);
    hatCone.rotation.x = -0.15;
    head.add(hatBrim, hatCone);
  }
  bodyPivot.add(head);

  // Arms (pivoted at shoulder y=1.42)
  const makeArm = (offsetX: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(offsetX, 1.42, 0);
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.28), accentMat);
    pauldron.position.y = -0.06;
    pauldron.castShadow = true;
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.22), primaryMat);
    sleeve.position.y = -0.3;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), skinMat);
    hand.position.y = -0.58;
    armPivot.add(pauldron, sleeve, hand);
    bodyPivot.add(armPivot);
    return armPivot;
  };
  const leftArm = makeArm(-0.46);
  const rightArm = makeArm(0.46);

  // Left-hand Shield / Quiver / Arcane Orb
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.1, -0.5, 0.14);
  if (heroDef.id === 'knight') {
    const shieldBody = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.42), primaryMat);
    const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.2), accentMat);
    shieldGroup.add(shieldBody, shieldRim);
  } else if (heroDef.id === 'mage') {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.crystalBlue);
    shieldGroup.add(orb);
  } else {
    const bracer = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.28), accentMat);
    shieldGroup.add(bracer);
  }
  leftArm.add(shieldGroup);

  // Right-hand Weapon
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.56, 0.12);
  weaponGroup.rotation.x = Math.PI / 2.2;
  if (heroDef.id === 'knight') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.26, 6), mats.darkWood);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), accentMat);
    guard.position.y = 0.14;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.96, 0.04), mats.steelMetal);
    blade.position.y = 0.65;
    blade.castShadow = true;
    weaponGroup.add(hilt, guard, blade);
  } else if (heroDef.id === 'ranger') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 6), mats.wood);
    shaft.position.y = 0.45;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), mats.crystalBlue);
    tip.position.y = 1.2;
    weaponGroup.add(shaft, tip);
  } else {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.45, 7), mats.darkWood);
    staff.position.y = 0.48;
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12), mats.goldMetal);
    cradle.position.y = 1.26;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), mats.crystalBlue);
    gem.position.y = 1.26;
    weaponGroup.add(staff, cradle, gem);
  }
  rightArm.add(weaponGroup);

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cape,
    shieldGroup,
    weaponGroup,
  };
}

export function createNpcModel(
  cloakColor: number,
  mats: WorldMaterials,
  shadowMat: THREE.MeshBasicMaterial
): THREE.Group {
  const group = new THREE.Group();

  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  group.add(shadowDisc);

  const cloakMat = new THREE.MeshStandardMaterial({ color: cloakColor, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.72 });

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 1.25, 8), cloakMat);
  robe.position.y = 0.65;
  robe.castShadow = true;

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 6, 10), mats.goldMetal);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.26;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.4), skinMat);
  head.position.y = 1.52;
  head.castShadow = true;

  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.36, 7), cloakMat);
  hat.position.y = 1.88;

  // Floating Quest Indicator Marker
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mats.goldMetal);
  marker.position.y = 2.55;
  marker.name = 'questMarker';

  group.add(robe, collar, head, hat, marker);
  return group;
}

export type EnemyKind = 'slime' | 'wolf' | 'golem' | 'dark_knight' | 'boss';

export function createEnemyModel(
  kind: EnemyKind,
  mats: WorldMaterials,
  shadowMat: THREE.MeshBasicMaterial
): THREE.Group {
  const group = new THREE.Group();
  const scaleShadow = kind === 'boss' ? 3.2 : kind === 'golem' ? 2.0 : 1.4;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(scaleShadow, scaleShadow),
    shadowMat
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: kind === 'slime' ? 0x22c55e : 0xef4444,
    emissiveIntensity: 1.5,
  });

  if (kind === 'slime') {
    const slimeMat = new THREE.MeshPhysicalMaterial({
      color: 0x10b981,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.86,
      clearcoat: 0.9,
    });
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), slimeMat);
    body.scale.set(1.1, 0.82, 1.1);
    body.position.y = 0.52;
    body.castShadow = true;

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mats.crystalBlue);
    core.position.y = 0.45;

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.08), eyeMat);
    eyeL.position.set(-0.2, 0.58, 0.55);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.2;
    group.add(body, core, eyeL, eyeR);
  } else if (kind === 'wolf') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
    const darkFur = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 1.15), furMat);
    body.position.y = 0.65;
    body.castShadow = true;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.52), darkFur);
    head.position.set(0, 0.88, 0.68);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.26), darkFur);
    snout.position.set(0, 0.78, 0.96);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 4), furMat);
    earL.position.set(-0.15, 1.18, 0.62);
    const earR = earL.clone();
    earR.position.x = 0.15;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.05), eyeMat);
    eyeL.position.set(-0.12, 0.94, 0.93);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.55), darkFur);
    tail.position.set(0, 0.75, -0.72);
    tail.rotation.x = 0.45;

    group.add(body, head, snout, earL, earR, eyeL, eyeR, tail);
    [-0.2, 0.2].forEach((lx) => {
      [-0.38, 0.38].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.46, 0.15), darkFur);
        leg.position.set(lx, 0.23, lz);
        group.add(leg);
      });
    });
  } else if (kind === 'golem') {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x57534e,
      roughness: 0.92,
      flatShading: true,
    });
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), rockMat);
    torso.position.y = 1.45;
    torso.scale.set(1.1, 1.05, 0.85);
    torso.castShadow = true;

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.crystalPurple);
    core.position.set(0, 1.45, 0.72);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.52), rockMat);
    head.position.y = 2.42;

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.42), rockMat);
    armL.position.set(-1.12, 1.28, 0);
    armL.castShadow = true;
    const armR = armL.clone();
    armR.position.x = 1.12;

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.44), rockMat);
    legL.position.set(-0.42, 0.36, 0);
    const legR = legL.clone();
    legR.position.x = 0.42;

    group.add(torso, core, head, armL, armR, legL, legR);
  } else if (kind === 'dark_knight') {
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      roughness: 0.35,
      metalness: 0.78,
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.9, 0.48), armorMat);
    torso.position.y = 1.25;
    torso.castShadow = true;

    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.5, 0.48), armorMat);
    helm.position.y = 1.98;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 5), mats.runeCrimson);
    hornL.position.set(-0.24, 2.28, 0);
    hornL.rotation.z = 0.35;
    const hornR = hornL.clone();
    hornR.position.x = 0.24;
    hornR.rotation.z = -0.35;

    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.06), mats.runeCrimson);
    sword.position.set(0.58, 1.35, 0.42);
    sword.rotation.x = Math.PI / 3;

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.8, 0.3), armorMat);
    legL.position.set(-0.22, 0.4, 0);
    const legR = legL.clone();
    legR.position.x = 0.22;

    group.add(torso, helm, hornL, hornR, sword, legL, legR);
  } else {
    // BOSS: Dark Overlord (จอมมารแห่งเงา)
    const bossMat = new THREE.MeshStandardMaterial({
      color: 0x181024,
      roughness: 0.3,
      metalness: 0.82,
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.6, 0.9), bossMat);
    torso.position.y = 2.05;
    torso.castShadow = true;

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mats.runeCrimson);
    core.position.set(0, 2.1, 0.48);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.78, 0.75), bossMat);
    head.position.y = 3.25;

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 5), mats.goldMetal);
    hornL.position.set(-0.42, 3.8, 0);
    hornL.rotation.z = 0.42;
    const hornR = hornL.clone();
    hornR.position.x = 0.42;
    hornR.rotation.z = -0.42;

    const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.25, 0.12), mats.runeCrimson);
    wingL.position.set(-1.35, 2.55, -0.55);
    wingL.rotation.y = 0.35;
    wingL.rotation.z = 0.2;
    const wingR = wingL.clone();
    wingR.position.x = 1.35;
    wingR.rotation.y = -0.35;
    wingR.rotation.z = -0.2;

    const pauldronL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), mats.goldMetal);
    pauldronL.position.set(-1.05, 2.7, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 1.05;

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.6, 0.1), mats.runeCrimson);
    blade.position.set(1.15, 2.2, 0.75);
    blade.rotation.x = Math.PI / 3;

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.25, 0.52), bossMat);
    legL.position.set(-0.42, 0.62, 0);
    const legR = legL.clone();
    legR.position.x = 0.42;

    group.add(
      torso,
      core,
      head,
      hornL,
      hornR,
      wingL,
      wingR,
      pauldronL,
      pauldronR,
      blade,
      legL,
      legR
    );
  }

  return group;
}

export function createHouseModel(
  mats: WorldMaterials,
  roofColor: number,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe7dcc8, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.68,
    flatShading: true,
  });

  // Stone base
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.6, 4.6), mats.stone);
  base.position.y = 0.3;
  base.receiveShadow = true;

  // Main walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.0, 4.2), wallMat);
  walls.position.y = 2.1;
  walls.castShadow = true;
  walls.receiveShadow = true;

  // Timber pillars
  const pillarGeo = new THREE.BoxGeometry(0.28, 3.1, 0.28);
  [
    [-2.45, 2.05],
    [2.45, 2.05],
    [-2.45, -2.05],
    [2.45, -2.05],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(pillarGeo, mats.darkWood);
    p.position.set(px, 2.1, pz);
    group.add(p);
  });

  // Pitched roof (4-sided pyramid rotated 45 deg)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.5, 4), roofMat);
  roof.position.y = 4.82;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.8, 0.7), mats.castleStone);
  chimney.position.set(1.4, 4.8, -0.8);

  // Wooden Door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.14), mats.wood);
  door.position.set(0, 1.55, 2.12);

  // Glowing Windows & Porch Lantern
  const winL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.12), mats.lanternGlow);
  winL.position.set(-1.45, 2.25, 2.12);
  const winR = winL.clone();
  winR.position.x = 1.45;

  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mats.lanternGlow);
  lantern.position.set(0.85, 2.65, 2.38);

  group.add(base, walls, roof, chimney, door, winL, winR, lantern);
  group.scale.setScalar(scale);
  return group;
}

export function createCastleStructure(mats: WorldMaterials): THREE.Group {
  const castle = new THREE.Group();

  // Central Keep
  const keep = new THREE.Mesh(new THREE.BoxGeometry(14, 13, 14), mats.castleStone);
  keep.position.set(0, 6.5, -6);
  keep.castShadow = true;
  keep.receiveShadow = true;
  castle.add(keep);

  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(10.8, 7.5, 4), mats.roofTile);
  keepRoof.position.set(0, 16.75, -6);
  keepRoof.rotation.y = Math.PI / 4;
  keepRoof.castShadow = true;
  castle.add(keepRoof);

  const spireFinial = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), mats.goldMetal);
  spireFinial.position.set(0, 21.2, -6);
  castle.add(spireFinial);

  // 4 Corner Towers
  const towerPositions = [
    [-12, -14],
    [12, -14],
    [-12, 8],
    [12, 8],
  ];
  towerPositions.forEach(([tx, tz]) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 12, 8), mats.castleStone);
    tower.position.set(tx, 6, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;

    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.3, 4.8, 8), mats.roofTile);
    cap.position.set(tx, 14.4, tz);
    cap.castShadow = true;

    const crown = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.22, 6, 12), mats.goldMetal);
    crown.rotation.x = Math.PI / 2;
    crown.position.set(tx, 12.0, tz);

    castle.add(tower, cap, crown);
  });

  // Curtain Walls (Left, Right, Back, Front Gate with open archway)
  const wallSideGeo = new THREE.BoxGeometry(2.2, 6.5, 22);
  const wallL = new THREE.Mesh(wallSideGeo, mats.castleStone);
  wallL.position.set(-12, 3.25, -3);
  wallL.castShadow = true;
  const wallR = wallL.clone();
  wallR.position.x = 12;

  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(24, 6.5, 2.2), mats.castleStone);
  wallBack.position.set(0, 3.25, -14);

  const gateL = new THREE.Mesh(new THREE.BoxGeometry(8.5, 6.5, 2.4), mats.castleStone);
  gateL.position.set(-7.8, 3.25, 8);
  const gateR = gateL.clone();
  gateR.position.x = 7.8;

  const gateTop = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, 2.6), mats.castleStone);
  gateTop.position.set(0, 5.8, 8);

  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0x6d28d9,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const bannerL = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.2), bannerMat);
  bannerL.position.set(-4.2, 4.2, 9.35);
  const bannerR = bannerL.clone();
  bannerR.position.x = 4.2;

  castle.add(wallL, wallR, wallBack, gateL, gateR, gateTop, bannerL, bannerR);
  return castle;
}

export function createTreasureChestModel(mats: WorldMaterials): THREE.Group {
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 0.96), mats.wood);
  base.position.y = 0.36;
  base.castShadow = true;

  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.14, 1.02), mats.goldMetal);
  trim.position.y = 0.66;

  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.12), mats.goldMetal);
  lock.position.set(0, 0.56, 0.52);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.72, -0.48);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 0.96), mats.wood);
  lid.position.set(0, 0.17, 0.48);
  lid.castShadow = true;
  const lidBand = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.38, 0.2), mats.goldMetal);
  lidBand.position.set(0, 0.17, 0.48);
  lidPivot.add(lid, lidBand);

  group.add(base, trim, lock, lidPivot);
  group.userData.lidPivot = lidPivot;
  return group;
}

export function createCollectibleModel(
  itemId: string,
  mats: WorldMaterials
): THREE.Group {
  const group = new THREE.Group();

  if (itemId === 'coin') {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), mats.goldMetal);
    coin.rotation.z = Math.PI / 2;
    coin.position.y = 0.65;
    coin.castShadow = true;
    const inner = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 12), mats.goldMetal);
    inner.rotation.y = Math.PI / 2;
    inner.position.y = 0.65;
    group.add(coin, inner);
  } else if (itemId === 'key') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 8, 16), mats.goldMetal);
    ring.position.y = 0.98;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.65, 8), mats.goldMetal);
    shaft.position.y = 0.55;
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.06), mats.goldMetal);
    teeth.position.set(0.12, 0.32, 0);
    group.add(ring, shaft, teeth);
  } else if (itemId === 'diamond') {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mats.crystalBlue);
    gem.scale.set(0.85, 1.3, 0.85);
    gem.position.y = 0.78;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 18), mats.goldMetal);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.78;
    group.add(gem, halo);
  } else if (itemId === 'crystal') {
    const shardMain = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), mats.crystalBlue);
    shardMain.scale.set(0.7, 1.8, 0.7);
    shardMain.position.y = 0.75;
    const shardSide = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mats.crystalPurple);
    shardSide.scale.set(0.6, 1.4, 0.6);
    shardSide.position.set(0.25, 0.55, 0.1);
    shardSide.rotation.z = -0.35;
    group.add(shardMain, shardSide);
  } else if (itemId === 'food') {
    const appleMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.32,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.2,
    });
    const apple = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), appleMat);
    apple.position.y = 0.65;
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.05, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 })
    );
    leaf.position.set(0.12, 1.0, 0);
    leaf.rotation.z = 0.35;
    group.add(apple, leaf);
  } else {
    // potion
    const flaskMat = new THREE.MeshPhysicalMaterial({
      color: 0xf43f5e,
      emissive: 0xbe123c,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      transparent: true,
      opacity: 0.9,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), flaskMat);
    bulb.position.y = 0.55;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.28, 8), flaskMat);
    neck.position.y = 0.88;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.12, 8), mats.wood);
    cork.position.y = 1.04;
    group.add(bulb, neck, cork);
  }

  return group;
}

export function createCloudCluster(): THREE.Group {
  const cloud = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.95,
    flatShading: true,
    transparent: true,
    opacity: 0.88,
  });
  const puffs = [
    [0, 0, 0, 3.6, 1.6, 2.4],
    [-2.4, -0.3, 0.4, 2.4, 1.3, 1.9],
    [2.5, -0.2, -0.3, 2.6, 1.4, 2.0],
  ];
  puffs.forEach(([x, y, z, sx, sy, sz]) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    cloud.add(m);
  });
  return cloud;
}
