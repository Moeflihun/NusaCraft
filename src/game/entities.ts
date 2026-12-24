import * as THREE from 'three';
import { CharacterAppearance, DEFAULT_APPEARANCE, ItemId, ITEMS, NpcDef } from '../../shared/types.ts';

// Crisp floating label sprite rendered via 2D CanvasTexture
export function createLabelSprite(text: string, sub?: string, color = '#f8fafc', bg = 'rgba(15, 20, 26, 0.78)'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = sub ? 72 : 44;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.fillRect(6, 4, canvas.width - 12, canvas.height - 8);
  ctx.strokeRect(6, 4, canvas.width - 12, canvas.height - 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px "Chakra Petch", sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, sub ? 25 : 22);
  if (sub) {
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(sub, canvas.width / 2, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(sub ? 2.2 : 1.7, sub ? 0.62 : 0.36, 1);
  return sprite;
}

// Helper for box mesh with shadows
function box(w: number, h: number, d: number, color: string | number, roughness = 0.78, metalness = 0.05, emissive?: number, emissiveIntensity = 0): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: emissive ?? 0x000000,
    emissiveIntensity,
  });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export interface ZombieRig {
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  eyeMesh: THREE.Mesh;
  bodyMeshes: THREE.Mesh[];
  hpBarFill: THREE.Mesh;
}

export type ZombieVariant = 'biasa' | 'cepat' | 'brute';

// Distinct One-Eyed Zombie (Zombie Bermata 1) composite voxel model
export function createCyclopsZombie(variant: ZombieVariant): ZombieRig {
  const scale = variant === 'brute' ? 1.32 : variant === 'cepat' ? 0.92 : 1.0;
  const skinColor = variant === 'brute' ? '#3d5e37' : variant === 'cepat' ? '#4d7c3f' : '#538246';
  const shirtColor = variant === 'brute' ? '#334155' : variant === 'cepat' ? '#7f1d1d' : '#2563eb';
  const pantsColor = variant === 'brute' ? '#1e293b' : '#312e81';
  const eyeColor = variant === 'brute' ? 0xff2a2a : variant === 'cepat' ? 0xffb703 : 0xef4444;

  const group = new THREE.Group();
  const bodyMeshes: THREE.Mesh[] = [];

  // Legs (pivot at hip y = 0.72)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.72, 0);
  const ll = box(0.24, 0.72, 0.24, pantsColor, 0.88);
  ll.position.y = -0.36;
  leftLeg.add(ll);
  bodyMeshes.push(ll);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.72, 0);
  const rl = box(0.24, 0.72, 0.24, pantsColor, 0.88);
  rl.position.y = -0.36;
  rightLeg.add(rl);
  bodyMeshes.push(rl);

  // Torso
  const torso = box(0.54, 0.68, 0.3, shirtColor, 0.82);
  torso.position.y = 1.06;
  bodyMeshes.push(torso);

  // Armor shoulder plates on Brute
  if (variant === 'brute') {
    const p1 = box(0.22, 0.2, 0.36, '#64748b', 0.4, 0.75);
    p1.position.set(-0.34, 1.32, 0);
    const p2 = box(0.22, 0.2, 0.36, '#64748b', 0.4, 0.75);
    p2.position.set(0.34, 1.32, 0);
    group.add(p1, p2);
    bodyMeshes.push(p1, p2);
  }

  // Arms (outstretched zombie pose, pivot at shoulder)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.39, 1.32, 0);
  const la = box(0.22, 0.68, 0.22, skinColor, 0.85);
  la.position.y = -0.26;
  leftArm.add(la);
  leftArm.rotation.x = -Math.PI * 0.46;
  bodyMeshes.push(la);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.39, 1.32, 0);
  const ra = box(0.22, 0.68, 0.22, skinColor, 0.85);
  ra.position.y = -0.26;
  rightArm.add(ra);
  rightArm.rotation.x = -Math.PI * 0.46;
  bodyMeshes.push(ra);

  // Head with iconic giant single glowing Cyclops Eye
  const head = box(0.52, 0.52, 0.52, skinColor, 0.82);
  head.position.set(0, 1.66, 0);
  bodyMeshes.push(head);

  // Dark brow ridge frame around the single eye
  const brow = box(0.38, 0.1, 0.08, '#1e291e', 0.9);
  brow.position.set(0, 1.80, 0.26);
  const socket = box(0.32, 0.22, 0.06, '#141714', 0.9);
  socket.position.set(0, 1.68, 0.25);
  const eyeMesh = box(0.24, 0.16, 0.06, eyeColor, 0.2, 0.1, eyeColor, 2.6);
  eyeMesh.position.set(0, 1.68, 0.27);
  const pupil = box(0.08, 0.1, 0.04, '#111111', 0.1);
  pupil.position.set(0, 1.68, 0.29);

  // Mouth slit
  const mouth = box(0.22, 0.06, 0.05, '#2b1818', 0.95);
  mouth.position.set(0, 1.50, 0.26);

  // Overhead mini HP bar
  const hpBg = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.08, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x0f172a }),
  );
  hpBg.position.set(0, 2.15, 0);
  const hpBarFill = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.055, 0.03),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  hpBarFill.position.set(0, 2.15, 0.005);

  group.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, brow, socket, eyeMesh, pupil, mouth, hpBg, hpBarFill);
  group.scale.setScalar(scale);

  return { group, leftArm, rightArm, leftLeg, rightLeg, eyeMesh, bodyMeshes, hpBarFill };
}

