// @vitest-environment happy-dom
import * as THREE from 'three';
import { vi, expect, it } from 'vitest';
import { microProfile } from '../environments/MicroTargets';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { mountVesselAnastomosis } from './vesselAnastomosis';

const strand = (x: number) => ({ points: Array.from({ length: 5 }, (_, i) => new THREE.Vector3(x + i * 0.01, 0.6, 0)) });

it('turns, saves a stitch, runs the patency test and resets', () => {
  const host = document.createElement('div');
  let saved = 0;
  let resets = 0;
  const session = {
    pass: { phase: 'idle', entry: new THREE.Vector3(-0.2, 0, 0), exit: new THREE.Vector3(0.2, 0, 0) },
    freePass: { passes: [] },
    freeStitchAnchors: null,
    eversion: { held: false },
    canSaveVesselStitch: true,
    freeKnot: { active: false },
    knotSlack: { long: strand(0), short: strand(0.005) },
    saveVesselStitch: () => saved++,
  } as unknown as PracticeSession;
  const knot = new THREE.Group();
  knot.add(new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01)));
  const anastomosis = mountVesselAnastomosis({ getSession: () => session, vesselParts: [], profile: () => microProfile('artery'), knotRoot: () => knot, resetCourseTools: () => resets++, host });
  const buttons = Object.fromEntries(Array.from(host.querySelectorAll('button')).map((b) => [b.textContent, b]));
  expect(Object.keys(buttons).sort()).toEqual(['Flip clamp · back wall', 'Patency test', 'Save stitch & turn', 'Turn vessel 45°']);
  anastomosis.reset(true);
  expect(buttons['Flip clamp · back wall'].hidden).toBe(false);

  buttons['Turn vessel 45°'].click();
  expect(anastomosis.frame.angle).toBeCloseTo(Math.PI / 4);
  (session.pass as { phase: string }).phase = 'passing';
  buttons['Flip clamp · back wall'].click();
  expect(anastomosis.flipWarning().text).not.toBe('');
  expect(anastomosis.frame.angle).toBeCloseTo(Math.PI / 4);
  (session.pass as { phase: string }).phase = 'idle';

  buttons['Save stitch & turn'].click();
  expect(saved).toBe(1);
  expect(resets).toBe(1);
  expect(anastomosis.angles).toHaveLength(1);
  expect(anastomosis.bites).toHaveLength(1);
  expect(anastomosis.stitchesView.root.children.length).toBe(1);
  expect(anastomosis.frame.angle).toBeCloseTo(Math.PI / 4 + (2 * Math.PI) / anastomosis.goal());

  buttons['Patency test'].click();
  expect(anastomosis.patency.text).toMatch(/^Patency test:/);

  anastomosis.reset(false);
  expect(anastomosis.angles).toHaveLength(0);
  expect(anastomosis.frame.angle).toBe(0);
  expect(buttons['Save stitch & turn'].hidden).toBe(true);

  // End-to-side: saving keeps the vessel still and the patency test uses the stitches' places around the opening.
  vi.stubGlobal('location', { search: '?endToSide=1' });
  anastomosis.reset(true);
  expect(buttons['Save stitch & turn'].textContent).toBe('Save stitch');
  expect(buttons['Turn vessel 45°'].hidden).toBe(true);
  buttons['Save stitch & turn'].click();
  expect(anastomosis.frame.angle).toBe(0);
  expect(anastomosis.endToSideText()).toMatch(/^End-to-side: 1 stitch/);
  buttons['Patency test'].click();
  expect(anastomosis.patency.text).toMatch(/^Patency test:/);
  vi.unstubAllGlobals();
});
