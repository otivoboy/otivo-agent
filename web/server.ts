import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import JSZip from 'jszip';
import {
  buildObservePrompt,
  parseAgentAction,
  UiNode,
} from './src/core/agentProtocol';
import {
  shouldIncludeInAndroidArchive,
  shouldIncludeInWebArchive,
} from './src/core/archiveFiles';
import {
  AiProviderId,
  resolveProviderConfig,
} from './src/core/providerConfig';
import { sanitizeScreenshotInput } from './src/core/screenCapture';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function callOpenRouter(
  prompt: string,
  model: string,
  screenshot: { base64: string; mimeType: 'image/jpeg' | 'image/png' } | null
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured on the server.');
  }

  const userContent = screenshot
    ? [
        { type: 'text', text: prompt },
        {
          type: 'image_url',
          image_url: { url: `data:${screenshot.mimeType};base64,${screenshot.base64}` },
        },
      ]
    : prompt;

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
      'X-Title': 'OTIVO Agent',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_INSTRUCTION },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`OpenRouter returned HTTP ${response.status}: ${errBody}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('OpenRouter returned an empty action payload.');
  }
  return content;
}

const SYSTEM_INSTRUCTION = `You are OTIVO Agent, a multimodal autonomous Android UI assistant running an Observe -> Verify -> Plan -> Act loop.
On each step, look closely at the attached screen screenshot AND the interactive UI node list (1080x2400 coordinates).
First read the visible page content, verify whether the previous action moved you to the right screen in the correct order for the user's goal, and then pick exactly ONE next action.
Return strict JSON matching this schema:
{
  "screen_summary": "concise description of what is visibly on screen right now",
  "on_track": true,
  "verification_note": "short check confirming the previous step succeeded or explaining the course correction",
  "action": "OPEN_APP" | "CLICK" | "TYPE" | "SCROLL" | "GLOBAL" | "DONE",
  "package_or_name": "...",
  "x": 540,
  "y": 1200,
  "text": "...",
  "press_enter": true,
  "direction": "DOWN",
  "key": "HOME",
  "message": "...",
  "thought": "why this single next step is needed"
}

Rules:
1. Always populate screen_summary, on_track, and verification_note by reading the visible screen.
2. Set on_track to false if the previous step did not produce the expected screen/result or opened the wrong page, and immediately course-correct.
3. Prefer OPEN_APP when starting on com.android.launcher and the goal names an app.
4. When turning on notifications, use GLOBAL "NOTIFICATIONS" or open Settings and click Notifications.
5. For "Open Settings > Battery", open Settings first, then click the Battery row.
6. For YouTube search, open YouTube, use TYPE with press_enter:true on the search bar, verify results appear on the screenshot, then emit DONE (or click a result if asked).
7. Emit DONE immediately once the screenshot visually confirms the user's request is satisfied. Never repeat the same failing action.`;

const ACTION_SCHEMA = {
  type: 'object',
  properties: {
    screen_summary: { type: 'string' },
    on_track: { type: 'boolean' },
    verification_note: { type: 'string' },
    action: {
      type: 'string',
      enum: ['OPEN_APP', 'CLICK', 'TYPE', 'SCROLL', 'GLOBAL', 'DONE'],
    },
    package_or_name: { type: 'string' },
    x: { type: 'integer' },
    y: { type: 'integer' },
    text: { type: 'string' },
    press_enter: { type: 'boolean' },
    direction: { type: 'string', enum: ['DOWN', 'UP', 'LEFT', 'RIGHT'] },
    key: { type: 'string', enum: ['HOME', 'BACK', 'RECENTS', 'NOTIFICATIONS'] },
    message: { type: 'string' },
    thought: { type: 'string' },
  },
  required: ['action', 'thought', 'screen_summary', 'on_track', 'verification_note'],
};

function readAndroidProjectFiles(rootDir: string, baseDir = rootDir): Array<{ path: string; content: string; language: string }> {
  if (!fs.existsSync(rootDir)) return [];
  const entries = fs.readdirSync(rootDir, { withFileTypes: true }).sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  const files: Array<{ path: string; content: string; language: string }> = [];
  for (const entry of entries) {
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...readAndroidProjectFiles(fullPath, baseDir));
    } else {
      const rel = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      if (!shouldIncludeInAndroidArchive(rel)) continue;
      const content = fs.readFileSync(fullPath, 'utf-8');
      const ext = path.extname(entry.name).toLowerCase();
      const language =
        ext === '.kt' || ext === '.kts'
          ? 'kotlin'
          : ext === '.xml'
            ? 'xml'
            : ext === '.toml'
              ? 'toml'
              : ext === '.md'
                ? 'markdown'
                : 'text';
      files.push({ path: rel, content, language });
    }
  }
  return files;
}

