// כישופייה (2026-11-28, platform sprite-need.ts libraryFilterOf): in a step where the child chooses a sprite,
// the sprite window shows only the sprites that fit. The PLATFORM decides which (it names them, by name and by
// pictures, from its one rule); this only holds what it said and keeps the items that are in it: no rule of its
// own, no counting of costumes. No page, or no 'library-filter' sent: the window shows every sprite, as Scratch
// has it.
// An editor from before ignores it.
let held = null;

const lower = value => String(value || '').trim()
    .toLowerCase();

// {kind: 'sprite', names: [lower-case names], assets: [picture ids]} | {clear: true}
export const setLibraryFilter = msg => {
    if (!msg || msg.clear || msg.kind !== 'sprite') {
        held = null;
        return;
    }
    const names = Array.isArray(msg.names) ? msg.names.map(lower).filter(Boolean) : [];
    const assets = Array.isArray(msg.assets) ? msg.assets.filter(Boolean) : [];
    held = names.length || assets.length ? {names, assets} : null;
};

export const libraryFiltered = () => held !== null;

const listed = item => {
    if (!item || typeof item !== 'object') return true; // the divider of the favourites
    const costumes = Array.isArray(item.costumes) ? item.costumes : [];
    return [item.name, item.description].some(one => held.names.includes(lower(one))) ||
        costumes.some(one => one && held.assets.includes(one.assetId));
};

// The sprites to show: those the platform listed; all of them when nothing is asked,
// and when none would be shown (an empty window is no choice)
export const filterSprites = items => {
    if (!held || !Array.isArray(items)) return items;
    const kept = items.filter(listed);
    return kept.length ? kept : items;
};
