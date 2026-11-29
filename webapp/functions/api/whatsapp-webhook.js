/**
 * ============================================================================
 * CLOUDFLARE PAGES FUNCTION — /api/whatsapp-webhook
 * Endpoint Webhook WhatsApp Siap Colok untuk JC Helper (Fase 4–5):
 *   - GET  : Verifikasi Webhook resmi Meta WhatsApp Business Cloud API
 *   - POST : Menerima pesan masuk dari Meta Cloud API (teks & tombol interaktif)
 *            MAUPUN gateway lokal (Fonnte / Wablas), memproses via _jc-helper-core,
 *            dan mengirim balasan otomatis ke pengirim.
 *
 * Environment Variables di Cloudflare Pages (diisi saat nomor WA kantor siap):
 *   - GEMINI_API_KEY
 *   - WHATSAPP_VERIFY_TOKEN    (token bebas buatan Anda untuk verifikasi Meta)
 *   - WHATSAPP_ACCESS_TOKEN    (token permanen Meta Cloud API)
 *   - WHATSAPP_PHONE_NUMBER_ID (Phone Number ID dari Meta Developer Console)
 *   - WHATSAPP_WEBHOOK_SECRET  (opsional, untuk gateway lokal Fonnte/Wablas)
 * ============================================================================
 */
import { normalizePhone, processJcHelperMessage } from './_jc-helper-core.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  if (mode === 'subscribe') {
    if (env.WHATSAPP_VERIFY_TOKEN && token === env.WHATSAPP_VERIFY_TOKEN) {
      return new Response(challenge || 'OK', { status: 200 });
    }
    return new Response('Forbidden', { status: 403 });
  }
  return new Response('JC Helper WhatsApp Webhook Ready', { status: 200 });
}

async function sendMetaWhatsAppReply(env, toPhone, text) {
  const accessToken = String(env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = String(env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  if (!accessToken || !phoneNumberId || !toPhone) return false;

  const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalizePhone(toPhone),
      type: 'text',
      text: { body: String(text || '').slice(0, 4000) }
    })
  });
  if (!res.ok) {
    console.error('Meta WA send error:', res.status, await res.text());
    return false;
  }
  return true;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, message: 'Invalid JSON' }), { status: 400 });
  }

  // 1. Format resmi Meta WhatsApp Business Cloud API
  const metaMsg = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (metaMsg) {
    const fromPhone = metaMsg.from || '';
    const msgText =
      metaMsg.text?.body ||
      metaMsg.interactive?.button_reply?.id ||
      metaMsg.interactive?.button_reply?.title ||
      metaMsg.interactive?.list_reply?.id ||
      metaMsg.button?.payload ||
      metaMsg.button?.text ||
      '';

    if (fromPhone && msgText) {
      const result = await processJcHelperMessage(env, {
        phone: fromPhone,
        text: msgText,
        channel: 'meta-whatsapp'
      });
      if (result.reply) {
        await sendMetaWhatsAppReply(env, fromPhone, result.reply);
      }
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // 2. Format Gateway Lokal (Fonnte / Wablas / generic webhook)
  if (env.WHATSAPP_WEBHOOK_SECRET) {
    const incomingSecret = request.headers.get('x-webhook-secret') || body.secret || '';
    if (incomingSecret !== env.WHATSAPP_WEBHOOK_SECRET) {
      return new Response(JSON.stringify({ ok: false, message: 'Unauthorized webhook' }), { status: 403 });
    }
  }

  const localPhone = body.sender || body.phone || body.from || '';
  const localText = body.message || body.text || body.body || '';
  if (!localPhone || !localText) {
    return new Response(JSON.stringify({ ok: true, ignored: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const result = await processJcHelperMessage(env, {
    phone: localPhone,
    text: localText,
    channel: 'local-wa-gateway'
  });

  return new Response(JSON.stringify({ ok: true, reply: result.reply, intent: result.intent }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}
