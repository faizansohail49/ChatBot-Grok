import express from 'express';
import cors from 'cors';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import Groq from 'groq-sdk';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, 'data');
const CHATS_FILE = join(DATA_DIR, 'chats.json');

if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
if (!existsSync(CHATS_FILE)) writeFileSync(CHATS_FILE, '[]', 'utf-8');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// --- Chat history endpoints ---

app.get('/api/chats', (_req, res) => {
  try {
    const raw = readFileSync(CHATS_FILE, 'utf-8').trim();
    const parsed = raw ? JSON.parse(raw) : [];
    res.json(Array.isArray(parsed) ? parsed : []);
  } catch (err) {
    console.error('chats.json was corrupted, resetting:', err.message);
    writeFileSync(CHATS_FILE, '[]', 'utf-8');
    res.json([]);
  }
});

app.post('/api/chats', (req, res) => {
  try {
    const chats = req.body;
    if (!Array.isArray(chats)) {
      return res.status(400).json({ error: 'Body must be an array of chats' });
    }
    writeFileSync(CHATS_FILE, JSON.stringify(chats, null, 2), 'utf-8');
    res.json({ ok: true });
  } catch (err) {
    console.error('Failed to save chats:', err);
    res.status(500).json({ error: 'Failed to save chats' });
  }
});

// --- OpenAI chat endpoint ---

app.post('/api/chat', async (req, res) => {
  const { messages } = req.body;

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' });
  }

  if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'your_groq_api_key_here') {
    return res.status(500).json({ error: 'GROQ_API_KEY is not configured in .env' });
  }

  try {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const stream = await groq.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content: 'You are a helpful, friendly AI assistant. Give clear and concise responses.',
        },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      stream: true,
    });

    const streamDelayMs = parseInt(process.env.STREAM_DELAY_MS ?? '0', 10);

    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content ?? '';
      if (text) {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
        if (streamDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, streamDelayMs));
        }
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    console.error('OpenAI error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    } else {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    }
  }
});

app.post('/api/chat/simple', async (req, res) => {
  const { messages } = req.body;

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' });
  }

  if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'your_groq_api_key_here') {
    return res.status(500).json({ error: 'GROQ_API_KEY is not configured in .env' });
  }

  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content: 'You are a helpful, friendly AI assistant. Give clear and concise responses.',
        },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      stream: false,
    });

    const text = completion.choices[0]?.message?.content ?? '';
    res.json({ text });
  } catch (err) {
    console.error('Groq error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`ChatBot API server running at http://localhost:${PORT}`);
  console.log(`Using Groq model: ${MODEL}`);
});
