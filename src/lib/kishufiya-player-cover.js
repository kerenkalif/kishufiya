/**
 * The player's `?nocover` option (op94, 2026-12-18): the finished game of a lesson's opening shows its first frame with
 * NO green-flag veil. The game still waits (isStarted stays false) and starts on the child's first click or key on the
 * stage, which is also the gesture that unlocks the browser's audio. Without the option the player is as it was.
 * One place that reads the option: stage.jsx asks `coverHidden()`, nothing else looks at the address.
 */
export const COVER_OPTION = 'nocover';

export const coverHidden = (search = (typeof location === 'undefined' ? '' : location.search)) =>
    new URLSearchParams(search).has(COVER_OPTION);
