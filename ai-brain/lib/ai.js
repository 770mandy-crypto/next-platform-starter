// Model calls. Every function returns a result even without ANTHROPIC_API_KEY:
// it then says so, and uses a rule-based fallback where one exists.
import Anthropic from '@anthropic-ai/sdk';

const MODEL = () => process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

export function hasKey() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

async function ask(system, user, { maxTokens = 1500, tools } = {}) {
  const client = new Anthropic();
  const res = await client.messages.create({
    model: MODEL(),
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: user }],
    ...(tools ? { tools } : {}),
  });
  return res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
}

function parseJson(text) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('התשובה לא הכילה JSON');
  return JSON.parse(m[0]);
}

export async function generatePlan({ goal, context = '' }) {
  if (!hasKey()) return { source: 'fallback', plan: fallbackPlan(goal) };
  const text = await ask(
    'אתה מתכנן עבודה. החזר JSON בלבד בצורה {"milestones":[{"title":"","tasks":["",""]}]} בין 3 ל-5 אבני דרך, בעברית.',
    `מטרה: ${goal}\nהקשר: ${context || '—'}`,
  );
  return { source: 'ai', plan: parseJson(text) };
}

export function fallbackPlan(goal) {
  return {
    milestones: [
      { title: 'הבנת המטרה והשוק', tasks: ['לנסח את המטרה במשפט אחד', 'לזהות קהל יעד', 'למצוא 5 מתחרים'] },
      { title: 'תכנון', tasks: ['לכתוב תוכנית עבודה קצרה', 'להגדיר מדדי הצלחה'] },
      { title: 'ביצוע ראשוני', tasks: ['להכין חומר שיווקי ראשון', 'לבדוק עם 3 אנשים'] },
    ],
    note: `תוכנית בסיסית עבור: ${goal}. הוסף ANTHROPIC_API_KEY לתוכנית מותאמת אישית.`,
  };
}

export async function researchTopic({ topic, context = '' }) {
  if (!hasKey()) {
    return { source: 'fallback', text: `אין מפתח AI מוגדר, לכן לא בוצע מחקר על "${topic}". הוסף ANTHROPIC_API_KEY.`, sources: [] };
  }
  const text = await ask(
    'אתה חוקר. חפש באינטרנט, השווה מקורות וכתוב סיכום בעברית עם רשימת מקורות (כותרת + קישור).',
    `נושא: ${topic}\nהקשר: ${context || '—'}`,
    {
      maxTokens: 2000,
      tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }],
    },
  );
  return { source: 'ai', text, sources: [] };
}

export async function createContent({ brief, context = '' }) {
  if (!hasKey()) return { source: 'fallback', text: `טיוטה לא נוצרה: אין ANTHROPIC_API_KEY. בקשה: ${brief}` };
  const text = await ask('אתה כותב מקצועי. כתוב טיוטה בעברית, קצרה וברורה.', `בקשה: ${brief}\nהקשר: ${context || '—'}`);
  return { source: 'ai', text };
}
