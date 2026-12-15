// The stage tile's mark through the REAL StageSelector markup (platform #82): the ring and the press are the tile's own pressable
// part (header + thumbnail), never the add-backdrop button that sits inside the same box.
//   npx jest test/unit/kishufiya-guide/stage-tile-real
// Node has no layout: the markup is rendered with CSS-module class names of the shipped shape ("[file]_[class]_[hash]"), read back
// into the stand-in document targets.js resolve() is given, and each element gets the box the stage-selector.css layout gives it
// (root = the whole column, add button absolutely placed at its bottom, header + thumbnail on top).
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import {IntlProvider} from 'react-intl';

import {resolve} from '../../../src/components/kishufiya-guide/targets.js';
import {pressTold} from '../../../src/components/kishufiya-guide/press-tell.js';

jest.mock('../../../src/components/stage-selector/stage-selector.css', () => new Proxy({}, {
    get: (_, key) => (key === '__esModule' ? undefined : `stage-selector_${String(key).replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}_h`)
}));

// the boxes (client px) of the layout: a 72px column
const ROOT = {left: 0, right: 72, top: 0, bottom: 200};
const TOP_PART = {left: 0, right: 72, top: 0, bottom: 80};
const ADD_BUTTON = {left: 16, right: 56, top: 150, bottom: 190};
const box = r => ({...r, width: r.right - r.left, height: r.bottom - r.top});

const documentOf = markup => {
    const els = [];
    const tag = /<([a-z]+)\b([^>]*)>/g;
    let m;
    while ((m = tag.exec(markup)) !== null) {
        const attrs = m[2];
        const cls = (/class="([^"]*)"/.exec(attrs) || [null, ''])[1];
        const guide = (/data-guide="([^"]*)"/.exec(attrs) || [null, null])[1];
        let rect = null;
        if (cls.includes('stage-selector_stage-selector_')) rect = ROOT;
        else if (cls.includes('stage-selector_add-button_')) rect = ADD_BUTTON;
        else if (guide === 'stage-tile') rect = TOP_PART;
        if (rect) els.push({cls, guide, getBoundingClientRect: () => box(rect), className: cls});
    }
    const matches = (el, selector) => {
        const c = /^\[class\*="([^"]+)"\]$/.exec(selector);
        if (c) return el.cls.includes(c[1]);
        const d = /^\[data-guide="([^"]+)"\]$/.exec(selector);
        return Boolean(d) && el.guide === d[1];
    };
    return {
        els,
        querySelector: selector => els.find(el => matches(el, selector)) || null,
        activeElement: null
    };
};

describe('the stage tile in the real editor markup', () => {
    // eslint-disable-next-line global-require
    const StageSelector = require('../../../src/components/stage-selector/stage-selector.jsx').default;
    const render = () => ReactDOMServer.renderToStaticMarkup(
        <IntlProvider locale="en">
            <StageSelector
                backdropCount={1}
                selected
                url="u"
                onClick={() => {}}
                onNewBackdropClick={() => {}}
                onSurpriseBackdropClick={() => {}}
                onEmptyBackdropClick={() => {}}
                onBackdropFileUploadClick={() => {}}
                onBackdropFileUpload={() => {}}
            />
        </IntlProvider>
    );
    const centre = r => ({clientX: (r.left + r.right) / 2, clientY: (r.top + r.bottom) / 2});
    const guide = {id: 3};

    test('T1: the stage-tile rect does not contain the add-backdrop button, and covers the header and the thumbnail', () => {
        global.document = documentOf(render());
        const found = resolve({ui: 'stage-tile'}, null);
        expect(found.via).toBe('ui');
        const add = resolve({ui: 'add-backdrop'}, null).rect;
        expect(found.rect.bottom).toBeLessThan(add.top);
        expect(found.rect.top).toBeLessThanOrEqual(TOP_PART.top);
    });
    test('T2: a press at the add-backdrop button is not told as a press of the stage-tile mark', () => {
        global.document = documentOf(render());
        const named = resolve({ui: 'stage-tile'}, null);
        const add = resolve({ui: 'add-backdrop'}, null).rect;
        expect(pressTold({named: {rect: named.rect, via: named.via, way: false}, guide, point: centre(add)})).toBeNull();
        // the tile's own part is still told
        expect(pressTold({named: {rect: named.rect, via: named.via, way: false}, guide, point: centre(TOP_PART)}))
            .toEqual({type: 'guide-clicked', id: 3, via: 'ui', way: false});
    });
});
