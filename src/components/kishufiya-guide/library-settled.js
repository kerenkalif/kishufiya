// Has an open library come to rest (platform SPEC-editor-base 3.2, `window.settled`)? Its items are drawn, and the
// category it opens on by itself - the lesson's own (`initialTag`), when the game has one - is the one it shows, or
// the child chose a category themselves. The guide speaks of the library's categories only then (decision 0060).
// `openingTag`: the category a library opens on. The tag usually arrives with the data, after mount; on a second
// open the data is cached and the tag is there at mount, so the library opens on it at once (until 22.11 it stayed
// on "all" then, and never said it had settled).
export const openingTag = (initialTag, allTag) => (initialTag ? initialTag.toLowerCase() : allTag);
export const librarySettled = ({canDisplay, hasData, initialTag, tagChosen, selectedTag}) => Boolean(
    canDisplay && hasData && (!initialTag || tagChosen || selectedTag === initialTag.toLowerCase())
);

// A search typed shows every category's items (the library's own rule), so the library leaves its opening category -
// by the child's own act, like a category pressed (`tagChosen`). Until 22.11 it was not counted as one: a library that
// opens on the lesson's category (`initialTag`) stopped being settled with the first letter typed and never was again,
// and the lesson, which says nothing of a library that has not come to rest, took its guide away for good.
// → the part of the library's state a search changes.
export const searchTyped = (query, allTag) => ({filterQuery: query, selectedTag: allTag, tagChosen: true});
