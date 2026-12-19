import * as THREE from 'three';

/**
 * Needle geometry that comes to a point (Lance, 2026-12-19: "why is the needle not needle shaped? It
 * doesn't seem to come to a point"). A tube along the needle's arc whose radius narrows over the last
 * TIP_TAPER_SHARE of its length to a sharp tip; the swage end keeps full width.
 */
export const TIP_TAPER_SHARE = 0.18;
/** Radius left at the very tip, as a share of the body radius (keeps the mesh well formed). */
export const TIP_RADIUS_SHARE = 0.02;

/** Radius scale at `u` along the needle (0 = swage, 1 = tip). */
export function needleRadiusScale(u: number): number {
  const start = 1 - TIP_TAPER_SHARE;
  if (u <= start) return 1;
  const t = Math.min(1, (u - start) / TIP_TAPER_SHARE);
  // Slightly convex taper, like a real taper point.
  return Math.max(TIP_RADIUS_SHARE, Math.sqrt(1 - t));
}

export function taperedNeedleGeometry(points: THREE.Vector3[], radius: number, radialSegments: number, tubularSegments = 64): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  const position = geometry.attributes.position;
  const ring = radialSegments + 1;
  const vertex = new THREE.Vector3();
  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    const centre = curve.getPointAt(u);
    const scale = needleRadiusScale(u);
    for (let j = 0; j < ring; j++) {
      const index = i * ring + j;
      vertex.fromBufferAttribute(position, index).sub(centre).multiplyScalar(scale).add(centre);
      position.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}
