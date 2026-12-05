// What the editor draws, as the page says it (platform SPEC-editor-base 3.2.1, decision 0124).
// The page sends `draw` {at, way}, each a Mark {style: 'ring' | 'soft' | 'none', colour: '#rrggbb' | null, arrow:
// boolean, grow: {afterMs, overMs, scale} | null, louderAfterMs: number | null}:
// `at` is drawn when the target itself is in sight, `way` on the thing in the way (a closed category, another sprite's
// tile, another tab, the search box; only 'ring' or 'none'). The editor decides nothing of it - not the style, not the
// colour, not whether to draw: it chooses between the two by the `way` it found (targets.js resolve) and draws that.
// Pure: no DOM. The cases are draw-contract.cases.json, the same file byte for byte in the platform and in both
// editors.

const STYLES = ['ring', 'soft', 'none'];
const WAY_STYLES = ['ring', 'none'];
const HEX = /^#[0-9a-f]{6}$/i;

export const NO_MARK = Object.freeze({style: 'none', colour: null, arrow: false, grow: null, louderAfterMs: null});

const colourOk = colour => colour === null || (typeof colour === 'string' && HEX.test(colour));
const markOk = (mark, styles) => Boolean(mark) && typeof mark === 'object' && styles.includes(mark.style) &&
    colourOk(mark.colour) && typeof mark.arrow === 'boolean';

// Is `draw` one this build knows? A style it does not know (or a soft mark on the way) is not guessed at.
export const drawKnown = draw => Boolean(draw) && typeof draw === 'object' &&
    markOk(draw.at, STYLES) && markOk(draw.way, WAY_STYLES);

// The mark to draw at the place found: `draw.way` when the editor found only the way to the target (`way` of resolve),
// else `draw.at`
export const markFor = (draw, way) => (way ? draw.way : draw.at);

// A located ask (`locate`, want.draw) draws the place alone: on the way nothing is drawn (the way is reported, never
// marked)
export const locateMarkFor = (draw, way) => (way ? NO_MARK : draw.at);

// What guide-at says was drawn: the style and the colour of the mark chosen
export const drawnOf = (draw, way) => {
    const mark = markFor(draw, way);
    return {style: mark.style, colour: mark.colour};
};

// What the editor does with a `draw` it was sent and the way it found: {draws, mark} for one it knows; for one it does
// not know {draws: false, answer: 'guide-missing', reason: 'unsupported'}: nothing is drawn and the page is told so.
export const drawPlan = (draw, way) => {
    if (!drawKnown(draw)) return {draws: false, answer: 'guide-missing', reason: 'unsupported'};
    const mark = markFor(draw, way);
    return {draws: mark.style !== 'none', mark};
};

// Nothing is drawn at the target nor on the way to it (guide levels 2-3, a window's own words): a guide that only
// reports
export const drawsNothing = draw => drawKnown(draw) && draw.at.style === 'none' && draw.way.style === 'none';

// May the editor scroll its code area to the target for this `draw`? Never for a bare one (guide-contract cases, `bare`): a guide that
// draws nothing only says where the target is, and the page never has the code move for a mark it does not draw. The ONE answer.
// It stays in the editor, driven by the base's `draw`: the base has no order for the code area (guide-scroll and guide-reveal name lists and
// boxes, never the code), so this editor scrolls the code on its own and this is what holds it back. Kishufonet scrolls only on the base's order.
export const scrollsFor = draw => !drawsNothing(draw);

// The arrow's size now, as a multiple of its own, `waited` ms after the target was shown: 1 until `grow.afterMs`, growing over
// `grow.overMs` to `grow.scale`, and it stays (K11). One formula, the cases' (draw-contract.cases.json kind `curve`, the same file
// the platform and the other editor pass); the numbers are the page's (the platform's limits.ts), none is the editor's. No `grow`
// (no arrow, or a held mark: the page decides): the arrow keeps its size.
export const growScale = (grow, waited) => {
    if (!grow || waited < grow.afterMs) return 1;
    if (grow.overMs <= 0) return grow.scale;
    return 1 + ((grow.scale - 1) * Math.min(1, (waited - grow.afterMs) / grow.overMs));
};
export const arrowScaleOf = (mark, waited) => growScale(mark && mark.grow, waited);

// Is the ring louder now, `waited` ms after the target was shown: from the mark's `louderAfterMs` on (cases: kind `louder`). A mark
// without it is never louder; whether a guide is held is the page's word, sent as no `louderAfterMs`.
export const louderOn = (mark, waited) => Boolean(mark) && typeof mark.louderAfterMs === 'number' && waited >= mark.louderAfterMs;

// A mark's colour as the page sends it (a hex colour, `Mark.colour`): the line and the glows the ring draws with, or
// null when there is
// none or it is not a hex colour - then no colour is set: the editor holds no colour of its own for a mark.
export const markColours = value => {
    const hex = typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value.slice(1) : null;
    if (!hex) return null;
    const full = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex;
    const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
    const rgba = alpha => `rgba(${r}, ${g}, ${b}, ${alpha})`;
    return {line: `#${full}`, glow: rgba(0.65), glowPoint: rgba(0.8), halo: rgba(0.35)};
};
