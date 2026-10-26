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
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sendPhoneOtp } from '@/auth';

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
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onVerified: (phone: string, otp: string) => Promise<void>;
  title?: string;
  subtitle?: string;
};

export function AuthModal({
  visible,
  onClose,
  onVerified,
  title = 'Mobile Login',
  subtitle = 'Enter your 10-digit number to receive a verification code.',
}: Props) {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const otpInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!visible) {
      setStep('phone');
      setPhone('');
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
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await sendPhoneOtp(cleaned);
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
      await onVerified(phone, cleanedOtp);
      onClose();
    } catch (e: any) {
      setError(e.message || 'Verification failed.');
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
                name={step === 'phone' ? 'call-outline' : 'shield-checkmark-outline'}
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
            {step === 'phone' ? subtitle : `Enter the 6-digit code sent to +91 ${phone.replace(/\D/g, '')}`}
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

          {step === 'phone' ? (
            <View style={styles.inputContainer}>
              <View style={styles.phoneInputRow}>
                <View style={styles.countryCodeBadge}>
                  <Text style={styles.flagEmoji}>🇮🇳</Text>
                  <Text style={styles.countryCodeText}>+91</Text>
                </View>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="98765 43210"
                  placeholderTextColor={theme.ink3}
                  keyboardType="phone-pad"
                  maxLength={10}
                  value={phone}
                  onChangeText={(val) => {
                    setPhone(val);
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
                    setStep('phone');
                    setError(null);
                  }}
                >
                  <Text style={styles.editPhoneLink}>Change Number</Text>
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
    borderRadius: 24,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 24,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtn: {
    padding: 6,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.ink1,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: theme.ink2,
    lineHeight: 18,
    marginBottom: 20,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 82, 82, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 82, 82, 0.3)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: theme.warn,
    fontSize: 12,
    flex: 1,
  },
  devHintBox: {
    backgroundColor: 'rgba(46, 204, 113, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(46, 204, 113, 0.3)',
    borderRadius: 10,
    padding: 8,
    marginBottom: 14,
  },
  devHintText: {
    color: theme.green,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  inputContainer: {
    gap: 16,
  },
  phoneInputRow: {
    flexDirection: 'row',
    backgroundColor: theme.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    overflow: 'hidden',
    height: 52,
  },
  countryCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: '#1b1b22',
    borderRightWidth: 1,
    borderRightColor: theme.border,
    gap: 6,
  },
  flagEmoji: {
    fontSize: 16,
  },
  countryCodeText: {
    color: theme.ink1,
    fontSize: 14,
    fontWeight: '600',
  },
  phoneInput: {
    flex: 1,
    color: theme.ink1,
    fontSize: 16,
    paddingHorizontal: 14,
    fontWeight: '600',
    letterSpacing: 1.5,
  },
  otpInput: {
    backgroundColor: theme.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    height: 54,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '700',
    color: theme.ink1,
    letterSpacing: 8,
  },
  primaryBtn: {
    backgroundColor: theme.saffron,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 4,
  },
  timerText: {
    color: theme.ink3,
    fontSize: 12,
  },
  resendLink: {
    color: theme.saffronLift,
    fontSize: 12,
    fontWeight: '600',
  },
  editPhoneLink: {
    color: theme.ink2,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});
