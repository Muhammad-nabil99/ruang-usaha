import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '5mb' }));

function normalizeSupabaseUrl(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/\/+(rest|auth|realtime|storage|functions)\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

const SUPABASE_URL = normalizeSupabaseUrl(
  process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
);
const SUPABASE_SERVER_KEY = (
  process.env.SUPABASE_SECRET_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();

const supabaseAdmin =
  SUPABASE_URL && SUPABASE_SERVER_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVER_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

if (!supabaseAdmin) {
  console.warn('[supabase] VITE_SUPABASE_URL / SUPABASE_SECRET_KEY belum diatur di .env');
}

async function verifySupabaseAccessToken(
  accessToken: string
): Promise<{ uid: string; emailVerified: boolean } | null> {
  if (!supabaseAdmin || !accessToken) return null;
  try {
    const { data, error } = await supabaseAdmin.auth.getUser(accessToken);
    if (error || !data.user) return null;
    return {
      uid: data.user.id,
      emailVerified: Boolean(data.user.email_confirmed_at),
    };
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
    const verifiedUser = await verifySupabaseAccessToken(token);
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

  const listenWithFallback = (port: number, maxAttempts = 20) => {
    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`Kura Flow-In server running at http://localhost:${port} (0.0.0.0:${port})`);
    });

    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE' && port - PORT < maxAttempts) {
        const nextPort = port + 1;
        console.warn(`Port ${port} is already in use. Trying port ${nextPort}...`);
        listenWithFallback(nextPort, maxAttempts);
        return;
      }
      console.error('Failed to start Kura Flow-In server:', err);
      process.exit(1);
    });
  };

  listenWithFallback(PORT);
}

startServer();
