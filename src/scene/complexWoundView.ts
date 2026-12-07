/**
 * Shows a generated complex wound (`woundShape=stellate|jagged|curved|random`, tissue/woundLayout.ts) as one
 * continuous skin surface over the practice strip with the wound cut into it (tissue/cutSkinMesh.ts), lying just
 * on top of the pad. Needle passes follow its cuts (tissue/woundGeometry.ts); completed stitches across the cut pull it closed.
 * Rebuilt whenever the shown skin shape changes (body meshes load after the page).
 */
import { complexWound, setActiveWound, stitchClosure } from '../tissue/woundGeometry';
import * as THREE from 'three';
import { buildCutSkin, layoutLimbs } from '../tissue/cutSkinMesh';
import { TISSUE_LAYERS } from '../tissue/anatomy';
import { PAD_HALF_LENGTH, PAD_HALF_WIDTH } from '../tissue/padGeometry';
import { activeSkinDrop, skinShapeVersion } from '../tissue/siteCurvature';
import { gapeFactorFor, woundLayoutRequested, type WoundLayout } from '../tissue/woundLayout';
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

export function mountComplexWound(scene: THREE.Scene, search = location.search, stitches: () => readonly WoundStitch[] = () => []) {
  const layout = woundLayoutRequested(search);
  if (!layout) return null;
  const closedStitches = () => stitches().filter((s) => s.crossesWound && s.exit).map((s) => [(s.entry.x + s.exit!.x) / 2, (s.entry.z + s.exit!.z) / 2] as const);
  let stitchKey = '';
  let closureAt = stitchClosure([]);
  // The needle and stitches use this wound's cuts from now on (tissue/woundGeometry.ts).
  const applyStitches = () => {
    const midpoints = closedStitches();
    stitchKey = midpoints.map(([x, z]) => `${x.toFixed(3)},${z.toFixed(3)}`).join(';');
    closureAt = stitchClosure(midpoints);
    setActiveWound(complexWound(layout, SCENE_MM_PER_UNIT, closureAt));
  };
  applyStitches();
  const group = new THREE.Group();
  group.name = 'complex-wound';
  scene.add(group);
  let builtFor = -1;
  const skinMaterial = (): THREE.Material => {
    const pad = scene.getObjectByName('epidermis-left') as THREE.Mesh | undefined;
    const material = pad?.material as THREE.Material | undefined;
    return material ? material.clone() : new THREE.MeshStandardMaterial({ color: 0xe8b7a0, roughness: 0.85 });
  };
  const rebuild = () => {
    builtFor = skinShapeVersion;
    for (const child of [...group.children]) {
      group.remove(child);
      if (child instanceof THREE.Mesh) { child.geometry.dispose(); (child.material as THREE.Material).dispose(); }
    }
    const halfWidth = meshBodyRequested(search) ? Math.min(PAD_HALF_WIDTH, STRIP_HALF_WIDTH) : PAD_HALF_WIDTH;
    const cut = buildCutSkin({
      halfWidth,
      halfLength: PAD_HALF_LENGTH,
      limbs: layoutLimbs(layout, SCENE_MM_PER_UNIT),
      surfaceY: (x, z) => TISSUE_LAYERS.epidermis.top + LIFT - activeSkinDrop(x, z),
      depth: CUT_DEPTH,
      layers: WALL_LAYERS,
      // Same texture mapping as the pad and the body mesh's skin over the strip, so the skin matches.
      closureAt,
      gapeScale: gapeFactorFor(layout.kind),
      uvAt: (x, z) => [x / TEXTURE_TILE_WIDTH, (PAD_HALF_LENGTH - z) / (2 * PAD_HALF_LENGTH)],
    });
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
    group.add(skinMesh, wallMesh);
    if (meshBodyRequested(search)) {
      // Straight sides: the cut skin is a thin surface, and a sloped side would clip it where the body's skin drops.
      const planes = stripClippingPlanes(TISSUE_LAYERS.epidermis.top, 0);
      for (const mesh of [skinMesh, wallMesh]) mesh.material.clippingPlanes = planes;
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
      const key = closedStitches().map(([x, z]) => `${x.toFixed(3)},${z.toFixed(3)}`).join(';');
      if (key !== stitchKey) { applyStitches(); builtFor = -1; }
      if (builtFor !== skinShapeVersion) { rebuild(); hidePad(); }
    },
  };
}

export type ComplexWoundView = ReturnType<typeof mountComplexWound>;
export type { WoundLayout };
