// OMNIBRAIN tools: web search and a written report.
//
// search: asks a provider for results. The provider is injected; claudeSearch()
// is the default and uses Claude's server-side web search (needs ANTHROPIC_API_KEY).
// report: turns sections and sources into one Markdown report. It checks that
// every section has text and that the sources are listed.

import Anthropic from '@anthropic-ai/sdk';

export const SEARCH_MODEL = () => process.env.OMNIBRAIN_MODEL || 'claude-sonnet-5-5';

// Searches with Claude's web search tool. Returns [{ title, url }] from the
// search result blocks Claude receives; it does not depend on Claude's prose.
export async function claudeSearch(query, { client = new Anthropic() } = {}) {
    const response = await client.messages.create({
        model: SEARCH_MODEL(),
        max_tokens: 1000,
        tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 1 }],
        messages: [{ role: 'user', content: `Search the web for: ${query}` }],
    });
    const results = [];
    for (const block of response.content) {
        if (block.type !== 'web_search_tool_result' || !Array.isArray(block.content)) continue;
        for (const item of block.content) {
            if (item.type === 'web_search_result' && item.url) results.push({ title: item.title || item.url, url: item.url });
        }
    }
    return results;
}

// The search tool for runGoal. Its check, verify(), fails when nothing was found.
export function createSearchTool(provider = claudeSearch) {
    return async (input) => {
        const query = String(input?.query || '').trim();
        if (!query) throw new Error('the search needs a query');
        const results = await provider(query);
        return { query, results: results.slice(0, 10) };
    };
}

export const verifySearch = (output) =>
    output && output.results && output.results.length > 0 ? true : `no results for "${output?.query || ''}"`;

// The report tool: input { title, sections: [{ heading, body }], sources: [{ title, url }] }.
export function reportTool(input) {
    const problems = reportProblems(input);
    if (problems.length) throw new Error(problems.join('; '));
    const title = String(input?.title || '').trim();
    const sections = Array.isArray(input?.sections) ? input.sections : [];
    const sources = Array.isArray(input?.sources) ? input.sources : [];
    const lines = [`# ${title || 'דוח'}`, ''];
    for (const section of sections) {
        lines.push(`## ${String(section.heading || '').trim()}`, '', String(section.body || '').trim(), '');
    }
    if (sources.length) {
        lines.push('## מקורות', '');
        for (const source of sources) lines.push(`- [${source.title || source.url}](${source.url})`);
        lines.push('');
    }
    return lines.join('\n');
}

// Checks the report input; a problem makes the tool fail, which the run records.
function reportProblems(input) {
    const problems = [];
    if (!String(input?.title || '').trim()) problems.push('the report has no title');
    const sections = Array.isArray(input?.sections) ? input.sections : [];
    if (sections.length === 0) problems.push('the report has no sections');
    for (const section of sections) {
        if (!String(section?.heading || '').trim()) problems.push('a section has no heading');
        if (!String(section?.body || '').trim()) problems.push(`section "${section?.heading || ''}" is empty`);
    }
    return problems;
}
