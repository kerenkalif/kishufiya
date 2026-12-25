// The veil gate: the ONE place that judges an editor's input while the base has frozen it, and a press while it asks about a button (SPEC-editor-base sections 3.2 and 4,
// decision 0262). Read from freeze-contract.cases.json (the same file, byte for byte, in the platform, kishufiya and kishufonet); an editor never writes a second reading.
// THE SAME BYTES in the three places: this file is copied as it is to kishufiya (src/components/kishufiya-guide/veil-gate.js) and to kishufonet (src/editor/veil-gate.js).
// A change is made here, then copied; veil-gate.test.ts holds the sha256 (VEIL_GATE_SHA256) and each editor's test holds the same string.
// It is a .js file on purpose: the editors build JS with no TypeScript step, and a copy must be the same bytes.
// PURE: no DOM, no clock, no random number, no state of its own (veil-gate.test.ts reads this file and fails on `document`, `window`, `Date`, `Math.random`, a `let` or `var`, an import but the cases file).
// The editor hands in FACTS (what the event is, where it landed, what it is on) and keeps the plumbing (listeners, preventDefault, the lock icon, a held press, a held pan);
// the decision (stopped or not, swallowed or not, told or not, what the press is) is made here.
// GateFacts: {type, key, point {x, y} | null, inHole (the point is in a hole the base left open for a question), pressOn ('block' | 'background' | 'other'), inCode, view (a view control: zoom, clean up),
//   closer (the target is the closer of an open window), windowOpen (a window is open), inNotOpen (the add and delete parts), pickUi (a question about a button is on)}.
import cases from './freeze-contract.cases.json';

export const FROZEN_EVENTS = Object.freeze(cases.frozen.slice());
export const PICK_UI_EVENTS = Object.freeze(cases.pickUi.events.slice());
export const PICK_MAX_MOVE = cases.pick.maxMovePx; // the one limit, a block press and a button press alike (the test holds pickUi.maxMovePx equal to it)
export const ESCAPE_KEY = cases.windowClose.escape.key;
export const NOT_A_BUTTON = '\u0000not-a-button';
export const REQUIRED_FACTS = Object.freeze(['type', 'key', 'point', 'inHole', 'pressOn', 'inCode', 'view', 'closer', 'windowOpen', 'inNotOpen', 'pickUi']);

const FROZEN = new Set(cases.frozen);
const POINTER = new Set(cases.pointer);
const MOVING = new Set(cases.moving);
const PAN = new Set(cases.panEvents);
const SCROLL = new Set(cases.view.scrollEvents);
const PRESSES = new Set(cases.pointer.filter((type) => /down$|start$/.test(type)));
const LIFTS = new Set(cases.pointer.filter((type) => /up$|end$|cancel$/.test(type)));
const ESCAPE_EVENTS = new Set(cases.windowClose.escape.events);
const PICK_UI = new Set(cases.pickUi.events);
const INERT = new Set(cases.pickUi.inert);
const WINDOW_CLOSE = 'window-close';

// The names of the facts an editor did not hand in (undefined: an editor says `false` or `null` when it has no such thing). Read by the editor's own test; at run time a missing fact is the safe side:
// no button name is "not a button", no `closer` is no closer, and no `windowOpen` is a window open (Escape keeps working, a child is never stuck).
export function missingFacts(facts) {
  return REQUIRED_FACTS.filter((name) => facts[name] === undefined);
}

// Escape while a window is open (windowClose): the key and the two events of the contract; `windowOpen` missing counts as open.
export function isEscapeInWindow(facts) {
  return facts.windowOpen !== false && facts.key === ESCAPE_KEY && ESCAPE_EVENTS.has(facts.type);
}

// The press now held began on the code background: a pan of it passes (viewing only). The editor keeps the value and hands it back as `facts.panning` of the next events. Not frozen: no pan. A press sets it, a lift ends it.
export function nextPanning(panning, frozen, facts) {
  if (!frozen) {
    return false;
  }
  if (PRESSES.has(facts.type)) {
    return facts.pressOn === 'background' && !facts.inNotOpen;
  }
  if (LIFTS.has(facts.type)) {
    return false;
  }
  return Boolean(panning);
}

