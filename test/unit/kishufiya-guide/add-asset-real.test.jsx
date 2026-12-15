// The "add" button of the costume / sound panel, through the REAL components (selector.jsx -> action-menu.jsx), not a guessed class:
//   npx jest test/unit/kishufiya-guide/add-asset-real
// Node has no DOM: the panel is rendered to markup, and the mark found in it is read back into the stand-in document that
// targets.js resolve() is given (as costume-tile-real.test.jsx does). CSS modules are mocked empty here, so the mark is data-guide.
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import {Provider} from 'react-redux';
import configureStore from 'redux-mock-store';

import {resolve} from '../../../src/components/kishufiya-guide/targets.js';

jest.mock('../../../src/lib/get-costume-url', () => () => null);
jest.mock('../../../src/lib/storage', () => ({}));

const mockStore = configureStore();

describe('the add button of the asset panel in the real editor markup', () => {
    // eslint-disable-next-line global-require
    const Selector = require('../../../src/components/asset-panel/selector.jsx').default;
    const render = (dragType, buttons) => ReactDOMServer.renderToStaticMarkup(
        <Provider
            store={mockStore({
                locales: {isRtl: false},
                scratchGui: {
                    assetDrag: {dragging: false, index: null, dragType: null},
                    hoveredTarget: {receivedBlocks: false, sprite: null},
                    vm: {}
                }
            })}
        >
            <Selector
                buttons={buttons}
                dragType={dragType}
                items={[{name: 'a', url: 'u'}]}
                selectedItemIndex={0}
                onItemClick={() => {}}
            />
        </Provider>
    );
    const buttons = [
        {title: 'Choose', img: 'i.svg', onClick: () => {}},
        {title: 'Paint', img: 'p.svg', onClick: () => {}}
    ];
    // the buttons that carry the mark, as stand-in elements; the selector is looked up the way the page does (document.querySelector)
    const documentOf = markup => {
        const tags = markup.match(/<button[^>]*data-guide="add-asset"[^>]*>/g) || [];
        const els = tags.map(() => ({getBoundingClientRect: () => ({left: 0, right: 44, top: 0, bottom: 44, width: 44, height: 44})}));
        return {
            tags,
            querySelector: selector => (selector === '[data-guide="add-asset"]' ? els[0] || null : null),
            activeElement: null
        };
    };

    test.each(['COSTUME', 'SOUND'])('%s panel: exactly one add button carries the mark, and {ui:add-asset} finds it', dragType => {
        const doc = documentOf(render(dragType, buttons));
        expect(doc.tags).toHaveLength(1);
        expect(doc.tags[0]).toContain('aria-label="Choose"'); // the main button, not one of the "more" buttons
        global.document = doc;
        expect(resolve({ui: 'add-asset'}, null)).toMatchObject({via: 'ui', rect: {width: 44, height: 44}});
    });
    test('a panel with no buttons has no add button: missing', () => {
        const doc = documentOf(render('COSTUME', []));
        expect(doc.tags).toHaveLength(0);
        global.document = doc;
        expect(resolve({ui: 'add-asset'}, null)).toEqual({missing: 'ui'});
    });
});
