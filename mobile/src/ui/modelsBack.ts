/**
 * FR55 (amended): a completed mode flip leaves the app on the models screen;
 * going back from there after a flip lands on the entered mode's conversation
 * list, never on a conversation of the other mode open beneath.
 *
 * The phone's own back (header button, edge swipe) is carried out natively by
 * native-stack before any JS listener runs, so it cannot be intercepted. The
 * stack beneath models is rewritten at flip time instead, so a plain back
 * already lands right. The models screen wires this to a navigator reset.
 */

export interface StackRoute {
  name: string;
  key?: string;
  params?: object;
}

/**
 * Routes (bottom first, models on top) after a completed flip. Keeps
 * everything up to and including the nearest `conversations` route beneath
 * models and drops what lies between it and models. With none beneath, drops
 * any `chat` routes and inserts a fresh `conversations` directly beneath
 * models. The models route object is returned as is (same key, no remount).
 */
export function stackAfterFlip<R extends StackRoute>(routes: R[]): Array<R | StackRoute> {
  const models = routes[routes.length - 1];
  const beneath = routes.slice(0, -1);
  for (let i = beneath.length - 1; i >= 0; i--) {
    if (beneath[i].name === "conversations") return [...beneath.slice(0, i + 1), models];
  }
  return [...beneath.filter((r) => r.name !== "chat"), { name: "conversations" }, models];
}

/** A native back (header button or edge swipe): the top route is popped, nothing can intervene. */
export function nativeBack<R extends StackRoute>(routes: R[]): R[] {
  return routes.slice(0, -1);
}
