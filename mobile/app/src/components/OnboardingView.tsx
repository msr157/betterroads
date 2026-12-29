import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { radii, theme } from '@/theme';
import { FlagRule } from '@/components/FlagRule';
import { ArrowNextButton } from '@/components/ArrowNextButton';
import { AuthModal } from '@/components/AuthModal';
import { resolveDeviceLayout } from '@/authValidation';

const SOCIAL_LINKS = [
  {
    id: 'instagram',
    label: 'Instagram',
    iconName: 'logo-instagram' as const,
    url: 'https://www.instagram.com/betterroads_org/',
  },
  {
    id: 'x',
    label: 'X',
    iconName: 'logo-twitter' as const,
    url: 'https://x.com/BetterRoadz',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    iconName: 'logo-linkedin' as const,
    url: 'https://www.linkedin.com/company/betterroads',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    iconName: 'logo-youtube' as const,
    url: 'https://www.youtube.com/@BetterRoadsOrg',
  },
];

const SLIDES = [
  {
    id: 'potholes',
    eyebrow: 'AUTOMATIC SENSING',
    titlePart1: 'Freedom from ',
    titleHighlight: 'Potholes.',
    tagline: 'To fix the roads, let\'s fix the system.',
    description:
      'Map and score road quality automatically as you commute using your smartphone\'s motion sensors.',
    iconName: 'analytics-outline' as const,
    progressColor: theme.saffron,
  },
  {
    id: 'intelligence',
    eyebrow: 'EDGE AI SENSING',
    titlePart1: 'Every Ride ',
    titleHighlight: 'Scores.',
    tagline: 'Precision vibration detection without distraction.',
    description:
      'Real-time vibration analysis logs potholes, speed breakers, and surface roughness as you ride.',
    iconName: 'hardware-chip-outline' as const,
    progressColor: theme.saffron,
  },
  {
    id: 'privacy',
    eyebrow: 'SOVEREIGN IDENTITY',
    titlePart1: '100% Sovereign & ',
    titleHighlight: 'Private.',
    tagline: 'Guest entry. Optional Google or email.',
    description:
      'Start as a device-linked guest, or sign in with Google / email OTP to sync. Location is used for civic mapping you choose to run — not silent surveillance.',
    iconName: 'shield-checkmark-outline' as const,
    progressColor: theme.saffron,
  },
];

type Props = {
  onEnter: () => void;
  onGoogleLogin?: () => void;
  onEmailLogin?: (email: string, otp: string) => Promise<void>;
  googleAuthEnabled?: boolean;
  loading?: boolean;
  error?: string | null;
};

