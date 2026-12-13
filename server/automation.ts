import net from 'node:net';

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower === '127.0.0.1' || lower === '::1' || lower.endsWith('.local')) {
    return true;
  }
  if (net.isIPv4(lower)) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
  }
  return false;
}

export async function dispatchN8nWebhook(eventType: string, payload: Record<string, unknown>): Promise<{
  dispatched: boolean;
  configured: boolean;
  message: string;
}> {
  const webhookUrl = process.env.N8N_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return {
      dispatched: false,
      configured: false,
      message: 'N8N_WEBHOOK_URL not configured; event recorded locally in notifications table.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(webhookUrl);
  } catch {
    return { dispatched: false, configured: true, message: 'Invalid N8N_WEBHOOK_URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { dispatched: false, configured: true, message: 'Unsupported N8N_WEBHOOK_URL protocol.' };
  }

  if (isPrivateOrLoopbackHost(parsed.hostname) && process.env.ALLOW_LOCAL_N8N !== 'true') {
    return {
      dispatched: false,
      configured: true,
      message: 'Blocked private/loopback webhook target unless ALLOW_LOCAL_N8N=true.',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: eventType,
        timestamp: new Date().toISOString(),
        source: 'gramseva-ai',
        data: payload,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return {
      dispatched: res.ok,
      configured: true,
      message: res.ok ? `Webhook delivered (HTTP ${res.status})` : `Webhook returned HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      dispatched: false,
      configured: true,
      message: `Webhook unreachable: ${err instanceof Error ? err.message : 'network error'}`,
    };
  }
}
