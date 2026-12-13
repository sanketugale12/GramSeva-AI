export interface SmsDispatchResult {
  deliveredViaSms: boolean;
  provider: 'twilio' | 'fast2sms' | 'in-app';
  note?: string;
}

/**
 * Dispatches a 6-digit OTP via a configured real-time SMS gateway (Twilio or Fast2SMS).
 * When no SMS provider credentials exist in environment variables, returns `in-app`
 * so the caller can decide whether to expose a development/demo preview code.
 */
export async function sendSmsOtp(
  phoneLast10: string,
  otp: string,
  purpose: 'login' | 'register'
): Promise<SmsDispatchResult> {
  const actionLabel = purpose === 'register' ? 'registration' : 'portal login';
  const message = `GramSeva AI (Khairee Pannase): Your OTP for ${actionLabel} is ${otp}. Valid for 5 minutes. Do not share with anyone.`;

  // 1. Twilio SMS Gateway (when configured via environment variables)
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  if (twilioSid && twilioToken && twilioFrom) {
    const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
    const body = new URLSearchParams({
      To: `+91${phoneLast10}`,
      From: twilioFrom,
      Body: message,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Twilio SMS delivery failed (${res.status}): ${errText || res.statusText}`);
    }
    return { deliveredViaSms: true, provider: 'twilio' };
  }

  // 2. Fast2SMS Gateway (India routes, when FAST2SMS_API_KEY is configured)
  const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim();
  if (fast2smsKey) {
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: fast2smsKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'q',
        message,
        language: 'english',
        numbers: phoneLast10,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Fast2SMS delivery failed (${res.status}): ${errText || res.statusText}`);
    }
    return { deliveredViaSms: true, provider: 'fast2sms' };
  }

  // 3. No SMS gateway credentials configured — transparent local/in-app verification mode
  return {
    deliveredViaSms: false,
    provider: 'in-app',
    note: 'No external SMS gateway configured; displaying live OTP for local verification.',
  };
}
