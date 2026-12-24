import * as THREE from 'three';
import type { V3 } from './sculpt';

/** Huesos del marrano. Mira hacia −Z; su derecha es +X. */
export const B = {
  root: 0, hips: 1, spine: 2, chest: 3, head: 4, jaw: 5, earL: 6, earR: 7, eyeL: 8, eyeR: 9, pupL: 10, pupR: 11, lidL: 12, lidR: 13, browL: 14, browR: 15,
  armL: 16, foreL: 17, handL: 18, armR: 19, foreR: 20, handR: 21, legL: 22, shinL: 23, footL: 24, legR: 25, shinR: 26, footR: 27, tail: 28, hat: 29, venda: 30, pack: 31,
} as const;
export const BONES = 32;

const at = (parent: number, x: number, y: number, z: number, s?: V3): { parent: number; p: V3; s?: V3 } => ({ parent, p: [x, y, z], ...(s ? { s } : {}) });

export const EYE_SCALE: V3 = [0.93, 1.2, 0.86];

/** Posición de reposo de cada hueso, en absoluto. */
export const REST: readonly { parent: number; p: V3; s?: V3 }[] = [
  at(-1, 0, 0, 0), at(B.root, 0, 0.4, 0.01), at(B.hips, 0, 0.5, 0), at(B.spine, 0, 0.66, 0), at(B.chest, 0, 0.83, -0.01),
  at(B.head, 0, 0.955, -0.08), at(B.head, -0.165, 1.26, 0.03), at(B.head, 0.165, 1.26, 0.03),
  at(B.head, -0.083, 1.155, -0.185, EYE_SCALE), at(B.head, 0.083, 1.155, -0.185, EYE_SCALE), at(B.eyeL, -0.083, 1.155, -0.185), at(B.eyeR, 0.083, 1.155, -0.185),
  at(B.eyeL, -0.083, 1.155, -0.185), at(B.eyeR, 0.083, 1.155, -0.185), at(B.head, -0.09, 1.262, -0.212), at(B.head, 0.09, 1.262, -0.212),
  at(B.chest, -0.21, 0.735, 0), at(B.armL, -0.325, 0.61, 0), at(B.foreL, -0.415, 0.5, -0.012),
  at(B.chest, 0.21, 0.735, 0), at(B.armR, 0.325, 0.61, 0), at(B.foreR, 0.415, 0.5, -0.012),
  at(B.hips, -0.115, 0.33, 0.01), at(B.legL, -0.125, 0.2, 0), at(B.shinL, -0.13, 0.075, 0.005),
  at(B.hips, 0.115, 0.33, 0.01), at(B.legR, 0.125, 0.2, 0), at(B.shinR, 0.13, 0.075, 0.005),
  at(B.hips, 0, 0.47, 0.235), at(B.head, 0, 1.315, 0.02), at(B.head, 0, 1.135, 0), at(B.chest, 0, 0.68, 0.19),
];

export interface Rig { bones: THREE.Bone[]; skeleton: THREE.Skeleton }

let inverses: THREE.Matrix4[] | null = null;

export function makeRig(): Rig {
  const bones = REST.map(() => new THREE.Bone());
  REST.forEach((r, i) => {
    const b = bones[i]!, up = r.parent >= 0 ? REST[r.parent]! : null;
    b.position.set(r.p[0] - (up?.p[0] ?? 0), r.p[1] - (up?.p[1] ?? 0), r.p[2] - (up?.p[2] ?? 0));
    if (r.s) b.scale.set(...r.s);
    if (r.parent >= 0) bones[r.parent]!.add(b);
  });
  if (!inverses) {
    bones[0]!.updateMatrixWorld(true);
    inverses = bones.map((b) => b.matrixWorld.clone().invert());
  }
  return { bones, skeleton: new THREE.Skeleton(bones, inverses) };
}
