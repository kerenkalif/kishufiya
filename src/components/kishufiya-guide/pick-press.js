// A pick (the child clicks a block the lesson asked about) is a click: it is told when the press is let go over the same block and has
// not moved, not when it begins, so a press that starts on a block and then moves (a drag) picks nothing. THE DECISION (was it a click on the same thing, did it move less than the limit) is veil-gate.js isPick (decision 0262, the same for a
// block and a button); this file only builds what a press remembers. The platform hears 'picked' once and never the press itself, so the later moment changes nothing for it.

// → what a press remembers (`block`: the block, or the name of the part; isPick reads it as `key`)
export const pressOn = (block, point) => ({key: block, point});
