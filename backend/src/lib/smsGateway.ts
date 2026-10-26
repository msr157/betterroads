import { log } from './logger.js';

export interface SmsProviderResult {
  provider: string;
  success: boolean;
  messageId?: string;
  error?: string;
  status?: number;
}

export interface SmsProvider {
  name: string;
  isConfigured(): boolean;
  sendOtp(phone: string, otp: string, timeoutMs?: number): Promise<SmsProviderResult>;
}

export interface DispatchOtpResult {
  dispatched: boolean;
  providerUsed?: string;
  results: SmsProviderResult[];
  error?: string;
}

/**
 * 1. Fast2SMS (India)
 * Free testing wallet credits on signup.
 * Docs: https://docs.fast2sms.com/
 */
export class Fast2SmsProvider implements SmsProvider {
  name = 'Fast2SMS';

  isConfigured(): boolean {
    return Boolean(process.env.FAST2SMS_API_KEY);
  }

  async sendOtp(phone: string, otp: string, timeoutMs = 5000): Promise<SmsProviderResult> {
    const apiKey = process.env.FAST2SMS_API_KEY;
    if (!apiKey) {
      return { provider: this.name, success: false, error: 'FAST2SMS_API_KEY is not set' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const numbers = phone.replace('+91', '').replace(/\D/g, '');
      const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'otp',
          variables_values: otp,
          numbers,
        }),
        signal: controller.signal,
      });

      const text = await response.text();
      let parsed: any;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { raw: text };
      }

      if (!response.ok || parsed.return === false) {
        const errorMsg = Array.isArray(parsed.message) ? parsed.message.join(', ') : (parsed.message || text);
        return {
          provider: this.name,
          success: false,
          status: response.status,
          error: `HTTP ${response.status}: ${errorMsg}`,
        };
      }

      return {
        provider: this.name,
        success: true,
        status: response.status,
        messageId: parsed.request_id || 'ok',
      };
    } catch (err: any) {
      return {
        provider: this.name,
        success: false,
        error: err.name === 'AbortError' ? `Request timed out after ${timeoutMs}ms` : (err.message || String(err)),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * 2. 2Factor.in (India)
 * Built exclusively for Indian transactional & OTP delivery with auto telecom routing.
 * Free testing credits on signup.
 * Docs: https://2factor.in/v3/api-documentation/
 */
export class TwoFactorProvider implements SmsProvider {
  name = '2Factor';

  isConfigured(): boolean {
    return Boolean(process.env.TWOFACTOR_API_KEY);
  }

  async sendOtp(phone: string, otp: string, timeoutMs = 5000): Promise<SmsProviderResult> {
    const apiKey = process.env.TWOFACTOR_API_KEY;
    if (!apiKey) {
      return { provider: this.name, success: false, error: 'TWOFACTOR_API_KEY is not set' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const numbers = phone.replace('+91', '').replace(/\D/g, '');
      const template = process.env.TWOFACTOR_TEMPLATE_NAME || 'OTP1';
      const url = `https://2factor.in/API/V1/${encodeURIComponent(apiKey)}/SMS/${encodeURIComponent(numbers)}/${encodeURIComponent(otp)}/${encodeURIComponent(template)}`;

      const response = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
      });

      const text = await response.text();
      let parsed: any;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { raw: text };
      }

      if (!response.ok || parsed.Status !== 'Success') {
        return {
          provider: this.name,
          success: false,
          status: response.status,
          error: `HTTP ${response.status}: ${parsed.Details || text}`,
        };
      }

      return {
        provider: this.name,
        success: true,
        status: response.status,
        messageId: parsed.Details || 'ok',
      };
    } catch (err: any) {
      return {
        provider: this.name,
        success: false,
        error: err.name === 'AbortError' ? `Request timed out after ${timeoutMs}ms` : (err.message || String(err)),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * 3. Twilio (Global + India)
 * Industry gold standard. Free $15 trial credits on signup.
 * Docs: https://www.twilio.com/docs/sms/api/message-resource
 */
export class TwilioProvider implements SmsProvider {
  name = 'Twilio';

  isConfigured(): boolean {
    return Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      (process.env.TWILIO_FROM_PHONE || process.env.TWILIO_MESSAGING_SERVICE_SID)
    );
  }

  async sendOtp(phone: string, otp: string, timeoutMs = 5000): Promise<SmsProviderResult> {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_PHONE;
    const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;

    if (!sid || !token || (!from && !messagingServiceSid)) {
      return { provider: this.name, success: false, error: 'Twilio credentials not fully set' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const formattedPhone = phone.startsWith('+') ? phone : `+${phone}`;
      const params = new URLSearchParams();
      params.append('To', formattedPhone);
      params.append('Body', `Your BetterRoads verification code is: ${otp}. Valid for 5 minutes.`);
      if (messagingServiceSid) {
        params.append('MessagingServiceSid', messagingServiceSid);
      } else if (from) {
        params.append('From', from);
      }

      const basicAuth = Buffer.from(`${sid}:${token}`).toString('base64');
      const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
        signal: controller.signal,
      });

      const text = await response.text();
      let parsed: any;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { raw: text };
      }

      if (!response.ok || parsed.error_code) {
        return {
          provider: this.name,
          success: false,
          status: response.status,
          error: `HTTP ${response.status}: ${parsed.message || parsed.error_message || text}`,
        };
      }

      return {
        provider: this.name,
        success: true,
        status: response.status,
        messageId: parsed.sid,
      };
    } catch (err: any) {
      return {
        provider: this.name,
        success: false,
        error: err.name === 'AbortError' ? `Request timed out after ${timeoutMs}ms` : (err.message || String(err)),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * 4. MSG91 (India + Global)
 * Enterprise transactional SMS with free trial credits on registration.
 * Docs: https://docs.msg91.com/p/tf9GText/5/otp
 */
export class Msg91Provider implements SmsProvider {
  name = 'MSG91';

  isConfigured(): boolean {
    return Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID);
  }

  async sendOtp(phone: string, otp: string, timeoutMs = 5000): Promise<SmsProviderResult> {
    const authKey = process.env.MSG91_AUTH_KEY;
    const templateId = process.env.MSG91_TEMPLATE_ID;

    if (!authKey || !templateId) {
      return { provider: this.name, success: false, error: 'MSG91 credentials not set' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const numbers = phone.replace(/\D/g, '');
      const url = `https://control.msg91.com/api/v5/otp?template_id=${encodeURIComponent(templateId)}&mobile=${encodeURIComponent(numbers)}&otp=${encodeURIComponent(otp)}&authkey=${encodeURIComponent(authKey)}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      });

      const text = await response.text();
      let parsed: any;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { raw: text };
      }

      if (!response.ok || (parsed.type && parsed.type !== 'success')) {
        return {
          provider: this.name,
          success: false,
          status: response.status,
          error: `HTTP ${response.status}: ${parsed.message || text}`,
        };
      }

      return {
        provider: this.name,
        success: true,
        status: response.status,
        messageId: parsed.request_id || parsed.message || 'ok',
      };
    } catch (err: any) {
      return {
        provider: this.name,
        success: false,
        error: err.name === 'AbortError' ? `Request timed out after ${timeoutMs}ms` : (err.message || String(err)),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * 5. Textlocal (India / UK)
 * Free 10 SMS credits on signup.
 * Docs: https://api.textlocal.in/docs/
 */
export class TextlocalProvider implements SmsProvider {
  name = 'Textlocal';

  isConfigured(): boolean {
    return Boolean(process.env.TEXTLOCAL_API_KEY);
  }

  async sendOtp(phone: string, otp: string, timeoutMs = 5000): Promise<SmsProviderResult> {
    const apiKey = process.env.TEXTLOCAL_API_KEY;
    if (!apiKey) {
      return { provider: this.name, success: false, error: 'TEXTLOCAL_API_KEY is not set' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const numbers = phone.replace(/\D/g, '');
      const sender = process.env.TEXTLOCAL_SENDER || 'TXTLCL';
      const message = `Your BetterRoads verification code is ${otp}`;

      const params = new URLSearchParams();
      params.append('apiKey', apiKey);
      params.append('numbers', numbers);
      params.append('message', message);
      params.append('sender', sender);

      const response = await fetch('https://api.textlocal.in/send/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
        signal: controller.signal,
      });

      const text = await response.text();
      let parsed: any;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { raw: text };
      }

      if (!response.ok || parsed.status === 'failure') {
        const errorMsg = parsed.errors ? parsed.errors.map((e: any) => e.message).join(', ') : text;
        return {
          provider: this.name,
          success: false,
          status: response.status,
          error: `HTTP ${response.status}: ${errorMsg}`,
        };
      }

      return {
        provider: this.name,
        success: true,
        status: response.status,
        messageId: String(parsed.batch_id || 'ok'),
      };
    } catch (err: any) {
      return {
        provider: this.name,
        success: false,
        error: err.name === 'AbortError' ? `Request timed out after ${timeoutMs}ms` : (err.message || String(err)),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * 6. Telegram Bot Backup (Zero Telecom Cost)
 * Free forever backup notification channel for internal team / staging testers.
 */
export class TelegramBackupProvider implements SmsProvider {
  name = 'TelegramBackup';

  isConfigured(): boolean {
    return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
  }

  async sendOtp(phone: string, otp: string, timeoutMs = 4000): Promise<SmsProviderResult> {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return { provider: this.name, success: false, error: 'Telegram bot credentials not set' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: `🔑 *BetterRoads Verification Code*\n\n📱 *Phone:* \`${phone}\`\n🔢 *OTP:* \`${otp}\`\n⏱ *Validity:* 5 minutes`,
          parse_mode: 'Markdown',
        }),
        signal: controller.signal,
      });

      const text = await response.text();
      let parsed: any;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { raw: text };
      }

      if (!response.ok || !parsed.ok) {
        return {
          provider: this.name,
          success: false,
          status: response.status,
          error: `HTTP ${response.status}: ${parsed.description || text}`,
        };
      }

      return {
        provider: this.name,
        success: true,
        status: response.status,
        messageId: String(parsed.result?.message_id || 'ok'),
      };
    } catch (err: any) {
      return {
        provider: this.name,
        success: false,
        error: err.name === 'AbortError' ? `Request timed out after ${timeoutMs}ms` : (err.message || String(err)),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

// ─── Default Provider Registry & Failover Engine ─────────────────────────────

export function getDefaultProviders(): SmsProvider[] {
  return [
    new TwoFactorProvider(),
    new Fast2SmsProvider(),
    new TwilioProvider(),
    new Msg91Provider(),
    new TextlocalProvider(),
    new TelegramBackupProvider(),
  ];
}

export function getConfiguredProviders(providers: SmsProvider[] = getDefaultProviders()): string[] {
  return providers.filter((p) => p.isConfigured()).map((p) => p.name);
}

/**
 * Dispatches an OTP to a phone number trying each configured provider in priority order.
 * If one provider fails (network failure, rate limit, exhausted credits, HTTP 4xx/5xx),
 * it automatically logs the failure and attempts the next vendor.
 */
export async function dispatchOtpWithFailover(
  phone: string,
  otp: string,
  options?: {
    providers?: SmsProvider[];
    timeoutMs?: number;
  }
): Promise<DispatchOtpResult> {
  const allProviders = options?.providers ?? getDefaultProviders();
  const activeProviders = allProviders.filter((p) => p.isConfigured());
  const timeoutMs = options?.timeoutMs ?? 5000;

  if (activeProviders.length === 0) {
    log.warn(
      'SMS_GATEWAY',
      `No SMS providers configured in environment! Could not dispatch OTP to ${phone}. Set FAST2SMS_API_KEY, TWOFACTOR_API_KEY, TWILIO_ACCOUNT_SID, MSG91_AUTH_KEY, or TEXTLOCAL_API_KEY. Available OTP for dev: ${otp}`
    );
    return {
      dispatched: false,
      results: [],
      error: 'No SMS providers configured in environment.',
    };
  }

  log.info(
    'SMS_GATEWAY',
    `Initiating OTP delivery for ${phone} (Candidates: [${activeProviders.map((p) => p.name).join(', ')}])`
  );

  const results: SmsProviderResult[] = [];

  for (const provider of activeProviders) {
    try {
      const result = await provider.sendOtp(phone, otp, timeoutMs);
      results.push(result);

      if (result.success) {
        log.info(
          'SMS_GATEWAY',
          `✅ OTP successfully dispatched to ${phone} via ${provider.name} (messageId: ${result.messageId || 'ok'})`
        );
        return {
          dispatched: true,
          providerUsed: provider.name,
          results,
        };
      }

      log.warn(
        'SMS_GATEWAY',
        `⚠️ Provider ${provider.name} failed for ${phone}: ${result.error}. Attempting next available vendor...`
      );
    } catch (err: any) {
      const errorMsg = err.message || String(err);
      results.push({ provider: provider.name, success: false, error: errorMsg });
      log.warn(
        'SMS_GATEWAY',
        `⚠️ Provider ${provider.name} threw unexpected error for ${phone}: ${errorMsg}. Attempting next available vendor...`
      );
    }
  }

  const failureSummary = results.map((r) => `${r.provider}: ${r.error}`).join(' | ');
  log.error('SMS_GATEWAY', `❌ All configured SMS providers failed for ${phone}. Errors: ${failureSummary}`);

  return {
    dispatched: false,
    results,
    error: `All SMS providers failed: ${failureSummary}`,
  };
}
