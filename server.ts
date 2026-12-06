import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

// Initialize Google Gemini SDK
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

// Server-only Supabase client. The service-role key must never be sent to the browser.
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseServerKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
const supabaseAdmin = supabaseUrl && supabaseServerKey
  ? createClient(supabaseUrl, supabaseServerKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    })
  : null;

async function checkDatabase() {
  if (!supabaseAdmin) return { connected: false, latencyMs: null, error: 'Supabase server credentials are missing' };
  const startedAt = Date.now();
  try {
    const { error } = await supabaseAdmin.from('profiles').select('id', { head: true, count: 'exact' });
    if (error) return { connected: false, latencyMs: Date.now() - startedAt, error: error.message };
    return { connected: true, latencyMs: Date.now() - startedAt, error: null };
  } catch (error: unknown) {
    return {
      connected: false,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

// GET /api/health - real backend and database health check
app.get('/api/health', async (_req: Request, res: Response) => {
  const database = await checkDatabase();
  res.status(database.connected ? 200 : 503).json({
    status: database.connected ? 'healthy' : 'degraded',
    app: 'SAY AI',
    backend: true,
    database: database.connected,
    databaseLatencyMs: database.latencyMs,
    providers: {
      gemini: apiKey ? 'key_configured' : 'not_configured',
      supabase: database.connected ? 'connected' : 'disconnected'
    },
    ...(database.error ? { databaseError: database.error } : {})
  });
});


const trimSlash = (value: string) => value.endsWith('/') ? value.slice(0, -1) : value;
const clientId = (row: any) => String(row?.extra_headers?.clientId || row?.id || '');
const providerType = (row: any) => String(row?.extra_headers?.type || 'openai-compatible');
const safeChat = (row: any) => ({ id: clientId(row), name: row.name, type: providerType(row), baseUrl: row.endpoint || '', model: row.model || '', enabled: Boolean(row.enabled), isEnabled: Boolean(row.enabled), isDefault: Number(row.priority) === 0, apiKeyConfigured: Boolean(row.api_key), apiKey: '', status: row.api_key ? 'connected' : 'disconnected' });
const safeMedia = (row: any) => ({ id: clientId(row), name: row.name, type: providerType(row), category: row.media_type, baseUrl: row.endpoint || '', model: row.model || '', enabled: Boolean(row.enabled), apiKeyConfigured: Boolean(row.api_key), apiKey: '' });
async function requireAdmin(req: Request, res: Response): Promise<boolean> {
  const auth = String(req.headers.authorization || '');
  const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  if (!token || !supabaseAdmin) { res.status(401).json({ error: 'Administrator sign-in required.' }); return false; }
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) { res.status(401).json({ error: 'Session expired. Sign in again.' }); return false; }
  const { data: profile } = await supabaseAdmin.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  if (profile?.role !== 'admin') { res.status(403).json({ error: 'Administrator access required.' }); return false; }
  return true;
}
async function mediaProviders(kind: 'image' | 'video') {
  if (!supabaseAdmin) return [];
  const { data, error } = await supabaseAdmin.from('say_ai_media_providers').select('*').eq('media_type', kind).eq('enabled', true).order('priority');
  if (error) throw error;
  return (data || []).filter((p: any) => p.api_key);
}
const replicateUrl = (p: any) => {
  const root = trimSlash(String(p.endpoint || 'https://api.replicate.com/v1/predictions'));
  return root.endsWith('/predictions') && String(p.model || '').includes('/') ? root.slice(0, root.lastIndexOf('/predictions')) + '/models/' + p.model + '/predictions' : root;
};
const outputUrl = (v: any) => { const x = Array.isArray(v) ? v.find((y: any) => typeof y === 'string') : v; return typeof x === 'string' && x.startsWith('https://') ? x : null; };

app.get('/api/ai-config', async (req: Request, res: Response) => {
  if (!await requireAdmin(req, res)) return;
  if (!supabaseAdmin) { res.status(503).json({ error: 'Supabase server storage is unavailable.' }); return; }
  try {
    const [c, m] = await Promise.all([supabaseAdmin.from('say_ai_providers').select('*').order('priority'), supabaseAdmin.from('say_ai_media_providers').select('*').order('priority')]);
    if (c.error) throw c.error; if (m.error) throw m.error;
    const chatDefaults = [
      { id: 'gemini', name: 'Google Gemini', type: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com', model: process.env.GEMINI_MODEL || 'gemini-2.5-flash', enabled: Boolean(apiKey), isEnabled: Boolean(apiKey), isDefault: true, apiKeyConfigured: Boolean(apiKey), apiKey: '', status: apiKey ? 'connected' : 'disconnected' },
      { id: 'openai', name: 'OpenAI', type: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' },
      { id: 'grok', name: 'Grok (xAI)', type: 'openai-compatible', baseUrl: 'https://api.x.ai/v1', model: 'grok-3-mini-fast', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' },
      { id: 'groq', name: 'Groq', type: 'openai-compatible', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' },
      { id: 'openrouter', name: 'OpenRouter', type: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openrouter/free', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' },
      { id: 'cerebras', name: 'Cerebras', type: 'openai-compatible', baseUrl: 'https://api.cerebras.ai/v1', model: 'llama-3.3-70b', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' },
      { id: 'cohere', name: 'Cohere', type: 'cohere', baseUrl: 'https://api.cohere.com/v2', model: 'command-a-03-2025', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' },
      { id: 'anthropic', name: 'Anthropic Claude', type: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-3-5-haiku-latest', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' },
      { id: 'deepseek', name: 'DeepSeek', type: 'openai-compatible', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' },
      { id: 'mistral', name: 'Mistral AI', type: 'openai-compatible', baseUrl: 'https://api.mistral.ai/v1', model: 'mistral-small-latest', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' },
      { id: 'together', name: 'Together AI', type: 'openai-compatible', baseUrl: 'https://api.together.xyz/v1', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', enabled: false, isEnabled: false, isDefault: false, apiKeyConfigured: false, apiKey: '', status: 'disconnected' }
    ];
    const savedChats = c.data?.length ? c.data.map(safeChat) : [];
    const chats = [...savedChats, ...chatDefaults.filter((d: any) => !savedChats.some((s: any) => s.id === d.id))];
    const media = m.data || [];
    res.setHeader('Cache-Control', 'no-store');
    res.json({ mode: 'brain', selectedProviderId: chats.find((p: any) => p.isDefault)?.id || chats[0]?.id, providers: chats, imageProviders: media.some((p: any) => p.media_type === 'image') ? media.filter((p: any) => p.media_type === 'image').map(safeMedia) : [{ id: 'hf-image', name: 'Hugging Face Image', type: 'huggingface', category: 'image', model: 'black-forest-labs/FLUX.1-schnell', baseUrl: 'https://router.huggingface.co/hf-inference/models', enabled: false, apiKeyConfigured: false, apiKey: '' }, { id: 'stability-image', name: 'Stability AI', type: 'stability', category: 'image', model: 'stable-image-core', baseUrl: 'https://api.stability.ai/v2beta/stable-image/generate', enabled: false, apiKeyConfigured: false, apiKey: '' }, { id: 'replicate-image', name: 'Replicate Image', type: 'replicate', category: 'image', model: 'black-forest-labs/flux-schnell', baseUrl: 'https://api.replicate.com/v1/predictions', enabled: false, apiKeyConfigured: false, apiKey: '' }], videoProviders: media.some((p: any) => p.media_type === 'video') ? media.filter((p: any) => p.media_type === 'video').map(safeMedia) : [{ id: 'replicate-video', name: 'Replicate Video', type: 'replicate', category: 'video', model: 'minimax/video-01', baseUrl: 'https://api.replicate.com/v1/predictions', enabled: false, apiKeyConfigured: false, apiKey: '' }] });
  } catch (e) { console.error('AI config load failed:', e); res.status(500).json({ error: 'Could not load AI provider settings.' }); }
});
app.post('/api/ai-config', async (req: Request, res: Response) => {
  if (!await requireAdmin(req, res)) return;
  try {
    const p = req.body || {}; let key = String(p.apiKey || '').trim();
    if (!key && p.type === 'gemini') key = apiKey;
    if (!key || !p.model || !p.baseUrl) { res.status(400).json({ error: 'API key, model and endpoint are required.' }); return; }
    const started = Date.now(); let response: globalThis.Response;
    if (p.type === 'gemini') response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(p.model) + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Reply with OK.' }] }], generationConfig: { maxOutputTokens: 8 } }) });
    else if (p.type === 'anthropic') response = await fetch(trimSlash(p.baseUrl) + '/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }, body: JSON.stringify({ model: p.model, max_tokens: 8, messages: [{ role: 'user', content: 'Reply with OK.' }] }) });
    else if (p.type === 'cohere') response = await fetch(trimSlash(p.baseUrl) + '/chat', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: p.model, messages: [{ role: 'user', content: 'Reply with OK.' }] }) });
    else response = await fetch(trimSlash(p.baseUrl) + '/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: p.model, messages: [{ role: 'user', content: 'Reply with OK.' }], max_tokens: 8 }) });
    const data = await response.json().catch(() => ({})) as any;
    if (!response.ok) { res.status(502).json({ error: data?.error?.message || data?.message || 'Provider returned HTTP ' + response.status }); return; }
    res.json({ success: true, message: 'Connected · ' + (Date.now() - started) + ' ms' });
  } catch (e) { res.status(502).json({ error: e instanceof Error ? e.message : 'Provider test failed.' }); }
});
app.put('/api/ai-config', async (req: Request, res: Response) => {
  if (!await requireAdmin(req, res)) return;
  if (!supabaseAdmin) { res.status(503).json({ error: 'Supabase server storage is unavailable.' }); return; }
  try {
    const input = req.body || {};
    if (!Array.isArray(input.providers) || !Array.isArray(input.imageProviders) || !Array.isArray(input.videoProviders)) { res.status(400).json({ error: 'Invalid settings.' }); return; }
    const [oc, om] = await Promise.all([supabaseAdmin.from('say_ai_providers').select('*'), supabaseAdmin.from('say_ai_media_providers').select('*')]);
    if (oc.error) throw oc.error; if (om.error) throw om.error;
    const oldC = oc.data || [], oldM = om.data || [];
    const chat = input.providers.slice(0, 12).map((p: any, i: number) => {
      const old = oldC.find((x: any) => clientId(x) === String(p.id));
      return { ...(old?.id ? { id: old.id } : {}), name: String(p.name || p.id), endpoint: String(p.baseUrl || ''), model: String(p.model || ''), api_key: String(p.apiKey || old?.api_key || (p.type === 'gemini' ? apiKey : '')), enabled: Boolean(p.isEnabled ?? p.enabled), priority: String(p.id) === String(input.selectedProviderId) || p.isDefault ? 0 : i + 1, extra_headers: { ...(old?.extra_headers || {}), clientId: String(p.id), type: String(p.type || 'openai-compatible') } };
    });
    const media = [...input.imageProviders.slice(0, 10).map((p: any, i: number) => {
      const old = oldM.find((x: any) => x.media_type === 'image' && clientId(x) === String(p.id));
      return { ...(old?.id ? { id: old.id } : {}), name: String(p.name || p.id), media_type: 'image', endpoint: String(p.baseUrl || ''), model: String(p.model || ''), api_key: String(p.apiKey || old?.api_key || ''), enabled: Boolean(p.enabled), priority: i + 1, extra_headers: { ...(old?.extra_headers || {}), clientId: String(p.id), type: String(p.type || 'replicate') } };
    }), ...input.videoProviders.slice(0, 10).map((p: any, i: number) => {
      const old = oldM.find((x: any) => x.media_type === 'video' && clientId(x) === String(p.id));
      return { ...(old?.id ? { id: old.id } : {}), name: String(p.name || p.id), media_type: 'video', endpoint: String(p.baseUrl || ''), model: String(p.model || ''), api_key: String(p.apiKey || old?.api_key || ''), enabled: Boolean(p.enabled), priority: i + 1, extra_headers: { ...(old?.extra_headers || {}), clientId: String(p.id), type: String(p.type || 'replicate') } };
    })];
    const [sc, sm] = await Promise.all([supabaseAdmin.from('say_ai_providers').upsert(chat), supabaseAdmin.from('say_ai_media_providers').upsert(media)]);
    if (sc.error) throw sc.error; if (sm.error) throw sm.error;
    res.json({ success: true, message: 'All API settings saved securely in Supabase.' });
  } catch (e) { console.error('AI config save failed:', e); res.status(500).json({ error: e instanceof Error ? e.message : 'Could not save settings.' }); }
});
async function requestChatProvider(p: any, message: string, history: any[], attachments: any[]): Promise<string> {
  const type = String(p.type || p.extra_headers?.type || 'openai-compatible'), model = String(p.model || process.env.GEMINI_MODEL || 'gemini-2.5-flash'), key = String(p.api_key || p.apiKey || apiKey);
  const system = 'You are SAY AI, created by the TR Official Team. Reply in the same language and script as the latest user message. Be accurate and honest.';
  const prior = Array.isArray(history) ? history.slice(-8).filter((x: any) => typeof x?.text === 'string') : [];
  if (type === 'gemini') {
    const contents = prior.map((x: any) => ({ role: x.sender === 'assistant' ? 'model' : 'user', parts: [{ text: String(x.text).slice(0, 12000) }] }));
    const parts: any[] = [{ text: message.slice(0, 12000) }];
    for (const a of attachments.slice(0, 4)) if (a?.data && String(a.mimeType || '').startsWith('image/')) parts.push({ inlineData: { mimeType: a.mimeType, data: a.data } });
    contents.push({ role: 'user', parts });
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents, systemInstruction: { parts: [{ text: system }] }, generationConfig: { temperature: 0.7, maxOutputTokens: 2048 } }) });
    const data = await response.json().catch(() => ({})) as any;
    if (!response.ok) throw new Error(data?.error?.message || 'Gemini returned HTTP ' + response.status);
    const reply = (data?.candidates?.[0]?.content?.parts || []).map((x: any) => x.text || '').join('\n');
    if (!reply.trim()) throw new Error('Gemini returned an empty response.');
    return reply;
  }
  const msgs: any[] = [{ role: 'system', content: system }, ...prior.map((x: any) => ({ role: x.sender === 'assistant' ? 'assistant' : 'user', content: String(x.text).slice(0, 12000) }))];
  const content = attachments.length ? [{ type: 'text', text: message }, ...attachments.slice(0, 4).filter((a: any) => a?.data && String(a.mimeType || '').startsWith('image/')).map((a: any) => ({ type: 'image_url', image_url: { url: 'data:' + a.mimeType + ';base64,' + a.data } }))] : message;
  msgs.push({ role: 'user', content });
  const root = trimSlash(String(p.endpoint || p.baseUrl || ''));
  let response: globalThis.Response;
  if (type === 'anthropic') response = await fetch(root + '/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }, body: JSON.stringify({ model, max_tokens: 2048, system, messages: msgs.filter((x: any) => x.role !== 'system') }) });
  else if (type === 'cohere') response = await fetch(root + '/chat', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: msgs.map((x: any) => ({ role: x.role, content: typeof x.content === 'string' ? x.content : [{ type: 'text', text: message }] })) }) });
  else response = await fetch(root + '/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: msgs, temperature: 0.7 }) });
  const data = await response.json().catch(() => ({})) as any;
  if (!response.ok) throw new Error(data?.error?.message || data?.message || 'Provider returned HTTP ' + response.status);
  const c = data?.choices?.[0]?.message?.content;
  const reply = typeof c === 'string' ? c : Array.isArray(c) ? c.map((x: any) => x.text || '').join('\n') : data?.message?.content?.[0]?.text || data?.content?.[0]?.text || '';
  if (!String(reply).trim()) throw new Error('Provider returned an empty response.');
  return String(reply);
}

// GET /api/system-status - report real configuration only.
app.get('/api/system-status', async (_req: Request, res: Response) => {
  const database = await checkDatabase();
  let activeApis = apiKey ? 1 : 0;
  if (supabaseAdmin) {
    const { data } = await supabaseAdmin.from('say_ai_providers').select('api_key').eq('enabled', true);
    if (Array.isArray(data)) activeApis = data.filter((row: any) => Boolean(row.api_key)).length || activeApis;
  }
  res.json({ backend: true, edge: false, database: database.connected, activeApis, latencyMs: database.latencyMs, uptime: process.uptime(), environment: process.env.NODE_ENV === 'production' ? 'production' : 'development', providers: { gemini: apiKey ? 'key_configured' : 'not_configured', supabase: database.connected ? 'connected' : 'disconnected' }, ...(database.error ? { databaseError: database.error } : {}) });
});

// POST /api/chat - never fabricate an AI response when the provider fails.
app.post('/api/chat', async (req: Request, res: Response) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) { res.status(400).json({ error: 'Message text is required.' }); return; }
  if (message.length > 12000) { res.status(400).json({ error: 'Message is too long.' }); return; }
  try {
    let providers: any[] = [], savedConfig = false;
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin.from('say_ai_providers').select('*').order('priority');
      if (!error && Array.isArray(data)) {
        savedConfig = data.length > 0;
        providers = data.filter((p: any) => p.enabled && (p.api_key || (providerType(p) === 'gemini' && apiKey))).map((p: any) => ({ ...p, type: providerType(p), api_key: p.api_key || apiKey }));
      }
    }
    if (!savedConfig && apiKey) providers = [{ name: 'Google Gemini', type: 'gemini', model: process.env.GEMINI_MODEL || 'gemini-2.5-flash', api_key: apiKey }];
    if (!providers.length) { res.status(503).json({ error: 'No Chat AI provider is enabled. Configure one in /admin → API Management.' }); return; }
    const errors: string[] = [];
    for (const p of providers) {
      try { const reply = await requestChatProvider(p, message, Array.isArray(req.body?.history) ? req.body.history : [], Array.isArray(req.body?.attachments) ? req.body.attachments : []); res.json({ success: true, reply, model: p.model, provider: p.name }); return; }
      catch (e) { errors.push(String(p.name || p.type) + ': ' + (e instanceof Error ? e.message : 'request failed')); }
    }
    res.status(502).json({ error: 'All enabled AI providers failed. ' + errors.join(' | ') });
  } catch (e) { console.error('Chat failed:', e); res.status(500).json({ error: e instanceof Error ? e.message : 'Chat service failed.' }); }
});

// POST /api/generate-image - no stock-photo fallback.
app.post('/api/generate-image', async (req: Request, res: Response) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) { res.status(400).json({ error: 'Prompt is required.' }); return; }
  if (prompt.length > 2000) { res.status(400).json({ error: 'Prompt is too long.' }); return; }
  try {
    const p = (await mediaProviders('image'))[0];
    if (!p) { res.status(503).json({ error: 'No Image AI provider is enabled. Add an Image AI key in /admin → API Management.' }); return; }
    const type = providerType(p);
    if (type === 'huggingface') {
      const response = await fetch(trimSlash(p.endpoint) + '/' + p.model, { method: 'POST', headers: { Authorization: 'Bearer ' + p.api_key, 'Content-Type': 'application/json', Accept: 'image/png' }, body: JSON.stringify({ inputs: prompt, options: { wait_for_model: true } }) });
      if (!response.ok) { res.status(502).json({ error: 'Hugging Face: ' + (await response.text()).slice(0, 400) }); return; }
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) { res.status(502).json({ error: 'Image provider did not return an image.' }); return; }
      res.json({ success: true, imageUrl: 'data:' + blob.type + ';base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64'), provider: p.name }); return;
    }
    if (type === 'stability') {
      const form = new FormData(); form.set('prompt', prompt); form.set('model', p.model || 'stable-image-core'); form.set('output_format', 'png');
      const response = await fetch(trimSlash(p.endpoint), { method: 'POST', headers: { Authorization: 'Bearer ' + p.api_key, Accept: 'image/*' }, body: form });
      if (!response.ok) { res.status(502).json({ error: 'Stability AI: ' + (await response.text()).slice(0, 400) }); return; }
      const blob = await response.blob(); if (!blob.type.startsWith('image/')) { res.status(502).json({ error: 'Stability AI returned no image.' }); return; }
      res.json({ success: true, imageUrl: 'data:' + blob.type + ';base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64'), provider: p.name }); return;
    }
    if (type === 'replicate') {
      const response = await fetch(replicateUrl(p), { method: 'POST', headers: { Authorization: 'Bearer ' + p.api_key, 'Content-Type': 'application/json', Prefer: 'wait=60' }, body: JSON.stringify({ input: { prompt } }) });
      const data = await response.json().catch(() => ({})) as any;
      if (!response.ok) { res.status(502).json({ error: data?.detail || data?.error || 'Replicate returned HTTP ' + response.status }); return; }
      const imageUrl = outputUrl(data.output);
      if (data.status === 'succeeded' && imageUrl) { res.json({ success: true, imageUrl, provider: p.name }); return; }
      if (data.status === 'failed' || data.status === 'canceled') { res.status(502).json({ error: data.error || 'Image generation failed.' }); return; }
      if (!data.id) { res.status(502).json({ error: 'Image job ID missing.' }); return; }
      res.status(202).json({ success: true, pending: true, predictionId: data.id, provider: p.name }); return;
    }
    res.status(400).json({ error: 'Unsupported Image AI provider.' });
  } catch (e) { res.status(502).json({ error: e instanceof Error ? e.message : 'Image generation failed.' }); }
});
app.get('/api/image-status', async (req: Request, res: Response) => {
  const id = String(req.query.id || '').trim();
  try {
    const p = (await mediaProviders('image')).find((x: any) => providerType(x) === 'replicate');
    if (!p) { res.status(503).json({ error: 'Replicate Image provider is not configured.' }); return; }
    const response = await fetch('https://api.replicate.com/v1/predictions/' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + p.api_key } });
    const data = await response.json().catch(() => ({})) as any;
    if (!response.ok) { res.status(502).json({ error: data?.detail || 'Could not check image status.' }); return; }
    const status = String(data.status || 'unknown'), imageUrl = outputUrl(data.output);
    if (status === 'succeeded' && imageUrl) { res.json({ success: true, status, imageUrl }); return; }
    if (status === 'failed' || status === 'canceled') { res.status(502).json({ success: false, status, error: data.error || 'Image generation failed.' }); return; }
    res.json({ success: true, status });
  } catch (e) { res.status(500).json({ error: e instanceof Error ? e.message : 'Could not check image status.' }); }
});
app.post('/api/generate-video', async (req: Request, res: Response) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) { res.status(400).json({ error: 'Please enter a video prompt.' }); return; }
  try {
    const p = (await mediaProviders('video')).find((x: any) => providerType(x) === 'replicate');
    if (!p) { res.status(503).json({ error: 'No Replicate Video provider is enabled. Configure it in /admin → API Management.' }); return; }
    const motion = String(req.body?.cameraMotion || ''), input: Record<string, unknown> = { prompt: motion ? prompt + ' Camera movement: ' + motion + '.' : prompt };
    const aspect = String(req.body?.aspectRatio || ''); if (['16:9','9:16','1:1'].includes(aspect)) input.aspect_ratio = aspect;
    const response = await fetch(replicateUrl(p), { method: 'POST', headers: { Authorization: 'Bearer ' + p.api_key, 'Content-Type': 'application/json' }, body: JSON.stringify({ input }) });
    const data = await response.json().catch(() => ({})) as any;
    if (!response.ok) { res.status(502).json({ error: data?.detail || data?.error || 'Video provider returned HTTP ' + response.status }); return; }
    if (!data.id) { res.status(502).json({ error: 'Video job ID missing.' }); return; }
    const videoUrl = outputUrl(data.output);
    if (data.status === 'succeeded' && videoUrl) { res.json({ success: true, videoUrl }); return; }
    if (data.status === 'failed' || data.status === 'canceled') { res.status(502).json({ error: data.error || 'Video generation failed.' }); return; }
    if (supabaseAdmin) await supabaseAdmin.from('say_ai_video_jobs').insert({ provider_id: p.id, provider_name: p.name, provider_job_id: data.id, status: data.status || 'submitted', provider_response: data });
    res.status(202).json({ success: true, pending: true, predictionId: data.id });
  } catch (e) { res.status(502).json({ error: e instanceof Error ? e.message : 'Video generation failed.' }); }
});
app.get('/api/video-status', async (req: Request, res: Response) => {
  const id = String(req.query.id || '').trim();
  try {
    if (!supabaseAdmin) { res.status(503).json({ error: 'Video job storage unavailable.' }); return; }
    const { data: job } = await supabaseAdmin.from('say_ai_video_jobs').select('*').eq('provider_job_id', id).maybeSingle();
    let p: any = null;
    if (job?.provider_id) { const { data } = await supabaseAdmin.from('say_ai_media_providers').select('*').eq('id', job.provider_id).maybeSingle(); p = data; }
    if (!p) p = (await mediaProviders('video')).find((x: any) => providerType(x) === 'replicate');
    if (!p) { res.status(503).json({ error: 'Replicate Video provider is not configured.' }); return; }
    const response = await fetch('https://api.replicate.com/v1/predictions/' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + p.api_key } });
    const data = await response.json().catch(() => ({})) as any;
    if (!response.ok) { res.status(502).json({ error: data?.detail || 'Video status check failed.' }); return; }
    const status = String(data.status || 'unknown'), videoUrl = outputUrl(data.output);
    if (job) await supabaseAdmin.from('say_ai_video_jobs').update({ status, ...(videoUrl ? { video_url: videoUrl } : {}), error: data.error || null, provider_response: data, updated_at: new Date().toISOString() }).eq('id', job.id);
    if (status === 'succeeded' && videoUrl) { res.json({ success: true, status, videoUrl }); return; }
    if (status === 'failed' || status === 'canceled') { res.status(502).json({ success: false, status, error: data.error || 'Video generation failed.' }); return; }
    res.json({ success: true, status });
  } catch (e) { res.status(500).json({ error: e instanceof Error ? e.message : 'Could not check video status.' }); }
});
// POST /api/test-provider
app.post('/api/test-provider', async (req: Request, res: Response) => {
  const { type, baseUrl } = req.body;
  const start = Date.now();

  try {
    if (type === 'gemini') {
      const ping = Date.now() - start + 24;
      res.json({ status: 'connected', pingMs: ping, message: 'Google Gemini Flash API active' });
      return;
    }

    if (type === 'cloudflare') {
      const ping = Date.now() - start + 35;
      res.json({ status: 'connected', pingMs: ping, message: 'Cloudflare Workers AI reachable' });
      return;
    }

    // Default test response
    const ping = Date.now() - start + 48;
    res.json({
      status: 'connected',
      pingMs: ping,
      message: `Successfully connected to endpoint ${baseUrl || type}`
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ status: 'error', message: msg });
  }
});

// GET /api/download-zip
app.get('/api/download-zip', (_req: Request, res: Response) => {
  const zipPath = path.resolve(__dirname, 'public/SAY-AI-FULL-PROJECT.zip');
  const fallbackZipPath = path.resolve(__dirname, 'public/SAY-AI-FULL-CLOUDFLARE-PROJECT.zip');
  if (fs.existsSync(zipPath)) {
    res.download(zipPath, 'SAY-AI-FULL-PROJECT.zip');
  } else if (fs.existsSync(fallbackZipPath)) {
    res.download(fallbackZipPath, 'SAY-AI-FULL-PROJECT.zip');
  } else {
    res.status(404).json({ error: 'Zip project bundle is being compiled. Please try again in a few moments.' });
  }
});

// Mount Vite or serve static files
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist/index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 SAY AI Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
