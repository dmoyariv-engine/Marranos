import * as THREE from 'three';
import { BUMP, patch } from '../gfx';

export interface PigUniforms {
  /** Tono de piel propio de cada marrano. */
  uSkin: { value: THREE.Color };
  /** x: hollín, y: destello de golpe, z: veneno, w: congelado o dormido. */
  uState: { value: THREE.Vector4 };
  uRim: { value: THREE.Color };
  uFade: { value: number };
}

export const pigUniforms = (): PigUniforms => ({
  uSkin: { value: new THREE.Color('#ffffff') }, uState: { value: new THREE.Vector4(0, 0, 0, 0) }, uRim: { value: new THREE.Color('#ffe9cf') }, uFade: { value: 1 },
});

/** Material único: tela, piel, metal y ojos se distinguen por atributo. */
export function pigMaterial(u: PigUniforms): THREE.MeshStandardMaterial {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, envMapIntensity: 0.5 }), {
    uniforms: u as unknown as Record<string, THREE.IUniform>,
    vpars: 'attribute vec2 aMat; varying vec2 vMat; varying vec3 vOp; varying vec3 vOn;',
    vertex: 'vMat = aMat; vOp = position; vOn = normal;',
    fpars: /* glsl */`
      varying vec2 vMat; varying vec3 vOp; varying vec3 vOn; uniform vec3 uSkin, uRim; uniform vec4 uState; uniform float uFade; float gBump; float gKind; float gSkinK;
      ${BUMP}`,
    color: /* glsl */`
      if (uFade < 0.999) { vec2 fp = floor(mod(gl_FragCoord.xy, 4.0)); float th = fract((fp.x * 0.25 + fp.y * 0.0625 + fp.x * fp.y * 0.31) + 0.03); if (th > uFade) discard; }
      gKind = floor(vMat.y + 0.5);
      gSkinK = step(0.5, gKind) * step(gKind, 1.5);
      vec3 aw = abs(vOn); aw /= aw.x + aw.y + aw.z + 1e-4;
      vec4 w1 = texture2D(tNoise, vOp.zy * 1.7) * aw.x + texture2D(tNoise, vOp.xz * 1.7) * aw.y + texture2D(tNoise, vOp.xy * 1.7) * aw.z;
      vec4 w2 = texture2D(tNoise, vOp.zy * 5.0) * aw.x + texture2D(tNoise, vOp.xz * 5.0) * aw.y + texture2D(tNoise, vOp.xy * 5.0) * aw.z;
      float cloth = step(gKind, 0.5);
      diffuseColor.rgb *= mix(vec3(1.0), uSkin, gSkinK);
      diffuseColor.rgb *= 1.0 + (w1.r - 0.5) * (cloth * 0.3 + gSkinK * 0.12) + (w2.g - 0.5) * cloth * 0.22;
      gBump = cloth * (w1.r * 0.012 + w2.r * 0.004) + gSkinK * w1.r * 0.004;
      // Hollín y barro que se acumulan con el daño.
      float soot = smoothstep(1.0 - uState.x, 1.25 - uState.x, w1.r * 0.7 + w2.r * 0.45) * step(0.01, uState.x) * step(gKind, 2.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.045, 0.04), soot * 0.78);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.45, 1.15, 0.35) + vec3(0.02, 0.09, 0.0), uState.z * gSkinK * 0.85);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))) * vec3(0.8, 0.95, 1.25), uState.w * 0.5);`,
    rough: 'roughnessFactor = clamp(vMat.x + (w1.g - 0.5) * 0.2, 0.06, 1.0);',
    normal: 'normal = bumpN(-vViewPosition, normal, gBump, 1.0);',
    emissive: /* glsl */`
      if (gKind > 3.5) totalEmissiveRadiance += diffuseColor.rgb * 1.1;
      totalEmissiveRadiance += vec3(1.0, 0.85, 0.7) * uState.y;`,
    light: /* glsl */`
      {
        // Borde luminoso: recorta la figura contra el fondo y da aire de carne o de fieltro.
        float nv = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float up = 0.55 + 0.45 * (inverseTransformDirection(normal, viewMatrix)).y;
        outgoingLight += diffuseColor.rgb * uRim * nv * nv * nv * up * mix(0.55, 1.0, gSkinK);
        if (gKind > 1.5 && gKind < 2.5) outgoingLight += diffuseColor.rgb * nv * 0.25;
      }`,
  }, 'marrano');
}
