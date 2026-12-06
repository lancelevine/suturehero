import {PRACTICE_SETUP} from '../setup/PracticeSetup';
import type {Vector3} from 'three';
import {BASE_BOTTOM,BASE_TOP,caseBuilderRequested} from '../environments/siteBase';
import { PAD_HALF_LENGTH, PAD_HALF_WIDTH, WOUND_GAP_HALF } from './padGeometry';
/** Case builder (environments/siteBase.ts): the fat ends higher and a base layer lies below it. */
export const CASE_BUILDER=caseBuilderRequested();
/** Shared visual layer bounds in the pad's undeformed material coordinates. */
export const TISSUE_LAYERS={
  epidermis:{bottom:0.38,top:0.41},
  dermis:{bottom:PRACTICE_SETUP.skin.dermalBottom,top:0.38},
  fat:{bottom:CASE_BUILDER?BASE_TOP:0.04,top:PRACTICE_SETUP.skin.dermalBottom},
} as const;
/** The base layer under the fat (case builder only; empty otherwise). */
export const BASE_LAYER={bottom:BASE_BOTTOM,top:CASE_BUILDER?BASE_TOP:BASE_BOTTOM} as const;
export const DERMAL_MIDPOINT=(TISSUE_LAYERS.dermis.bottom+TISSUE_LAYERS.dermis.top)/2;
export function isDermalBite(point:Vector3|null):point is Vector3 {
  return !!point && point.y>TISSUE_LAYERS.dermis.bottom && point.y<TISSUE_LAYERS.dermis.top && Math.abs(point.x)>=WOUND_GAP_HALF && Math.abs(point.x)<=PAD_HALF_WIDTH && Math.abs(point.z)<=PAD_HALF_LENGTH;
}
