// Kishufiya (platform SPEC-lesson-flow rule 12, Keren 2026-10-29): the word for a block is "בלוק" everywhere a child
// or instructor reads it, never "לבנה". scratch-l10n's Hebrew says "לבנה"/"לבנים" in the GUI's messages
// (kishufiya-gui-words.json, applied here) and in scratch-blocks' (kishufiya-words.json, applied in blocks.js).
// Only a message that is still the original string is replaced, so a later translation is never overwritten, and
// the names of library sounds, sprites and backdrops ("(10) לבנת עץ") are not touched: they are not messages here.
import guiWords from './kishufiya-gui-words.json';

// Messages of Kishufiya's own (ids start with "kishufiya."): scratch-l10n has no translation for them, so the
// Hebrew one is added here; any other language falls back to the English defaultMessage at the place of use.
const addedMessages = {
    he: {
        'kishufiya.menuBar.tidyBlocks': 'ארגן בלוקים',
        'kishufiya.menuBar.undo': 'ביטול',
        'kishufiya.menuBar.redo': 'ביצוע חוזר',
        'kishufiya.menuBar.undoDeleteSprite': 'ביטול: מחיקת הדמות {name}',
        'kishufiya.menuBar.redoDeleteSprite': 'ביצוע חוזר: מחיקת הדמות {name}',
        'kishufiya.menuBar.undoDeleteSpriteAdded': 'ביטול: החזרת הדמות {name}',
        'kishufiya.menuBar.redoDeleteSpriteAdded': 'ביצוע חוזר: החזרת הדמות {name}',
        'kishufiya.menuBar.undoDeleteCostume': 'ביטול: מחיקת התלבושת {name} של הדמות {sprite}',
        'kishufiya.menuBar.redoDeleteCostume': 'ביצוע חוזר: מחיקת התלבושת {name} של הדמות {sprite}',
        'kishufiya.menuBar.undoDeleteSound': 'ביטול: מחיקת הצליל {name} של הדמות {sprite}',
        'kishufiya.menuBar.redoDeleteSound': 'ביצוע חוזר: מחיקת הצליל {name} של הדמות {sprite}',
        'kishufiya.menuBar.undoFailed': 'לא הצלחנו להחזיר את {name}. אפשר ללחוץ שוב.',
        'kishufiya.menuBar.undoSkipped': 'לא הצלחנו להחזיר את {name}, אז דילגנו עליו.',
        'kishufiya.menuBar.restoreFailed': 'לא הצלחנו לשנות את {name}. אפשר ללחוץ שוב.',
        'kishufiya.menuBar.restoreSkipped': 'לא הצלחנו לשנות את {name}, אז דילגנו עליו.',
        'kishufiya.menuBar.projectTitleLabel': 'שם הפרויקט',
        // Tooltips scratch-l10n has no Hebrew for (accessibility audit 8-4)
        'tw.stageHeader.full': 'עברו לבמה מלאה',
        'gui.SpriteInfo.showSpriteAction': 'הצג דמות',
        'gui.SpriteInfo.hideSpriteAction': 'הסתר דמות',
        'kishufiya.library.multiHint': 'סומנו {count}. לחיצה ארוכה נוספת על דמות מסומנת מוסיפה את כולן',
        'kishufiya.library.multiHintCtrl': 'סומנו {count}. עזבו את Ctrl כדי להוסיף את כולן'
    }
};

const applyKishufiyaTranslations = editorMessages => {
    for (const [locale, messages] of Object.entries(addedMessages)) {
        if (editorMessages[locale]) Object.assign(editorMessages[locale], messages);
    }
    for (const [locale, words] of Object.entries(guiWords)) {
        const table = editorMessages[locale];
        if (!table) continue;
        for (const [id, {was, is}] of Object.entries(words)) {
            if (table[id] === was) table[id] = is;
        }
    }
};

export {applyKishufiyaTranslations};
export default applyKishufiyaTranslations;