export interface NpcRig {
  def: NpcDef;
  group: THREE.Group;
  head: THREE.Object3D;
}

export function createNpcModel(def: NpcDef): NpcRig {
  const group = new THREE.Group();
  const legL = box(0.22, 0.68, 0.22, '#2c3540', 0.88);
  legL.position.set(-0.12, 0.34, 0);
  const legR = box(0.22, 0.68, 0.22, '#2c3540', 0.88);
  legR.position.set(0.12, 0.34, 0);

  const torso = box(0.5, 0.68, 0.28, def.coatColor, 0.78);
  torso.position.set(0, 1.02, 0);

  // Accent sash / badge / tie
  const trim = box(0.16, 0.42, 0.31, def.accentColor, 0.6, 0.15);
  trim.position.set(0, 1.08, 0);

  const armL = box(0.18, 0.6, 0.2, def.coatColor, 0.8);
  armL.position.set(-0.34, 1.02, 0);
  const armR = box(0.18, 0.6, 0.2, def.coatColor, 0.8);
  armR.position.set(0.34, 1.02, 0);

  const head = new THREE.Group();
  head.position.set(0, 1.38, 0);
  const face = box(0.46, 0.46, 0.46, '#d9a47a', 0.78);
  face.position.y = 0.23;
  const eyeL = box(0.08, 0.08, 0.04, '#1e293b', 0.2);
  eyeL.position.set(-0.1, 0.25, 0.23);
  const eyeR = box(0.08, 0.08, 0.04, '#1e293b', 0.2);
  eyeR.position.set(0.1, 0.25, 0.23);
  head.add(face, eyeL, eyeR);

  if (def.hatColor) {
    const hat = box(0.54, 0.14, 0.54, def.hatColor, 0.75);
    hat.position.y = 0.48;
    head.add(hat);
    if (def.role === 'petani' || def.role === 'peternak') {
      const brim = box(0.76, 0.05, 0.76, def.hatColor, 0.85);
      brim.position.y = 0.42;
      head.add(brim);
    }
  } else {
    const hair = box(0.48, 0.14, 0.48, '#291d14', 0.85);
    hair.position.y = 0.44;
    head.add(hair);
  }

  const label = createLabelSprite(def.name, def.roleLabel, '#fde68a');
  label.position.set(0, 2.38, 0);

  group.add(legL, legR, torso, trim, armL, armR, head, label);
  return { def, group, head };
}

export interface RemoteAvatarRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftArm: THREE.Object3D;
  handSocket: THREE.Group;
  headGroup: THREE.Group;
  label?: THREE.Sprite;
}

