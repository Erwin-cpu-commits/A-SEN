import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_BASE64_LENGTH = 10 * 1024 * 1024; // ~7.5MB binary image

interface ImagePayload {
  data: string;
  mimeType: string;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function validateImagePayload(value: unknown): ImagePayload | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  const data = typeof candidate.data === 'string' ? candidate.data.trim() : '';
  const mimeType =
    typeof candidate.mimeType === 'string'
      ? candidate.mimeType.trim().toLowerCase()
      : '';
  if (!data || !ALLOWED_MIME_TYPES.has(mimeType)) return null;
  if (data.length > MAX_BASE64_LENGTH) return null;
  return { data, mimeType };
}

function parseJsonResponse<T>(text: string | undefined): T {
  const raw = (text ?? '').trim();
  if (!raw) {
    throw new Error('Model returned an empty response.');
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) {
      throw new Error('Model response could not be parsed as JSON.');
    }
    return JSON.parse(raw.slice(start, end + 1)) as T;
  }
}

async function callGeminiJson<T>(
  images: ImagePayload[],
  prompt: string,
  systemInstruction: string,
  schema: Record<string, unknown>
): Promise<T> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: systemInstruction,
    input: [
      ...images.map((img) => ({
        type: 'image' as const,
        mime_type: img.mimeType,
        data: img.data,
      })),
      {
        type: 'text' as const,
        text: prompt,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  return parseJsonResponse<T>(interaction.output_text);
}

function sendApiError(res: Response, error: unknown): void {
  const message =
    error instanceof Error ? error.message : 'Unexpected server error.';
  if (message.includes('GEMINI_API_KEY')) {
    res.status(503).json({
      error:
        'AI analysis is unavailable because GEMINI_API_KEY is not configured. Check Settings > Secrets or turn on Demo mode to test.',
    });
    return;
  }
  const statusMatch = /403|PERMISSION_DENIED/.test(message)
    ? 403
    : /429|RESOURCE_EXHAUSTED/.test(message)
      ? 429
      : 502;
  res.status(statusMatch).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/scan/waste', async (req: Request, res: Response) => {
    const img = validateImagePayload(req.body?.image);
    if (!img) {
      res.status(400).json({ error: 'Please provide a valid JPEG, PNG, WebP, or GIF image.' });
      return;
    }
    try {
      const result = await callGeminiJson(
        [img],
        'Identify the main waste item in this photo (even if crushed, dirty, or partly hidden). Return the short item name, waste category, one practical disposal tip, and one creative reuse or recycling idea. Use category "none" only if no waste item is visible.',
        'You are Greenova, a precise waste-sorting assistant. Always respond with valid JSON matching the schema.',
        {
          type: 'object',
          properties: {
            item: { type: 'string', description: 'Short item name like crushed plastic bottle.' },
            category: {
              type: 'string',
              enum: [
                'plastic',
                'paper',
                'cardboard',
                'glass',
                'metal',
                'organic',
                'ewaste',
                'battery',
                'other',
                'none',
              ],
            },
            tip: { type: 'string', description: 'One concise practical disposal tip.' },
            idea: { type: 'string', description: 'One concise reuse or recycling idea.' },
          },
          required: ['item', 'category', 'tip', 'idea'],
        }
      );
      res.json(result);
    } catch (error) {
      sendApiError(res, error);
    }
  });

  app.post('/api/verify/disposal', async (req: Request, res: Response) => {
    const rawFrames = Array.isArray(req.body?.frames) ? req.body.frames : [];
    const itemName =
      typeof req.body?.itemName === 'string' && req.body.itemName.trim()
        ? req.body.itemName.trim().slice(0, 120)
        : 'waste item';

    const frames = rawFrames
      .slice(0, 5)
      .map(validateImagePayload)
      .filter((f: ImagePayload | null): f is ImagePayload => f !== null);

    if (frames.length === 0) {
      res.status(400).json({ error: 'No valid video frames were received for verification.' });
      return;
    }

    try {
      const result = await callGeminiJson(
        frames,
        `These ${frames.length} sequential frames come from a short disposal video. The user says they are disposing of: "${itemName}". Determine whether the frames show the item actually being placed into a bin, recycling container, compost container, or waste drop-off point.`,
        'You are a strict but fair waste disposal verifier. Require clear visual evidence of disposal into a bin or drop-off point. Return valid JSON matching the schema.',
        {
          type: 'object',
          properties: {
            verified: { type: 'boolean' },
            reason: { type: 'string', description: 'One clear sentence explaining the decision.' },
          },
          required: ['verified', 'reason'],
        }
      );
      res.json(result);
    } catch (error) {
      sendApiError(res, error);
    }
  });

  app.post('/api/scan/truck', async (req: Request, res: Response) => {
    const img = validateImagePayload(req.body?.image);
    if (!img) {
      res.status(400).json({ error: 'Please provide a valid image of the garbage bags or load.' });
      return;
    }
    try {
      const result = await callGeminiJson(
        [img],
        'Estimate the amount of bagged garbage or collected waste ready for pickup in this photo. Classify as "small" (1 bag), "medium" (2-3 bags), "large" (4+ bags or large load), or "none" if no waste load is visible.',
        'You are a municipal waste pickup estimator. Respond with valid JSON matching the schema.',
        {
          type: 'object',
          properties: {
            size: { type: 'string', enum: ['small', 'medium', 'large', 'none'] },
            description: { type: 'string', description: 'Short summary of what is visible.' },
          },
          required: ['size', 'description'],
        }
      );
      res.json(result);
    } catch (error) {
      sendApiError(res, error);
    }
  });

  app.post('/api/scan/bill', async (req: Request, res: Response) => {
    const img = validateImagePayload(req.body?.image);
    if (!img) {
      res.status(400).json({ error: 'Please provide a valid grocery receipt image.' });
      return;
    }
    try {
      const result = await callGeminiJson(
        [img],
        'Read this grocery bill or receipt and list recognizable purchased items. Split them into eco-friendly items (fresh produce, unpackaged/loose items, organic, reusable, bamboo, refill, grains, lentils, cloth/paper bags) and harmful/single-use items (bottled water, soda/cola, chips in foil/plastic, disposable plates/cups, foam/styrofoam, instant noodles, sachets, energy drinks). Ignore prices and store metadata.',
        'You are an eco-shopping receipt analyzer. Avoid false matches; only include items actually written on the receipt. Return valid JSON matching the schema.',
        {
          type: 'object',
          properties: {
            ecoItems: { type: 'array', items: { type: 'string' } },
            harmfulItems: { type: 'array', items: { type: 'string' } },
            summary: { type: 'string', description: 'One concise tip based on the receipt.' },
          },
          required: ['ecoItems', 'harmfulItems', 'summary'],
        }
      );
      res.json(result);
    } catch (error) {
      sendApiError(res, error);
    }
  });

  app.post('/api/scan/packaging', async (req: Request, res: Response) => {
    const img = validateImagePayload(req.body?.image);
    if (!img) {
      res.status(400).json({ error: 'Please provide a valid food packaging image.' });
      return;
    }
    try {
      const result = await callGeminiJson(
        [img],
        'Inspect the food or takeout packaging in this photo. Determine whether it is "eco" (paper, kraft cardboard, bamboo, wood, palm leaf, cloth, reusable metal/glass with no single-use plastic), "plastic" (plastic container, plastic bag, plastic cup, cling film, or styrofoam/foam), or "unclear" if packaging is not clearly visible.',
        'You are a sustainable packaging inspector. Always respond with valid JSON matching the schema.',
        {
          type: 'object',
          properties: {
            verdict: { type: 'string', enum: ['eco', 'plastic', 'unclear'] },
            materials: { type: 'array', items: { type: 'string' } },
            note: { type: 'string', description: 'Short explanation or plastic-free suggestion.' },
          },
          required: ['verdict', 'materials', 'note'],
        }
      );
      res.json(result);
    } catch (error) {
      sendApiError(res, error);
    }
  });

  app.post('/api/scan/donation', async (req: Request, res: Response) => {
    const img = validateImagePayload(req.body?.image);
    if (!img) {
      res.status(400).json({ error: 'Please provide a valid photo of the item to donate.' });
      return;
    }
    try {
      const result = await callGeminiJson(
        [img],
        'Identify whether this photo shows reusable "clothes" (shirts, jeans, jackets, dresses, sweaters, shoes, textiles), "stationery" (pens, pencils, notebooks, books, folders, art or school supplies), or "none" if neither is clearly shown.',
        'You are a donation sorting assistant. Respond with valid JSON matching the schema.',
        {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['clothes', 'stationery', 'none'] },
            itemLabel: { type: 'string', description: 'Short description like folded cotton shirts or school notebooks.' },
            note: { type: 'string', description: 'Brief donation readiness tip.' },
          },
          required: ['type', 'itemLabel', 'note'],
        }
      );
      res.json(result);
    } catch (error) {
      sendApiError(res, error);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Service-Worker-Allowed', '/');
          } else if (filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json');
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Greenova server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
