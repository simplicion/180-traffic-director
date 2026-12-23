import path from 'path';
import { notifyOpsWebhookAsync } from './offering-catalog.shared';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getNodemailer(): any {
  try {
    return require('nodemailer');
  } catch {
    const resolved = require.resolve('nodemailer', {
      paths: [
        process.cwd(),
        __dirname,
        path.resolve(__dirname, '../../../packages/backend-common'),
        path.resolve(__dirname, '../../../../packages/backend-common'),
        path.resolve(__dirname, '../../../..'),
      ],
    });
    return require(resolved);
  }
}

function createSmtpTransporter() {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  if (!host || !user || !pass) {
    return null;
  }

  const nodemailer = getNodemailer();
  return {
    from: (process.env.EMAIL_FROM || user).trim(),
    transporter: nodemailer.createTransport({
      host,
      port,
      secure,
      family: 4,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: { user, pass },
    }),
  };
}

export interface LeadMagnetRequest {
  email: string;
  name?: string;
  whatsapp?: string;
  source?: string;
  heardFrom?: string;
  anonymousId?: string;
  referralCode?: string;
  pageUrl?: string;
}

export async function sendStarterKitEmail(req: LeadMagnetRequest): Promise<{ emailSent: boolean }> {
  const safeName = escapeHtml(req.name || 'there');
  const safeEmail = req.email.trim().toLowerCase();

  // Notify ops webhook asynchronously (never blocks response)
  notifyOpsWebhookAsync('lead_magnet_requested', {
    email: safeEmail,
    name: req.name || '',
    whatsapp: req.whatsapp || '',
    source: req.source || 'free_tool',
    heardFrom: req.heardFrom || '',
    anonymousId: req.anonymousId || '',
    referralCode: req.referralCode || '',
    pageUrl: req.pageUrl || '',
    timestamp: new Date().toISOString(),
  });

  const smtp = createSmtpTransporter();
  if (!smtp) {
    return { emailSent: false };
  }

  const subject = 'Your 180 Tracking & Meta CAPI Starter Kit';
  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 24px;">
  <p style="font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #0060FD;">180 Traffic Director</p>
  <h1 style="font-size: 22px; margin: 8px 0 16px;">Hi ${safeName}, here is your Starter Kit</h1>
  <p>Save this 1-page launch checklist for your next Meta or Google campaign:</p>
  <ol style="padding-left: 20px;">
    <li><strong>Preserve Click IDs:</strong> Confirm <code>fbclid</code>, <code>gclid</code>, and <code>ttclid</code> survive every hop (avoid 301/302 strips; prefer HTTP 200 reverse proxy).</li>
    <li><strong>Standardize UTMs:</strong> Keep values lowercase with hyphens using our <a href="https://180trafficdirector.pro/utm-builder" style="color:#0060FD;">Free UTM Builder</a>. Preserve dynamic macros verbatim.</li>
    <li><strong>Deduplicate Pixel + CAPI:</strong> Pass one matching <code>event_id</code> from both browser <code>fbq()</code> and server POST. Confirm one event in Meta Test Events.</li>
    <li><strong>Raise Event Match Quality:</strong> Normalize email/phone before SHA-256 hashing and pass <code>_fbp</code>, <code>_fbc</code>, client IP, and user agent.</li>
    <li><strong>Clean Creative Metadata:</strong> Strip stray EXIF/XMP/C2PA blocks via the <a href="https://180trafficdirector.pro/metadata-remover" style="color:#0060FD;">Free Metadata Remover</a> before asset distribution.</li>
  </ol>
  <p style="margin-top: 20px;">
    <a href="https://180trafficdirector.pro/docs/meta-ads" style="display:inline-block;background:#0060FD;color:#ffffff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:8px;">Open Full Meta CAPI Guide</a>
  </p>
  <p style="font-size: 12px; color: #64748b; margin-top: 28px;">
    Want hands-on help or training? Compare plans at <a href="https://180trafficdirector.pro/pricing" style="color:#0060FD;">180trafficdirector.pro/pricing</a> or explore the ₹999 English &amp; Hindi Masterclass at <a href="https://180trafficdirector.pro/courses" style="color:#0060FD;">180trafficdirector.pro/courses</a>.
  </p>
  <p style="font-size: 11px; color: #94a3b8; margin-top: 20px;">
    SIMPLICION PRIVATE LIMITED · New Delhi, India · Reply to unsubscribe from follow-up notes.
  </p>
</body>
</html>`.trim();

  await smtp.transporter.sendMail({
    from: smtp.from,
    to: safeEmail,
    subject,
    html,
  });

  return { emailSent: true };
}

export async function sendOnboardingDigestEmail(input: {
  to: string;
  name?: string;
  stage: 'welcome' | 'tag_reminder' | 'capi_setup' | 'winback';
}): Promise<{ emailSent: boolean }> {
  const smtp = createSmtpTransporter();
  if (!smtp) return { emailSent: false };

  const safeName = escapeHtml(input.name || 'there');
  const templates: Record<typeof input.stage, { subject: string; body: string }> = {
    welcome: {
      subject: 'Your 180 Traffic Director workspace is ready',
      body: `<p>Hi ${safeName},</p><p>Your workspace is live. Start with one action: create your first Smart Link so you can test HTTP 200 routing and click attribution.</p><p><a href="https://180trafficdirector.pro/traffic-director/links">Open Smart Links Dashboard</a></p>`,
    },
    tag_reminder: {
      subject: 'Finish connecting your 1-line async tag',
      body: `<p>Hi ${safeName},</p><p>Your link is not receiving live traffic signals yet. Installing the 1-line tag or custom CNAME takes under five minutes and keeps <code>fbclid</code> intact.</p><p><a href="https://180trafficdirector.pro/docs">Open Setup Guide</a></p>`,
    },
    capi_setup: {
      subject: 'Send your first deduplicated Meta CAPI test event',
      body: `<p>Hi ${safeName},</p><p>Connect your Pixel ID and CAPI token inside Project Pixel Manager, then verify a single test event in Meta Events Manager.</p><p><a href="https://180trafficdirector.pro/docs/meta-ads">Read the CAPI Walkthrough</a></p>`,
    },
    winback: {
      subject: 'Need a hand setting up 180 Traffic Director?',
      body: `<p>Hi ${safeName},</p><p>If you paused because tracking setup or CAPI verification got stuck, reply here or message +91 6205170591 and our team will walk through your first link with you.</p>`,
    },
  };

  const tpl = templates[input.stage];
  await smtp.transporter.sendMail({
    from: smtp.from,
    to: input.to.trim().toLowerCase(),
    subject: tpl.subject,
    html: `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.6;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;">${tpl.body}<p style="font-size:11px;color:#94a3b8;margin-top:24px;">SIMPLICION PRIVATE LIMITED · 180trafficdirector.pro</p></div>`,
  });

  return { emailSent: true };
}
