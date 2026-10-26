import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Fast2SmsProvider,
  TwoFactorProvider,
  TwilioProvider,
  Msg91Provider,
  TextlocalProvider,
  TelegramBackupProvider,
  dispatchOtpWithFailover,
  getConfiguredProviders,
  type SmsProvider,
  type SmsProviderResult,
} from './smsGateway.js';

test('SMS Providers recognize configuration flags from environment', () => {
  const origEnv = { ...process.env };

  try {
    delete process.env.FAST2SMS_API_KEY;
    delete process.env.TWOFACTOR_API_KEY;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.MSG91_AUTH_KEY;
    delete process.env.TEXTLOCAL_API_KEY;
    delete process.env.TELEGRAM_BOT_TOKEN;

    const fast2sms = new Fast2SmsProvider();
    const twoFactor = new TwoFactorProvider();
    const twilio = new TwilioProvider();
    const msg91 = new Msg91Provider();
    const textlocal = new TextlocalProvider();
    const telegram = new TelegramBackupProvider();

    assert.equal(fast2sms.isConfigured(), false);
    assert.equal(twoFactor.isConfigured(), false);
    assert.equal(twilio.isConfigured(), false);
    assert.equal(msg91.isConfigured(), false);
    assert.equal(textlocal.isConfigured(), false);
    assert.equal(telegram.isConfigured(), false);

    process.env.FAST2SMS_API_KEY = 'test_fast2sms';
    process.env.TWOFACTOR_API_KEY = 'test_2factor';
    assert.equal(fast2sms.isConfigured(), true);
    assert.equal(twoFactor.isConfigured(), true);

    const configured = getConfiguredProviders([fast2sms, twoFactor, twilio, msg91, textlocal, telegram]);
    assert.deepEqual(configured, ['Fast2SMS', '2Factor']);
  } finally {
    process.env = origEnv;
  }
});

test('dispatchOtpWithFailover returns false when no providers are configured', async () => {
  const mockProviders: SmsProvider[] = [
    {
      name: 'Unconfigured1',
      isConfigured: () => false,
      sendOtp: async () => ({ provider: 'Unconfigured1', success: false }),
    },
  ];

  const result = await dispatchOtpWithFailover('+919999999999', '123456', { providers: mockProviders });
  assert.equal(result.dispatched, false);
  assert.equal(result.results.length, 0);
  assert.match(result.error ?? '', /No SMS providers configured/);
});

test('dispatchOtpWithFailover succeeds immediately when first provider succeeds', async () => {
  let provider2Called = false;

  const mockProviders: SmsProvider[] = [
    {
      name: 'PrimaryFast',
      isConfigured: () => true,
      sendOtp: async (): Promise<SmsProviderResult> => ({
        provider: 'PrimaryFast',
        success: true,
        messageId: 'msg_101',
      }),
    },
    {
      name: 'BackupSecondary',
      isConfigured: () => true,
      sendOtp: async (): Promise<SmsProviderResult> => {
        provider2Called = true;
        return { provider: 'BackupSecondary', success: true };
      },
    },
  ];

  const result = await dispatchOtpWithFailover('+919999999999', '123456', { providers: mockProviders });
  assert.equal(result.dispatched, true);
  assert.equal(result.providerUsed, 'PrimaryFast');
  assert.equal(result.results.length, 1);
  assert.equal(provider2Called, false, 'Backup should not be called if primary succeeds');
});

test('dispatchOtpWithFailover fails over to second provider when first fails', async () => {
  let callOrder: string[] = [];

  const mockProviders: SmsProvider[] = [
    {
      name: 'FailingVendor',
      isConfigured: () => true,
      sendOtp: async (): Promise<SmsProviderResult> => {
        callOrder.push('FailingVendor');
        return {
          provider: 'FailingVendor',
          success: false,
          error: 'Low balance / HTTP 402',
        };
      },
    },
    {
      name: 'WorkingBackup',
      isConfigured: () => true,
      sendOtp: async (): Promise<SmsProviderResult> => {
        callOrder.push('WorkingBackup');
        return {
          provider: 'WorkingBackup',
          success: true,
          messageId: 'backup_999',
        };
      },
    },
  ];

  const result = await dispatchOtpWithFailover('+919999999999', '123456', { providers: mockProviders });
  assert.equal(result.dispatched, true);
  assert.equal(result.providerUsed, 'WorkingBackup');
  assert.deepEqual(callOrder, ['FailingVendor', 'WorkingBackup']);
  assert.equal(result.results.length, 2);
  assert.equal(result.results[0]?.success, false);
  assert.equal(result.results[1]?.success, true);
});

test('dispatchOtpWithFailover reports all errors when all candidates fail', async () => {
  const mockProviders: SmsProvider[] = [
    {
      name: 'VendorA',
      isConfigured: () => true,
      sendOtp: async (): Promise<SmsProviderResult> => ({
        provider: 'VendorA',
        success: false,
        error: 'Route blocked',
      }),
    },
    {
      name: 'VendorB',
      isConfigured: () => true,
      sendOtp: async (): Promise<SmsProviderResult> => {
        throw new Error('Connection refused');
      },
    },
  ];

  const result = await dispatchOtpWithFailover('+919999999999', '123456', { providers: mockProviders });
  assert.equal(result.dispatched, false);
  assert.equal(result.results.length, 2);
  assert.match(result.error ?? '', /VendorA: Route blocked/);
  assert.match(result.error ?? '', /VendorB: Connection refused/);
});
