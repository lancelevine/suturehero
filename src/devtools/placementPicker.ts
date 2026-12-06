/**
 * Body-part placement picker (`placement.html`, 2026-12-06): click a body mesh to set where the wound's
 * centre goes (the skin normal comes from the clicked face), click again to set the wound's direction.
 * It shows the wound line at the chosen length and writes the `public/models/sites.json` entry to copy.
 * "Try in app" opens the practice scene with the placement passed in the URL (`placement=`), so a
 * placement can be checked before it is saved to the manifest.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { encodePlacement, placementFit, type BodyMeshData, type SitePlacement } from '../scene/MeshBodyPart';

/** Above this height (mm) of strip above the skin the picker warns that the strip will stick out. */
export const FIT_WARNING_MM = 2;
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';

/** Decimal places kept in a written placement (scene units: 0.00001 ≈ 0.3 µm). */
const PLACEMENT_DECIMALS = 5;

const round = (value: number) => Number(value.toFixed(PLACEMENT_DECIMALS));
const rounded = (v: THREE.Vector3): [number, number, number] => [round(v.x), round(v.y), round(v.z)];

/** A placement from the clicked anchor, its outward normal and a second point along the wound. */
export function placementFromPicks(mesh: string, anchor: THREE.Vector3, normal: THREE.Vector3, toward: THREE.Vector3, cut?: SitePlacement['cut']): SitePlacement {
  const direction = toward.clone().sub(anchor);
  const up = normal.clone().normalize();
  direction.addScaledVector(up, -direction.dot(up)).normalize();
  const placement: SitePlacement = { mesh, anchor: rounded(anchor), normal: rounded(up), direction: rounded(direction) };
  if (cut) placement.cut = cut;
  return placement;
}

/** The manifest entry text for one site. */
export function manifestEntry(siteId: string, placement: SitePlacement) {
  return `"${siteId}": ${JSON.stringify(placement)}`;
}

