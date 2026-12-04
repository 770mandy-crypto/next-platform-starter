// The personal assistant on the /my page: Claude chats with the person and
// changes their own list through a few tools. Every tool works only on the
// signed-in person's items.

import Anthropic from '@anthropic-ai/sdk';
import { instantToLocal, localToInstant, describeNow } from '../whatsapp/time.js';
import * as my from './store.js';
import { findCheapest } from './price.js';

const model = () => process.env.MY_MODEL || 'claude-opus-5-5';
const MAX_STEPS = 6;

export const isAssistantConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

const TOOLS = [
    {
        name: 'add_item',
        description: 'Add a task, a reminder or a shopping item for the person.',
        input_schema: {
            type: 'object',
            properties: {
                kind: { type: 'string', enum: my.KINDS },
                text: { type: 'string' },
                due_at: { type: 'string', description: 'For reminders: Israel local time "YYYY-MM-DDTHH:MM". Not used for tasks or shopping.' }
            },
            required: ['kind', 'text']
        }
    },
    {
        name: 'list_items',
        description: 'The person\'s items: tasks, reminders and shopping, with ids (never show ids to the person).',
        input_schema: { type: 'object', properties: {} }
    },
    {
        name: 'set_done',
        description: 'Mark an item done or not done (id from list_items).',
        input_schema: { type: 'object', properties: { id: { type: 'string' }, done: { type: 'boolean' } }, required: ['id', 'done'] }
    },
    {
        name: 'delete_item',
        description: 'Delete an item by id, only when the person asks or it is a mistake.',
        input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }
    },
    {
        name: 'find_cheapest',
        description: 'Search the web for the cheapest current price of a shopping item (id from list_items). Saves the result on the item.',
        input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }
    }
];

const view = (item, now) => ({
    id: item.id,
    kind: item.kind,
    text: item.text,
    done: item.done,
    due: item.dueAt ? instantToLocal(item.dueAt, 'Asia/Jerusalem') : undefined,
    cheapest: item.price ? { price_ils: item.price.price, store: item.price.store, url: item.price.url } : undefined
});

export async function runMyTool(userId, name, input = {}, now = Date.now()) {
    switch (name) {
        case 'add_item': {
            const dueAt = input.kind === 'reminder' ? localToInstant(input.due_at) : null;
            if (input.kind === 'reminder' && !dueAt) return { error: 'A reminder needs due_at as "YYYY-MM-DDTHH:MM" (Israel time).' };
            if (dueAt && dueAt <= now) return { error: 'That time has already passed.' };
            const item = await my.addItem(userId, { kind: input.kind, text: input.text, dueAt: dueAt ? new Date(dueAt).toISOString() : undefined }, now);
            return { ok: true, item: view(item, now) };
        }
        case 'list_items':
            return { items: (await my.listItems(userId)).map((i) => view(i, now)) };
        case 'set_done':
            return { ok: await my.setDone(userId, input.id, input.done) };
        case 'delete_item':
            return { ok: await my.deleteItem(userId, input.id) };
        case 'find_cheapest': {
            const item = await my.getItem(userId, input.id);
            if (!item || item.kind !== 'shop') return { error: 'No shopping item with that id.' };
            const found = await findCheapest(item.text);
            if (!found) return { found: false, note: 'No reliable price was found.' };
            await my.setPrice(userId, item.id, found);
            return { found: true, price_ils: found.price, store: found.store, url: found.url, note: found.note };
        }
        default:
            return { error: `Unknown tool ${name}.` };
    }
}

const systemPrompt = (now) => `You are the personal assistant inside the person's own list app. You help them remember things, keep tasks and reminders, and find the cheapest price for things they want to buy. Answer in the person's language (Hebrew unless they write otherwise), briefly.

Now (Israel time): ${describeNow(now, 'Asia/Jerusalem')}.

Use the tools to change their list; never claim you changed something you did not. Times are Israel local time. When asked to buy something, add it as a shopping item and run find_cheapest; report the price, the store and the link. You never buy or pay for anything, and you never ask for card details. Do not show ids.`;

// history: [{role, text}] from the page, newest last. Returns the reply text.
export async function chatWithList(userId, history, message, { now = Date.now(), client = new Anthropic() } = {}) {
    const messages = [...history.slice(-20).map((t) => ({ role: t.role, content: t.text })), { role: 'user', content: message }];
    for (let step = 0; step < MAX_STEPS; step += 1) {
        const response = await client.messages.create({ model: model(), max_tokens: 2000, system: systemPrompt(now), tools: TOOLS, messages });
        messages.push({ role: 'assistant', content: response.content });
        if (response.stop_reason !== 'tool_use') {
            return response.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim() || 'בוצע.';
        }
        const results = [];
        for (const block of response.content) {
            if (block.type !== 'tool_use') continue;
            let result;
            try {
                result = await runMyTool(userId, block.name, block.input, now);
            } catch (error) {
                result = { error: error.message };
            }
            results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result), ...(result?.error ? { is_error: true } : {}) });
        }
        messages.push({ role: 'user', content: results });
    }
    return 'זה לקח יותר מדי צעדים. אפשר לנסח שוב בקצרה?';
}