export function createCustomizablePlayerAvatar(
  appearance: CharacterAppearance = DEFAULT_APPEARANCE,
  name = 'Petualang',
  showLabel = true,
): RemoteAvatarRig {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();

  // Body shape ratios
  const widthMap = {
    ramping: 0.84,
    standar: 1.0,
    tegap: 1.24,
    pendek: 1.06,
  } as const;
  const heightMap = {
    ramping: 1.02,
    standar: 1.0,
    tegap: 1.03,
    pendek: 0.86,
  } as const;

  const wScale = widthMap[appearance.bodyShape] ?? 1.0;
  const hScale = (heightMap[appearance.bodyShape] ?? 1.0) * (appearance.heightScale || 1.0);

  const torsoW = 0.5 * wScale;
  const torsoD = 0.28 * (0.92 + (wScale - 1) * 0.6);
  const armW = 0.18 * (0.9 + (wScale - 1) * 0.45);
  const legW = 0.21 * (0.92 + (wScale - 1) * 0.45);

  const legLen = 0.7;
  const shoeH = 0.15;

  // Legs (pivot at hip)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-torsoW * 0.26, legLen, 0);
  const ll = box(legW, legLen - shoeH, legW, appearance.pantsColor, 0.84);
  ll.position.y = -(legLen - shoeH) / 2;
  const shoeL = box(legW + 0.02, shoeH, legW + 0.07, appearance.shoeColor, 0.68);
  shoeL.position.set(0, -legLen + shoeH / 2, 0.025);
  leftLeg.add(ll, shoeL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(torsoW * 0.26, legLen, 0);
  const rl = box(legW, legLen - shoeH, legW, appearance.pantsColor, 0.84);
  rl.position.y = -(legLen - shoeH) / 2;
  const shoeR = box(legW + 0.02, shoeH, legW + 0.07, appearance.shoeColor, 0.68);
  shoeR.position.set(0, -legLen + shoeH / 2, 0.025);
  rightLeg.add(rl, shoeR);

  // Torso & Outfit style details
  const isArmor = appearance.outfitStyle === 'zirah';
  const torso = box(
    torsoW,
    0.68,
    torsoD,
    appearance.shirtColor,
    isArmor ? 0.34 : 0.78,
    isArmor ? 0.72 : 0.06,
  );
  torso.position.y = 1.04;
  bodyRoot.add(torso);

  if (appearance.outfitStyle === 'jaket') {
    const zip = box(0.06, 0.68, torsoD + 0.02, appearance.accentColor, 0.5, 0.3);
    zip.position.set(0, 1.04, 0);
    const collar = box(torsoW + 0.04, 0.1, torsoD + 0.04, appearance.accentColor, 0.7);
    collar.position.set(0, 1.35, 0);
    bodyRoot.add(zip, collar);
  } else if (appearance.outfitStyle === 'zirah') {
    const plate = box(torsoW + 0.05, 0.44, torsoD + 0.06, '#94a3b8', 0.28, 0.82);
    plate.position.set(0, 1.12, 0);
    const crest = box(0.18, 0.18, torsoD + 0.09, appearance.accentColor, 0.4, 0.4);
    crest.position.set(0, 1.16, 0);
    const pL = box(armW + 0.08, 0.16, torsoD + 0.08, '#cbd5e1', 0.25, 0.85);
    pL.position.set(-(torsoW / 2 + armW / 2), 1.34, 0);
    const pR = pL.clone();
    pR.position.x = torsoW / 2 + armW / 2;
    bodyRoot.add(plate, crest, pL, pR);
  } else if (appearance.outfitStyle === 'medis') {
    const coat = box(torsoW + 0.04, 0.86, torsoD + 0.03, '#f8fafc', 0.8);
    coat.position.set(0, 0.95, 0);
    const crossV = box(0.06, 0.18, 0.04, '#dc2626', 0.5);
    crossV.position.set(torsoW * 0.22, 1.18, torsoD / 2 + 0.02);
    const crossH = box(0.16, 0.06, 0.04, '#dc2626', 0.5);
    crossH.position.set(torsoW * 0.22, 1.18, torsoD / 2 + 0.02);
    bodyRoot.add(coat, crossV, crossH);
  } else if (appearance.outfitStyle === 'kerja') {
    const belt = box(torsoW + 0.04, 0.1, torsoD + 0.05, '#422006', 0.82);
    belt.position.set(0, 0.76, 0);
    const buckle = box(0.12, 0.11, 0.06, appearance.accentColor, 0.3, 0.8);
    buckle.position.set(0, 0.76, torsoD / 2 + 0.02);
    const strapL = box(0.08, 0.68, torsoD + 0.03, appearance.accentColor, 0.82);
    strapL.position.set(-torsoW * 0.26, 1.04, 0);
    const strapR = strapL.clone();
    strapR.position.x = torsoW * 0.26;
    bodyRoot.add(belt, buckle, strapL, strapR);
  } else if (appearance.outfitStyle === 'jubah') {
    const cape = box(torsoW + 0.06, 1.05, 0.06, appearance.accentColor, 0.86);
    cape.position.set(0, 0.88, -(torsoD / 2 + 0.04));
    cape.rotation.x = 0.09;
    const clasp = box(0.16, 0.08, 0.06, '#fde047', 0.28, 0.82);
    clasp.position.set(0, 1.32, torsoD / 2 + 0.02);
    bodyRoot.add(cape, clasp);
  } else {
    // Kaos simple stripe
    const stripe = box(torsoW + 0.02, 0.12, torsoD + 0.02, appearance.accentColor, 0.8);
    stripe.position.set(0, 1.08, 0);
    bodyRoot.add(stripe);
  }

  // Arms (pivot at shoulder)
  const shoulderX = torsoW / 2 + armW / 2 + 0.01;
  const sleeveColor = appearance.outfitStyle === 'medis' ? '#f8fafc' : appearance.shirtColor;

  const leftArm = new THREE.Group();
  leftArm.position.set(-shoulderX, 1.32, 0);
  const laSleeve = box(armW, 0.36, armW, sleeveColor, isArmor ? 0.36 : 0.8, isArmor ? 0.65 : 0.05);
  laSleeve.position.y = -0.14;
  const laHand = box(armW - 0.01, 0.26, armW - 0.01, appearance.skinColor, 0.78);
  laHand.position.y = -0.45;
  leftArm.add(laSleeve, laHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(shoulderX, 1.32, 0);
  const raSleeve = box(armW, 0.36, armW, sleeveColor, isArmor ? 0.36 : 0.8, isArmor ? 0.65 : 0.05);
  raSleeve.position.y = -0.14;
  const raHand = box(armW - 0.01, 0.26, armW - 0.01, appearance.skinColor, 0.78);
  raHand.position.y = -0.45;
  const handSocket = new THREE.Group();
  handSocket.position.set(0, -0.52, 0.24);
  handSocket.rotation.x = Math.PI * 0.42;
  rightArm.add(raSleeve, raHand, handSocket);

  // Head & Face
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.4, 0);
  const head = box(0.46, 0.46, 0.46, appearance.skinColor, 0.78);
  head.position.y = 0.23;
  const eyeL = box(0.075, 0.075, 0.03, '#1e293b', 0.2);
  eyeL.position.set(-0.1, 0.25, 0.23);
  const eyeR = box(0.075, 0.075, 0.03, '#1e293b', 0.2);
  eyeR.position.set(0.1, 0.25, 0.23);
  const smile = box(0.16, 0.04, 0.02, '#7c4b3a', 0.85);
  smile.position.set(0, 0.13, 0.23);
  headGroup.add(head, eyeL, eyeR, smile);

  // Hair / Hat Style
  if (appearance.headStyle === 'pendek') {
    const top = box(0.49, 0.14, 0.49, appearance.hairColor, 0.85);
    top.position.y = 0.45;
    const back = box(0.49, 0.24, 0.12, appearance.hairColor, 0.85);
    back.position.set(0, 0.3, -0.2);
    headGroup.add(top, back);
  } else if (appearance.headStyle === 'panjang') {
    const top = box(0.5, 0.15, 0.5, appearance.hairColor, 0.85);
    top.position.y = 0.45;
    const back = box(0.5, 0.58, 0.14, appearance.hairColor, 0.85);
    back.position.set(0, 0.15, -0.21);
    const sideL = box(0.09, 0.38, 0.34, appearance.hairColor, 0.85);
    sideL.position.set(-0.24, 0.22, -0.02);
    const sideR = sideL.clone();
    sideR.position.x = 0.24;
    headGroup.add(top, back, sideL, sideR);
  } else if (appearance.headStyle === 'topi_petualang') {
    const cap = box(0.5, 0.16, 0.5, appearance.hairColor, 0.78);
    cap.position.y = 0.46;
    const brim = box(0.46, 0.05, 0.26, appearance.hairColor, 0.8);
    brim.position.set(0, 0.39, 0.27);
    headGroup.add(cap, brim);
  } else if (appearance.headStyle === 'helm_besi') {
    const helm = box(0.54, 0.34, 0.54, '#94a3b8', 0.26, 0.85);
    helm.position.y = 0.38;
    const crest = box(0.1, 0.18, 0.46, appearance.accentColor, 0.45);
    crest.position.y = 0.56;
    const visor = box(0.48, 0.09, 0.08, '#0f172a', 0.3, 0.7);
    visor.position.set(0, 0.31, 0.27);
    headGroup.add(helm, crest, visor);
  } else if (appearance.headStyle === 'topi_jerami') {
    const crown = box(0.46, 0.18, 0.46, '#eab308', 0.88);
    crown.position.y = 0.49;
    const ribbon = box(0.48, 0.07, 0.48, appearance.accentColor, 0.75);
    ribbon.position.y = 0.43;
    const brim = box(0.84, 0.05, 0.84, '#d4a73b', 0.9);
    brim.position.y = 0.4;
    headGroup.add(crown, ribbon, brim);
  } else if (appearance.headStyle === 'bandana') {
    const hair = box(0.48, 0.16, 0.48, appearance.hairColor, 0.86);
    hair.position.y = 0.45;
    const band = box(0.5, 0.1, 0.5, appearance.accentColor, 0.72);
    band.position.y = 0.37;
    const knot = box(0.14, 0.22, 0.08, appearance.accentColor, 0.72);
    knot.position.set(0, 0.26, -0.27);
    knot.rotation.x = 0.35;
    headGroup.add(hair, band, knot);
  }

  bodyRoot.add(leftLeg, rightLeg, leftArm, rightArm, headGroup);
  bodyRoot.scale.set(1, hScale, 1);
  group.add(bodyRoot);

  let label: THREE.Sprite | undefined;
  if (showLabel) {
    label = createLabelSprite(name, undefined, '#38bdf8');
    label.position.set(0, 2.25 * hScale, 0);
    group.add(label);
  }

  return { group, bodyRoot, leftLeg, rightLeg, leftArm, rightArm, handSocket, headGroup, label };
}

export function createRemotePlayerAvatar(
  name: string,
  color: string,
  appearance?: CharacterAppearance,
): RemoteAvatarRig {
  const app: CharacterAppearance = appearance ?? { ...DEFAULT_APPEARANCE, shirtColor: color };
  return createCustomizablePlayerAvatar(app, name, true);
}

export interface AnimalRig {
  group: THREE.Group;
  kind: 'sapi' | 'ayam' | 'domba' | 'ikan' | 'kuda' | 'banteng';
  legs: THREE.Object3D[];
  head?: THREE.Object3D;
}

export function createAnimalModel(kind: AnimalRig['kind']): AnimalRig {
  const group = new THREE.Group();
  const legs: THREE.Object3D[] = [];

  if (kind === 'sapi') {
    const body = box(0.75, 0.68, 1.25, '#f1f5f9', 0.88);
    body.position.set(0, 0.82, 0);
    const spot1 = box(0.77, 0.36, 0.45, '#3b281c', 0.9);
    spot1.position.set(0, 0.88, 0.18);
    const head = box(0.5, 0.48, 0.48, '#f1f5f9', 0.85);
    head.position.set(0, 1.06, 0.74);
    const snout = box(0.36, 0.2, 0.12, '#fda4af', 0.75);
    snout.position.set(0, 0.96, 0.98);
    const hornL = box(0.08, 0.18, 0.08, '#d6d3d1', 0.6);
    hornL.position.set(-0.22, 1.32, 0.68);
    const hornR = hornL.clone();
    hornR.position.x = 0.22;
    [[-0.24, -0.4], [0.24, -0.4], [-0.24, 0.4], [0.24, 0.4]].forEach(([lx, lz]) => {
      const leg = box(0.2, 0.48, 0.2, '#473123', 0.9);
      leg.position.set(lx, 0.24, lz);
      legs.push(leg);
      group.add(leg);
    });
    group.add(body, spot1, head, snout, hornL, hornR);
    return { group, kind, legs, head };
  }

  if (kind === 'domba') {
    const wool = box(0.68, 0.56, 0.9, '#e7e5e4', 0.95);
    wool.position.set(0, 0.66, 0);
    const head = box(0.36, 0.34, 0.38, '#44403c', 0.85);
    head.position.set(0, 0.86, 0.56);
    [[-0.2, -0.3], [0.2, -0.3], [-0.2, 0.3], [0.2, 0.3]].forEach(([lx, lz]) => {
      const leg = box(0.14, 0.38, 0.14, '#292524', 0.9);
      leg.position.set(lx, 0.19, lz);
      legs.push(leg);
      group.add(leg);
    });
    group.add(wool, head);
    return { group, kind, legs, head };
  }

  if (kind === 'ayam') {
    const body = box(0.32, 0.3, 0.42, '#f8fafc', 0.88);
    body.position.set(0, 0.32, 0);
    const comb = box(0.08, 0.12, 0.16, '#dc2626', 0.7);
    comb.position.set(0, 0.52, 0.18);
    const beak = box(0.12, 0.08, 0.12, '#f59e0b', 0.6);
    beak.position.set(0, 0.38, 0.26);
    const l1 = box(0.06, 0.18, 0.06, '#eab308', 0.7);
    l1.position.set(-0.08, 0.09, 0);
    const l2 = l1.clone();
    l2.position.x = 0.08;
    legs.push(l1, l2);
    group.add(body, comb, beak, l1, l2);
    return { group, kind, legs };
  }

  if (kind === 'ikan') {
    const col = Math.random() > 0.45 ? '#f97316' : '#38bdf8';
    const body = box(0.16, 0.22, 0.48, col, 0.35, 0.2);
    const tail = box(0.06, 0.18, 0.2, '#fef08a', 0.4);
    tail.position.set(0, 0, -0.32);
    const fin = box(0.28, 0.04, 0.16, '#fef08a', 0.4);
    fin.position.set(0, 0.02, 0.04);
    group.add(body, tail, fin);
    return { group, kind, legs: [tail] };
  }

  // Mountable vehicle animals: Kuda (Horse) & Banteng (Armored Ox)
  const isHorse = kind === 'kuda';
  const coat = isHorse ? '#8b5a2b' : '#374151';
  const trim = isHorse ? '#422006' : '#b91c1c';
  const body = box(0.76, 0.68, 1.56, coat, 0.82);
  body.position.set(0, 1.05, 0);

  // Saddle & blanket
  const saddle = box(0.8, 0.14, 0.68, trim, 0.65);
  saddle.position.set(0, 1.42, -0.05);
  const stirrupL = box(0.08, 0.32, 0.08, '#cbd5e1', 0.3, 0.8);
  stirrupL.position.set(-0.42, 1.15, 0);
  const stirrupR = stirrupL.clone();
  stirrupR.position.x = 0.42;

  // Neck & Head
  const head = new THREE.Group();
  head.position.set(0, 1.38, 0.72);
  const neck = box(0.36, 0.62, 0.38, coat, 0.82);
  neck.position.set(0, 0.18, 0.08);
  neck.rotation.x = 0.32;
  const skull = box(0.38, 0.36, 0.62, coat, 0.82);
  skull.position.set(0, 0.48, 0.32);
  const mane = box(0.1, 0.65, 0.14, '#1c1917', 0.9);
  mane.position.set(0, 0.25, -0.1);
  head.add(neck, skull, mane);

  if (!isHorse) {
    const hornL = box(0.1, 0.34, 0.1, '#f5f5f4', 0.55);
    hornL.position.set(-0.24, 0.62, 0.25);
    hornL.rotation.z = 0.5;
    const hornR = hornL.clone();
    hornR.position.x = 0.24;
    hornR.rotation.z = -0.5;
    head.add(hornL, hornR);
  }

  // Tail
  const tail = box(0.14, 0.56, 0.14, '#1c1917', 0.9);
  tail.position.set(0, 0.95, -0.84);
  tail.rotation.x = -0.25;

  // Long articulated legs
  [[-0.26, -0.58], [0.26, -0.58], [-0.26, 0.58], [0.26, 0.58]].forEach(([lx, lz]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.76, lz);
    const leg = box(0.2, 0.76, 0.2, coat, 0.85);
    leg.position.y = -0.38;
    const hoof = box(0.22, 0.14, 0.22, '#1c1917', 0.55);
    hoof.position.y = -0.7;
    pivot.add(leg, hoof);
    legs.push(pivot);
    group.add(pivot);
  });

  const label = createLabelSprite(isHorse ? 'Kuda' : 'Banteng', '[E] Tunggangi', '#fde047');
  label.position.set(0, 2.35, 0);
  label.scale.set(1.5, 0.48, 1);

  group.add(body, saddle, stirrupL, stirrupR, head, tail, label);
  return { group, kind, legs, head };
}

