// כישופייה (2026-11-28, platform sprite-need.ts libraryFilterOf): in a step where the child chooses a sprite,
// the sprite window shows only the sprites that fit. The page decides which (a list by name and by pictures,
// or a count of costumes); this only holds what it said and keeps the items that match. No page, or no
// 'library-filter' sent: the window shows every sprite, as Scratch has it. An editor from before ignores it.
let held = null;

const lower = value => String(value || '').trim()
    .toLowerCase();

// {kind: 'sprite', names?: [lower-case names], assets?: [picture ids], minCostumes?: n} | {clear: true}
export const setLibraryFilter = msg => {
    if (!msg || msg.clear || msg.kind !== 'sprite') {
        held = null;
        return;
    }
    const names = Array.isArray(msg.names) ? msg.names.map(lower).filter(Boolean) : [];
    const assets = Array.isArray(msg.assets) ? msg.assets.filter(Boolean) : [];
    const min = Number(msg.minCostumes) > 1 ? Math.floor(msg.minCostumes) : 0;
    held = names.length || assets.length || min ? {names, assets, min} : null;
};

export const libraryFiltered = () => held !== null;

const fits = (item, filter) => {
    if (!item || typeof item !== 'object') return true; // the divider of the favourites
    const costumes = Array.isArray(item.costumes) ? item.costumes : [];
    if (filter.names.length || filter.assets.length) {
        const byName = [item.name, item.description].some(one => filter.names.includes(lower(one)));
        const byPicture = costumes.some(one => one && filter.assets.includes(one.assetId));
        if (!byName && !byPicture) return false;
    }
    return !filter.min || costumes.length >= filter.min;
};

// The sprites to show: those that fit; all of them when nothing is asked,
// and when none would fit (an empty window is no choice)
export const filterSprites = items => {
    if (!held || !Array.isArray(items)) return items;
    const kept = items.filter(item => fits(item, held));
    return kept.length ? kept : items;
};
