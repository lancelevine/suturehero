import * as THREE from 'three';
import { faceGeometry, trackerGeometry } from '../input/prismPose';
import { RING8_MARKER_GROUPS, type InstrumentName } from '../input/markerGroups';
import { drawMarker } from './markerImage';

/**
 * Synthetic 3D camera for the tracking accuracy benchmark (2026-11-30). Renders an 8-face ring tracker from the
 * app's own geometry (faceGeometry, 12 mm markers on 19 mm white pads) at a known pose, with a pinhole camera
 * matching the app's default intrinsics. Poses are in camera coordinates as OpenCV uses them (x right, y down,
 * z forward, millimetres), so results compare directly with the tracker's camera-frame pose.
 * Development tooling only; not part of the app.
 */
/** The app's default horizontal field of view (src/input/bodyGeometry.ts defaultIntrinsics: 35°). */
export const DEFAULT_HFOV_DEGREES = 35;
const PAD_MM = 19;
const TEXTURE_PX = 190;

export interface RingCameraOptions {
  width?: number;
  height?: number;
  hfovDegrees?: number;
  instrument?: InstrumentName;
  background?: string;
  /**
   * Second (stereo) camera: X_cam2 = rotation · X_cam1 + translationMm, as in the stereo calibration file
   * (rotation row-major). The tracker pose is always given in camera 1's frame.
   */
  extrinsics?: { rotation: number[][]; translationMm: number[] };
}

/** Focal length in pixels for a horizontal field of view (pinhole). */
export function focalPx(width: number, hfovDegrees = DEFAULT_HFOV_DEGREES) {
  return width / (2 * Math.tan(THREE.MathUtils.degToRad(hfovDegrees) / 2));
}

export function createRingCamera(options: RingCameraOptions = {}) {
  const width = options.width ?? 960;
  const height = options.height ?? 540;
  const hfov = THREE.MathUtils.degToRad(options.hfovDegrees ?? DEFAULT_HFOV_DEGREES);
  const vfov = 2 * Math.atan(Math.tan(hfov / 2) * height / width);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(options.background ?? '#cfd3d6');
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 3));
  const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(vfov), width / height, 10, 5000);
  // OpenCV camera frame -> three.js: flip y and z.
  const cvFrame = new THREE.Group();
  cvFrame.scale.set(1, -1, -1);
  scene.add(cvFrame);
  // Camera 1's frame inside this camera's frame (identity for camera 1).
  const camera1Frame = new THREE.Group();
  if (options.extrinsics) {
    const r = options.extrinsics.rotation, t = options.extrinsics.translationMm;
    camera1Frame.matrixAutoUpdate = false;
    camera1Frame.matrix.set(r[0][0], r[0][1], r[0][2], t[0], r[1][0], r[1][1], r[1][2], t[1], r[2][0], r[2][1], r[2][2], t[2], 0, 0, 0, 1);
  }
  cvFrame.add(camera1Frame);
  const tracker = new THREE.Group();
  camera1Frame.add(tracker);

  const ids = RING8_MARKER_GROUPS[options.instrument ?? 'forceps'];
  const markerMm = trackerGeometry('ring8').markerSizeMm;
  ids.forEach((id, face) => {
    const texture = document.createElement('canvas');
    texture.width = texture.height = TEXTURE_PX;
    const context = texture.getContext('2d')!;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, TEXTURE_PX, TEXTURE_PX);
    const markerPx = TEXTURE_PX * markerMm / PAD_MM;
    context.save();
    context.translate((TEXTURE_PX - markerPx) / 2, (TEXTURE_PX - markerPx) / 2);
    drawMarker(context, id, markerPx);
    context.restore();
    const map = new THREE.CanvasTexture(texture);
    map.colorSpace = THREE.SRGBColorSpace;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    const { rotation, center } = faceGeometry(face, 'ring8');
    // Same corner order as localCorners: (-s,-s) is the marker's top-left.
    const half = PAD_MM / 2;
    const corners = [[-half, -half], [half, -half], [half, half], [-half, half]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyQuaternion(rotation).add(center));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap((c) => c.toArray()), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    tracker.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })));
  });

  /** Places the tracker centre at `position` (mm, camera frame) with orientation `quaternion`, and renders. */
  const setPose = (position: THREE.Vector3Like, quaternion: THREE.QuaternionLike = { x: 0, y: 0, z: 0, w: 1 }) => {
    tracker.position.set(position.x, position.y, position.z);
    tracker.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    renderer.render(scene, camera);
  };
  setPose({ x: 0, y: 0, z: 400 });
  return { canvas, setPose, render: () => renderer.render(scene, camera), width, height };
}
