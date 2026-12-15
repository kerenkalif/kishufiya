// A sprite, costume or sound tile holds a delete x on its corner (platform #82, same class as the stage tile): a press on the x is not
// a press of the tile. Through the REAL tile markup:   npx jest test/unit/kishufiya-guide/tile-delete-real
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import {IntlProvider} from 'react-intl';

import {deleteHoles} from '../../../src/components/kishufiya-guide/targets.js';
import {pressTold} from '../../../src/components/kishufiya-guide/press-tell.js';

const TILE = {left: 0, right: 60, top: 20, bottom: 80};
const X = {left: 48, right: 68, top: 10, bottom: 30}; // the x sticks out of the tile's top corner
const box = r => ({...r, width: r.right - r.left, height: r.bottom - r.top});

describe('the delete x of a tile', () => {
    // eslint-disable-next-line global-require
    const Item = require('../../../src/components/sprite-selector-item/sprite-selector-item.jsx').default;
    const render = selected => ReactDOMServer.renderToStaticMarkup(
        <IntlProvider locale="en">
            <Item
                name="Dragon"
                number={1}
                selected={selected}
                onClick={() => {}}
                onDeleteButtonClick={() => {}}
            />
        </IntlProvider>
    );
    const docOf = markup => {
        const els = (markup.match(/data-guide="tile-delete"/g) || []).map(() => ({getBoundingClientRect: () => box(X)}));
        return {querySelectorAll: s => (s === '[data-guide="tile-delete"]' ? els : [])};
    };
    const guide = {id: 5};
    const named = {rect: TILE, via: 'sprite', way: false};
    const at = r => ({clientX: (r.left + r.right) / 2, clientY: (r.top + r.bottom) / 2});

    test('T1: the selected tile marks its delete x, an unselected one has none', () => {
        global.document = docOf(render(true));
        expect(deleteHoles()).toHaveLength(1);
        global.document = docOf(render(false));
        expect(deleteHoles()).toHaveLength(0);
    });
    test('T2: a press on the x is not told as a press of the tile, a press on the tile is', () => {
        global.document = docOf(render(true));
        const holes = deleteHoles();
        // the centre of the x lies inside the tile's box + slack: without the hole it would be told
        expect(pressTold({named, guide, point: {clientX: 54, clientY: 25}})).not.toBeNull();
        expect(pressTold({named, guide, point: {clientX: 54, clientY: 25}, holes})).toBeNull();
        expect(pressTold({named, guide, point: at({left: 0, right: 40, top: 40, bottom: 80}), holes}))
            .toEqual({type: 'guide-clicked', id: 5, via: 'sprite', way: false});
    });
});
