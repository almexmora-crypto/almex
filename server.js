'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.OPENROUTER_API_KEY;
const MODEL = process.env.OPENROUTER_MODEL || 'openrouter/auto';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',').map(x => x.trim()).filter(Boolean);

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
  origin(origin, callback) {
    // Local HTML files may send Origin: null; requests without Origin are also allowed.
    if (!origin || origin === 'null' || ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed'));
  },
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));
app.use(express.json({ limit: '32kb' }));
app.use('/api/', rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/health', (_req, res) => res.json({ ok: true, service: 'playstation-ai-counter' }));

app.post('/api/chat', async (req, res) => {
  try {
    if (!API_KEY) return res.status(503).json({ error: 'الخادم لم يتم ضبط مفتاح OpenRouter عليه بعد.' });

    const { message, context, history } = req.body || {};
    if (typeof message !== 'string' || !message.trim() || message.length > 2000) {
      return res.status(400).json({ error: 'اكتب سؤالاً لا يتجاوز 2000 حرف.' });
    }

    const safeContext = JSON.stringify(context || {}).slice(0, 12000);
    const safeHistory = Array.isArray(history) ? history.slice(-10).map(item => ({
      role: item && item.role === 'assistant' ? 'assistant' : 'user',
      content: String(item && item.content || '').slice(0, 1500)
    })) : [];

    const systemPrompt = `أنت مساعد ذكي داخل تطبيق عداد بلايستيشن. أجب بالعربية المصرية الواضحة وباختصار مفيد.\n` +
      `اعتمد على بيانات التطبيق المرفقة فقط عند السؤال عن الإيرادات أو الجلسات أو الأجهزة. إذا لم تتوفر معلومة فقل إنها غير موجودة في البيانات. لا تخترع أرقاماً.\n` +
      `أنت مساعد للقراءة والتحليل فقط: لا تدّع أنك بدأت أو أوقفت جهازاً أو عدّلت أو حذفت بيانات. لا تطلب من المستخدم إرسال مفاتيح سرية.\n` +
      `بيانات العداد الحالية (JSON): ${safeContext}`;

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.APP_URL || 'https://render.com',
        'X-Title': 'PlayStation Counter Assistant'
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          ...safeHistory,
          { role: 'user', content: message.trim() }
        ],
        temperature: 0.3,
        max_tokens: 700
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data && data.error && data.error.message ? data.error.message : 'تعذر الاتصال بمزود الذكاء الاصطناعي.';
      return res.status(response.status === 429 ? 429 : 502).json({ error: message.slice(0, 400) });
    }

    const answer = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!answer) return res.status(502).json({ error: 'وصل رد غير مفهوم من نموذج الذكاء الاصطناعي.' });
    return res.json({ answer, model: data.model || MODEL });
  } catch (error) {
    console.error('Chat error:', error.message);
    return res.status(500).json({ error: 'حدث خطأ في الخادم. حاول مرة أخرى.' });
  }
});

app.use((error, _req, res, _next) => {
  if (error && error.message === 'Origin not allowed') return res.status(403).json({ error: 'هذا المصدر غير مسموح له بالاتصال.' });
  console.error(error);
  res.status(400).json({ error: 'طلب غير صالح.' });
});

app.listen(PORT, () => console.log(`PlayStation AI server listening on ${PORT}`));
