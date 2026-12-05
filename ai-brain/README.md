# AI BRAIN

מערכת AI שמקבלת מטרה, מבינה מה צריך לעשות, חוקרת, מתכננת ומבצעת — בעזרת כלים שהמשתמש מאשר.

## מצב נוכחי (שלד ראשון)

- דף נחיתה (`/`) ודף צ׳אט (`/chat`) — Next.js 16 + Tailwind, RTL.
- `POST /api/chat` — שיחה עם Claude. דורש `ANTHROPIC_API_KEY`.

## מה חסר ל-MVP ("הכול")

1. **AI Chat** עם זיכרון פרויקט ושמירה לחשבון.
2. **Deep Research** — חיפוש באינטרנט, השוואת מקורות, סיכום עם ציטוטים.
3. **AI Planner** — מטרה → אבני דרך → משימות.
4. **AI Agent** — רשימת כלים מוגדרת; כל פעולה חיצונית דורשת אישור מפורש.
5. **Workspace** — פרויקטים, קבצים ותוצאות לכל משתמש.
6. **הרשמה והתחברות** — Supabase Auth.
7. **בסיס נתונים** — Supabase (Postgres).

## הרצה

```bash
npm install
cp .env.example .env.local   # והוסף ANTHROPIC_API_KEY
npm run dev
```
