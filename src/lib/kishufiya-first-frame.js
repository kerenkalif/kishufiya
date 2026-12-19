/**
 * The first frame of the player's finished game (19.12, bug 2 of the donuts day). The player boots its own default
 * project (a white stage and the mascot) and swaps the lesson's game in after a fetch; nothing drew the loaded game
 * until the runtime ran, so the opening (?nocover, no autoplay) showed the default project until the first click.
 * Decision 0140 item 4: the opening shows the game itself, stopped at its first frame, and runs on a click or a key.
 * Two rules, both here:
 *   - while the game is not drawn, the stage shows nothing (hidesUntilDrawn, the attribute on the body is the switch);
 *   - after the game loads, its first frame is drawn with the renderer only: no start, no green flag, no step, so no
 *     script runs (drawFirstFrame).
 */
import {coverHidden} from './kishufiya-player-cover.js';

export const FRAME_ATTR = 'data-first-frame';
export const FRAME_PENDING = 'pending';
export const FRAME_DRAWN = 'drawn';

// The opening player (?nocover) with a game to load: the default project must never be seen.
export const hidesUntilDrawn = (search, hasSource) => !!hasSource && coverHidden(search);

// One draw of what the project loaded; false when there is no renderer to draw with.
export const drawFirstFrame = vm => {
    const renderer = vm && vm.runtime && vm.runtime.renderer;
    if (!renderer) return false;
    renderer.draw();
    return true;
};

export const markFrame = (body, state) => {
    body.setAttribute(FRAME_ATTR, state);
};

// The style that hides the stage's canvas while the body says pending; the click overlay stays, so the first click works.
export const FRAME_CSS = `body[${FRAME_ATTR}="${FRAME_PENDING}"] canvas { visibility: hidden !important; }`;
