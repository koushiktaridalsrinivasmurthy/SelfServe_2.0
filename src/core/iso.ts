import * as THREE from 'three';

/**
 * Isometric mapping shared by the 3D scene, the 2D overlay and the camera.
 *
 * The reference build (Canvas 2D) projects world (u, v, z) to "reference pixels":
 *     P(u,v,z) = [(u+v)*26, (v-u)*13 - z*24]
 * We keep that space as the camera's coordinate system so all coordinates, zoom
 * factors and module focus points from the reference port 1:1.
 *
 * Three.js world: X = u, Y = z * SZ, Z = v.
 * An orthographic camera with right = (1,0,1)/√2 and up = (b, c, -b) reproduces P exactly
 * when heights are scaled by SZ (the reference squashes heights slightly vs a true ortho view).
 */
export const PX = 26 * Math.SQRT2;            // reference px per world unit along the camera's right axis (36.77)
export const SZ = 24 / (PX * Math.sqrt(0.75)); // height scale so z projects to 24 px/unit (≈ 0.7537)

export const RIGHT = new THREE.Vector3(1, 0, 1).normalize();
export const UP = new THREE.Vector3(13 / PX, Math.sqrt(0.75), -13 / PX).normalize();
export const BACK = new THREE.Vector3().crossVectors(RIGHT, UP).normalize(); // points from scene toward viewer

/** Reference-pixel projection (same as the HTML reference). */
export function P(u: number, v: number, z = 0): [number, number] {
  return [(u + v) * 26, (v - u) * 13 - z * 24];
}

/** Ground point (z = 0) that projects to reference pixel (x, y). */
export function groundFromRef(x: number, y: number): [number, number] {
  const s = x / 26, d = y / 13; // s = u+v, d = v-u
  return [(s - d) / 2, (s + d) / 2];
}

/** World (u,v,z) to Three.js position. */
export function W(u: number, v: number, z = 0, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(u, z * SZ, v);
}
