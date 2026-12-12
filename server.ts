import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'records.json');

app.use(express.json({ limit: '5mb' }));

function getFirebaseApiKey(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      return typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
    }
  } catch {
    // Ignore config read errors
  }
  return '';
}

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; emailVerified: boolean } | null> {
  const apiKey = getFirebaseApiKey();
  if (!apiKey || !idToken) return null;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    return { uid: u.localId, emailVerified: Boolean(u.emailVerified) };
  } catch {
    return null;
  }
}

function detectWhatsappProvider(): {
  configured: boolean;
  provider: 'fonnte' | 'meta_cloud' | 'webhook' | 'none';
} {
  if (process.env.FONNTE_TOKEN?.trim()) {
    return { configured: true, provider: 'fonnte' };
  }
  if (
    process.env.WHATSAPP_CLOUD_TOKEN?.trim() &&
    process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  ) {
    return { configured: true, provider: 'meta_cloud' };
  }
  if (process.env.WHATSAPP_WEBHOOK_URL?.trim()) {
    return { configured: true, provider: 'webhook' };
  }
  return { configured: false, provider: 'none' };
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  return digits;
}

app.get('/api/whatsapp/status', (_req, res) => {
  res.json(detectWhatsappProvider());
});

app.post('/api/whatsapp/send-report', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verifiedUser = await verifyFirebaseIdToken(token);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Sesi login tidak valid atau kedaluwarsa.' });
      return;
    }
    if (!verifiedUser.emailVerified) {
      res.status(403).json({ error: 'Email akun harus terverifikasi.' });
      return;
    }

    const phone = normalizePhone(String(req.body?.phone ?? ''));
    const message = String(req.body?.message ?? '').trim().slice(0, 2000);
    const reportDate = String(req.body?.reportDate ?? '').trim().slice(0, 16);
    const businessName = String(req.body?.businessName ?? '').trim().slice(0, 120);

    if (!/^[0-9]{8,18}$/.test(phone)) {
      res.status(400).json({ error: 'Nomor WhatsApp tidak valid.' });
      return;
    }
    if (!message) {
      res.status(400).json({ error: 'Isi pesan laporan tidak boleh kosong.' });
      return;
    }

    const gw = detectWhatsappProvider();
    if (!gw.configured) {
      res.json({
        ok: true,
        delivered: false,
        provider: 'none',
        reason: 'GATEWAY_NOT_CONFIGURED',
      });
      return;
    }

    if (gw.provider === 'fonnte') {
      const form = new URLSearchParams();
      form.set('target', phone);
      form.set('message', message);
      form.set('countryCode', '62');
      const gwRes = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: process.env.FONNTE_TOKEN!.trim(),
        },
        body: form,
      });
      const gwJson = (await gwRes.json().catch(() => ({}))) as {
        status?: boolean;
        reason?: string;
        detail?: string;
      };
      if (!gwRes.ok || gwJson.status === false) {
        res.status(502).json({
          ok: false,
          delivered: false,
          provider: 'fonnte',
          error: gwJson.reason || gwJson.detail || 'Gagal mengirim lewat Fonnte.',
        });
        return;
      }
      res.json({ ok: true, delivered: true, provider: 'fonnte', sentAt: new Date().toISOString() });
      return;
    }

    if (gw.provider === 'meta_cloud') {
      const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
      const cloudToken = process.env.WHATSAPP_CLOUD_TOKEN!.trim();
      const gwRes = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cloudToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: phone,
            type: 'text',
            text: { body: message },
          }),
        }
      );
      if (!gwRes.ok) {
        const errBody = await gwRes.text().catch(() => '');
        res.status(502).json({
          ok: false,
          delivered: false,
          provider: 'meta_cloud',
          error: errBody.slice(0, 200) || 'Gagal mengirim lewat Meta Cloud API.',
        });
        return;
      }
      res.json({
        ok: true,
        delivered: true,
        provider: 'meta_cloud',
        sentAt: new Date().toISOString(),
      });
      return;
    }

    if (gw.provider === 'webhook') {
      const gwRes = await fetch(process.env.WHATSAPP_WEBHOOK_URL!.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: verifiedUser.uid,
          phone,
          message,
          reportDate,
          businessName,
        }),
      });
      if (!gwRes.ok) {
        res.status(502).json({
          ok: false,
          delivered: false,
          provider: 'webhook',
          error: `Webhook mengembalikan status ${gwRes.status}.`,
        });
        return;
      }
      res.json({ ok: true, delivered: true, provider: 'webhook', sentAt: new Date().toISOString() });
      return;
    }
  } catch (err) {
    res.status(500).json({
      ok: false,
      delivered: false,
      error: err instanceof Error ? err.message : 'Terjadi kesalahan pengiriman WhatsApp.',
    });
  }
});

interface BusinessRecord {
  __backendId: string;
  kind: string;
  ref_id: string;
  name: string;
  category: string;
  buy: number;
  sell: number;
  stock: number;
  amount: number;
  paid: number;
  date: string;
  due: string;
  detail: string;
  payload: string;
  voided: boolean;
}

