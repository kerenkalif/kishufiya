// Has an open library come to rest (platform SPEC-editor-base 3.2, `window.settled`)? Its items are drawn, and the
// category it opens on by itself - the lesson's own (`initialTag`), when the game has one - is the one it shows, or
// the child chose a category themselves. The guide speaks of the library's categories only then (decision 0060).
// `openingTag`: the category a library opens on. The tag usually arrives with the data, after mount; on a second
// open the data is cached and the tag is there at mount, so the library opens on it at once (until 22.11 it stayed
// on "all" then, and never said it had settled).
// `asked`: the category the PLATFORM says to open on (its 'library-opens' message, guide.js; platform issue 63): the library opens on it when it
// is the "all" button (its code key, or its Hebrew label 'הכל') or a category button this library has (`names`, lowercased, when known); an
// unknown category or none asked leaves today's rule, the lesson's own (`initialTag`), then "all". The editor decides nothing: it opens on what it was told.
export const openingTag = (initialTag, allTag, asked, names) => {
    const want = asked ? String(asked).trim().toLowerCase() : '';
    if (want === allTag || want === 'הכל') return allTag;
    if (want && names && names.includes(want)) return want;
    return initialTag ? initialTag.toLowerCase() : allTag;
};
export const librarySettled = ({canDisplay, hasData, initialTag, tagChosen, selectedTag}) => Boolean(
    canDisplay && hasData && (!initialTag || tagChosen || selectedTag === initialTag.toLowerCase())
);

// A search typed shows every category's items (the library's own rule), so the library leaves its opening category -
// by the child's own act, like a category pressed (`tagChosen`). Until 22.11 it was not counted as one: a library that
// opens on the lesson's category (`initialTag`) stopped being settled with the first letter typed and never was again,
// and the lesson, which says nothing of a library that has not come to rest, took its guide away for good.
// → the part of the library's state a search changes.
export const searchTyped = (query, allTag) => ({filterQuery: query, selectedTag: allTag, tagChosen: true});
