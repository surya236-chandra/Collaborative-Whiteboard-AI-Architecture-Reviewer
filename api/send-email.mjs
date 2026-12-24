import crypto from "crypto";
import nodemailer from "nodemailer";

function verifyBearerSecret(authHeader, expectedSecret) {
  if (!authHeader || !expectedSecret) return false;
  const prefix = "Bearer ";
  if (!authHeader.startsWith(prefix)) return false;
  const provided = authHeader.slice(prefix.length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expectedSecret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request) {
  const expectedSecret = process.env.EMAIL_RELAY_SECRET || "";
  const authHeader = request.headers.get("authorization") || "";

  if (!verifyBearerSecret(authHeader, expectedSecret)) {
    return Response.json({ error: "Unauthorized relay request" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const to = String(body?.to || "").trim();
  const subject = String(body?.subject || "").trim().slice(0, 200);
  const text = String(body?.text || "").slice(0, 10000);
  const html = String(body?.html || "").slice(0, 20000);

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !subject) {
    return Response.json({ error: "Valid recipient email and subject are required" }, { status: 400 });
  }

  const smtpUser = process.env.SMTP_USER || "";
  const smtpPass = process.env.SMTP_PASS || "";
  if (!smtpUser || !smtpPass) {
    console.error("[email-relay] Missing SMTP_USER or SMTP_PASS in Vercel environment");
    return Response.json({ error: "SMTP not configured on relay" }, { status: 500 });
  }

  const port = Number(process.env.SMTP_PORT || 465);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === "true"
      : port === 465;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: {
      user: smtpUser,
      pass: smtpPass
    }
  });

  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || `ArchBoard AI <${smtpUser}>`,
      to,
      subject,
      text,
      html
    });

    return Response.json(
      { delivered: true, messageId: info.messageId || "sent" },
      { status: 200 }
    );
  } catch (err) {
    console.error("[email-relay] SMTP send failed:", err?.message || err);
    return Response.json(
      { delivered: false, error: err?.message || "SMTP delivery failed" },
      { status: 502 }
    );
  }
}
