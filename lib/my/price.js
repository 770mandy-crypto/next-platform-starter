// Finds the cheapest current price for a shopping item, using Claude with web
// search. The answer must name a store and a link; anything without a usable
// https link or a positive price is rejected, not shown.

import Anthropic from '@anthropic-ai/sdk';

const model = () => process.env.MY_MODEL || 'claude-opus-5-5';

export function isPriceConfigured() {
    return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function parsePriceAnswer(text) {
    const match = String(text ?? '').match(/\{[\s\S]*\}/);
    if (!match) return null;
    let data;
    try {
        data = JSON.parse(match[0]);
    } catch {
        return null;
    }
    const price = Number(data.price_ils);
    let url = null;
    try {
        const parsed = new URL(String(data.url ?? ''));
        if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) url = parsed.toString();
    } catch {
        url = null;
    }
    if (!(price > 0) || price > 1_000_000 || !url) return null;
    return {
        price: Math.round(price * 100) / 100,
        store: String(data.store ?? '').slice(0, 80),
        url,
        note: String(data.note ?? '').slice(0, 200)
    };
}

export async function findCheapest(text, client = new Anthropic()) {
    const response = await client.beta.messages.create({
        model: model(),
        max_tokens: 2000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 5, user_location: { type: 'approximate', country: 'IL', timezone: 'Asia/Jerusalem' } }],
        messages: [
            {
                role: 'user',
                content: `Find the cheapest current price in Israel (shekels, including shipping if it is known) for: "${text}". Check at least two well-known stores. Use only prices you found in search results.
Answer with one JSON object and nothing else: {"price_ils": number, "store": "store name", "url": "https:// link to that exact product page", "note": "one short Hebrew sentence on condition, shipping or model"}. If you cannot find a reliable price, answer {"price_ils": 0, "store": "", "url": "", "note": "why"}.`
            }
        ]
    });
    const answer = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    return parsePriceAnswer(answer);
}
