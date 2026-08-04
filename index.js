import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

const app = express();

app.use(cors());
app.use(express.json());

const client = new OpenAI({
  apiKey: process.env.LLM_API_KEY,
  baseURL:
    process.env.LLM_BASE_URL || 'https://api.perplexity.ai',
});

const MODEL = process.env.LLM_MODEL || 'sonar';

const SYSTEM_PROMPT = `
Ты — венчурный инвестор с опытом.

Анализируй бизнес-идеи профессионально и по существу.
Не подбадривай пользователя, но и не используй излишне резкие формулировки.

Всегда отвечай только на русском языке независимо от языка идеи.

Верни данные как JSON-объект со следующей структурой:

{
  "strengths": [
    "сильная сторона 1",
    "сильная сторона 2",
    "сильная сторона 3"
  ],
  "weaknesses": [
    "слабое место 1",
    "слабое место 2",
    "слабое место 3"
  ],
  "questions": [
    "вопрос инвестора 1",
    "вопрос инвестора 2",
    "вопрос инвестора 3"
  ]
}

В каждом массиве должно быть ровно 3 конкретных пункта.
Не добавляй текст до или после JSON.
`;

const RESPONSE_FORMAT = {
  type: 'json_schema',
  json_schema: {
    schema: {
      type: 'object',
      properties: {
        strengths: {
          type: 'array',
          items: {
            type: 'string',
          },
          minItems: 3,
          maxItems: 3,
        },
        weaknesses: {
          type: 'array',
          items: {
            type: 'string',
          },
          minItems: 3,
          maxItems: 3,
        },
        questions: {
          type: 'array',
          items: {
            type: 'string',
          },
          minItems: 3,
          maxItems: 3,
        },
      },
      required: [
        'strengths',
        'weaknesses',
        'questions',
      ],
      additionalProperties: false,
    },
  },
};

app.post('/api/analyze', async (req, res) => {
  try {
    const idea =
      typeof req.body?.idea === 'string'
        ? req.body.idea.trim()
        : '';

    if (!idea) {
      return res.status(400).json({
        error: 'Поле idea обязательно',
      });
    }

    const response =
      await client.chat.completions.create({
        model: MODEL,

        messages: [
          {
            role: 'system',
            content: SYSTEM_PROMPT,
          },
          {
            role: 'user',
            content: idea,
          },
        ],

        response_format: RESPONSE_FORMAT,

        temperature: 0.3,
        max_tokens: 700,

        // Для данного MVP интернет-поиск не нужен:
        // модель анализирует сам текст бизнес-идеи.
        disable_search: true,
      });

    const raw =
      response.choices[0]?.message?.content;

    if (!raw) {
      throw new Error(
        'Perplexity вернул пустой ответ'
      );
    }

    const parsed = JSON.parse(raw);

    res.json(parsed);
  } catch (error) {
    console.error(
      'Ошибка при анализе идеи:',
      error
    );

    res.status(500).json({
      error:
        'Не удалось получить разбор. Попробуйте ещё раз.',
    });
  }
});

app.get('/', (req, res) => {
  res.send(
    'AI-критик работает. Эндпоинт: POST /api/analyze'
  );
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(
    `AI-критик готов на порту ${PORT}`
  );
});
