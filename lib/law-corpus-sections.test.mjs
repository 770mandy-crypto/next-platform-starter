// Section splitting and search over a statute text (sample text, no network).
import assert from 'node:assert/strict';
import test from 'node:test';
import { searchSections, splitSections } from './law-corpus/sections.js';

const SAMPLE = `חוק לדוגמה
סעיף 1. הגדרות
במשמעות זו, "צרכן" הוא אדם המתקשר בעסקה.
סעיף 14ג. עסקת מכר מרחוק
ניתן לבטל עסקה מרחוק בתוך 14 ימים.
סעיף 14ג1. ארבעה חודשים
אזרח ותיק יוכל לבטל בתוך ארבעה חודשים.
`;

test('the text is split into sections with their numbers and their own text only', () => {
    const sections = splitSections('consumer-protection', SAMPLE);
    assert.deepEqual(
        sections.map((s) => s.section),
        ['1', '14ג', '14ג1']
    );
    assert.match(sections[1].text, /14 ימים/);
    assert.doesNotMatch(sections[1].text, /ארבעה חודשים/, 'a section stops where the next begins');
    assert.equal(sections[0].law, 'consumer-protection');
});

test('search returns the sections that contain every query word', () => {
    const sections = splitSections('consumer-protection', SAMPLE);
    assert.deepEqual(
        searchSections(sections, 'מרחוק 14 ימים').map((s) => s.section),
        ['14ג']
    );
    assert.deepEqual(searchSections(sections, 'ארבעה חודשים').map((s) => s.section), ['14ג1']);
    assert.deepEqual(searchSections(sections, ''), []);
});
