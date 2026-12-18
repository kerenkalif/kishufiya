// The player's ?nocover option (op94): no green-flag veil, the game still waits for the child's first click or key.
//   npm run test:cover
import {COVER_OPTION, coverHidden} from '../../../src/lib/kishufiya-player-cover.js';

test('the option is named nocover', () => {
    expect(COVER_OPTION).toBe('nocover');
});

test('the cover is hidden only when the address asks for it', () => {
    expect(coverHidden('?project=%2Fa&nocover')).toBe(true);
    expect(coverHidden('?nocover=1&project=%2Fa')).toBe(true);
    expect(coverHidden('?project=%2Fa')).toBe(false);
    expect(coverHidden('')).toBe(false);
});

test('autoplay is a different thing: it does not hide the cover by itself', () => {
    expect(coverHidden('?autoplay&project=%2Fa')).toBe(false);
});
