import classNames from 'classnames';
import bindAll from 'lodash.bindall';
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, injectIntl, intlShape} from 'react-intl';

import LibraryItem from '../../containers/library-item.jsx';
import Modal from '../../containers/modal.jsx';
import Divider from '../divider/divider.jsx';
import Filter from '../filter/filter.jsx';
import TagButton from '../../containers/tag-button.jsx';
import Spinner from '../spinner/spinner.jsx';
import Separator from '../tw-extension-separator/separator.jsx';
import RemovedTrademarks from '../tw-removed-trademarks/removed-trademarks.jsx';
import {APP_NAME} from '../../lib/brand.js';
import {START as MARKS_START, multiPick, itemsFor} from '../../lib/kishufiya-multipick.js';
import {notePicked} from '../kishufiya-guide/picks.js';
import {openingTag, librarySettled, searchTyped} from '../kishufiya-guide/library-settled.js';

import styles from './library.css';

const messages = defineMessages({
    filterPlaceholder: {
        id: 'gui.library.filterPlaceholder',
        defaultMessage: 'Search',
        description: 'Placeholder text for library search field'
    },
    allTag: {
        id: 'gui.library.allTag',
        defaultMessage: 'All',
        description: 'Label for library tag to revert to all items after filtering by tag.'
    },
    multiHint: {
        id: 'kishufiya.library.multiHint',
        defaultMessage: '{count} marked. Long press a marked item again to add them all',
        description: 'Kishufiya: shown only while several items are marked by touch'
    },
    multiHintCtrl: {
        id: 'kishufiya.library.multiHintCtrl',
        defaultMessage: '{count} marked. Let go of Ctrl to add them all',
        description: 'Kishufiya: shown only while several items are marked with Ctrl'
    }
});

const ALL_TAG = {tag: 'all', intlLabel: messages.allTag};
const tagListPrefix = [ALL_TAG];
// כישופייה: a tag with children (the platform's tag tree) opens them in place of the row.
const BACK_TAG = {tag: '__kishufiya_back__', intlLabel: '↩ כל הקטגוריות'};