const DEFAULT_RECORD: Omit<BusinessRecord, '__backendId'> = {
  kind: '',
  ref_id: '',
  name: '',
  category: '',
  buy: 0,
  sell: 0,
  stock: 0,
  amount: 0,
  paid: 0,
  date: '',
  due: '',
  detail: '',
  payload: '',
  voided: false,
};

let writeQueue = Promise.resolve();

function ensureDataFile(): BusinessRecord[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '[]', 'utf8');
    return [];
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecords(records: BusinessRecord[]): Promise<void> {
  writeQueue = writeQueue.then(() => {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = DATA_FILE + '.tmp';
    fs.writeFileSync(tmpFile, JSON.stringify(records, null, 2), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  });
  return writeQueue;
}

function sanitizeRecord(input: Partial<BusinessRecord>, backendId?: string): BusinessRecord {
  return {
    __backendId: backendId || input.__backendId || crypto.randomUUID(),
    kind: typeof input.kind === 'string' ? input.kind : DEFAULT_RECORD.kind,
    ref_id: typeof input.ref_id === 'string' ? input.ref_id : DEFAULT_RECORD.ref_id,
    name: typeof input.name === 'string' ? input.name : DEFAULT_RECORD.name,
    category: typeof input.category === 'string' ? input.category : DEFAULT_RECORD.category,
    buy: typeof input.buy === 'number' && Number.isFinite(input.buy) ? input.buy : DEFAULT_RECORD.buy,
    sell: typeof input.sell === 'number' && Number.isFinite(input.sell) ? input.sell : DEFAULT_RECORD.sell,
    stock: typeof input.stock === 'number' && Number.isFinite(input.stock) ? input.stock : DEFAULT_RECORD.stock,
    amount: typeof input.amount === 'number' && Number.isFinite(input.amount) ? input.amount : DEFAULT_RECORD.amount,
    paid: typeof input.paid === 'number' && Number.isFinite(input.paid) ? input.paid : DEFAULT_RECORD.paid,
    date: typeof input.date === 'string' ? input.date : DEFAULT_RECORD.date,
    due: typeof input.due === 'string' ? input.due : DEFAULT_RECORD.due,
    detail: typeof input.detail === 'string' ? input.detail : DEFAULT_RECORD.detail,
    payload: typeof input.payload === 'string' ? input.payload : DEFAULT_RECORD.payload,
    voided: typeof input.voided === 'boolean' ? input.voided : DEFAULT_RECORD.voided,
  };
}

app.get('/api/records', (_req, res) => {
  const records = ensureDataFile();
  res.json({ records });
});

app.post('/api/records', async (req, res) => {
  try {
    const records = ensureDataFile();
    if (records.length >= 999) {
      res.status(400).json({ error: 'Batas maksimal 999 catatan tercapai.' });
      return;
    }
    const created = sanitizeRecord(req.body, crypto.randomUUID());
    records.push(created);
    await saveRecords(records);
    res.status(201).json({ record: created, records });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan data.' });
  }
});

app.put('/api/records/:id', async (req, res) => {
  try {
    const records = ensureDataFile();
    const idx = records.findIndex((r) => r.__backendId === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Catatan tidak ditemukan.' });
      return;
    }
    const updated = sanitizeRecord({ ...records[idx], ...req.body }, req.params.id);
    records[idx] = updated;
    await saveRecords(records);
    res.json({ record: updated, records });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui data.' });
  }
});

app.delete('/api/records/:id', async (req, res) => {
  try {
    const records = ensureDataFile();
    const next = records.filter((r) => r.__backendId !== req.params.id);
    if (next.length === records.length) {
      res.status(404).json({ error: 'Catatan tidak ditemukan.' });
      return;
    }
    await saveRecords(next);
    res.json({ ok: true, records: next });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menghapus data.' });
  }
});

app.post('/api/records/restore', async (req, res) => {
  try {
    const incoming = Array.isArray(req.body?.records) ? req.body.records : null;
    if (!incoming) {
      res.status(400).json({ error: 'Format pemulihan tidak valid.' });
      return;
    }
    const records = ensureDataFile();
    const existingKeys = new Set(records.map((r) => `${r.ref_id}|${r.kind}`));
    const toAdd: BusinessRecord[] = [];
    for (const item of incoming) {
      if (item && typeof item.ref_id === 'string' && typeof item.kind === 'string') {
        const key = `${item.ref_id}|${item.kind}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          toAdd.push(sanitizeRecord(item, crypto.randomUUID()));
        }
      }
    }
    if (records.length + toAdd.length > 999) {
      res.status(400).json({ error: 'Pemulihan melebihi batas maksimal 999 catatan.' });
      return;
    }
    const next = [...records, ...toAdd];
    await saveRecords(next);
    res.json({ added: toAdd.length, records: next });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memulihkan data.' });
  }
});

app.delete('/api/records', async (_req, res) => {
  try {
    await saveRecords([]);
    res.json({ ok: true, records: [] });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mereset data.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ruang Usaha server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
