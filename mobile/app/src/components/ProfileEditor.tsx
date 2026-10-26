import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { INDIA_STATES, indiaCitiesForState } from '@/indiaLocations';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { radii, theme, typography } from '@/theme';
import { FlagRule } from '@/components/FlagRule';
import { SearchModalPicker } from '@/components/SearchModalPicker';
import { FeedbackModal } from '@/components/FeedbackModal';
import { AuthModal } from '@/components/AuthModal';
import { GOOGLE_AUTH_ENABLED } from '@/config';
import {
  checkUsernameAvailable,
  deleteAccount,
  fetchSuggestedUsernames,
  linkGoogleToken,
  linkPhoneToken,
  updateProfile,
  type UserProfile,
} from '@/auth';

type Props = {
  user: UserProfile;
  onSaved: (user: UserProfile) => void;
  onDeleted: () => void;
  onCancel: () => void;
  onLogout: () => void;
  isInitialSetup?: boolean;
};

// Strictly 3 gender options requested by user
const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'prefer-not-to-say', label: 'Prefer not to say' },
] as const;

function computeAgeInfo(dobStr: string | null): { age: number; bracket: string } | null {
  if (!dobStr || !/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) return null;
  const birth = new Date(dobStr);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  if (age < 0 || isNaN(age)) return null;
  let bracket = '< 18';
  if (age >= 18 && age <= 24) bracket = '18–24';
  else if (age >= 25 && age <= 34) bracket = '25–34';
  else if (age >= 35 && age <= 49) bracket = '35–49';
  else if (age >= 50) bracket = '50+';
  return { age, bracket };
}