export async function mountPlacementPicker(doc: Document = document) {
  const host = doc.getElementById('picker-view')!;
  const meshSelect = doc.getElementById('picker-mesh') as HTMLSelectElement;
  const siteInput = doc.getElementById('picker-site') as HTMLSelectElement;
  const lengthInput = doc.getElementById('picker-length') as HTMLInputElement;
  const output = doc.getElementById('picker-output') as HTMLTextAreaElement;
  const tryButton = doc.getElementById('picker-try') as HTMLButtonElement;
  const status = doc.getElementById('picker-status')!;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2430);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(4, 8, 6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  camera.position.set(0, 6, 14);
  const orbit = new OrbitControls(camera, renderer.domElement);
  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    renderer.setSize(width, height);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const base = './models/';
  const manifest = await (await fetch(`${base}sites.json`)).json() as Record<string, SitePlacement>;
  const meshFiles = [...new Set(Object.values(manifest).map((p) => p.mesh))];
  for (const file of meshFiles) meshSelect.append(new Option(file, file));

  let body: THREE.Mesh | null = null;
  let bodyData: BodyMeshData | null = null;
  const fitNote = doc.getElementById('picker-fit')!;
  let anchor: THREE.Vector3 | null = null;
  let normal: THREE.Vector3 | null = null;
  let placement: SitePlacement | null = null;
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.06), new THREE.MeshBasicMaterial({ color: 0x33ddff }));
  const woundLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff3355 }));
  marker.visible = woundLine.visible = false;
  scene.add(marker, woundLine);

  const showWound = () => {
    if (!placement) return;
    const half = Number(lengthInput.value) / 2 / SCENE_MM_PER_UNIT;
    const centre = new THREE.Vector3(...placement.anchor);
    const along = new THREE.Vector3(...placement.direction);
    const lift = new THREE.Vector3(...placement.normal).multiplyScalar(0.02);
    woundLine.geometry.setFromPoints([centre.clone().addScaledVector(along, -half).add(lift), centre.clone().addScaledVector(along, half).add(lift)]);
    woundLine.visible = true;
    output.value = manifestEntry(siteInput.value, placement);
    if (bodyData) {
      const fit = placementFit(bodyData, placement);
      fitNote.textContent = `Strip fit: the pad stands up to ${fit.errorMm.toFixed(1)} mm proud of the skin` + (fit.errorMm > FIT_WARNING_MM ? ' — too far: the pad will stick out. Run the wound along the body part (the pad only bends across the wound).' : '.');
      fitNote.style.color = fit.errorMm > FIT_WARNING_MM ? '#ff8a8a' : '#8fe3a8';
    }
    tryButton.disabled = false;
  };

  const loadMesh = async (file: string) => {
    const data = await (await fetch(base + file)).json() as BodyMeshData;
    bodyData = data;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
    geometry.setIndex(data.indices);
    geometry.computeVertexNormals();
    if (body) { scene.remove(body); body.geometry.dispose(); }
    body = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xe2b59a, roughness: 0.7, side: THREE.DoubleSide }));
    scene.add(body);
    geometry.computeBoundingSphere();
    // Frame the whole mesh from above and a little in front.
    const { center, radius } = geometry.boundingSphere!;
    orbit.target.copy(center);
    camera.position.copy(center).add(new THREE.Vector3(0, radius * 1.6, radius * 1.4));
    camera.lookAt(center);
    anchor = normal = placement = null;
    marker.visible = woundLine.visible = false;
    tryButton.disabled = true;
    // Start from the saved placement of a site using this mesh, if any.
    const saved = Object.entries(manifest).find(([site, p]) => p.mesh === file && site === siteInput.value) ?? Object.entries(manifest).find(([, p]) => p.mesh === file);
    if (saved) {
      placement = saved[1];
      marker.position.set(...placement.anchor);
      marker.visible = true;
      showWound();
    }
    status.textContent = 'Click the skin where the wound’s centre goes, then click again along the wound’s direction.';
  };

  const raycaster = new THREE.Raycaster();
  let downAt = { x: 0, y: 0 };
  renderer.domElement.addEventListener('pointerdown', (event) => { downAt = { x: event.clientX, y: event.clientY }; });
  renderer.domElement.addEventListener('pointerup', (event) => {
    // A drag orbits the view; only a click picks.
    if (!body || Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 4) return;
    const rect = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1), camera);
    const hit = raycaster.intersectObject(body)[0];
    if (!hit?.face) return;
    if (!anchor || placement) {
      anchor = hit.point.clone();
      normal = hit.face.normal.clone();
      if (normal.dot(raycaster.ray.direction) > 0) normal.negate();
      placement = null;
      marker.position.copy(anchor);
      marker.visible = true;
      woundLine.visible = false;
      status.textContent = 'Now click along the direction the wound should run.';
      return;
    }
    const saved = manifest[siteInput.value];
    placement = placementFromPicks(meshSelect.value, anchor, normal!, hit.point, saved?.mesh === meshSelect.value ? saved.cut : undefined);
    status.textContent = 'Placed. Copy the entry into public/models/sites.json, or try it in the app.';
    showWound();
  });
  lengthInput.addEventListener('input', showWound);
  siteInput.addEventListener('change', showWound);
  meshSelect.addEventListener('change', () => void loadMesh(meshSelect.value));
  tryButton.addEventListener('click', () => {
    if (!placement) return;
    const url = new URL('./', location.href);
    url.search = new URLSearchParams({ caseBuilder: '1', bodyModel: 'mesh', site: siteInput.value, woundLengthMm: lengthInput.value, placement: encodePlacement(placement) }).toString();
    window.open(url.href, '_blank');
  });

  renderer.setAnimationLoop(() => { orbit.update(); renderer.render(scene, camera); });
  if (meshFiles[0]) await loadMesh(meshFiles[0]);
  return { scene, camera };
}