export function OnboardingView({
  onEnter,
  onGoogleLogin,
  onEmailLogin,
  googleAuthEnabled = false,
  loading = false,
  error = null,
}: Props) {
  const { width, height } = useWindowDimensions();
  const { isCompactHeight, contentWidth } = resolveDeviceLayout(width, height);

  const [activeIndex, setActiveIndex] = useState(0);
  const [emailAuthVisible, setEmailAuthVisible] = useState(false);
  const listRef = useRef<FlatList>(null);
  const isAutoPlayingRef = useRef(true);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / contentWidth);
    if (index !== activeIndex && index >= 0 && index < SLIDES.length) {
      setActiveIndex(index);
    }
  };

  const goToSlide = (index: number) => {
    setActiveIndex(index);
    try {
      listRef.current?.scrollToOffset({ offset: index * contentWidth, animated: true });
    } catch {}
  };

  const nextSlide = () => {
    if (activeIndex < SLIDES.length - 1) {
      goToSlide(activeIndex + 1);
    } else {
      onEnter();
    }
  };

  // Re-align scroll position immediately whenever screen width or orientation changes
  useEffect(() => {
    try {
      listRef.current?.scrollToOffset({ offset: activeIndex * contentWidth, animated: false });
    } catch {}
  }, [contentWidth]);

  // Auto-swipe all onboarding slides every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isAutoPlayingRef.current) return;
      setActiveIndex((prev) => {
        const next = (prev + 1) % SLIDES.length;
        try {
          listRef.current?.scrollToOffset({ offset: next * contentWidth, animated: true });
        } catch {}
        return next;
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [contentWidth]);

  const openSocial = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  const isLastSlide = activeIndex === SLIDES.length - 1;

  return (
<SafeAreaView style={styles.root}>
      <View style={styles.responsiveContainer}>
      {/* Top Header with Wordmark and Sign In */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Text style={styles.wordmark}>BetterRoads</Text>
        </View>

        {onEmailLogin && (
          <Pressable
            onPress={() => setEmailAuthVisible(true)}
            hitSlop={12}
            style={styles.signInHeaderButton}
          >
            <Ionicons name="mail-outline" size={15} color={theme.saffronLift} style={{ marginRight: 6 }} />
            <Text style={styles.signInHeaderText}>Sign In</Text>
          </Pressable>
        )}
      </View>

      {/* Flag rule stripe */}
      <View style={styles.flagRuleContainer}>
        <FlagRule width="100%" height={2} />
      </View>

      {/* Main Content Area */}
      <View
        style={styles.mainContent}
        onTouchStart={() => {
          isAutoPlayingRef.current = false;
        }}
      >
        {/* Feature Carousel */}
        <View style={styles.carouselWrapper}>
          <FlatList
            ref={listRef}
            data={SLIDES}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleScroll}
            getItemLayout={(_, index) => ({
              length: contentWidth,
              offset: contentWidth * index,
              index,
            })}
            renderItem={({ item }) => (
              <View style={[styles.slide, { width: contentWidth }]}>
                {/* Feature Eyebrow */}
                <View style={[styles.slideEyebrowBadge, isCompactHeight && { marginBottom: 4 }]}>
                  <Text style={styles.slideEyebrowText}>{item.eyebrow}</Text>
                </View>

                {/* Monumental Headline */}
                <Text style={[styles.headline, isCompactHeight && styles.headlineCompact]}>
                  {item.titlePart1}
                  <Text style={styles.highlightText}>{item.titleHighlight}</Text>
                </Text>

                {/* Tagline */}
                <Text style={[styles.slideTagline, isCompactHeight && styles.slideTaglineCompact]}>
                  {item.tagline}
                </Text>

                {/* Centered Feature Card */}
                <View style={[styles.featureCard, isCompactHeight && styles.featureCardCompact]}>
                  <View style={[styles.iconCircle, isCompactHeight && styles.iconCircleCompact]}>
                    <Ionicons
                      name={item.iconName}
                      size={isCompactHeight ? 24 : 32}
                      color={theme.saffronLift}
                    />
                  </View>
                  <View style={styles.featureTextWrapper}>
                    <Text style={[styles.featureDescription, isCompactHeight && styles.featureDescriptionCompact]}>
                      {item.description}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          />
        </View>


        {/* Interactive Pagination Dots */}
        <View style={styles.paginationRow}>
          {SLIDES.map((_, i) => (
            <Pressable
              key={i}
              onPress={() => {
                isAutoPlayingRef.current = false;
                goToSlide(i);
              }}
              hitSlop={12}
              style={[
                styles.dot,
                i === activeIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>
      </View>

      {/* Bottom Action Area */}
      <View style={styles.bottomSection}>
        {error && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={theme.danger} style={styles.errorIcon} />
            <Text style={styles.errorText} numberOfLines={2}>
              {/insert into|select|update|delete|postgres|failed query|constraint|violates/i.test(error)
                ? 'Sign-in service encountered an error. Please try again or continue as guest.'
                : error}
            </Text>
          </View>
        )}

        {!isLastSlide ? (
          <>
            <View style={styles.arrowButtonContainer}>
              <ArrowNextButton
                onPress={() => {
                  isAutoPlayingRef.current = false;
                  nextSlide();
                }}
                size={68}
                progressColor={theme.saffron}
              />
            </View>
            <Pressable
              onPress={() => {
                isAutoPlayingRef.current = false;
                goToSlide(SLIDES.length - 1);
              }}
              hitSlop={12}
              style={styles.skipIntroButton}
            >
              <Text style={styles.skipIntroText}>Skip intro →</Text>
            </Pressable>
          </>
        ) : (
          /* Final CTA on Slide 3 with Dedicated Login & Sovereign Exploration */
          <View style={styles.finalActionsWrapper}>
            {googleAuthEnabled && onGoogleLogin && (
              <Pressable
                style={({ pressed }) => [
                  styles.googleButton,
                  pressed && styles.buttonPressed,
                  loading && styles.buttonDisabled,
                ]}
                onPress={onGoogleLogin}
                disabled={loading}
              >
                <View style={styles.googleButtonContent}>
                  <Ionicons
                    name="logo-google"
                    size={18}
                    color="#ffffff"
                    style={{ marginRight: 10 }}
                  />
                  <Text style={styles.googleButtonText}>
                    Continue with Google
                  </Text>
                </View>
              </Pressable>
            )}

            {onEmailLogin && (
              <Pressable
                style={({ pressed }) => [
                  styles.phoneButton,
                  pressed && styles.buttonPressed,
                  loading && styles.buttonDisabled,
                ]}
                onPress={() => setEmailAuthVisible(true)}
                disabled={loading}
              >
                <View style={styles.googleButtonContent}>
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color="#ffffff"
                    style={{ marginRight: 10 }}
                  />
                  <Text style={styles.phoneButtonText}>
                    Continue with Email OTP
                  </Text>
                </View>
              </Pressable>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.guestButton,
                pressed && styles.buttonPressed,
                loading && styles.buttonDisabled,
              ]}
              onPress={onEnter}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={theme.ink2} />
              ) : (
                <View style={styles.primaryButtonContent}>
                  <Ionicons
                    name="navigate-outline"
                    size={18}
                    color={theme.saffronLift}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.guestButtonText}>
                    Continue without signing in
                  </Text>
                </View>
              )}
            </Pressable>

            <Text style={styles.disclaimerText}>
              Guest works offline-first; Google or email OTP is optional for sync. No location permission is requested until you start a journey or enable Autopilot.
            </Text>

            <View style={styles.legalLinksRow}>
              <Pressable
                accessibilityRole="link"
                hitSlop={8}
                onPress={() => { Linking.openURL('https://betterroads.org/privacy').catch(() => {}); }}
              >
                <Text style={styles.legalLinkText}>Privacy Policy</Text>
              </Pressable>
              <Text style={styles.legalSeparator}>·</Text>
              <Pressable
                accessibilityRole="link"
                hitSlop={8}
                onPress={() => { Linking.openURL('https://betterroads.org/terms').catch(() => {}); }}
              >
                <Text style={styles.legalLinkText}>Terms</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>

      </View>

      <AuthModal
        visible={emailAuthVisible}
        onClose={() => setEmailAuthVisible(false)}
        onVerified={async (email, otp) => {
          if (onEmailLogin) {
            await onEmailLogin(email, otp);
          }
        }}
        title="Contributor Sign In"
        subtitle="Enter your email to receive a 6-digit verification code."
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.bg,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) + 8 : 0,
    width: '100%',
    alignItems: 'center',
  },
  responsiveContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    justifyContent: 'space-between',
  },
  headlineCompact: {
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 2,
  },
  slideTaglineCompact: {
    fontSize: 12,
    marginBottom: 6,
  },
  featureCardCompact: {
    minHeight: 110,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
  },
  iconCircleCompact: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  featureDescriptionCompact: {
    fontSize: 12,
    lineHeight: 16,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  wordmark: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.6,
    color: theme.ink,
  },
  socialHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  socialHeaderButton: {
    padding: 6,
    borderRadius: radii.full,
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
  },
  flagRuleContainer: {
    paddingHorizontal: 20,
    marginBottom: 6,
    width: '100%',
  },
  mainContent: {
    flex: 1,
    justifyContent: 'space-around',
    width: '100%',
  },
  carouselWrapper: {
    width: '100%',
  },
  slide: {
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  slideEyebrowBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
    marginBottom: 8,
  },
  slideEyebrowText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: theme.saffron,
  },
  headline: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -1,
    color: theme.ink,
    textAlign: 'center',
    lineHeight: 34,
    marginBottom: 4,
  },
  highlightText: {
    color: theme.saffronDeep,
  },
  slideTagline: {
    fontSize: 13,
    fontWeight: '500',
    color: theme.ink2,
    textAlign: 'center',
    marginBottom: 12,
    maxWidth: 320,
  },
  featureCard: {
    width: '100%',
    minHeight: 160,
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.xl,
    paddingHorizontal: 20,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.saffronTint,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTextWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  featureDescription: {
    fontSize: 14,
    color: theme.ink,
    textAlign: 'center',
    lineHeight: 21,
    fontWeight: '500',
    maxWidth: 300,
  },
  middleBannerContainer: {
    paddingHorizontal: 16,
    marginVertical: 4,
    width: '100%',
  },
  bannerCard: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    borderRadius: radii.xl,
    alignItems: 'center',
    gap: 8,
  },
  bannerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.ink,
  },
  bannerSubtitle: {
    fontSize: 12,
    color: theme.ink2,
    textAlign: 'center',
    lineHeight: 16,
  },
  largeSocialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 4,
  },
  largeSocialButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: theme.bg3,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginVertical: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 24,
    backgroundColor: theme.saffronDeep,
  },
  dotInactive: {
    width: 6,
    backgroundColor: theme.lineStrong,
  },
  bottomSection: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    alignItems: 'center',
    width: '100%',
  },
  arrowButtonContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  skipIntroButton: {
    alignItems: 'center',
    marginTop: 6,
    paddingVertical: 4,
  },
  skipIntroText: {
    color: theme.ink3,
    fontSize: 12,
    fontWeight: '600' as const,
    letterSpacing: 0.3,
  },
  finalActionsWrapper: {
    width: '100%',
    gap: 8,
  },
  primaryButton: {
    backgroundColor: theme.saffronDeep,
    borderRadius: radii.full,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.saffronDeep,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
    width: '100%',
  },
  primaryButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  secondaryButton: {
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    borderRadius: radii.full,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  secondaryButtonText: {
    color: theme.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  googleButton: {
    backgroundColor: '#161A20',
    borderWidth: 1,
    borderColor: '#2D3542',
    borderRadius: radii.full,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  googleButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  signInHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: '#1b2028',
    borderWidth: 1,
    borderColor: '#323b49',
  },
  signInHeaderText: {
    color: theme.saffronLift,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  phoneButton: {
    backgroundColor: '#161a22',
    borderWidth: 1,
    borderColor: '#2e3846',
    borderRadius: radii.full,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  phoneButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  guestButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: theme.lineStrong,
    borderRadius: radii.full,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginTop: 2,
  },
  guestButtonText: {
    color: theme.ink,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    width: '100%',
  },
  errorIcon: {
    marginRight: 8,
  },
  errorText: {
    color: '#ff8080',
    fontSize: 12,
    flex: 1,
    fontWeight: '500',
    lineHeight: 16,
  },
  disclaimerText: {
    fontSize: 11,
    color: theme.ink3,
    textAlign: 'center',
    lineHeight: 15,
  },
  legalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  legalLinkText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.saffronLift,
    textDecorationLine: 'underline',
  },
  legalSeparator: {
    fontSize: 11,
    color: theme.ink3,
  },
});
