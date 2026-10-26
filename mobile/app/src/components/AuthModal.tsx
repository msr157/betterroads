import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sendEmailOtp } from '@/auth';

const theme = {
  bg: '#0a0a0c',
  card: '#16161a',
  border: '#27272e',
  ink1: '#f4f4f6',
  ink2: '#9e9ea7',
  ink3: '#62626e',
  saffron: '#ff9933',
  saffronLift: '#ffa74d',
  warn: '#ff5252',
  green: '#2ecc71',
  blue: '#38bdf8',
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onVerified: (email: string, otp: string) => Promise<void>;
  title?: string;
  subtitle?: string;
};

export function AuthModal({
  visible,
  onClose,
  onVerified,
  title = 'Email Login / Sign Up',
  subtitle = 'Enter your email address to receive a 6-digit verification code.',
}: Props) {
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const otpInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!visible) {
      setStep('email');
      setEmail('');
      setOtp('');
      setError(null);
      setLoading(false);
      setCountdown(0);
      setDevOtpHint(null);
    }
  }, [visible]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleSendOtp = async () => {
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError('Please enter a valid email address.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await sendEmailOtp(cleaned);
      if (res.devOtp) setDevOtpHint(res.devOtp);
      setStep('otp');
      setCountdown(30);
      setTimeout(() => otpInputRef.current?.focus(), 250);
    } catch (e: any) {
      setError(e.message || 'Could not send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanedOtp = otp.trim();
    if (cleanedOtp.length !== 6) {
      setError('Please enter the 6-digit code.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await onVerified(email.trim().toLowerCase(), cleanedOtp);
      onClose();
    } catch (e: any) {
      setError(e.message || 'Verification failed. Please check your spam folder.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.iconCircle}>
              <Ionicons
                name={step === 'email' ? 'mail-outline' : 'shield-checkmark-outline'}
                size={22}
                color={theme.saffronLift}
              />
            </View>
            <Pressable
              hitSlop={12}
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={20} color={theme.ink2} />
            </Pressable>
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>
            {step === 'email'
              ? subtitle
              : `Enter the 6-digit code sent to ${email.trim().toLowerCase()}`}
          </Text>

          {error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={16} color={theme.warn} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {devOtpHint && (
            <View style={styles.devHintBox}>
              <Text style={styles.devHintText}>Auto-test Code: {devOtpHint}</Text>
            </View>
          )}

          {step === 'email' ? (
            <View style={styles.inputContainer}>
              <View style={styles.emailInputRow}>
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={theme.ink3}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.emailInput}
                  placeholder="name@example.com"
                  placeholderTextColor={theme.ink3}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={(val) => {
                    setEmail(val);
                    if (error) setError(null);
                  }}
                  autoFocus
                />
              </View>

              <Pressable
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleSendOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Get Verification Code</Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.inputContainer}>
              {/* Spam folder notification callout */}
              <View style={styles.spamNoticeBox}>
                <Ionicons name="information-circle-outline" size={18} color={theme.saffronLift} style={{ marginRight: 8, marginTop: 1 }} />
                <Text style={styles.spamNoticeText}>
                  Don't see the email? Please <Text style={styles.spamNoticeBold}>check your Spam or Junk folder</Text> as well!
                </Text>
              </View>

              <TextInput
                ref={otpInputRef}
                style={styles.otpInput}
                placeholder="• • • • • •"
                placeholderTextColor={theme.ink3}
                keyboardType="number-pad"
                maxLength={6}
                value={otp}
                onChangeText={(val) => {
                  setOtp(val);
                  if (error) setError(null);
                  if (val.length === 6) {
                    setTimeout(() => void handleVerifyOtp(), 100);
                  }
                }}
              />

              <Pressable
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleVerifyOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Verify & Continue</Text>
                )}
              </Pressable>

              <View style={styles.resendRow}>
                {countdown > 0 ? (
                  <Text style={styles.timerText}>Resend code in {countdown}s</Text>
                ) : (
                  <Pressable onPress={handleSendOtp} disabled={loading}>
                    <Text style={styles.resendLink}>Resend Code</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => {
                    setStep('email');
                    setError(null);
                  }}
                >
                  <Text style={styles.editPhoneLink}>Change Email</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: theme.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 153, 51, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 153, 51, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#202026',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.ink1,
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: theme.ink2,
    lineHeight: 19,
    marginBottom: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 82, 82, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 82, 82, 0.25)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: theme.warn,
    lineHeight: 16,
  },
  devHintBox: {
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  devHintText: {
    fontSize: 12,
    color: theme.blue,
    fontWeight: '600',
    textAlign: 'center',
  },
  spamNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255, 153, 51, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 153, 51, 0.22)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  spamNoticeText: {
    flex: 1,
    fontSize: 12,
    color: theme.ink2,
    lineHeight: 17,
  },
  spamNoticeBold: {
    color: theme.saffronLift,
    fontWeight: '700',
  },
  inputContainer: {
    gap: 14,
  },
  emailInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0e0e12',
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    height: 50,
    paddingHorizontal: 14,
  },
  inputIcon: {
    marginRight: 10,
  },
  emailInput: {
    flex: 1,
    fontSize: 15,
    color: theme.ink1,
    height: '100%',
  },
  otpInput: {
    backgroundColor: '#0e0e12',
    borderWidth: 1,
    borderColor: theme.saffron,
    borderRadius: 12,
    height: 54,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 10,
    textAlign: 'center',
    color: theme.ink1,
  },
  primaryBtn: {
    backgroundColor: theme.saffron,
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000000',
    letterSpacing: -0.2,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginTop: 4,
  },
  timerText: {
    fontSize: 12,
    color: theme.ink3,
  },
  resendLink: {
    fontSize: 12,
    color: theme.saffronLift,
    fontWeight: '600',
  },
  editPhoneLink: {
    fontSize: 12,
    color: theme.ink2,
    textDecorationLine: 'underline',
  },
});
