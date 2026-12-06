// Splits a statute's text into sections and searches them. Each hit keeps its
// law, section number and the text itself, so a citation can always be traced
// back to the corpus. Nothing here reads the web; it works on texts already
// ingested by ingest.js.

// A section starts a line with "סעיף" followed by its number (e.g. "סעיף 14ג").
// Numbers such as 14, 14ג, 14ג1 or 14א(ב).
const HEADER = /^\s*סעיף\s+(\d+[א-ת]{0,2}\d*[א-ת]{0,2}(?:\([^)]{1,6}\))?)[.\s]/gmu;

export function splitSections(lawId, text) {
    const starts = [...text.matchAll(HEADER)];
    return starts.map((match, i) => {
        const end = i + 1 < starts.length ? starts[i + 1].index : text.length;
        return {
            law: lawId,
            section: match[1],
            text: text.slice(match.index, end).trim()
        };
    });
}

// Keyword search: every query word must appear in the section (Hebrew words,
// case-insensitive). Returns the sections in corpus order.
export function searchSections(sections, query, limit = 10) {
    const words = String(query)
        .split(/\s+/)
        .map((w) => w.trim())
        .filter(Boolean);
    if (words.length === 0) return [];
    return sections.filter((s) => words.every((w) => s.text.toLowerCase().includes(w.toLowerCase()))).slice(0, limit);
}
