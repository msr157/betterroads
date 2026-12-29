import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BACKGROUND_LOCATION_DISCLOSURE_COPY } from '@/backgroundLocationPermission';
import { radii, theme, typography } from '@/theme';

type Props = {
  visible: boolean;
  busy?: boolean;
  onContinue: () => void;
  onDecline: () => void;
};

/**
 * Standalone blocking prominent disclosure shown before requesting Android
 * ACCESS_BACKGROUND_LOCATION so the user explicitly understands and consents
 * before any OS background-location prompt is triggered.
 */
export function BackgroundLocationDisclosureModal({
  visible,
  busy = false,
  onContinue,
  onDecline,
}: Props) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      statusBarTranslucent={true}
      onRequestClose={() => {
        if (!busy) onDecline();
      }}
    >
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.dialogCard}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <View style={styles.iconBadge}>
                <Ionicons name="navigate-circle-outline" size={32} color={theme.saffronLift} />
              </View>

              <Text style={styles.eyebrow}>{BACKGROUND_LOCATION_DISCLOSURE_COPY.eyebrow}</Text>
              <Text style={styles.title}>{BACKGROUND_LOCATION_DISCLOSURE_COPY.title}</Text>

              <View style={styles.primaryStatementBox}>
                <Text style={styles.primaryStatementText}>
                  {BACKGROUND_LOCATION_DISCLOSURE_COPY.primaryStatement}
                </Text>
              </View>

              <View style={styles.detailsList}>
                {BACKGROUND_LOCATION_DISCLOSURE_COPY.details.map((item, idx) => (
                  <View key={idx} style={styles.detailRow}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={16}
                      color={theme.saffronLift}
                      style={styles.detailIcon}
                    />
                    <Text style={styles.detailText}>{item}</Text>
                  </View>
                ))}
              </View>

              <Pressable
                accessibilityRole="link"
                onPress={() => {
                  Linking.openURL(BACKGROUND_LOCATION_DISCLOSURE_COPY.privacyPolicyUrl).catch(() => {});
                }}
                style={styles.privacyLink}
                hitSlop={8}
              >
                <Text style={styles.privacyLinkText}>
                  Read our {BACKGROUND_LOCATION_DISCLOSURE_COPY.privacyPolicyLabel}
                </Text>
              </Pressable>
            </ScrollView>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={BACKGROUND_LOCATION_DISCLOSURE_COPY.continueLabel}
                disabled={busy}
                onPress={onContinue}
                style={({ pressed }) => [
                  styles.continueButton,
                  pressed && !busy && { opacity: 0.9 },
                  busy && { opacity: 0.7 },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={theme.onAccent} />
                ) : (
                  <Text style={styles.continueButtonText}>
                    {BACKGROUND_LOCATION_DISCLOSURE_COPY.continueLabel}
                  </Text>
                )}
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={BACKGROUND_LOCATION_DISCLOSURE_COPY.declineLabel}
                disabled={busy}
                onPress={onDecline}
                style={({ pressed }) => [
                  styles.declineButton,
                  pressed && !busy && { opacity: 0.8 },
                  busy && { opacity: 0.5 },
                ]}
              >
                <Text style={styles.declineButtonText}>
                  {BACKGROUND_LOCATION_DISCLOSURE_COPY.declineLabel}
                </Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  safeArea: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
  },
  dialogCard: {
    backgroundColor: theme.bg2,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    overflow: 'hidden',
    maxHeight: '100%',
  },
  scrollContent: {
    padding: 22,
    paddingBottom: 14,
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: radii.md,
    backgroundColor: theme.saffronTint,
    borderWidth: 1,
    borderColor: 'rgba(224, 97, 28, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  eyebrow: {
    ...typography.eyebrow,
    color: theme.saffronLift,
    marginBottom: 6,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
    color: theme.ink,
    marginBottom: 14,
  },
  primaryStatementBox: {
    backgroundColor: theme.bg3,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    borderLeftWidth: 3,
    borderLeftColor: theme.saffronDeep,
    padding: 14,
    marginBottom: 16,
  },
  primaryStatementText: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
    color: theme.ink,
  },
  detailsList: {
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  detailIcon: {
    marginTop: 2,
  },
  detailText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: theme.ink2,
  },
  actions: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 20,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: theme.line,
    backgroundColor: theme.bg2,
  },
  continueButton: {
    width: '100%',
    backgroundColor: theme.saffronDeep,
    borderRadius: radii.full,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueButtonText: {
    color: theme.onAccent,
    fontSize: 16,
    fontWeight: '800',
  },
  declineButton: {
    width: '100%',
    backgroundColor: theme.bg3,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineButtonText: {
    color: theme.ink2,
    fontSize: 15,
    fontWeight: '700',
  },
  privacyLink: {
    alignSelf: 'flex-start',
    marginTop: 14,
  },
  privacyLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.saffronLift,
    textDecorationLine: 'underline',
  },
});
