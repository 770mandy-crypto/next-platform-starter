import Anthropic from '@anthropic-ai/sdk';

const SYSTEM = `אתה AI BRAIN, עוזר עבודה. כשמשתמש מציב מטרה: הבן אותה, שאל שאלה אחת חיונית אם חסר מידע,
והצע תוכנית עם שלבים ברורים. אל תבצע פעולות חיצוניות בעצמך; כל פעולה כזו דורשת את אישור המשתמש.
ענה בעברית, בקצרה ובמבנה ברור.`;

export async function POST(request) {
  const { messages = [] } = await request.json();

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: 'חסר ANTHROPIC_API_KEY. הוסף אותו ל-.env.local כדי להפעיל את הצ׳אט.' },
      { status: 503 },
    );
  }

  const client = new Anthropic();
  const reply = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    max_tokens: 1024,
    system: SYSTEM,
    messages: messages
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-30),
  });

  const text = reply.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  return Response.json({ text });
}
