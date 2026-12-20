import * as THREE from 'three';

/**
 * Solid cap for a body mesh cut by a clipping plane (2026-12-20). The cut end used to be faked by colouring
 * the mesh's inside near the cut, so looking straight down the arm showed through it and out of the wound
 * opening (Lance: "a weird hole in the arm"). This slices the mesh's triangles with the plane, joins the
 * crossing segments into closed outlines and fills each one.
 */

/** Endpoints closer than this (scene units) are treated as the same point when joining segments. */
const WELD_DISTANCE = 1e-4;

type Segment = [THREE.Vector3, THREE.Vector3];

/** Segments where the mesh's triangles cross the plane. */
function sliceSegments(positions: ArrayLike<number>, indices: ArrayLike<number> | null, plane: THREE.Plane): Segment[] {
  const segments: Segment[] = [];
  const count = indices ? indices.length : positions.length / 3;
  const vertex = (k: number) => {
    const i = indices ? indices[k] : k;
    return new THREE.Vector3(positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]);
  };
  for (let k = 0; k + 2 < count; k += 3) {
    const corners = [vertex(k), vertex(k + 1), vertex(k + 2)];
    const distances = corners.map((p) => plane.distanceToPoint(p));
    const crossings: THREE.Vector3[] = [];
    for (let e = 0; e < 3; e++) {
      const a = distances[e];
      const b = distances[(e + 1) % 3];
      if ((a < 0 && b >= 0) || (a >= 0 && b < 0)) {
        crossings.push(corners[e].clone().lerp(corners[(e + 1) % 3], a / (a - b)));
      }
    }
    if (crossings.length === 2) segments.push([crossings[0], crossings[1]]);
  }
  return segments;
}

/** Joins segments end to end into closed loops; open chains (mesh holes on the plane) are dropped. */
function joinLoops(segments: Segment[]): THREE.Vector3[][] {
  const key = (p: THREE.Vector3) => `${Math.round(p.x / WELD_DISTANCE)},${Math.round(p.y / WELD_DISTANCE)},${Math.round(p.z / WELD_DISTANCE)}`;
  const byEnd = new Map<string, number[]>();
  segments.forEach(([a, b], i) => {
    for (const p of [a, b]) {
      const list = byEnd.get(key(p)) ?? [];
      list.push(i);
      byEnd.set(key(p), list);
    }
  });
  const used = new Array(segments.length).fill(false);
  const loops: THREE.Vector3[][] = [];
  for (let start = 0; start < segments.length; start++) {
    if (used[start]) continue;
    used[start] = true;
    const loop = [segments[start][0]];
    let current = segments[start][1];
    let closed = false;
    for (let guard = 0; guard < segments.length; guard++) {
      if (key(current) === key(loop[0])) {
        closed = true;
        break;
      }
      loop.push(current);
      const next = (byEnd.get(key(current)) ?? []).find((i) => !used[i]);
      if (next === undefined) break;
      used[next] = true;
      const [a, b] = segments[next];
      current = key(a) === key(current) ? b : a;
    }
    if (closed && loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/** Filled cap geometry on `plane` for the given mesh, or null when the plane does not cut it in a closed outline. */
export function cutCapGeometry(positions: ArrayLike<number>, indices: ArrayLike<number> | null, plane: THREE.Plane): THREE.BufferGeometry | null {
  const loops = joinLoops(sliceSegments(positions, indices, plane));
  if (!loops.length) return null;
  // 2D basis on the plane.
  const normal = plane.normal.clone().normalize();
  const u = new THREE.Vector3().crossVectors(normal, Math.abs(normal.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const v = new THREE.Vector3().crossVectors(normal, u);
  const vertices: number[] = [];
  for (const loop of loops) {
    const flat = loop.map((p) => new THREE.Vector2(p.dot(u), p.dot(v)));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) {
      for (const i of [a, b, c]) vertices.push(loop[i].x, loop[i].y, loop[i].z);
    }
  }
  if (!vertices.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Total area of a non-indexed triangle geometry (for tests and checks). */
export function geometryArea(geometry: THREE.BufferGeometry): number {
  const p = geometry.getAttribute('position');
  let area = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  return area;
}
