/**
 * M63zb (FR124 "and what is typed"): where to scroll so a growing multi-line
 * box's newest line stays above the keyboard.
 *
 * All positions are on-screen points (measureInWindow and the keyboard's
 * screenY use the same coordinates). The answer depends only on the box and
 * the keyboard, never on how long the screen is, so it scrolls to the box and
 * not to the end of the screen.
 */

/** Space left between the box's bottom edge and the keyboard's top. */
export const GROWING_BOX_GAP = 8;

export interface BoxAndKeyboard {
  /** The ScrollView's current scroll offset. */
  scrollY: number;
  /** The box's top edge on screen. */
  boxTop: number;
  /** The box's height. */
  boxHeight: number;
  /** The keyboard's top edge on screen. */
  keyboardTop: number;
}

/**
 * The scroll offset that puts the box's bottom GROWING_BOX_GAP above the
 * keyboard, or null when it is already there or higher (no scroll needed).
 */
export function scrollToShowBoxBottom({ scrollY, boxTop, boxHeight, keyboardTop }: BoxAndKeyboard): number | null {
  const overlap = boxTop + boxHeight - (keyboardTop - GROWING_BOX_GAP);
  return overlap > 0 ? scrollY + overlap : null;
}
