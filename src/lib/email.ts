import nodemailer, { type Transporter } from "nodemailer";
import QRCode from "qrcode";
import { formatManilaDate, formatManilaTime } from "./time";

export interface TicketEmailPayload {
  to: string;
  fullName: string;
  ticketCode: string;
  eventTitle: string;
  venue: string;
  startsAt: Date | string;
  endsAt: Date | string;
  kind: "registration" | "waitlist_promotion";
}

let cachedEtherealTransport: Transporter | null = null;

async function getTransporter(): Promise<{
  transporter: Transporter;
  isEthereal: boolean;
}> {
  const host = process.env.SMTP_HOST?.trim();
  if (host) {
    const port = Number(process.env.SMTP_PORT || "587");
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS,
            }
          : undefined,
    });
    return { transporter, isEthereal: false };
  }

  // Fallback to Ethereal sandbox test account when SMTP_HOST is not configured
  if (!cachedEtherealTransport) {
    const testAccount = await nodemailer.createTestAccount();
    cachedEtherealTransport = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    console.log(
      `[Email Sandbox] Created Ethereal inbox: ${testAccount.user}`
    );
  }

  return { transporter: cachedEtherealTransport, isEthereal: true };
}

export async function sendTicketEmail(
  payload: TicketEmailPayload
): Promise<{ sent: boolean; previewUrl?: string; error?: string }> {
  // Allow disabling outbound network email calls during automated tests if desired
  if (process.env.DISABLE_EMAIL_SEND === "true") {
    return { sent: true, previewUrl: "disabled-in-test" };
  }

  try {
    const { transporter, isEthereal } = await getTransporter();
    const baseUrl = (
      process.env.APP_BASE_URL || "http://localhost:3000"
    ).replace(/\/$/, "");
    const ticketUrl = `${baseUrl}/ticket`;

    const qrPngBuffer = await QRCode.toBuffer(payload.ticketCode, {
      type: "png",
      width: 260,
      margin: 2,
    });

    const subject =
      payload.kind === "waitlist_promotion"
        ? `Spot Confirmed! Your ticket for ${payload.eventTitle}`
        : `Your QR Ticket for ${payload.eventTitle}`;

    const intro =
      payload.kind === "waitlist_promotion"
        ? `Good news, ${payload.fullName}! A spot opened up and you have been promoted from the waitlist. Your registration is now <strong>Confirmed</strong>.`
        : `Hi ${payload.fullName}, your registration is confirmed! Present the QR code below at the door to check in.`;

    const dateStr = formatManilaDate(payload.startsAt);
    const timeStr = `${formatManilaTime(payload.startsAt)} – ${formatManilaTime(payload.endsAt)} (Cebu time, UTC+8)`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a;">
        <div style="background: #2563eb; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0;">
          <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.9;">Cebu Events Ticket</div>
          <h1 style="margin: 6px 0 0; font-size: 20px;">${payload.eventTitle}</h1>
        </div>
        <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 24px; border-radius: 0 0 12px 12px; background: #ffffff;">
          <p style="margin-top: 0; font-size: 14px; line-height: 1.6;">${intro}</p>
          <div style="text-align: center; background: #f8fafc; padding: 20px; border-radius: 10px; margin: 20px 0;">
            <img src="cid:ticketqr@cebuevents" alt="QR Code ${payload.ticketCode}" width="220" height="220" style="display: block; margin: 0 auto;" />
            <div style="margin-top: 12px; display: inline-block; background: #0f172a; color: #ffffff; padding: 6px 14px; border-radius: 6px; font-family: monospace; font-size: 16px; font-weight: bold; letter-spacing: 1px;">
              ${payload.ticketCode}
            </div>
          </div>
          <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
            <tr><td style="padding: 6px 0; color: #64748b;">Attendee</td><td style="padding: 6px 0; font-weight: 600;">${payload.fullName}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Date</td><td style="padding: 6px 0; font-weight: 600;">${dateStr}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Time</td><td style="padding: 6px 0; font-weight: 600;">${timeStr}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Venue</td><td style="padding: 6px 0; font-weight: 600;">${payload.venue}</td></tr>
          </table>
          <p style="margin-top: 20px; font-size: 13px;">
            Need to view or cancel your ticket later? Visit <a href="${ticketUrl}" style="color: #2563eb; font-weight: 600;">${ticketUrl}</a> and enter your ticket code with your email or mobile number.
          </p>
        </div>
      </div>
    `;

    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || "Cebu Events <noreply@cebuevents.local>",
      to: payload.to,
      subject,
      text: `${subject}\n\nAttendee: ${payload.fullName}\nTicket Code: ${payload.ticketCode}\nDate: ${dateStr}\nTime: ${timeStr}\nVenue: ${payload.venue}\nView ticket: ${ticketUrl}`,
      html,
      attachments: [
        {
          filename: `${payload.ticketCode}.png`,
          content: qrPngBuffer,
          cid: "ticketqr@cebuevents",
        },
      ],
    });

    const previewUrl = isEthereal
      ? nodemailer.getTestMessageUrl(info) || undefined
      : undefined;

    if (previewUrl) {
      console.log(
        `[Email Sandbox] Sent ${payload.kind} email to ${payload.to} — Preview: ${previewUrl}`
      );
    }

    return { sent: true, previewUrl };
  } catch (err) {
    console.error("[Email] Failed to send email:", err);
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Email delivery failed",
    };
  }
}
