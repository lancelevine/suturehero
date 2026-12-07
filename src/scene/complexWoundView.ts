/**
 * Shows a generated complex wound (`woundShape=stellate|jagged|curved|random`, tissue/woundLayout.ts) as one
 * continuous skin surface over the practice strip with the wound cut into it (tissue/cutSkinMesh.ts), lying just
 * on top of the pad. Needle passes follow its cuts (tissue/woundGeometry.ts); completed stitches across the cut pull it closed.
 * Rebuilt whenever the shown skin shape changes (body meshes load after the page).
 */
import { activeChart, chartForLayout, setActiveChart, woundModelRequested } from '../tissue/woundChart';
import { complexWound, setActiveWound, stitchClosure } from '../tissue/woundGeometry';
import * as THREE from 'three';
import { buildCutSkin, layoutLimbs, type CutSkinGeometry } from '../tissue/cutSkinMesh';
import { TISSUE_LAYERS } from '../tissue/anatomy';
import { PAD_HALF_LENGTH, PAD_HALF_WIDTH } from '../tissue/padGeometry';
import { activeSkinDrop, skinShapeVersion } from '../tissue/siteCurvature';
import { gapeShapeFor, woundLayoutRequested, type WoundLayout } from '../tissue/woundLayout';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import { meshBodyRequested, STRIP_HALF_WIDTH, stripClippingPlanes, TEXTURE_TILE_WIDTH } from './MeshBodyPart';

/** The cut skin sits this far above the pad top (scene units) so it draws over the old straight wound. */
const LIFT = 0.002;
/** How far the cut goes into the fat below the dermis (mm; a full-thickness laceration shows fat in its floor). */
const FAT_CUT_MM = 4;
/** Depth of the cut: through the dermis into the fat, never past the fat (scene units). */
const CUT_DEPTH = TISSUE_LAYERS.epidermis.top - Math.max(TISSUE_LAYERS.fat.bottom + 0.01, TISSUE_LAYERS.fat.top - FAT_CUT_MM / SCENE_MM_PER_UNIT);
/** Approximate sRGB → linear conversion for the wall vertex colours. */
const SRGB_GAMMA = 2.2;
/** Wall colours from the skin down (sRGB, illustrative; converted to linear for vertex colours). */
/**
 * Epidermis band shown in the cut walls (mm). Thinner than the pad's 0.8 mm physics layer (Lance 2026-12-07: a
 * little thinner, not the true ~0.1 mm, which would not show). Visual only; the dermis band below keeps the site's
 * dermis thickness.
 */
const WALL_EPIDERMIS_MM = 0.4;
const WALL_EPIDERMIS = WALL_EPIDERMIS_MM / SCENE_MM_PER_UNIT;
const WALL_LAYERS = [
  { depth: WALL_EPIDERMIS, color: [0.93, 0.62, 0.55] as const },
  { depth: WALL_EPIDERMIS + TISSUE_LAYERS.dermis.top - TISSUE_LAYERS.dermis.bottom, color: [0.78, 0.36, 0.36] as const },
  { depth: Infinity, color: [0.96, 0.82, 0.45] as const },
];

/** A completed stitch: where it entered and came out (scene x, z). */
export interface WoundStitch { entry: { x: number; z: number }; exit: { x: number; z: number } | null; crossesWound: boolean }

/** Floor grid step (scene units) and how far it reaches past the cut lines (scene units, ~5 mm). */
const FLOOR_STEP = 0.04;
const FLOOR_MARGIN = 0.18;