class LibraryComponent extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleClose',
            'handleFilterChange',
            'handleFilterClear',
            'handleMouseEnter',
            'handleMouseLeave',
            'handlePlayingEnd',
            'handleSelect',
            'handleLongPress',
            'handleKeyDown',
            'handleKeyUp',
            'handleWindowBlur',
            'handleFavorite',
            'handleTagClick',
            'setFilteredDataRef'
        ]);
        const favorites = this.readFavoritesFromStorage();
        this.state = {
            playingItem: null,
            filterQuery: '',
            selectedTag: this.wantedTag(props), // כישופייה: a cached library has its tag at mount
            openTag: null, // the tag whose children the row shows (כישופייה)
            tagChosen: false,
            canDisplay: false,
            favorites,
            initialFavorites: favorites,
            multi: MARKS_START // kishufiya multi-pick (kishufiya-multipick.js)
        };
    }
    componentDidMount () {
        // Rendering all the items in the library can take a bit, so we'll always
        // show one frame with a loading spinner.
        setTimeout(() => {
            this.setState({
                canDisplay: true
            });
        });
        if (this.props.setStopHandler) this.props.setStopHandler(this.handlePlayingEnd);
        if (this.props.onItemsSelected) {
            document.addEventListener('keyup', this.handleKeyUp, true);
            document.addEventListener('keydown', this.handleKeyDown, true);
            window.addEventListener('blur', this.handleWindowBlur);
        }
    }
    componentDidUpdate (prevProps, prevState) {
        // כישופייה: open on the lesson's characters, once they arrive, unless the child already chose.
        const arrived = (this.props.initialTag && this.props.initialTag !== prevProps.initialTag) || (this.props.tags && !prevProps.tags);
        if (arrived && !this.state.tagChosen && this.wantedTag(this.props) !== this.state.selectedTag) {
            // the tag arrives with the data, after mount; guarded, so it runs once
            // eslint-disable-next-line react/no-did-update-set-state
            this.setState({selectedTag: this.wantedTag(this.props)});
        }
        if (prevState.filterQuery !== this.state.filterQuery ||
            prevState.selectedTag !== this.state.selectedTag) {
            this.scrollToTop();
        }

        if (this.state.favorites !== prevState.favorites) {
            try {
                localStorage.setItem(this.getFavoriteStorageKey(), JSON.stringify(this.state.favorites));
            } catch (error) {
                // ignore
            }
        }
    }
    componentWillUnmount () {
        document.removeEventListener('keyup', this.handleKeyUp, true);
        document.removeEventListener('keydown', this.handleKeyDown, true);
        window.removeEventListener('blur', this.handleWindowBlur);
    }
    // ---- kishufiya multi-pick. The one condition that turns it off: a lesson's one-sprite step waiting for a library
    // pick (guide.js sets the body's data-kishufiya-library-step while its target is in a library). To allow marking
    // there too, change this function. Follow-up: lessons that guide several sprites at once.
    // The category this library opens on: what the platform asked for this step (guide.js 'library-opens'), else the lesson's own (initialTag), else all
    wantedTag (props) {
        const names = props.tags ? props.tags.flatMap(t => [t.tag, ...(t.children || []).map(c => c.tag)]).map(n => String(n).toLowerCase()) : null;
        return openingTag(props.initialTag, ALL_TAG.tag, document.body.getAttribute('data-kishufiya-library-opens'), names);
    }
    multiAllowed () {
        if (!this.props.onItemsSelected) return false;
        const since = document.body.getAttribute('data-kishufiya-library-step');
        if (since === null) return true;
        // set by guide.js each time the lesson speaks; a minute of silence means the lesson is gone
        return Date.now() - Number(since) > 60000;
    }
    keyOf (item) {
        return item[this.props.persistableKey];
    }
    applyMulti (event) {
        const {state, add} = multiPick(this.state.multi, event);
        this.setState({multi: state});
        if (add) {
            const items = itemsFor(add, this.props.data, item => this.keyOf(item));
            this.handleClose();
            // the tile's own name, in marking order (picks.js); only a library whose pick the lesson hears of
            if (this.props.tellsPicks) items.forEach(item => notePicked(item.name));
            if (items.length) this.props.onItemsSelected(items);
        }
    }
    handleKeyDown (e) {
        if (e.key === 'Escape' && this.state.multi.marks.length) this.applyMulti({type: 'cancel'});
    }
    handleKeyUp (e) {
        if ((e.key === 'Control' || e.key === 'Meta') && this.state.multi.mode === 'ctrl') {
            this.applyMulti({type: 'ctrl-up'});
        }
    }
    handleWindowBlur () {
        // Ctrl may be let go outside the window and we would never hear: marks are dropped, nothing is added
        if (this.state.multi.marks.length) this.applyMulti({type: 'cancel'});
    }
    handleLongPress (id) {
        const item = this.getFilteredData()[id];
        if (!this.multiAllowed() || !item || item === '---') return false;
        this.applyMulti({type: 'long', key: this.keyOf(item)});
        return true;
    }
    handleSelect (id, mods) {
        const item = this.getFilteredData()[id];
        if (this.multiAllowed() && item && item !== '---' && (
            (mods && mods.ctrl) || this.state.multi.mode !== null
        )) {
            this.applyMulti({type: 'click', key: this.keyOf(item), ctrl: Boolean(mods && mods.ctrl)});
            return;
        }
        const picked = this.getFilteredData()[id];
        if (this.props.tellsPicks) notePicked(picked && picked.name);
        this.handleClose();
        this.props.onItemSelected(picked);
    }
    readFavoritesFromStorage () {
        let data;
        try {
            data = JSON.parse(localStorage.getItem(this.getFavoriteStorageKey()));
        } catch (error) {
            // ignore
        }
        if (!Array.isArray(data)) {
            data = [];
        }
        return data;
    }
    getFavoriteStorageKey () {
        return `tw:library-favorites:${this.props.id}`;
    }
    handleFavorite (id) {
        const data = this.getFilteredData()[id];
        const key = data[this.props.persistableKey];
        this.setState(oldState => ({
            favorites: oldState.favorites.includes(key) ? (
                oldState.favorites.filter(i => i !== key)
            ) : (
                [...oldState.favorites, key]
            )
        }));
    }
    handleClose () {
        this.props.onRequestClose();
    }
    handleTagClick (clicked) {
        let tag = clicked;
        if (clicked === BACK_TAG.tag) {
            tag = ALL_TAG.tag;
            this.setState({openTag: null});
        } else {
            const parent = (this.props.tags || []).find(t => t.tag === clicked && t.children);
            if (parent) this.setState({openTag: parent});
        }
        this.setState({tagChosen: true});
        if (this.state.playingItem === null) {
            this.setState({
                filterQuery: '',
                selectedTag: tag.toLowerCase()
            });
        } else {
            this.props.onItemMouseLeave(this.getFilteredData()[[this.state.playingItem]]);
            this.setState({
                filterQuery: '',
                playingItem: null,
                selectedTag: tag.toLowerCase()
            });
        }
    }
    handleMouseEnter (id) {
        // don't restart if mouse over already playing item
        if (this.props.onItemMouseEnter && this.state.playingItem !== id) {
            this.props.onItemMouseEnter(this.getFilteredData()[id]);
            this.setState({
                playingItem: id
            });
        }
    }
    handleMouseLeave (id) {
        if (this.props.onItemMouseLeave) {
            this.props.onItemMouseLeave(this.getFilteredData()[id]);
            this.setState({
                playingItem: null
            });
        }
    }
    handlePlayingEnd () {
        if (this.state.playingItem !== null) {
            this.setState({
                playingItem: null
            });
        }
    }
    handleFilterChange (event) {
        // כישופייה: a search typed leaves the opening category, and that is the child's own act (library-settled.js
        // searchTyped): the library stays settled, as after a category pressed
        const typed = searchTyped(event.target.value, ALL_TAG.tag);
        if (this.state.playingItem === null) {
            this.setState(typed);
        } else {
            this.props.onItemMouseLeave(this.getFilteredData()[[this.state.playingItem]]);
            this.setState({...typed, playingItem: null});
        }
    }
    handleFilterClear () {
        this.setState({filterQuery: ''});
    }
    getFilteredData () {
        // When no filtering, favorites get their own section
        if (this.state.selectedTag === 'all' && !this.state.filterQuery) {
            const favoriteItems = this.props.data
                .filter(dataItem => (
                    this.state.initialFavorites.includes(dataItem[this.props.persistableKey])
                ))
                .map(dataItem => ({
                    ...dataItem,
                    key: `favorite-${dataItem[this.props.persistableKey]}`
                }));

            if (favoriteItems.length) {
                favoriteItems.push('---');
            }

            return [
                ...favoriteItems,
                ...this.props.data
            ];
        }

        // When filtering, favorites are just listed first, not in a separate section.
        const favoriteItems = [];
        const nonFavoriteItems = [];
        for (const dataItem of this.props.data) {
            if (dataItem === '---') {
                // ignore
            } else if (this.state.initialFavorites.includes(dataItem[this.props.persistableKey])) {
                favoriteItems.push(dataItem);
            } else {
                nonFavoriteItems.push(dataItem);
            }
        }

        let filteredItems = favoriteItems.concat(nonFavoriteItems);

        if (this.state.selectedTag !== 'all') {
            filteredItems = filteredItems.filter(dataItem => (
                dataItem.tags &&
                dataItem.tags.map(i => i.toLowerCase()).includes(this.state.selectedTag)
            ));
        }

        if (this.state.filterQuery) {
            filteredItems = filteredItems.filter(dataItem => {
                const search = [...dataItem.tags];
                if (dataItem.name) {
                    // Use the name if it is a string, else use formatMessage to get the translated name
                    if (typeof dataItem.name === 'string') {
                        search.push(dataItem.name);
                    } else {
                        search.push(this.props.intl.formatMessage(dataItem.name.props, {
                            APP_NAME
                        }));
                    }
                }
                if (dataItem.description) {
                    if (typeof dataItem.description === 'string') {
                        search.push(dataItem.description);
                    } else {
                        search.push(this.props.intl.formatMessage(dataItem.description.props, {
                            APP_NAME
                        }));
                    }
                }
                return search
                    .join('\n')
                    .toLowerCase()
                    .includes(this.state.filterQuery.toLowerCase());
            });
        }

        return filteredItems;
    }
    scrollToTop () {
        this.filteredDataRef.scrollTop = 0;
    }
    setFilteredDataRef (ref) {
        this.filteredDataRef = ref;
    }
    // כישופייה: has the library loaded its items and moved to its opening category? The guide reads this
    // (data-kishufiya-settled, editorWindow in targets.js) so it does not speak while the library is still on its way.
    isSettled () {
        return librarySettled({
            canDisplay: this.state.canDisplay,
            hasData: Boolean(this.props.data),
            initialTag: this.wantedTag(this.props) === ALL_TAG.tag ? null : this.wantedTag(this.props),
            tagChosen: this.state.tagChosen,
            selectedTag: this.state.selectedTag
        });
    }
    render () {
        const filteredData = this.state.canDisplay && this.props.data && this.getFilteredData();
        return (
            <Modal
                fullScreen
                contentLabel={this.props.title}
                id={this.props.id}
                onRequestClose={this.handleClose}
            >
                <div
                    data-kishufiya-load-failed={String(Boolean(this.props.loadFailed))}
                    data-kishufiya-settled={String(this.isSettled())}
                    hidden
                />
                {(this.props.filterable || this.props.tags) && (
                    <div className={styles.filterBar}>
                        {this.props.filterable && (
                            <Filter
                                className={classNames(
                                    styles.filterBarItem,
                                    styles.filter
                                )}
                                filterQuery={this.state.filterQuery}
                                inputClassName={styles.filterInput}
                                placeholderText={this.props.intl.formatMessage(messages.filterPlaceholder)}
                                onChange={this.handleFilterChange}
                                onClear={this.handleFilterClear}
                            />
                        )}
                        {this.props.filterable && this.props.tags && (
                            <Divider className={classNames(styles.filterBarItem, styles.divider)} />
                        )}
                        {this.props.tags &&
                            <div className={styles.tagWrapper}>
                                {(this.state.openTag ?
                                    [BACK_TAG, this.state.openTag].concat(this.state.openTag.children) :
                                    tagListPrefix.concat(this.props.tags)
                                ).map(({children, ...tagProps}, id) => ( // eslint-disable-line no-unused-vars
                                    <TagButton
                                        active={this.state.selectedTag === tagProps.tag.toLowerCase()}
                                        className={classNames(
                                            styles.filterBarItem,
                                            styles.tagButton,
                                            tagProps.className
                                        )}
                                        key={`tag-button-${tagProps.tag}-${id}`}
                                        onClick={this.handleTagClick}
                                        {...tagProps}
                                    />
                                ))}
                            </div>
                        }
                    </div>
                )}
                <div
                    className={classNames(styles.libraryScrollGrid, {
                        [styles.withFilterBar]: this.props.filterable || this.props.tags
                    })}
                    ref={this.setFilteredDataRef}
                >
                    {filteredData && this.getFilteredData().map((dataItem, index) => (
                        dataItem === '---' ? (
                            <Separator key={index} />
                        ) : (
                            <LibraryItem
                                badge={typeof dataItem.badge === 'string' ? dataItem.badge : null}
                                bluetoothRequired={dataItem.bluetoothRequired}
                                collaborator={dataItem.collaborator}
                                description={dataItem.description}
                                disabled={dataItem.disabled}
                                extensionId={dataItem.extensionId}
                                href={dataItem.href}
                                featured={dataItem.featured}
                                hidden={dataItem.hidden}
                                iconMd5={dataItem.costumes ? dataItem.costumes[0].md5ext : dataItem.md5ext}
                                iconRawURL={dataItem.rawURL}
                                icons={dataItem.costumes}
                                id={index}
                                marked={this.state.multi.marks.includes(dataItem[this.props.persistableKey])}
                                onLongPress={this.props.onItemsSelected ? this.handleLongPress : null}
                                favorite={this.state.favorites.includes(dataItem[this.props.persistableKey])}
                                onFavorite={this.handleFavorite}
                                insetIconURL={dataItem.insetIconURL}
                                internetConnectionRequired={dataItem.internetConnectionRequired}
                                isPlaying={this.state.playingItem === index}
                                kishufiyaAsset={Boolean(dataItem.kishufiyaAsset)}
                                key={dataItem.key || (
                                    typeof dataItem.name === 'string' ?
                                        dataItem.name :
                                        dataItem.rawURL
                                )}
                                name={dataItem.name}
                                credits={dataItem.credits}
                                samples={dataItem.samples}
                                docsURI={dataItem.docsURI}
                                showPlayButton={this.props.showPlayButton}
                                onMouseEnter={this.handleMouseEnter}
                                onMouseLeave={this.handleMouseLeave}
                                onSelect={this.handleSelect}
                            />
                        )
                    ))}
                    {filteredData && this.props.removedTrademarks && (
                        <React.Fragment>
                            {filteredData.length > 0 && (
                                <Separator />
                            )}
                            <RemovedTrademarks />
                        </React.Fragment>
                    )}
                    {!filteredData && (
                        <div className={styles.spinnerWrapper}>
                            <Spinner
                                large
                                level="primary"
                            />
                        </div>
                    )}
                </div>
                {this.state.multi.mode !== null && (
                    <div className={styles.multiHint}>
                        {this.props.intl.formatMessage(
                            this.state.multi.mode === 'touch' ? messages.multiHint : messages.multiHintCtrl,
                            {count: this.state.multi.marks.length}
                        )}
                    </div>
                )}
            </Modal>
        );
    }
}

