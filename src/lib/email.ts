export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(payload: EmailPayload): Promise<{
  sent: boolean;
  provider: "resend" | "not_configured";
  error?: string;
}> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, provider: "not_configured" };
  }
  try {
    const from = process.env.EMAIL_FROM || "HackTrack <onboarding@resend.dev>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      return { sent: false, provider: "resend", error: `Resend HTTP ${res.status}: ${body.slice(0, 200)}` };
    }
    return { sent: true, provider: "resend" };
  } catch (e) {
    return {
      sent: false,
      provider: "resend",
      error: e instanceof Error ? e.message : "Email send failed",
    };
  }
}
