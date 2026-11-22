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