LibraryComponent.propTypes = {
    data: PropTypes.oneOfType([
        PropTypes.arrayOf(PropTypes.oneOfType([
            /* eslint-disable react/no-unused-prop-types, lines-around-comment */
            // An item in the library
            PropTypes.shape({
                // @todo remove md5/rawURL prop from library, refactor to use storage
                md5: PropTypes.string,
                name: PropTypes.oneOfType([
                    PropTypes.string,
                    PropTypes.node
                ]),
                rawURL: PropTypes.string
            }),
            PropTypes.string
            /* eslint-enable react/no-unused-prop-types, lines-around-comment */
        ])),
        PropTypes.instanceOf(Promise)
    ]),
    filterable: PropTypes.bool,
    id: PropTypes.string.isRequired,
    persistableKey: PropTypes.string,
    intl: intlShape.isRequired,
    onItemMouseEnter: PropTypes.func,
    onItemMouseLeave: PropTypes.func,
    onItemSelected: PropTypes.func,
    onItemsSelected: PropTypes.func,
    onRequestClose: PropTypes.func,
    setStopHandler: PropTypes.func,
    showPlayButton: PropTypes.bool,
    initialTag: PropTypes.string,
    loadFailed: PropTypes.bool, // כישופייה: the list never came (library-load.js): told to the platform for its log; the spinner stays as it was
    // כישופייה: a pick here is an add the lesson hears of (library-pick): sprites, costumes, backdrops, sounds
    tellsPicks: PropTypes.bool,
    tags: PropTypes.arrayOf(PropTypes.shape(TagButton.propTypes)),
    title: PropTypes.string.isRequired,
    removedTrademarks: PropTypes.bool
};

LibraryComponent.defaultProps = {
    filterable: true,
    persistableKey: 'name',
    showPlayButton: false
};

export default injectIntl(LibraryComponent);
