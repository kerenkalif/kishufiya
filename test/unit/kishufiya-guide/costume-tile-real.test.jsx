// The costume tile's mark and the child's click, through the REAL components (no stand-in elements, no re-implemented click):
//   npx jest test/unit/kishufiya-guide/costume-tile-real
// Node has no DOM here: the components are rendered to markup, and the marks in that markup are read back into the stand-in
// document that targets.js resolve() is given.
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import TestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {IntlProvider} from 'react-intl';
import configureStore from 'redux-mock-store';

import {resolve} from '../../../src/components/kishufiya-guide/targets.js';

// the order of what the click did, shared with the mocks below (jest allows `mock`-prefixed names)
const mockLog = [];
let mockAssetPanelProps = null;

jest.mock('../../../src/lib/get-costume-url', () => () => null);
jest.mock('../../../src/lib/storage', () => ({}));
jest.mock('../../../src/lib/file-uploader.js', () => ({handleFileUpload: () => {}, costumeUpload: () => {}}));
jest.mock('../../../src/containers/paint-editor-wrapper.jsx', () => () => null);
jest.mock('../../../src/components/asset-panel/asset-panel.jsx', () => props => {
    mockAssetPanelProps = props;
    return null;
});
jest.mock('../../../src/components/kishufiya-guide/guide.js', () => ({
    tellCostumePicked: (target, index) => {
        const {costumePickedMessage: message} = jest.requireActual('../../../src/components/kishufiya-guide/costume-pick.js');
        mockLog.push({told: message(target, index), at: target.currentCostume});
    }
}));

const mockStore = configureStore();

// every [data-guide][data-index] tag of the markup becomes an element of the stand-in document, its height its index + 20
const documentOf = markup => {
    const els = [];
    const tag = /<[^>]*data-guide="costume-tile"[^>]*>/g;
    let m;
    while ((m = tag.exec(markup)) !== null) {
        const index = /data-index="(\d+)"/.exec(m[0]);
        const height = index ? Number(index[1]) + 20 : 1;
        els.push({
            guide: 'costume-tile', index: index ? Number(index[1]) : null, className: '',
            getBoundingClientRect: () => ({left: 0, right: 50, top: 0, bottom: height, width: 50, height})
        });
    }
    return {
        els,
        querySelector: selector => {
            const t = /^\[data-guide="([^"]+)"\]\[data-index="(\d+)"\]$/.exec(selector);
            if (t) return els.find(el => el.guide === t[1] && el.index === Number(t[2])) || null;
            return null;
        },
        activeElement: null
    };
};

describe('the costume tile in the real editor markup', () => {
    // eslint-disable-next-line global-require
    const Selector = require('../../../src/components/asset-panel/selector.jsx').default;
    const render = dragType => ReactDOMServer.renderToStaticMarkup(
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
                buttons={[]}
                dragType={dragType}
                items={[{name: 'a', url: 'u'}, {name: 'a', url: 'u'}, {name: 'b', url: 'u'}]}
                selectedItemIndex={0}
                onItemClick={() => {}}
            />
        </Provider>
    );

    test('every costume tile carries its own place, and {ui:costume-tile, costume:index} finds that tile', () => {
        const markup = render('COSTUME');
        const doc = documentOf(markup);
        expect(doc.els.map(el => el.index)).toEqual([0, 1, 2]);
        global.document = doc;
        for (const index of [0, 1, 2]) {
            expect(resolve({ui: 'costume-tile', costume: index}, null)).toMatchObject({via: 'ui', rect: {height: index + 20}});
        }
        expect(resolve({ui: 'costume-tile', costume: 3}, null)).toEqual({missing: 'ui'});
    });
    test('a sound list is not marked as costume tiles', () => {
        expect(documentOf(render('SOUND')).els).toHaveLength(0);
    });
});

describe('the costume tab click', () => {
    // eslint-disable-next-line global-require
    const CostumeTab = require('../../../src/containers/costume-tab.jsx').default;
    const target = () => ({
        id: 't1', isStage: false, currentCostume: 0,
        sprite: {costumes: [{name: 'a'}, {name: 'b'}, {name: 'c'}]},
        getName: () => 'Dragon',
        setCostume (i) {
            mockLog.push({set: i});
            this.currentCostume = i;
        }
    });
    const mount = () => {
        const editing = target();
        const vm = {editingTarget: editing};
        const store = mockStore({
            locales: {isRtl: false},
            scratchGui: {
                targets: {editingTarget: 't1', sprites: {t1: {costumes: editing.sprite.costumes, currentCostume: 0, costumeCount: 3}}, stage: {}},
                assetDrag: {dragging: false}
            }
        });
        mockLog.length = 0;
        TestRenderer.create(
            <Provider store={store}>
                <IntlProvider locale="en">
                    <CostumeTab vm={vm} />
                </IntlProvider>
            </Provider>
        );
        return {editing, click: index => mockAssetPanelProps.onItemClick(index)};
    };

    test('a child choosing another costume tells it once, before the switch', () => {
        const {click} = mount();
        click(2);
        expect(mockLog).toHaveLength(2);
        expect(mockLog[0].told).toEqual({type: 'costume-picked', sprite: 'Dragon', editingKey: 't1', costume: 'c', index: 2});
        expect(mockLog[0].at).toBe(0); // still the old costume when it was told
        expect(mockLog[1]).toEqual({set: 2});
    });
    test('the costume already shown tells nothing', () => {
        const {click} = mount();
        click(1);
        expect(mockLog[0].told).not.toBeNull();
        mockLog.length = 0;
        click(1);
        expect(mockLog[0].told).toBeNull(); // asked, and no message: the costume was already shown
        expect(mockLog[0].at).toBe(1);
    });
});
