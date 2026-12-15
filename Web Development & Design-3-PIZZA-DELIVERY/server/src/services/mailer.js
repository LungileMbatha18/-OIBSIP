import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  if (env.smtp.host) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  } else {
    // No SMTP configured: emails are printed to the console so the flows can be exercised locally.
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
}

export async function sendMail({ to, subject, html, text }) {
  const info = await getTransporter().sendMail({ from: env.mailFrom, to, subject, html, text });
  if (!env.smtp.host) {
    console.log('\n[mail:console] ---------------------------------');
    console.log(`To: ${Array.isArray(to) ? to.join(', ') : to}\nSubject: ${subject}\n${text || ''}`);
    console.log('------------------------------------------------\n');
  }
  return info;
}

const layout = (title, body) => `
  <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
    <h2 style="color:#d62828;margin-top:0">🍕 ${title}</h2>${body}
    <p style="color:#999;font-size:12px;margin-top:24px">If you didn't expect this email you can ignore it.</p>
  </div>`;

const button = (href, label) =>
  `<p><a href="${href}" style="background:#d62828;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">${label}</a></p>
   <p style="font-size:12px;color:#666">Or paste this link into your browser:<br>${href}</p>`;

export const sendVerificationEmail = (user, rawToken) => {
  const link = `${env.clientUrl}/verify-email?token=${rawToken}`;
  return sendMail({
    to: user.email,
    subject: 'Verify your email address',
    text: `Hi ${user.name}, verify your email (valid 24h): ${link}`,
    html: layout('Verify your email', `<p>Hi ${escapeHtml(user.name)}, confirm your email to start ordering. The link is valid for 24 hours.</p>${button(link, 'Verify email')}`),
  });
};

export const sendPasswordResetEmail = (user, rawToken) => {
  const link = `${env.clientUrl}/reset-password?token=${rawToken}`;
  return sendMail({
    to: user.email,
    subject: 'Reset your password',
    text: `Reset your password (valid 1h): ${link}`,
    html: layout('Reset your password', `<p>We received a request to reset your password. The link is valid for 1 hour.</p>${button(link, 'Choose a new password')}`),
  });
};

export const sendLowStockEmail = (recipients, items) => {
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:6px 10px;border-bottom:1px solid #eee">${escapeHtml(i.name)}</td>
         <td style="padding:6px 10px;border-bottom:1px solid #eee">${i.category}</td>
         <td style="padding:6px 10px;border-bottom:1px solid #eee;color:#d62828"><b>${i.quantity}</b></td>
         <td style="padding:6px 10px;border-bottom:1px solid #eee">${i.threshold}</td></tr>`
    )
    .join('');
  const text = items.map((i) => `- ${i.name} (${i.category}): ${i.quantity} left, threshold ${i.threshold}`).join('\n');
  return sendMail({
    to: recipients,
    subject: `⚠️ Low stock alert: ${items.length} item${items.length > 1 ? 's' : ''} below threshold`,
    text: `The following inventory items are below their threshold:\n${text}`,
    html: layout(
      'Low stock alert',
      `<p>These inventory items have fallen below their configured threshold:</p>
       <table style="border-collapse:collapse;width:100%;font-size:14px"><tr style="text-align:left;background:#fafafa"><th style="padding:6px 10px">Item</th><th style="padding:6px 10px">Type</th><th style="padding:6px 10px">In stock</th><th style="padding:6px 10px">Threshold</th></tr>${rows}</table>
       ${button(`${env.clientUrl}/admin/inventory`, 'Open inventory')}`
    ),
  });
};

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
