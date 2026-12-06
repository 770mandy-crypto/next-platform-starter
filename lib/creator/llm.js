// Language-model planner. Claude reads the description and returns a spec
// through a forced tool call, so the answer has a fixed shape. The spec is then
// validated like any other; if it is not valid, the caller falls back to the
// rule-based planner. The model designs the product; the engine still writes
// and checks the code.

import Anthropic from '@anthropic-ai/sdk';
import { ACTIONS, FIELD_TYPES, DEFAULT_ROLES, slugify, validateSpec } from './plan.js';

const MAX_ENTITIES = 8;
const MAX_FIELDS = 15;

const model = () => process.env.CREATOR_MODEL || 'claude-sonnet-5-5';

export function isPlannerConfigured() {
    return Boolean(process.env.ANTHROPIC_API_KEY);
}

const SUBMIT_SPEC = {
    name: 'submit_spec',
    description: 'Submit the product plan. Call this exactly once.',
    input_schema: {
        type: 'object',
        properties: {
            title: { type: 'string', description: 'Short product name, in the user\'s language.' },
            entities: {
                type: 'array',
                minItems: 1,
                maxItems: MAX_ENTITIES,
                items: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', description: 'Plural English identifier, lowercase, letters digits underscore, starting with a letter.' },
                        fields: {
                            type: 'array',
                            maxItems: MAX_FIELDS,
                            items: {
                                type: 'object',
                                properties: {
                                    name: { type: 'string', description: 'English identifier, lowercase.' },
                                    type: { type: 'string', enum: FIELD_TYPES },
                                    required: { type: 'boolean' },
                                },
                                required: ['name', 'type', 'required'],
                            },
                        },
                    },
                    required: ['name', 'fields'],
                },
            },
            roles: {
                type: 'array',
                minItems: 1,
                maxItems: 5,
                items: {
                    type: 'object',
                    properties: {
                        name: { type: 'string' },
                        can: { type: 'array', items: { type: 'string', enum: ACTIONS } },
                    },
                    required: ['name', 'can'],
                },
            },
        },
        required: ['title', 'entities', 'roles'],
    },
};

const SYSTEM = `You design the data model of a small business web app from a user's description.
Return the plan with the submit_spec tool only.
- Use 1 to 4 entities that a real business of this kind needs. Keep each entity to the fields it needs.
- Identifiers (entity, field and role names) are English, lowercase, letters, digits and underscores.
- Field types: text, number (money, counts, quantities), date.
- Roles: always include admin (all actions), and a read-only role. Actions: create, read, update, delete.
- The title is in the user's language.`;

// Turns the tool input into a spec the rest of the engine accepts, or returns
// the reasons it cannot. Pure, so it can be tested without the network.
export function specFromToolInput(input, description) {
    const entities = (input?.entities || []).slice(0, MAX_ENTITIES).map((entity) => ({
        name: String(entity.name || ''),
        fields: (entity.fields || []).slice(0, MAX_FIELDS).map((f) => ({
            name: String(f.name || ''),
            type: f.type,
            required: f.required === true,
        })),
    }));
    const roles = (input?.roles || []).map((role) => ({ name: String(role.name || ''), can: [...(role.can || [])] }));
    const spec = {
        title: String(input?.title || description).trim().slice(0, 80) || 'app',
        slug: slugify(input?.title || 'app'),
        template: 'llm',
        entities,
        roles: roles.length ? roles : DEFAULT_ROLES.map((r) => ({ name: r.name, can: [...r.can] })),
    };
    const problems = validateSpec(spec);
    if (!roles.some((r) => r.can.includes('read'))) problems.push('the plan needs a role that can read');
    return { spec, problems };
}

// Asks Claude for a plan. Throws if the call fails or the plan is not usable.
export async function planWithModel(description, { client } = {}) {
    const anthropic = client || new Anthropic();
    const response = await anthropic.messages.create({
        model: model(),
        max_tokens: 2000,
        system: SYSTEM,
        tools: [SUBMIT_SPEC],
        tool_choice: { type: 'tool', name: 'submit_spec' },
        messages: [{ role: 'user', content: description }],
    });
    const call = response.content.find((block) => block.type === 'tool_use' && block.name === 'submit_spec');
    if (!call) throw new Error('the model did not return a plan');
    const { spec, problems } = specFromToolInput(call.input, description);
    if (problems.length) throw new Error(`the plan is not usable: ${problems.slice(0, 3).join('; ')}`);
    return spec;
}
