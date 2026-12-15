import * as THREE from 'three';

/** A pointer that moves farther than this between down and up is a drag (camera orbit), not a click. */
export const PLAN_CLICK_MAX_MOVE_PX = 5;
/** Only spots this close to the wound line (scene units across the wound) are taken as planned stitches. */
export const PLAN_MAX_OFFSET_X = 0.8;

/** What the planner reads and changes. */
export interface StitchPlannerDeps {
  /** Planned spots along the wound (course z), kept sorted; shared with the plan-vs-actual note and summary. */
  plannedZ: number[];
  canvas: HTMLElement;
  camera: THREE.Camera;
  /** The skin the clicks are cast onto. */
  target: THREE.Object3D;
  /** True in the skin scene; planning is skin-only. */
  onSkin(): boolean;
  /** The course offset added to a hit's z. */
  siteZ(): number;
  host?: Element | null;
}

/** True when a pointer went down and up close enough together to count as a click. */
export function isPlanClick(down: { x: number; y: number } | null, up: { x: number; y: number }): boolean {
  if (!down) return false;
  return Math.hypot(up.x - down.x, up.y - down.y) <= PLAN_CLICK_MAX_MOVE_PX;
}

/** Adds a planned spot at z when the hit is near the wound line; keeps the list sorted. True when added. */
export function addPlannedSpot(plannedZ: number[], hit: { x: number; z: number }, siteZ: number): boolean {
  if (Math.abs(hit.x) >= PLAN_MAX_OFFSET_X) return false;
  plannedZ.push(hit.z + siteZ);
  plannedZ.sort((a, b) => a - b);
  return true;
}

/**
 * Plan vs actual (src/gameplay/planVsActual.ts; moved out of main.ts unchanged, 2026-12-15): "Plan stitches"
 * toggles planning; while planning, a click (not a drag) on the skin adds a spot at that point along the wound.
 * "Clear plan" empties the list. Shown only in the skin scene.
 */
export function mountStitchPlanner(deps: StitchPlannerDeps) {
  let planning = false;
  const toolsBar = deps.host === undefined ? document.querySelector('.workspace-view-tools') : deps.host;
  const planButton = document.createElement('button');
  planButton.type = 'button';
  planButton.className = 'plan-toggle';
  const clearButton = document.createElement('button');
  clearButton.type = 'button';
  clearButton.textContent = 'Clear plan';
  clearButton.hidden = true;
  const label = () => {
    planButton.textContent = planning ? 'Done planning' : 'Plan stitches';
    planButton.setAttribute('aria-pressed', String(planning));
    clearButton.hidden = !deps.plannedZ.length;
  };
  label();
  planButton.addEventListener('click', () => {
    planning = !planning;
    label();
    planButton.blur();
  });
  clearButton.addEventListener('click', () => {
    deps.plannedZ.length = 0;
    label();
    clearButton.blur();
  });
  toolsBar?.prepend(clearButton);
  toolsBar?.prepend(planButton);
  planButton.hidden = !deps.onSkin();

  let downAt: { x: number; y: number } | null = null;
  deps.canvas.addEventListener('pointerdown', event => {
    downAt = { x: event.clientX, y: event.clientY };
  });
  deps.canvas.addEventListener('pointerup', event => {
    if (!planning || !deps.onSkin()) return;
    if (!isPlanClick(downAt, { x: event.clientX, y: event.clientY })) return;
    const rect = deps.canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer, deps.camera);
    const hit = ray.intersectObject(deps.target, true)[0];
    if (hit && addPlannedSpot(deps.plannedZ, hit.point, deps.siteZ())) label();
  });
  return { planButton, clearButton, get planning() { return planning; } };
}