/** A grid at the bottom of the cut, covering the wound's extent plus a margin (hidden under the skin elsewhere). */
function woundFloor(layout: WoundLayout, floorY: (x: number, z: number) => number) {
  const points = layoutLimbs(layout, SCENE_MM_PER_UNIT).flat();
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  const minX = Math.min(...xs) - FLOOR_MARGIN;
  const maxX = Math.max(...xs) + FLOOR_MARGIN;
  const minZ = Math.min(...zs) - FLOOR_MARGIN;
  const maxZ = Math.max(...zs) + FLOOR_MARGIN;
  const columns = Math.max(2, Math.ceil((maxX - minX) / FLOOR_STEP) + 1);
  const rows = Math.max(2, Math.ceil((maxZ - minZ) / FLOOR_STEP) + 1);
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = minX + ((maxX - minX) * column) / (columns - 1);
      const z = minZ + ((maxZ - minZ) * row) / (rows - 1);
      positions.push(x, floorY(x, z), z);
    }
  }
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const i = row * columns + column;
      indices.push(i, i + columns, i + 1, i + 1, i + columns, i + columns + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** The closure model of the practice session (unified wound model): how closed the wound is at a skin point, 0 … 1. */
export interface WoundClosureModel {
  closureAt(x: number, z: number): number;
  /** Closure at position v along the cut (wound coordinates, tissue/woundChart.ts). */
  closureAlong(v: number): number;
}

/** Closure is sampled along the cuts every this many mm to notice when the opening needs rebuilding. */
const CLOSURE_SAMPLE_MM = 4;
/** Closure changes smaller than this do not rebuild the skin. */
const CLOSURE_STEP = 0.05;
/** Closure is looked up every this far along the cut when blending the skin (scene units, ~0.5 mm). */
const CLOSURE_V_STEP = 0.02;
/** Closure (0 open … 1 closed) from which the filler skin is drawn: by then the opening is nearly gone, so it fits. */
const FILLER_CLOSURE = 0.95;

export function mountComplexWound(scene: THREE.Scene, search = location.search, stitches: () => readonly WoundStitch[] = () => [], model?: WoundClosureModel) {
  const layout = woundLayoutRequested(search);
  if (!layout) return null;
  // Unified wound model (woundModel=chart): the session's closure model runs along this wound's cuts.
  const unified = !!model && woundModelRequested(search);
  setActiveChart(unified ? chartForLayout(layout, SCENE_MM_PER_UNIT) : null);
  // Positions along the cut (v spans the total cut length, centred on 0) where a closure change triggers a re-blend.
  const [vMin, vMax] = unified ? activeChart().vRange : [0, 0];
  const samplesAlong = Array.from({ length: 160 }, (_, i) => vMin + ((vMax - vMin) * i) / 159);
  const samples = layout.limbs.flatMap(({ points }) => points.filter((_, i) => i % CLOSURE_SAMPLE_MM === 0).map(([x, z]) => [x / SCENE_MM_PER_UNIT, z / SCENE_MM_PER_UNIT] as const));
  const closedStitches = () => (unified ? [] : stitches()).filter((s) => s.crossesWound && s.exit).map((s) => [(s.entry.x + s.exit!.x) / 2, (s.entry.z + s.exit!.z) / 2] as const);
  let stitchKey = '';
  /** Changes when the opening should be rebuilt: the tied stitches, or (unified model) the closure along the cuts. */
  const closureKey = () => unified
    ? samples.map(([x, z]) => Math.round(model!.closureAt(x, z) / CLOSURE_STEP)).join(',')
    : closedStitches().map(([x, z]) => `${x.toFixed(3)},${z.toFixed(3)}`).join(';');
  let closureAt = stitchClosure([]);
  // The needle and stitches use this wound's cuts from now on (tissue/woundGeometry.ts).
  const applyStitches = () => {
    const midpoints = closedStitches();
    stitchKey = closureKey();
    closureAt = unified ? (x, z) => model!.closureAt(x, z) : stitchClosure(midpoints);
    setActiveWound(complexWound(layout, SCENE_MM_PER_UNIT, closureAt));
  };
  applyStitches();
  const group = new THREE.Group();
  group.name = 'complex-wound';
  scene.add(group);
  let builtFor = -1;
  let morph: ReturnType<typeof morphFor> | null = null;
  /** Blends between the open and closed skin by the closure at each vertex's place along the cut. */
  const morphFor = (open: CutSkinGeometry, closed: CutSkinGeometry) => {
    const chart = activeChart();
    const alongOf = (positions: Float32Array) => Float32Array.from({ length: positions.length / 3 }, (_, i) => chart.toWound(positions[i * 3], positions[i * 3 + 2]).v);
    const skinAlong = alongOf(open.skin.positions);
    const wallAlong = alongOf(open.walls.positions);
    let targets: { skin: THREE.BufferGeometry; walls: THREE.BufferGeometry } | null = null;
    let last = '';
    let blended = () => {};
    const blend = (geometry: THREE.BufferGeometry, from: Float32Array, to: Float32Array, along: Float32Array, closureOf: (v: number) => number) => {
      const position = geometry.getAttribute('position') as THREE.BufferAttribute;
      const out = position.array as Float32Array;
      for (let i = 0; i < along.length; i++) {
        const c = closureOf(along[i]);
        for (let k = 0; k < 3; k++) out[i * 3 + k] = from[i * 3 + k] + (to[i * 3 + k] - from[i * 3 + k]) * c;
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    };
    return {
      attach(skin: THREE.BufferGeometry, walls: THREE.BufferGeometry, afterBlend: () => void) { targets = { skin, walls }; last = ''; blended = afterBlend; },
      update() {
        if (!targets || !model) return;
        // Closure along the cut, cached per CLOSURE_V_STEP of v (it changes slowly along the cut).
        const cache = new Map<number, number>();
        const closureOf = (v: number) => {
          const key = Math.round(v / CLOSURE_V_STEP);
          let value = cache.get(key);
          if (value === undefined) { value = model.closureAlong(key * CLOSURE_V_STEP); cache.set(key, value); }
          return value;
        };
        const signature = samplesAlong.map((v) => Math.round(closureOf(v) / CLOSURE_STEP * 4)).join(',');
        if (signature === last) return;
        last = signature;
        blend(targets.skin, open.skin.positions, closed.skin.positions, skinAlong, closureOf);
        blend(targets.walls, open.walls.positions, closed.walls.positions, wallAlong, closureOf);
        blended();
      },
    };
  };
  const skinMaterial = (): THREE.Material => {
    const pad = scene.getObjectByName('epidermis-left') as THREE.Mesh | undefined;
    const material = pad?.material as THREE.Material | undefined;
    return material ? material.clone() : new THREE.MeshStandardMaterial({ color: 0xe8b7a0, roughness: 0.85 });
  };
  const rebuild = () => {
    builtFor = skinShapeVersion;
    for (const child of [...group.children]) {
      group.remove(child);
      // The filler shares the skin's material and attributes: disposed with the skin.
      if (child instanceof THREE.Mesh && child.name !== 'complex-wound-skin-filler') { child.geometry.dispose(); (child.material as THREE.Material).dispose(); }
    }
    const halfWidth = meshBodyRequested(search) ? Math.min(PAD_HALF_WIDTH, STRIP_HALF_WIDTH) : PAD_HALF_WIDTH;
    const cutWith = (closure: (x: number, z: number) => number) => buildCutSkin({
      halfWidth,
      halfLength: PAD_HALF_LENGTH,
      limbs: layoutLimbs(layout, SCENE_MM_PER_UNIT),
      surfaceY: (x, z) => TISSUE_LAYERS.epidermis.top + LIFT - activeSkinDrop(x, z),
      depth: CUT_DEPTH,
      layers: WALL_LAYERS,
      // Same texture mapping as the pad and the body mesh's skin over the strip, so the skin matches.
      closureAt: closure,
      gapeShape: gapeShapeFor(layout.kind),
      uvAt: (x, z) => [x / TEXTURE_TILE_WIDTH, (PAD_HALF_LENGTH - z) / (2 * PAD_HALF_LENGTH)],
    });
    // Unified model: the skin is built fully open and fully closed (same mesh, the closure only scales the opening)
    // and blended per vertex by the session's closure each update, so stitches close it smoothly as they tighten.
    const cut = cutWith(unified ? () => 0 : closureAt);
    const closedCut = unified ? cutWith(() => 1) : null;
    // The blend needs the same mesh both ways; otherwise fall back to rebuilding on closure changes.
    const sameMesh = !!closedCut && closedCut.skin.positions.length === cut.skin.positions.length && closedCut.walls.positions.length === cut.walls.positions.length;
    if (closedCut && !sameMesh) console.warn('[woundShape] open and closed skin differ; closure will not blend');
    morph = closedCut && sameMesh ? morphFor(cut, closedCut) : null;
    const skin = new THREE.BufferGeometry();
    skin.setAttribute('position', new THREE.BufferAttribute(cut.skin.positions, 3));
    skin.setAttribute('uv', new THREE.BufferAttribute(cut.skin.uvs, 2));
    skin.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cut.skin.positions.length).fill(1), 3));
    skin.setIndex(new THREE.BufferAttribute(cut.skin.indices, 1));
    skin.computeVertexNormals();
    const skinMesh = new THREE.Mesh(skin, skinMaterial());
    skinMesh.name = 'complex-wound-skin';
    skinMesh.receiveShadow = true;
    const walls = new THREE.BufferGeometry();
    walls.setAttribute('position', new THREE.BufferAttribute(cut.walls.positions, 3));
    walls.setAttribute('color', new THREE.BufferAttribute(cut.walls.colors.map((c) => c ** SRGB_GAMMA), 3));
    walls.setIndex(new THREE.BufferAttribute(cut.walls.indices, 1));
    walls.computeVertexNormals();
    const wallMesh = new THREE.Mesh(walls, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
    wallMesh.name = 'complex-wound-walls';
    // Floor of the wound: fat at the bottom of the cut, seen where the stellate centre opens wider than its walls.
    const floor = woundFloor(layout, (x, z) => TISSUE_LAYERS.epidermis.top + LIFT - activeSkinDrop(x, z) - CUT_DEPTH);
    const floorMesh = new THREE.Mesh(floor, new THREE.MeshStandardMaterial({ color: new THREE.Color(...WALL_LAYERS[2].color.map((c) => c ** SRGB_GAMMA) as [number, number, number]), roughness: 0.55 }));
    floorMesh.name = 'complex-wound-floor';
    // Filler: skin triangles left out while open (tissue/cutSkinMesh.ts), shown where the wound is nearly closed.
    const filler = new THREE.BufferGeometry();
    for (const name of ['position', 'uv', 'color', 'normal']) filler.setAttribute(name, skin.getAttribute(name));
    const rest = (closedCut ?? cut).skin.positions;
    const fillerCentres = Array.from({ length: cut.fillerIndices.length / 3 }, (_, t) => {
      const corners = [0, 1, 2].map((k) => cut.fillerIndices[t * 3 + k]);
      return [corners.reduce((sum, i) => sum + rest[i * 3], 0) / 3, corners.reduce((sum, i) => sum + rest[i * 3 + 2], 0) / 3] as const;
    });
    const showFiller = () => {
      const closureOf = unified ? (x: number, z: number) => model!.closureAt(x, z) : closureAt;
      const shown: number[] = [];
      fillerCentres.forEach(([x, z], t) => {
        if (closureOf(x, z) >= FILLER_CLOSURE) for (let k = 0; k < 3; k++) shown.push(cut.fillerIndices[t * 3 + k]);
      });
      filler.setIndex(shown);
      // Normals are recomputed on the shared skin geometry after each blend; the filler shares that attribute.
      filler.setAttribute('normal', skin.getAttribute('normal'));
    };
    showFiller();
    const fillerMesh = new THREE.Mesh(filler, skinMesh.material);
    fillerMesh.name = 'complex-wound-skin-filler';
    fillerMesh.receiveShadow = true;
    group.add(skinMesh, fillerMesh, wallMesh, floorMesh);
    if (morph) morph.attach(skin, walls, showFiller);
    if (meshBodyRequested(search)) {
      // Straight sides: the cut skin is a thin surface, and a sloped side would clip it where the body's skin drops.
      const planes = stripClippingPlanes(TISSUE_LAYERS.epidermis.top, 0);
      for (const mesh of [skinMesh, wallMesh, floorMesh]) mesh.material.clippingPlanes = planes;
    }
  };
  rebuild();
  // The old straight-wound pad stays for the physics but is hidden: its whole skin would fill the new wound.
  const hidePad = () => scene.traverse((object) => { if (/^(epidermis|dermis|subcutaneous-fat)-(left|right)$/.test(object.name)) object.visible = false; });
  hidePad();
  return {
    layout,
    group,
    /** Call each frame: rebuilds only when the skin shape has changed. */
    update() {
      if (!unified && closureKey() !== stitchKey) { applyStitches(); builtFor = -1; }
      if (builtFor !== skinShapeVersion) { rebuild(); hidePad(); }
      morph?.update();
    },
  };
}

export type ComplexWoundView = ReturnType<typeof mountComplexWound>;
export type { WoundLayout };