export function ProfileEditor({
  user,
  onSaved,
  onDeleted,
  onCancel,
  onLogout,
  isInitialSetup = false,
}: Props) {
  const [username, setUsername] = useState(user?.username || '');
  const [usernameChecking, setUsernameChecking] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'available' | 'taken' | 'current' | null>(null);
  const [suggestedUsernames, setSuggestedUsernames] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [phoneModalOpen, setPhoneModalOpen] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth ?? '');
  const [gender, setGender] = useState(user?.gender ?? '');
  const [publicLeaderboard, setPublicLeaderboard] = useState(
    user?.publicLeaderboard ?? false,
  );

  // Debounced username availability checker
  useEffect(() => {
    const trimmed = username.trim().toLowerCase();
    if (!trimmed || !/^[a-z][a-z0-9_]{2,23}$/.test(trimmed)) {
      setUsernameStatus(null);
      return;
    }
    if (trimmed === (user?.username || '').toLowerCase()) {
      setUsernameStatus('current');
      return;
    }

    setUsernameChecking(true);
    const timer = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailable(trimmed);
        setUsernameStatus(available ? 'available' : 'taken');
      } catch {
        setUsernameStatus(null);
      } finally {
        setUsernameChecking(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [username, user?.username]);

  const loadSuggestions = async () => {
    setLoadingSuggestions(true);
    try {
      const suggestions = await fetchSuggestedUsernames();
      setSuggestedUsernames(suggestions);
    } catch {
      const rand = Math.floor(100 + Math.random() * 900);
      setSuggestedUsernames([`route_pilot_${rand}`, `road_ranger_${rand + 1}`, `urban_rider_${rand + 2}`]);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  useEffect(() => {
    if (isInitialSetup || !user?.username || user.username.startsWith('roaduser_') || user.username.startsWith('contributor_')) {
      void loadSuggestions();
    }
  }, []);

  const handleLinkPhone = async (phone: string, otp: string) => {
    setSaving(true);
    setError(null);
    try {
      const updated = await linkPhoneToken(phone, otp);
      onSaved(updated);
    } catch (e: any) {
      setError(e.message || 'Could not link mobile number.');
      throw e;
    } finally {
      setSaving(false);
    }
  };

  // State & City selection
  const initialParts = (user?.city || '').split(', ');
  const [selectedStateCode, setSelectedStateCode] = useState<string | null>(
    initialParts[1] || null,
  );
  const [selectedCityName, setSelectedCityName] = useState<string | null>(
    initialParts[0] || null,
  );

  const [statePickerOpen, setStatePickerOpen] = useState(false);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const stateItems = INDIA_STATES.map((s) => ({
    label: s.name,
    value: s.isoCode,
  }));

  const cityItems = selectedStateCode
    ? indiaCitiesForState(selectedStateCode).map((c) => ({
        label: c.name,
        value: c.name,
      }))
    : [];

  const selectedStateName =
    stateItems.find((s) => s.value === selectedStateCode)?.label ?? null;

  // Date picker
  const [showDatePicker, setShowDatePicker] = useState(false);
  const maxDate = new Date();
  maxDate.setFullYear(maxDate.getFullYear() - 12);

  const onDateChange = (_: DateTimePickerEvent, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      const yyyy = selectedDate.getFullYear();
      const mm = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const dd = String(selectedDate.getDate()).padStart(2, '0');
      setDateOfBirth(`${yyyy}-${mm}-${dd}`);
    }
  };

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const normalizedUsername = username.trim().toLowerCase();
    if (!/^[a-z][a-z0-9_]{2,23}$/.test(normalizedUsername)) {
      return setError(
        'Username must be 3-24 lowercase letters, numbers, or underscores, starting with a letter.',
      );
    }
    if (!name.trim()) {
      return setError('Name is required.');
    }
    if (dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      return setError('Date of birth must be YYYY-MM-DD.');
    }

    setSaving(true);
    setError(null);
    try {
      const finalCity =
        selectedCityName && selectedStateCode
          ? `${selectedCityName}, ${selectedStateCode}`
          : null;

      const updated = await updateProfile({
        username: normalizedUsername,
        name: name.trim(),
        dateOfBirth: dateOfBirth || null,
        gender: gender || null,
        genderSelfDescription: null,
        city: finalCity,
        publicLeaderboard,
      });
      onSaved(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save profile.');
      setSaving(false);
    }
  };

  const handleLinkGoogle = async () => {
    setSaving(true);
    setError(null);
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (response.type !== 'success' || !response.data.idToken) {
        setSaving(false);
        return;
      }
      const updated = await linkGoogleToken(response.data.idToken);
      onSaved(updated);
    } catch (e: any) {
      if (e.code !== 'SIGN_IN_CANCELLED') {
        setError(e.message || 'Could not link Google account.');
      }
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete account?',
      'Your profile and contributor credentials will be permanently removed. Anonymous road measurements remain in the public road dataset.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: () => {
            void deleteAccount()
              .then(onDeleted)
              .catch((e) =>
                setError(e instanceof Error ? e.message : 'Could not delete account.'),
              );
          },
        },
      ],
    );
  };

  const initial = (name || user?.name || 'C').trim().charAt(0).toUpperCase() || 'C';

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header with Status Bar Clearance */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <View style={{ flex: 1 }}>
              <Text style={typography.eyebrow}>
                {isInitialSetup ? 'WELCOME TO BETTERROADS' : 'CONTRIBUTOR SETTINGS'}
              </Text>
              <Text style={styles.headerTitle}>
                {isInitialSetup ? 'Complete Profile' : 'Your Profile'}
              </Text>
            </View>
            <Pressable onPress={onCancel} hitSlop={12} style={styles.cancelPill}>
              <Text style={styles.cancelPillText}>
                {isInitialSetup ? 'Skip' : 'Close'}
              </Text>
            </Pressable>
          </View>
          <FlagRule width={48} height={2} />
        </View>

        {/* Contributor Card */}
        <View style={styles.contributorCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.contributorInfo}>
            <Text style={styles.contributorName} numberOfLines={1}>
              {name || 'Contributor'}
            </Text>
            <Text style={styles.contributorUsername} numberOfLines={1}>
              @{username || 'user'}
            </Text>
            <View style={styles.idBadge}>
              <Text style={styles.idBadgeLabel}>ID:</Text>
              <Text
                style={styles.idBadgeValue}
                numberOfLines={1}
                ellipsizeMode="middle"
              >
                {user?.publicId || 'BR-CONTRIB'}
              </Text>
            </View>
          </View>
        </View>

        {/* Account Details Card */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>Account Credentials</Text>

          {/* Username with Availability Indicator and Shuffle Suggestions */}
          <View style={styles.fieldGroup}>
            <View style={styles.fieldLabelRow}>
              <Text style={styles.fieldLabel}>Contributor Username *</Text>
              <Pressable
                onPress={loadSuggestions}
                disabled={loadingSuggestions}
                hitSlop={8}
                style={styles.shuffleButton}
              >
                {loadingSuggestions ? (
                  <ActivityIndicator size="small" color={theme.saffronLift} />
                ) : (
                  <>
                    <Ionicons name="sparkles" size={13} color={theme.saffronLift} style={{ marginRight: 4 }} />
                    <Text style={styles.shuffleButtonText}>Suggest Handles</Text>
                  </>
                )}
              </Pressable>
            </View>

            <View style={styles.usernameInputWrapper}>
              <Text style={styles.usernamePrefix}>@</Text>
              <TextInput
                style={[styles.input, styles.usernameInput]}
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="e.g. route_pilot_42"
                placeholderTextColor={theme.ink3}
              />
              {usernameChecking ? (
                <View style={styles.usernameCheckIcon}>
                  <ActivityIndicator size="small" color={theme.ink3} />
                </View>
              ) : usernameStatus === 'available' ? (
                <View style={styles.usernameCheckIcon}>
                  <Ionicons name="checkmark-circle" size={18} color={theme.green} />
                </View>
              ) : usernameStatus === 'taken' ? (
                <View style={styles.usernameCheckIcon}>
                  <Ionicons name="close-circle" size={18} color={theme.warn} />
                </View>
              ) : usernameStatus === 'current' ? (
                <View style={styles.usernameCheckIcon}>
                  <Ionicons name="checkmark-circle-outline" size={18} color={theme.saffronLift} />
                </View>
              ) : null}
            </View>

            {/* Username Status Sub-text */}
            {usernameStatus === 'available' && (
              <Text style={styles.usernameStatusAvailable}>Handle is available!</Text>
            )}
            {usernameStatus === 'taken' && (
              <Text style={styles.usernameStatusTaken}>Handle already taken by another contributor.</Text>
            )}
            {usernameStatus === 'current' && (
              <Text style={styles.usernameStatusCurrent}>Your current handle.</Text>
            )}

            {/* Algorithmic Suggestion Chips */}
            {suggestedUsernames.length > 0 && (
              <View style={styles.suggestionChipsContainer}>
                <Text style={styles.suggestionsHeader}>Quick picks:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionChipsScroll}>
                  {suggestedUsernames.map((sug) => (
                    <Pressable
                      key={sug}
                      onPress={() => setUsername(sug)}
                      style={[
                        styles.suggestionChip,
                        username === sug && styles.suggestionChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.suggestionChipText,
                          username === sug && styles.suggestionChipTextActive,
                        ]}
                      >
                        @{sug}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Display Name *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Rahul Sharma"
              placeholderTextColor={theme.ink3}
            />
          </View>

          {/* Mobile Phone Number */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Mobile Number</Text>
            <View style={[styles.input, styles.inputDisabled, styles.linkedRow]}>
              <View style={styles.linkedTextWrapper}>
                <Ionicons
                  name={user?.phone ? 'call' : 'call-outline'}
                  size={16}
                  color={user?.phone ? theme.green : theme.ink3}
                  style={{ marginRight: 8 }}
                />
                <Text style={user?.phone ? styles.linkedInputText : styles.disabledInputText}>
                  {user?.phone ? `+91 ${user.phone.replace('+91', '')}` : 'Not linked'}
                </Text>
              </View>
              {user?.phone && (
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedBadgeText}>VERIFIED</Text>
                </View>
              )}
            </View>
            {!user?.phone && (
              <Pressable
                style={({ pressed }) => [
                  styles.linkPhoneButton,
                  pressed && { opacity: 0.85 },
                  saving && { opacity: 0.5 },
                ]}
                disabled={saving}
                onPress={() => setPhoneModalOpen(true)}
              >
                <Ionicons
                  name="call-outline"
                  size={16}
                  color="#ffffff"
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.linkPhoneButtonText}>
                  Link Mobile Number
                </Text>
              </Pressable>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Google Account</Text>
            <View style={[styles.input, styles.inputDisabled, styles.linkedRow]}>
              <View style={styles.linkedTextWrapper}>
                <Ionicons
                  name={user?.email ? 'logo-google' : 'mail-outline'}
                  size={16}
                  color={user?.email ? theme.saffronLift : theme.ink3}
                  style={{ marginRight: 8 }}
                />
                <Text style={user?.email ? styles.linkedInputText : styles.disabledInputText}>
                  {user?.email ?? 'Not linked'}
                </Text>
              </View>
              {user?.googleLinked && (
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedBadgeText}>LINKED</Text>
                </View>
              )}
            </View>
          </View>

          {GOOGLE_AUTH_ENABLED && !user?.googleLinked && (
            <Pressable
              style={({ pressed }) => [
                styles.linkGoogleButton,
                pressed && { opacity: 0.85 },
                saving && { opacity: 0.5 },
              ]}
              disabled={saving}
              onPress={handleLinkGoogle}
            >
              <Ionicons
                name="logo-google"
                size={16}
                color="#ffffff"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.linkGoogleButtonText}>
                Link Google Account
              </Text>
            </Pressable>
          )}
        </View>

        {/* Demographics Card */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>Personal Information</Text>

          {/* Date of Birth */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Date of Birth (Must be 12+)</Text>
            <Pressable onPress={() => setShowDatePicker(true)}>
              <View style={styles.selectTrigger}>
                <Text
                  style={[
                    styles.selectTriggerText,
                    !dateOfBirth && styles.placeholderText,
                  ]}
                >
                  {dateOfBirth || 'Select Date of Birth'}
                </Text>
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color={theme.ink2}
                />
              </View>
            </Pressable>
            {dateOfBirth && computeAgeInfo(dateOfBirth) && (
              <View style={styles.ageBadgeRow}>
                <Ionicons name="time-outline" size={14} color={theme.saffronLift} style={{ marginRight: 4 }} />
                <Text style={styles.ageBadgeText}>
                  {computeAgeInfo(dateOfBirth)!.age} years old ({computeAgeInfo(dateOfBirth)!.bracket} bracket)
                </Text>
              </View>
            )}
            {showDatePicker && (
              <DateTimePicker
                value={dateOfBirth ? new Date(dateOfBirth) : maxDate}
                mode="date"
                display="default"
                maximumDate={maxDate}
                onChange={onDateChange}
              />
            )}
          </View>

          {/* Gender — strictly 3 options */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Gender (Optional)</Text>
            <View style={styles.genderRow}>
              {GENDER_OPTIONS.map((g) => {
                const isSelected = gender === g.value;
                return (
                  <Pressable
                    key={g.value}
                    onPress={() => setGender(isSelected ? '' : g.value)}
                    style={[
                      styles.genderChip,
                      isSelected && styles.genderChipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.genderChipText,
                        isSelected && styles.genderChipTextSelected,
                      ]}
                    >
                      {g.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* State Picker */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>State / UT</Text>
            <Pressable onPress={() => setStatePickerOpen(true)}>
              <View style={styles.selectTrigger}>
                <Text
                  style={[
                    styles.selectTriggerText,
                    !selectedStateName && styles.placeholderText,
                  ]}
                >
                  {selectedStateName || 'Select State'}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={theme.ink3}
                />
              </View>
            </Pressable>
          </View>

          {/* City Picker */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>City / Town</Text>
            <Pressable
              onPress={() => {
                if (!selectedStateCode) {
                  Alert.alert('Select State First', 'Please select your state before choosing a city.');
                  return;
                }
                setCityPickerOpen(true);
              }}
            >
              <View
                style={[
                  styles.selectTrigger,
                  !selectedStateCode && styles.selectTriggerDisabled,
                ]}
              >
                <Text
                  style={[
                    styles.selectTriggerText,
                    !selectedCityName && styles.placeholderText,
                  ]}
                >
                  {selectedCityName ||
                    (selectedStateCode ? 'Select City' : 'Select state first')}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={18}
                  color={theme.ink3}
                />
              </View>
            </Pressable>
          </View>
        </View>

        {/* Public Leaderboard Card */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>Public Presence</Text>
          <Pressable
            style={styles.consentRow}
            onPress={() => setPublicLeaderboard((v) => !v)}
          >
            <View
              style={[
                styles.checkbox,
                publicLeaderboard && styles.checkboxActive,
              ]}
            >
              {publicLeaderboard && (
                <Ionicons name="checkmark" size={14} color="#ffffff" />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.consentTitle}>
                Show contribution totals on public leaderboard
              </Text>
              <Text style={styles.consentDescription}>
                If enabled, your display name and kilometers mapped will appear on the public website ranking.
              </Text>
            </View>
          </Pressable>
        </View>

        {/* Error message */}
        {error && <Text style={styles.errorText}>{error}</Text>}

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <Pressable
            style={styles.saveButton}
            disabled={saving}
            onPress={handleSave}
          >
            {saving ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.saveButtonText}>
                {isInitialSetup ? 'Save & Start Exploring' : 'Save Profile'}
              </Text>
            )}
          </Pressable>

          {isInitialSetup && (
            <Pressable
              style={styles.skipButton}
              onPress={onCancel}
            >
              <Text style={styles.skipButtonText}>Skip for now & start exploring</Text>
            </Pressable>
          )}

          {!isInitialSetup && (
            <Pressable
              style={styles.feedbackButton}
              onPress={() => setFeedbackOpen(true)}
            >
              <Text style={styles.feedbackButtonText}>Send Feedback / Bug Report</Text>
            </Pressable>
          )}

          {!isInitialSetup && (
            <View style={styles.footerLinks}>
              <Pressable onPress={onLogout} style={styles.footerLinkButton}>
                <Text style={styles.logoutText}>Log Out</Text>
              </Pressable>

              <Text style={styles.footerSeparator}>•</Text>

              <Pressable onPress={confirmDelete} style={styles.footerLinkButton}>
                <Text style={styles.deleteText}>Delete Account</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Modals */}
        <SearchModalPicker
          visible={statePickerOpen}
          title="Select State / UT"
          searchPlaceholder="Search state or territory..."
          items={stateItems}
          selectedValue={selectedStateCode}
          onSelect={(code) => {
            setSelectedStateCode(code);
            setSelectedCityName(null);
          }}
          onClose={() => setStatePickerOpen(false)}
        />

        <SearchModalPicker
          visible={cityPickerOpen}
          title="Select City / District"
          searchPlaceholder="Search city in selected state..."
          items={cityItems}
          selectedValue={selectedCityName}
          onSelect={(name) => setSelectedCityName(name)}
          onClose={() => setCityPickerOpen(false)}
        />

        <FeedbackModal
          visible={feedbackOpen}
          onClose={() => setFeedbackOpen(false)}
          user={user}
        />

        <AuthModal
          visible={phoneModalOpen}
          onClose={() => setPhoneModalOpen(false)}
          onVerified={handleLinkPhone}
          title="Link Mobile Number"
          subtitle="Enter your 10-digit mobile number to link to this contributor profile."
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  scrollContainer: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) + 12 : 12,
    paddingBottom: 40,
    gap: 14,
    width: '100%',
  },
  header: {
    gap: 6,
    marginBottom: 4,
    width: '100%',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
    color: theme.ink,
    marginTop: 2,
  },
  cancelPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: theme.bg3,
    borderWidth: 1,
    borderColor: theme.line,
  },
  cancelPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.ink2,
  },
  contributorCard: {
    width: '100%',
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.xl,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: theme.saffronTint,
    borderWidth: 1.5,
    borderColor: theme.saffronDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '900',
    color: theme.saffronLift,
  },
  contributorInfo: {
    flex: 1,
    gap: 2,
  },
  contributorName: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.ink,
  },
  contributorUsername: {
    fontSize: 13,
    color: theme.ink2,
    fontWeight: '600',
  },
  idBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  idBadgeLabel: {
    fontSize: 11,
    color: theme.ink3,
    fontWeight: '700',
  },
  idBadgeValue: {
    fontSize: 11,
    color: theme.ink2,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    flexShrink: 1,
  },
  sectionCard: {
    width: '100%',
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.lg,
    padding: 16,
    gap: 12,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: theme.saffron,
    marginBottom: 2,
  },
  fieldGroup: {
    gap: 6,
    width: '100%',
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  shuffleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.bg3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: theme.lineStrong,
  },
  shuffleButtonText: {
    color: theme.saffronLift,
    fontSize: 11,
    fontWeight: '700',
  },
  usernameInputWrapper: {
    position: 'relative',
    width: '100%',
    justifyContent: 'center',
  },
  usernamePrefix: {
    position: 'absolute',
    left: 14,
    zIndex: 1,
    color: theme.ink3,
    fontSize: 15,
    fontWeight: '700',
  },
  usernameInput: {
    paddingLeft: 30,
    paddingRight: 40,
  },
  usernameCheckIcon: {
    position: 'absolute',
    right: 12,
    top: 13,
    zIndex: 1,
  },
  usernameStatusAvailable: {
    color: theme.green,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  usernameStatusTaken: {
    color: theme.warn,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  usernameStatusCurrent: {
    color: theme.saffronLift,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  suggestionChipsContainer: {
    marginTop: 6,
    gap: 4,
  },
  suggestionsHeader: {
    color: theme.ink3,
    fontSize: 11,
    fontWeight: '600',
  },
  suggestionChipsScroll: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
  },
  suggestionChip: {
    backgroundColor: theme.bg3,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  suggestionChipActive: {
    borderColor: theme.saffronDeep,
    backgroundColor: theme.saffronTint,
  },
  suggestionChipText: {
    color: theme.ink2,
    fontSize: 12,
    fontWeight: '600',
  },
  suggestionChipTextActive: {
    color: theme.saffronLift,
    fontWeight: '700',
  },
  linkedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  linkedTextWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  linkedInputText: {
    color: theme.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  verifiedBadge: {
    backgroundColor: '#13281a',
    borderWidth: 1,
    borderColor: '#2ecc71',
    borderRadius: radii.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  verifiedBadgeText: {
    color: '#2ecc71',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  linkPhoneButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#181e26',
    borderWidth: 1,
    borderColor: '#2d3a4d',
    borderRadius: radii.md,
    paddingVertical: 12,
    marginTop: 6,
  },
  linkPhoneButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  ageBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  ageBadgeText: {
    color: theme.saffronLift,
    fontSize: 12,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: theme.ink2,
  },
  input: {
    width: '100%',
    backgroundColor: theme.bg3,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.md,
    color: theme.ink,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  inputDisabled: {
    backgroundColor: theme.bg,
    borderColor: theme.line,
  },
  disabledInputText: {
    color: theme.ink3,
    fontSize: 14,
  },
  linkGoogleButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#161A20',
    borderWidth: 1,
    borderColor: '#2D3542',
    borderRadius: radii.md,
    paddingVertical: 12,
    marginTop: 6,
  },
  linkGoogleButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  selectTrigger: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.bg3,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  selectTriggerDisabled: {
    opacity: 0.45,
  },
  selectTriggerText: {
    fontSize: 15,
    color: theme.ink,
    fontWeight: '500',
  },
  placeholderText: {
    color: theme.ink3,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  genderChip: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: radii.md,
    backgroundColor: theme.bg3,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderChipSelected: {
    borderColor: theme.saffronDeep,
    backgroundColor: theme.saffronTint,
  },
  genderChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.ink2,
    textAlign: 'center',
  },
  genderChipTextSelected: {
    color: theme.saffronLift,
    fontWeight: '800',
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    width: '100%',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: theme.lineStrong,
    backgroundColor: theme.bg3,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxActive: {
    backgroundColor: theme.saffronDeep,
    borderColor: theme.saffronDeep,
  },
  consentTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.ink,
    lineHeight: 18,
  },
  consentDescription: {
    fontSize: 12,
    color: theme.ink3,
    lineHeight: 16,
    marginTop: 4,
  },
  errorText: {
    color: theme.danger,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  actionsContainer: {
    gap: 12,
    marginTop: 4,
    width: '100%',
  },
  saveButton: {
    width: '100%',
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
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  skipButton: {
    width: '100%',
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radii.full,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipButtonText: {
    color: theme.ink2,
    fontSize: 14,
    fontWeight: '700',
  },
  feedbackButton: {
    width: '100%',
    backgroundColor: theme.bg2,
    borderWidth: 1,
    borderColor: theme.lineStrong,
    borderRadius: radii.full,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackButtonText: {
    color: theme.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 4,
  },
  footerLinkButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  footerSeparator: {
    color: theme.lineStrong,
    fontSize: 14,
  },
  logoutText: {
    color: theme.saffronLift,
    fontSize: 14,
    fontWeight: '700',
  },
  deleteText: {
    color: theme.danger,
    fontSize: 14,
    fontWeight: '700',
  },
});
