import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import Groq from 'groq-sdk';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// --- Chat CRUD endpoints ---

app.get('/api/chats', async (_req, res) => {
  try {
    const chats = await prisma.chat.findMany({
      include: { messages: { orderBy: { timestamp: 'asc' } } },
      orderBy: { updatedAt: 'desc' },
    });
    res.json(chats);
  } catch (err) {
    console.error('Failed to load chats:', err.message);
    res.status(500).json({ error: 'Failed to load chats' });
  }
});

app.post('/api/chats', async (req, res) => {
  try {
    const { id, title } = req.body;
    const chat = await prisma.chat.create({
      data: { id, title: title || 'New Chat' },
      include: { messages: true },
    });
    res.json(chat);
  } catch (err) {
    console.error('Failed to create chat:', err.message);
    res.status(500).json({ error: 'Failed to create chat' });
  }
});

app.patch('/api/chats/:id', async (req, res) => {
  try {
    const chat = await prisma.chat.update({
      where: { id: req.params.id },
      data: { title: req.body.title },
    });
    res.json(chat);
  } catch (err) {
    console.error('Failed to update chat:', err.message);
    res.status(500).json({ error: 'Failed to update chat' });
  }
});

app.delete('/api/chats/:id', async (req, res) => {
  try {
    await prisma.chat.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error('Failed to delete chat:', err.message);
    res.status(500).json({ error: 'Failed to delete chat' });
  }
});

app.post('/api/chats/:chatId/messages', async (req, res) => {
  try {
    const { chatId } = req.params;
    const { id, role, content } = req.body;
    const message = await prisma.message.create({
      data: { id, chatId, role, content },
    });
    await prisma.chat.update({
      where: { id: chatId },
      data: { updatedAt: new Date() },
    });
    res.json(message);
  } catch (err) {
    console.error('Failed to save message:', err.message);
    res.status(500).json({ error: 'Failed to save message' });
  }
});

// --- AI chat endpoints ---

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