// frozen: null (not frozen) or {spotlight}; facts: GateFacts plus `panning` (nextPanning). True: the editor stops the event.
// Viewing passes in EVERY freeze: a view control, the wheel in the code area, a pan of the code background. A window can always be left: the closer of an open window and Escape while one is open.
// A question (a spotlight) leaves open the pointer in its holes, and the presses of a question about a button (they are judged by veilStep); never the keyboard, never an add or a delete.
export function blockedInFreeze(frozen, facts) {
  const type = facts.type;
  if (!frozen || !FROZEN.has(type)) {
    return false;
  }
  if ((facts.view || facts.closer) && POINTER.has(type) && !MOVING.has(type)) {
    return false;
  }
  if (isEscapeInWindow(facts)) {
    return false;
  }
  if (SCROLL.has(type) && facts.inCode) {
    return false;
  }
  if (facts.panning && PAN.has(type)) {
    return false;
  }
  if (facts.pressOn === 'background' && !facts.inNotOpen && POINTER.has(type) && !MOVING.has(type)) {
    return false;
  }
  if (frozen.spotlight && MOVING.has(type)) {
    return true;
  }
  if (frozen.spotlight && facts.pickUi && PICK_UI.has(type)) {
    return false;
  }
  if (frozen.spotlight && POINTER.has(type) && !facts.inNotOpen) {
    return !facts.inHole;
  }
  return true;
}

// The lock cue (contract lockCue): a press that the gate stops shows the lock where it was made; a press that passes does not. The drawing is the editor's.
export function lockCueAt(frozen, facts) {
  return PRESSES.has(facts.type) && blockedInFreeze(frozen, facts);
}

// What a `pick` message asks: {picking, ui, allow, asked}. `ui` only with `ui: true` and only while on; without it the pick is the block pick. `allow`: the names the platform lets through the veil, and `window-close` always (a child is never trapped in a window).
// `asked`: the name it asks about, never `window-close` (a closer is never asked).
export function pickMode(msg) {
  const ui = Boolean(msg && msg.on && msg.ui === true);
  const sent = ui && Array.isArray(msg.allow) ? msg.allow.filter((name) => typeof name === 'string') : [];
  return {
    picking: Boolean(msg && msg.on),
    ui,
    allow: ui ? Array.from(new Set(sent.concat([WINDOW_CLOSE]))) : [],
    asked: ui && typeof msg.asked === 'string' && msg.asked !== WINDOW_CLOSE ? msg.asked : '',
  };
}

// Is the release a pick: the same thing (button or block, `key`) the press began on, and a move of less than PICK_MAX_MOVE. `press`: {key, point} as veilStep hands it back, or null. A press or release with no place counts as not moved.
export function isPick(press, key, point) {
  if (!press || key === null || key === undefined || press.key !== key) {
    return false;
  }
  if (!press.point || !point) {
    return true;
  }
  return Math.hypot(point.x - press.point.x, point.y - press.point.y) < PICK_MAX_MOVE;
}

// One event of a press while a button is asked about (pickUi) -> {press, swallow, tell, notButton}.
// `press`: what the press remembered ({key, point} or null); `phase`: 'press' | 'release' | 'other' (a click, a menu); `allow`: pickMode's allow;
// `facts`: {name: the button name under the event or null, viewOnly: the press is on the code background (a pan: never swallowed), closer: the target is the closer of an open window, windowOpen, point}.
// THE VEIL (decision 0221): the veil only draws; a press is classified by its target. Everything is swallowed (it runs nothing, not even the right answer) except a name in `allow` (the openers on the way, which reach the editor too) and a pan of the background.
// A press is told on release, on the button it began on, when it did not move: `tell` the name (a way-only name such as `category` too: the platform says "on the way" for it, as it always did), or `notButton` for a press on anything that is no button (a block, the background, a tile with no name, an inert part).
// THE CLOSER: the closer of an open window is no button that is asked and no answer: it is never swallowed, never told, never counted; the press goes to the editor and the window closes.
export function veilStep(press, phase, facts, allow) {
  if (facts.closer || facts.name === WINDOW_CLOSE) {
    return { press: null, swallow: false, tell: null, notButton: false };
  }
  const name = facts.name && !INERT.has(facts.name) ? facts.name : null;
  const swallow = !facts.viewOnly && !(name && allow.includes(name));
  const key = name || NOT_A_BUTTON;
  if (phase === 'press') {
    return { press: { key, point: facts.point || null }, swallow, tell: null, notButton: false };
  }
  if (phase === 'release') {
    const picked = isPick(press, key, facts.point || null);
    return { press: null, swallow, tell: picked && name ? name : null, notButton: picked && !name };
  }
  return { press, swallow, tell: null, notButton: false };
}
