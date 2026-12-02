/**
 * Wedding RSVP sheet. Paste into the Apps Script editor of a Google Sheet
 * (Extensions > Apps Script), then follow the steps in the setup notes.
 *
 * Script Properties (Project Settings > Script properties):
 *   SECRET     - a long random string; the website sends it with each answer
 *   SITE_URL   - the site address, e.g. https://your-site.netlify.app
 *   ADMIN_KEY  - the same value as WEDDING_ADMIN_KEY on the site (for backfill)
 *
 * Each guest has one row. A new answer from the same name updates that row,
 * so the totals always match the site's summary.
 */

const SHEET_NAME = 'אישורי הגעה';
const HEADERS = ['עודכן', 'שם', 'מגיע/ה?', 'כמה מגיעים (כולל)', 'מזהה'];

// Website -> sheet. Apps Script answers POSTs with a redirect, so the website
// may log a non-200 result even though the row was written.
function doPost(e) {
    const expected = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!expected || e.parameter.secret !== expected) {
        return json_({ error: 'forbidden' });
    }
    const rsvp = JSON.parse(e.postData.contents);
    upsert_(rsvp);
    return json_({ ok: true });
}

// Run once by hand (Run > backfillFromSite) to copy responses that came in
// before the sheet was connected. Rewrites the sheet's rows from the site.
function backfillFromSite() {
    const props = PropertiesService.getScriptProperties();
    const url = `${props.getProperty('SITE_URL')}/api/wedding/rsvp`;
    const response = UrlFetchApp.fetch(url, {
        headers: { 'x-admin-key': props.getProperty('ADMIN_KEY') },
        muteHttpExceptions: true
    });
    if (response.getResponseCode() !== 200) {
        throw new Error(`Site answered ${response.getResponseCode()}: check SITE_URL and ADMIN_KEY`);
    }
    const summary = JSON.parse(response.getContentText());
    // The site lists newest first; write oldest first so the sheet reads in order.
    summary.people.slice().reverse().forEach(upsert_);
}

function upsert_(rsvp) {
    const sheet = getSheet_();
    const key = normalize_(rsvp.name);
    const data = sheet.getDataRange().getValues();

    let row = -1;
    for (let i = 1; i < data.length; i++) {
        if (normalize_(data[i][1]) === key) {
            row = i + 1;
            break;
        }
    }

    const values = [
        new Date(rsvp.createdAt),
        rsvp.name,
        rsvp.attending ? 'מגיע/ה' : 'לא מגיע/ה',
        rsvp.attending ? rsvp.guests : 0,
        rsvp.id
    ];
    if (row === -1) {
        sheet.appendRow(values);
    } else {
        sheet.getRange(row, 1, 1, values.length).setValues([values]);
    }
    sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 1).setNumberFormat('dd/MM/yyyy HH:mm');
}

// Returns the responses sheet, creating it with headers and totals if needed.
function getSheet_() {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = book.getSheetByName(SHEET_NAME);
    if (!sheet) {
        sheet = book.insertSheet(SHEET_NAME);
        sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
        sheet.setFrozenRows(1);
        sheet.getRange('G1:H1').setValues([['סיכום', '']]).setFontWeight('bold');
        sheet.getRange('G2:H5').setFormulas([
            ['סה״כ תגובות', '=COUNTA(B2:B)'],
            ['מגיעים (משפחות)', '=COUNTIF(C2:C,"מגיע/ה")'],
            ['מגיעים (אנשים)', '=SUM(D2:D)'],
            ['לא מגיעים', '=COUNTIF(C2:C,"לא מגיע/ה")']
        ]);
        sheet.setColumnWidth(2, 180);
        sheet.setColumnWidth(7, 150);
    }
    return sheet;
}

function normalize_(name) {
    return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function json_(value) {
    return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
