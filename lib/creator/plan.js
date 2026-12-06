// Planning: turns a plain-language product description into a spec.
//
// The spec is the single source of truth for everything the engine builds
// (schema, API, permissions, UI) and for everything it checks. This first
// planner is rule-based: it recognises a few kinds of product by keyword
// (Hebrew and English) and falls back to a generic one. A language model can
// later replace planProduct() as long as it returns the same shape.

export const FIELD_TYPES = ['text', 'number', 'date'];
export const ACTIONS = ['create', 'read', 'update', 'delete'];

const field = (name, type = 'text', required = false) => ({ name, type, required });

const TEMPLATES = [
    {
        id: 'store',
        match: /חנות|מוצרים?|מלאי|הזמנות|shop|store|inventory|product|order/i,
        entities: [
            { name: 'products', fields: [field('name', 'text', true), field('price', 'number', true), field('stock', 'number'), field('sku')] },
            { name: 'customers', fields: [field('name', 'text', true), field('email'), field('phone')] },
            { name: 'orders', fields: [field('customer', 'text', true), field('product'), field('quantity', 'number', true), field('status')] },
        ],
    },
    {
        id: 'appointments',
        match: /תורים?|פגישות|יומן|הזמנת תור|appointment|booking|calendar|schedule/i,
        entities: [
            { name: 'services', fields: [field('name', 'text', true), field('minutes', 'number', true), field('price', 'number')] },
            { name: 'appointments', fields: [field('client', 'text', true), field('service'), field('date', 'date', true), field('status')] },
        ],
    },
    {
        id: 'crm',
        match: /לקוחות|לידים|מכירות|crm|customers|leads|deals|pipeline/i,
        entities: [
            { name: 'contacts', fields: [field('name', 'text', true), field('email'), field('phone'), field('company')] },
            { name: 'deals', fields: [field('title', 'text', true), field('value', 'number'), field('stage')] },
        ],
    },
];

const GENERIC = {
    id: 'generic',
    entities: [{ name: 'items', fields: [field('title', 'text', true), field('notes'), field('status')] }],
};

// Three roles, from most to least access. The planner always produces them so
// the permission checks have something to verify.
export const DEFAULT_ROLES = [
    { name: 'admin', can: ['create', 'read', 'update', 'delete'] },
    { name: 'staff', can: ['create', 'read', 'update'] },
    { name: 'viewer', can: ['read'] },
];

export function slugify(text) {
    const slug = String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return slug || 'app';
}

// Turns a description into a spec. Throws on an empty description.
export function planProduct(description) {
    const text = String(description || '').trim();
    if (!text) throw new Error('תארו את המוצר במילים כלשהן.');
    const template = TEMPLATES.find((t) => t.match.test(text)) || GENERIC;
    const title = text.split(/\s+/).slice(0, 8).join(' ');
    return {
        title,
        slug: slugify(template.id === 'generic' ? title : template.id),
        template: template.id,
        entities: template.entities.map((entity) => ({
            ...entity,
            fields: entity.fields.map((f) => ({ ...f })),
        })),
        roles: DEFAULT_ROLES.map((role) => ({ name: role.name, can: [...role.can] })),
    };
}

// Checks a spec's own shape before anything is built from it.
export function validateSpec(spec) {
    const problems = [];
    if (!spec || !Array.isArray(spec.entities) || spec.entities.length === 0) {
        return ['the product needs at least one entity'];
    }
    const names = new Set();
    for (const entity of spec.entities) {
        if (!/^[a-z][a-z0-9_]*$/.test(entity.name)) problems.push(`entity name "${entity.name}" is not a valid identifier`);
        if (names.has(entity.name)) problems.push(`entity "${entity.name}" appears twice`);
        names.add(entity.name);
        const fieldNames = new Set();
        for (const f of entity.fields) {
            if (!/^[a-z][a-z0-9_]*$/.test(f.name)) problems.push(`field "${entity.name}.${f.name}" is not a valid identifier`);
            if (fieldNames.has(f.name)) problems.push(`field "${entity.name}.${f.name}" appears twice`);
            fieldNames.add(f.name);
            if (!FIELD_TYPES.includes(f.type)) problems.push(`field "${entity.name}.${f.name}" has unknown type "${f.type}"`);
        }
    }
    if (!Array.isArray(spec.roles) || spec.roles.length === 0) problems.push('the product needs at least one role');
    for (const role of spec.roles || []) {
        for (const action of role.can) {
            if (!ACTIONS.includes(action)) problems.push(`role "${role.name}" has unknown action "${action}"`);
        }
    }
    return problems;
}