function collectArchiveFiles(
  rootDir: string,
  includeFn: (relPath: string) => boolean,
  baseDir = rootDir
): Array<{ path: string; data: Buffer }> {
  if (!fs.existsSync(rootDir)) return [];
  const entries = fs.readdirSync(rootDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  const out: Array<{ path: string; data: Buffer }> = [];

  for (const entry of entries) {
    const fullPath = path.join(rootDir, entry.name);
    const rel = path.relative(baseDir, fullPath).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      // Skip entire excluded directories early for speed.
      if (!includeFn(`${rel}/__probe__`)) continue;
      out.push(...collectArchiveFiles(fullPath, includeFn, baseDir));
    } else if (entry.isFile() && includeFn(rel)) {
      out.push({ path: rel, data: fs.readFileSync(fullPath) });
    }
  }
  return out;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    const config = resolveProviderConfig(process.env);
    res.json({
      ok: true,
      aiConfigured: config.activeProvider !== null,
      activeProvider: config.activeProvider,
      preference: config.preference,
      providers: {
        gemini: config.gemini,
        openrouter: config.openrouter,
      },
      openRouterModel: config.openRouterModel,
    });
  });

  app.get('/api/android/files', (_req, res) => {
    try {
      const androidDir = path.resolve(__dirname, 'android');
      const files = readAndroidProjectFiles(androidDir);
      res.json({ projectName: 'OTIVOAgent', files });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to read Android project files.' });
    }
  });

  app.get('/api/download/web.zip', async (_req, res) => {
    try {
      const zip = new JSZip();
      const files = collectArchiveFiles(__dirname, shouldIncludeInWebArchive);
      for (const file of files) {
        zip.file(file.path, file.data);
      }
      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="OTIVOAgent-web.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build Web App ZIP.' });
    }
  });

  app.get('/api/download/android.zip', async (_req, res) => {
    try {
      const androidDir = path.resolve(__dirname, 'android');
      const zip = new JSZip();
      const files = collectArchiveFiles(androidDir, shouldIncludeInAndroidArchive);
      for (const file of files) {
        zip.file(file.path, file.data);
      }
      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="OTIVOAgent-android.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build Android Studio ZIP.' });
    }
  });

  app.post('/api/agent/step', async (req, res) => {
    const { goal, foregroundPackage, nodes, history, provider, screenshotBase64 } = req.body as {
      goal?: string;
      foregroundPackage?: string;
      nodes?: UiNode[];
      history?: string[];
      provider?: string;
      screenshotBase64?: string;
    };

    if (!goal || typeof goal !== 'string' || !goal.trim()) {
      res.status(400).json({ error: 'Goal prompt is required.' });
      return;
    }

    const screenshot = sanitizeScreenshotInput(screenshotBase64);

    const config = resolveProviderConfig(process.env, provider);
    const chosenProvider: AiProviderId | null = config.activeProvider;
    if (!chosenProvider) {
      res.status(503).json({
        error:
          provider === 'openrouter'
            ? 'OPENROUTER_API_KEY is not configured in server environment.'
            : provider === 'gemini'
              ? 'GEMINI_API_KEY is not configured in server environment.'
              : 'Configure GEMINI_API_KEY or OPENROUTER_API_KEY in .env / Secrets to run the agent.',
      });
      return;
    }

    try {
      const prompt = buildObservePrompt({
        goal: goal.trim(),
        foregroundPackage: foregroundPackage || 'com.android.launcher',
        nodes: Array.isArray(nodes) ? nodes : [],
        history: Array.isArray(history) ? history : [],
        hasScreenshot: Boolean(screenshot),
      });

      let rawText: string | undefined;
      if (chosenProvider === 'openrouter') {
        rawText = await callOpenRouter(prompt, config.openRouterModel, screenshot);
      } else {
        const inputPayload = screenshot
          ? [
              {
                type: 'image' as const,
                mime_type: screenshot.mimeType,
                data: screenshot.base64,
              },
              {
                type: 'text' as const,
                text: prompt,
              },
            ]
          : prompt;

        const interaction = await getGeminiClient().interactions.create({
          model: 'gemini-helium',
          input: inputPayload,
          system_instruction: SYSTEM_INSTRUCTION,
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: ACTION_SCHEMA,
          },
          store: false,
        });
        rawText = interaction.output_text?.trim();
      }

      if (!rawText) {
        res.status(502).json({ error: `${chosenProvider} returned an empty action payload.` });
        return;
      }

      const action = parseAgentAction(rawText);
      res.json({
        action,
        raw: rawText,
        provider: chosenProvider,
        usedVision: Boolean(screenshot),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected server error while planning next action.';
      res.status(502).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OTIVO Agent server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
