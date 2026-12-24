import nodemailer from "nodemailer";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";

let transporter = null;

function getTransporter() {
  const env = getEnv();
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS
      }
    });
  }
  return transporter;
}

export async function sendOtpEmail({ to, code, purpose = "verify" }) {
  const env = getEnv();
  const subject =
    purpose === "login"
      ? `Your ArchBoard AI Sign-In Code: ${code}`
      : `Verify your ArchBoard AI email: ${code}`;

  const text = [
    `Your ArchBoard AI 6-digit verification code is: ${code}`,
    "",
    "This code expires in 10 minutes. If you did not request it, you can safely ignore this email."
  ].join("\n");

  const html = `
    <div style="font-family: Georgia, serif; background:#041319; color:#f5f2ec; padding:32px; max-width:480px; margin:auto; border:1px solid #1e3b46;">
      <div style="font-family: monospace; font-size:11px; letter-spacing:3px; color:#4dd2c6;">ARCHBOARD AI // EMAIL AUTH</div>
      <h2 style="margin:12px 0 8px; font-weight:500;">${purpose === "login" ? "One-Time Sign-In Code" : "Verify Your Email Address"}</h2>
      <p style="font-family: sans-serif; font-size:14px; color:#b8d1d8; line-height:1.6;">
        Enter the 6-digit code below in ArchBoard AI. This code is stored in Redis and expires automatically in 10 minutes.
      </p>
      <div style="margin:24px 0; padding:16px; background:#09212b; border-left:3px solid #e04f3a; font-family: monospace; font-size:28px; letter-spacing:8px; text-align:center; color:#f5f2ec;">
        ${code}
      </div>
      <p style="font-family: monospace; font-size:11px; color:#65838b;">
        100% Free-Tier Collaborative Architecture Studio
      </p>
    </div>
  `;

  // Priority 1: HTTPS Email Relay (works on Railway Free/Hobby where outbound SMTP ports are blocked)
  if (env.EMAIL_RELAY_URL && env.EMAIL_RELAY_SECRET) {
    try {
      const resp = await fetch(env.EMAIL_RELAY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.EMAIL_RELAY_SECRET}`
        },
        body: JSON.stringify({ to, subject, text, html }),
        signal: AbortSignal.timeout(12000)
      });
      if (resp.ok) {
        return { delivered: true, mode: "https-relay" };
      }
      const errText = await resp.text().catch(() => "");
      logger.warn(
        { status: resp.status, errText: errText.slice(0, 200), to },
        "HTTPS email relay returned non-2xx"
      );
      return { delivered: false, mode: "relay-error" };
    } catch (err) {
      logger.warn({ err: err.message, to }, "HTTPS email relay request failed");
      return { delivered: false, mode: "relay-error" };
    }
  }

  // Priority 2: Direct SMTP (local dev or hosts with outbound SMTP enabled)
  const smtp = getTransporter();
  if (!smtp) {
    logger.info({ to, purpose, devOtpCode: code }, "SMTP not configured — Email OTP logged for dev");
    return {
      delivered: false,
      mode: "dev-console",
      devCode: env.NODE_ENV !== "production" ? code : undefined
    };
  }

  try {
    await smtp.sendMail({
      from: env.SMTP_FROM,
      to,
      subject,
      text,
      html
    });
    return { delivered: true, mode: "smtp" };
  } catch (err) {
    logger.warn({ err: err.message, to }, "Direct SMTP send failed");
    return { delivered: false, mode: "smtp-error" };
  }
}