export function createBaseCoreCrystal(): { group: THREE.Group; crystal: THREE.Mesh; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    metalness: 0.65,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), crystalMat);
  crystal.position.y = 1.6;
  crystal.castShadow = true;

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.6,
    roughness: 0.25,
    metalness: 0.85,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 8, 24), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.6;

  group.add(crystal, ring);
  return { group, crystal, ring };
}

// First-person held item viewmodel
export function buildViewmodelForItem(itemId: ItemId | null): THREE.Group {
  const g = new THREE.Group();
  if (!itemId) {
    // Simple voxel hand
    const hand = box(0.18, 0.18, 0.42, '#d9a47a', 0.78);
    g.add(hand);
    return g;
  }
  const def = ITEMS[itemId];
  if (def.toolType === 'sword') {
    const hilt = box(0.06, 0.22, 0.06, '#5c3c1e', 0.85);
    const guard = box(0.24, 0.06, 0.08, '#94a3b8', 0.35, 0.8);
    guard.position.y = 0.12;
    const blade = box(0.1, 0.62, 0.04, def.color, 0.2, 0.82);
    blade.position.y = 0.46;
    g.add(hilt, guard, blade);
  } else if (def.toolType === 'pick' || def.toolType === 'axe') {
    const shaft = box(0.06, 0.62, 0.06, '#7a522c', 0.85);
    const head = box(def.toolType === 'pick' ? 0.48 : 0.28, def.toolType === 'pick' ? 0.1 : 0.26, 0.09, def.color, 0.25, 0.75);
    head.position.set(def.toolType === 'axe' ? 0.1 : 0, 0.26, 0);
    g.add(shaft, head);
  } else if (def.toolType === 'bow') {
    const wood = box(0.06, 0.68, 0.08, '#7a4d26', 0.8);
    const str = box(0.02, 0.66, 0.02, '#e2e8f0', 0.5);
    str.position.z = -0.14;
    g.add(wood, str);
  } else if (def.toolType === 'rod') {
    const rod = box(0.04, 0.75, 0.04, '#8b5e34', 0.8);
    const line = box(0.015, 0.45, 0.015, '#e2e8f0', 0.4);
    line.position.set(0, 0.2, 0.25);
    g.add(rod, line);
  } else if (def.category === 'block') {
    const cube = box(0.32, 0.32, 0.32, def.color, 0.78);
    g.add(cube);
  } else {
    const item = box(0.22, 0.22, 0.22, def.color, 0.6);
    g.add(item);
  }
  return g;
}
