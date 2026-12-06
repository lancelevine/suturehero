/**
 * The practice pad's size, in one place (scene units, 27 mm each). The pad is two halves either side
 * of the wound line x = 0, each `PAD_HALF_BOX_WIDTH` wide, separated by a gap of 2 · WOUND_GAP_HALF,
 * and `PAD_LENGTH` long along z (the wound runs along z).
 *
 * Every module that needs the pad's extent reads it from here; change it here only.
 */

/** Half the gap between the pad halves at the wound line. */
export const WOUND_GAP_HALF = 0.05;
/** Width of each pad half (x). */
export const PAD_HALF_BOX_WIDTH = 2.62;
/** Outer edge of the pad: |x| ≤ PAD_HALF_WIDTH. */
export const PAD_HALF_WIDTH = 2.67;
/** Centre of each pad half (x). */
export const PAD_HALF_CENTRE_X = 1.36;
/** Length of the pad along the wound (z). */
export const PAD_LENGTH = 3.35;
/** |z| ≤ PAD_HALF_LENGTH is on the pad. */
export const PAD_HALF_LENGTH = PAD_LENGTH / 2;
/** Width of the case builder's base slabs (muscle, bone): both halves and the gap. */
export const PAD_FULL_WIDTH = 2 * PAD_HALF_WIDTH;

/** Thread–pad contact tests reach |x| ≤ PAD_CONTACT_HALF_WIDTH: the pad's edge plus 0.01 (thread radius allowance). Written out, not summed, so the value stays bit-identical. */
export const PAD_CONTACT_HALF_WIDTH = 2.68;
/** … and in z for skin–thread contact. */
export const CONTACT_MARGIN_Z = 0.01;
/** … and in z for the knot's tissue test and the thread guide (as before the move, 2026-12-06). */
export const KNOT_CONTACT_MARGIN_Z = 0.005;
