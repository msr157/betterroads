import { useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { radii, theme } from '@/theme';

type Props = {
  visible: boolean;
  onClose: () => void;
};

type ScenarioTab = 'autopilot' | 'manual' | 'mounts' | 'faq';

export function GuideModal({ visible, onClose }: Props) {
  const [activeTab, setActiveTab] = useState<ScenarioTab>('autopilot');

  const openWebGuide = () => {
    Linking.openURL('https://betterroads.org/guide').catch(() => {});
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" />

        {/* Modal Header */}
        <View style={styles.header}>
          <View>
            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <Ionicons name="sparkles" size={11} color={theme.saffronLift} style={{ marginRight: 4 }} />
                <Text style={styles.badgeText}>DRIVER & RIDER GUIDE</Text>
              </View>
            </View>
            <Text style={styles.title}>How to Use BetterRoads</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeButton} hitSlop={12} accessibilityLabel="Close guide">
            <Ionicons name="close" size={20} color={theme.ink2} />
          </Pressable>
        </View>

        {/* Segmented Filter Bar */}
        <View style={styles.tabBar}>
          <Pressable
            onPress={() => setActiveTab('autopilot')}
            style={[styles.tabButton, activeTab === 'autopilot' && styles.tabButtonActive]}
          >
            <Ionicons
              name="flash-outline"
              size={14}
              color={activeTab === 'autopilot' ? theme.saffronLift : theme.ink3}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.tabText, activeTab === 'autopilot' && styles.tabTextActive]}>
              Autopilot
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('manual')}
            style={[styles.tabButton, activeTab === 'manual' && styles.tabButtonActive]}
          >
            <Ionicons
              name="hand-left-outline"
              size={14}
              color={activeTab === 'manual' ? theme.saffronLift : theme.ink3}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.tabText, activeTab === 'manual' && styles.tabTextActive]}>
              Manual
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('mounts')}
            style={[styles.tabButton, activeTab === 'mounts' && styles.tabButtonActive]}
          >
            <Ionicons
              name="phone-portrait-outline"
              size={14}
              color={activeTab === 'mounts' ? theme.saffronLift : theme.ink3}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.tabText, activeTab === 'mounts' && styles.tabTextActive]}>
              Mounts
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('faq')}
            style={[styles.tabButton, activeTab === 'faq' && styles.tabButtonActive]}
          >
            <Ionicons
              name="help-circle-outline"
              size={14}
              color={activeTab === 'faq' ? theme.saffronLift : theme.ink3}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.tabText, activeTab === 'faq' && styles.tabTextActive]}>
              FAQ
            </Text>
          </Pressable>
        </View>

        {/* Scrollable Content */}
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {activeTab === 'autopilot' && (
            <View style={styles.sectionContainer}>
              <View style={styles.summaryCard}>
                <Ionicons name="navigate-circle-outline" size={36} color={theme.saffronLift} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryTitle}>Optional Hands-Free Google Maps Flow</Text>
                  <Text style={styles.summaryText}>
                    Autopilot is off by default. Turn it on once from the dashboard (after reviewing background location consent) to record while navigating in Google Maps.
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionHeading}>4-STEP WORKFLOW IN ACTION</Text>

              <View style={styles.stepCard}>
                <View style={styles.stepNumberBadge}><Text style={styles.stepNumberText}>1</Text></View>
                <View style={styles.stepBody}>
                  <Text style={styles.stepTitle}>Mount your Phone</Text>
                  <Text style={styles.stepDescription}>
                    Place your phone in a handlebar holder (bike) or dashboard mount (car).
                  </Text>
                </View>
              </View>

              <View style={styles.flowArrow}>
                <Ionicons name="arrow-down" size={18} color={theme.saffron} />
              </View>

              <View style={styles.stepCard}>
                <View style={styles.stepNumberBadge}><Text style={styles.stepNumberText}>2</Text></View>
                <View style={styles.stepBody}>
                  <Text style={styles.stepTitle}>Open Google Maps &amp; Drive</Text>
                  <Text style={styles.stepDescription}>
                    Set your destination and start riding. BetterRoads detects speed &gt;8 km/h and wakes up sensors automatically.
                  </Text>
                </View>
              </View>

              <View style={styles.flowArrow}>
                <Ionicons name="arrow-down" size={18} color={theme.saffron} />
              </View>

              <View style={styles.stepCard}>
                <View style={styles.stepNumberBadge}><Text style={styles.stepNumberText}>3</Text></View>
                <View style={styles.stepBody}>
                  <Text style={styles.stepTitle}>Runs in Background or Locked</Text>
                  <Text style={styles.stepDescription}>
                    {Platform.OS === 'android'
                      ? 'Android keeps recording through the continuous foreground notification even when the screen is locked.'
                      : 'Background location keeps recording road vibration without interrupting your commute.'}
                  </Text>
                </View>
              </View>

              <View style={styles.flowArrow}>
                <Ionicons name="arrow-down" size={18} color={theme.saffron} />
              </View>

              <View style={styles.stepCard}>
                <View style={styles.stepNumberBadge}><Text style={styles.stepNumberText}>4</Text></View>
                <View style={styles.stepBody}>
                  <Text style={styles.stepTitle}>Auto-Upload on Park</Text>
                  <Text style={styles.stepDescription}>
                    When you arrive and park (&lt;3 km/h for ~3 mins), it completes the session and uploads data to the public map.
                  </Text>
                </View>
              </View>
            </View>
          )}

          {activeTab === 'manual' && (
            <View style={styles.sectionContainer}>
              <View style={styles.summaryCard}>
                <Ionicons name="hand-right-outline" size={34} color={theme.saffronLift} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryTitle}>Full Manual Ride Control</Text>
                  <Text style={styles.summaryText}>
                    Prefer starting and stopping journeys on your own terms? Toggle Autopilot OFF anytime on the dashboard.
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionHeading}>HOW MANUAL MODE WORKS</Text>

              <View style={styles.infoRowCard}>
                <View style={styles.iconCircle}>
                  <Ionicons name="toggle" size={20} color={theme.saffronLift} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoRowTitle}>1. Stay in &quot;Manual&quot; Mode</Text>
                  <Text style={styles.infoRowDesc}>
                    Autopilot is off by default. If you enabled it, toggle the Autopilot switch off on the home dashboard to return to Manual Start Only.
                  </Text>
                </View>
              </View>

              <View style={styles.infoRowCard}>
                <View style={styles.iconCircle}>
                  <Ionicons name="play" size={20} color={theme.saffronLift} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoRowTitle}>2. Tap &quot;Start Journey&quot;</Text>
                  <Text style={styles.infoRowDesc}>
                    Verify your vehicle type and phone mount, then press the large orange Start button before heading out.
                  </Text>
                </View>
              </View>

              <View style={styles.infoRowCard}>
                <View style={styles.iconCircle}>
                  <Ionicons name="stop" size={20} color={theme.saffronLift} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoRowTitle}>3. Tap &quot;End Journey &amp; Save&quot;</Text>
                  <Text style={styles.infoRowDesc}>
                    When you reach your destination, tap the button to stop. Your road score is calculated and uploaded.
                  </Text>
                </View>
              </View>
            </View>
          )}

          {activeTab === 'mounts' && (
            <View style={styles.sectionContainer}>
              <View style={styles.summaryCard}>
                <Ionicons name="shield-checkmark-outline" size={34} color={theme.saffronLift} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryTitle}>Mounts: What Works &amp; What Gets Filtered</Text>
                  <Text style={styles.summaryText}>
                    Our AI filter checks vibration consistency. Fixed mounts produce valid road scores; loose phones get ignored.
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionHeading}>VALID RIGID MOUNTS (ACCEPTED)</Text>

              <View style={styles.mountComparisonCardValid}>
                <Ionicons name="checkmark-circle" size={22} color={theme.saffronLift} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.mountTitleValid}>Handlebar Clamp or Stem Mount (Bike)</Text>
                  <Text style={styles.mountDesc}>
                    Transfers fork vibrations cleanly to phone sensors. Detects surface roughness and pothole impact with millimeter accuracy.
                  </Text>
                </View>
              </View>

              <View style={styles.mountComparisonCardValid}>
                <Ionicons name="checkmark-circle" size={22} color={theme.saffronLift} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.mountTitleValid}>Dashboard / Windshield Cradle (Car)</Text>
                  <Text style={styles.mountDesc}>
                    Firmly mounted to vehicle chassis. Captures true road undulation and speed breaker dips without hand jitter.
                  </Text>
                </View>
              </View>

              <Text style={[styles.sectionHeading, { marginTop: 16 }]}>INVALID MOUNTS (DISCARDED)</Text>

              <View style={styles.mountComparisonCardInvalid}>
                <Ionicons name="close-circle" size={22} color="#ff5a5f" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.mountTitleInvalid}>Handheld or Typing in Fingers</Text>
                  <Text style={styles.mountDesc}>
                    Body movement and thumb typing create erratic acceleration vectors. The motion engine discards this as noise.
                  </Text>
                </View>
              </View>

              <View style={styles.mountComparisonCardInvalid}>
                <Ionicons name="close-circle" size={22} color="#ff5a5f" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.mountTitleInvalid}>Loose in Pocket or Backpack</Text>
                  <Text style={styles.mountDesc}>
                    Cloth dampens potholes and leg movements mimic road drops. Data from loose pockets is automatically quarantined.
                  </Text>
                </View>
              </View>
            </View>
          )}

          {activeTab === 'faq' && (
            <View style={styles.sectionContainer}>
              <View style={styles.faqCard}>
                <Text style={styles.faqQuestion}>Does it drain my battery while parked?</Text>
                <Text style={styles.faqAnswer}>
                  No. When stationary, BetterRoads enters a low-power sniff mode checking location every few seconds. Heavy sensors only spin up when you sustain moving speed &gt;8 km/h.
                </Text>
              </View>

              <View style={styles.faqCard}>
                <Text style={styles.faqQuestion}>What if I lose cellular connection or drive in a tunnel?</Text>
                <Text style={styles.faqAnswer}>
                  BetterRoads is 100% offline-first. All sensor windows and GPS fixes are saved into a local on-device journal. Once you reconnect to Wi-Fi or cellular, it syncs seamlessly.
                </Text>
              </View>

              <View style={styles.faqCard}>
                <Text style={styles.faqQuestion}>What about my privacy?</Text>
                <Text style={styles.faqAnswer}>
                  You don&apos;t even need a phone number. You can contribute as a private anonymous guest. We collect only vehicle vibration and road coordinates for civic accountability. No microphone, no camera, and no personal tracking.
                </Text>
              </View>

              <View style={styles.faqCard}>
                <Text style={styles.faqQuestion}>Can I use Google Maps, Spotify, and Bluetooth at the same time?</Text>
                <Text style={styles.faqAnswer}>
                  Yes! BetterRoads is designed as an ambient background layer. It runs quietly alongside navigation apps, music streamers, and Bluetooth hands-free audio.
                </Text>
              </View>
            </View>
          )}

          {/* Web Guide Link Button */}
          <Pressable onPress={openWebGuide} style={styles.webGuideBanner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.webGuideTitle}>Need deeper visual diagrams?</Text>
              <Text style={styles.webGuideSubtitle}>Read the complete interactive guide at betterroads.org/guide</Text>
            </View>
            <Ionicons name="open-outline" size={20} color={theme.saffronLift} />
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.saffronTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: theme.lineStrong,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    color: theme.saffronLift,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: theme.ink,
    letterSpacing: -0.5,
  },
  closeButton: {
    padding: 6,
    borderRadius: radii.full,
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    backgroundColor: theme.bg2,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: radii.md,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.line,
  },
  tabButtonActive: {
    backgroundColor: theme.saffronTint,
    borderColor: theme.saffronDeep,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.ink3,
  },
  tabTextActive: {
    color: theme.saffronLift,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 40,
  },
  sectionContainer: {
    gap: 12,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 6,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.ink,
    marginBottom: 2,
  },
  summaryText: {
    fontSize: 12,
    color: theme.ink2,
    lineHeight: 17,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: theme.saffronLift,
    marginTop: 4,
    marginBottom: 2,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.lg,
    padding: 14,
  },
  stepNumberBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: theme.saffronTint,
    borderWidth: 1,
    borderColor: theme.saffronDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: 13,
    fontWeight: '900',
    color: theme.saffronLift,
  },
  stepBody: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.ink,
    marginBottom: 2,
  },
  stepDescription: {
    fontSize: 12,
    color: theme.ink2,
    lineHeight: 18,
  },
  flowArrow: {
    alignItems: 'center',
    marginVertical: -4,
  },
  infoRowCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.lg,
    padding: 14,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.saffronTint,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoRowTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.ink,
    marginBottom: 2,
  },
  infoRowDesc: {
    fontSize: 12,
    color: theme.ink2,
    lineHeight: 17,
  },
  mountComparisonCardValid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: 'rgba(235, 114, 27, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(235, 114, 27, 0.3)',
    borderRadius: radii.lg,
    padding: 14,
  },
  mountTitleValid: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.ink,
    marginBottom: 2,
  },
  mountComparisonCardInvalid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: 'rgba(255, 90, 95, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 90, 95, 0.3)',
    borderRadius: radii.lg,
    padding: 14,
  },
  mountTitleInvalid: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ff8085',
    marginBottom: 2,
  },
  mountDesc: {
    fontSize: 12,
    color: theme.ink2,
    lineHeight: 17,
  },
  faqCard: {
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.lg,
    padding: 14,
    gap: 6,
  },
  faqQuestion: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.ink,
  },
  faqAnswer: {
    fontSize: 12,
    color: theme.ink2,
    lineHeight: 18,
  },
  webGuideBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.bg3,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    borderRadius: radii.lg,
    padding: 14,
    marginTop: 16,
  },
  webGuideTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.ink,
    marginBottom: 2,
  },
  webGuideSubtitle: {
    fontSize: 11,
    color: theme.ink2,
  },
});

