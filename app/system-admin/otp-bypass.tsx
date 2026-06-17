import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';

const API_BASE_URL = 'http://68.178.167.169/fdh';
const API_VERSION = '1';

// Matches Swagger: PUT /api/v{version}/SystemAdmin/BypassOtpVerification/{username}
// "By Pass OTP verification for a user by username" — username is the FDH ID, passed as a path param.
// There is no request body for this endpoint.
const buildOtpBypassUrl = (username: string) =>
  `${API_BASE_URL}/api/v${API_VERSION}/SystemAdmin/BypassOtpVerification/${encodeURIComponent(username)}`;

const readErr = async (response: Response): Promise<string> => {
  try {
    const data = await response.json();
    return data?.message || data?.error || data?.title || `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
};

export default function OtpBypassScreen() {
  const navigation = useNavigation<any>();
  const [fdhId, setFdhId] = useState('');
  const [loading, setLoading] = useState(false);

  const handleClear = () => {
    if (loading) return;
    setFdhId('');
  };

  const handleBypassOtp = async () => {
    const trimmedId = fdhId.trim();
    if (!trimmedId) {
      Alert.alert('Validation Error', 'Please enter an FDH ID.');
      return;
    }

    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('fdh_access_token');

      // The FDH ID is used as the username in this endpoint — no separate
      // "search user by FDH ID" lookup is needed or exposed for this action.
      const response = await fetch(buildOtpBypassUrl(trimmedId), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errMsg = await readErr(response);
        Alert.alert('Error', errMsg);
        return;
      }

      Alert.alert('Success', `OTP verification has been bypassed for ${trimmedId}.`);
      setFdhId('');
    } catch (err) {
      Alert.alert('Error', 'Something went wrong. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const isDisabled = !fdhId.trim() || loading;

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* ── Header — matches Panel/Insurance screen pattern ── */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={22} color="#0b0860" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>OTP Bypass</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            Bypass OTP verification for users
          </Text>
        </View>
      </View>

      <ScrollView style={styles.screen} contentContainerStyle={styles.contentContainer}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.headerTitleCard}>OTP Bypass</Text>
            <Text style={styles.headerSubtitle}>Bypass OTP verification for users</Text>
          </View>

          <View style={styles.body}>
            <View style={styles.infoBox}>
              <Text style={styles.infoIcon}>ℹ️</Text>
              <Text style={styles.infoText}>
                <Text style={styles.infoBold}>Important: </Text>
                This action will bypass the OTP verification process for the specified user. Use
                this feature carefully and only when necessary. The user will be able to complete
                their authentication without entering an OTP code.
              </Text>
            </View>

            <Text style={styles.label}>
              FDH ID <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Enter FDH ID (e.g., FDHID123)"
              placeholderTextColor="#9CA3AF"
              value={fdhId}
              onChangeText={setFdhId}
              autoCapitalize="characters"
              editable={!loading}
            />
            <Text style={styles.helperText}>
              Enter the exact FDH ID (username) of the user whose OTP verification you want to
              bypass.
            </Text>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.bypassButton, isDisabled && styles.bypassButtonDisabled]}
                onPress={handleBypassOtp}
                disabled={isDisabled}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.bypassButtonText}>Bypass OTP</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.clearButton}
                onPress={handleClear}
                disabled={loading}
                activeOpacity={0.8}
              >
                <Text style={styles.clearButtonText}>Clear</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.securityBox}>
              <Text style={styles.securityIcon}>⚠️</Text>
              <Text style={styles.securityText}>
                <Text style={styles.securityBold}>Security Note: </Text>
                This action is logged and monitored. Only bypass OTP verification for legitimate
                reasons such as user support requests or emergency situations.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#fff' },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#fff',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  headerSub: { fontSize: 11, color: '#9CA3AF', marginTop: 1 },

  screen: { flex: 1, backgroundColor: '#F3F4F6' },
  contentContainer: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  header: {
    backgroundColor: '#6D5BD0',
    paddingVertical: 26,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  headerTitleCard: { color: '#fff', fontSize: 20, fontWeight: '700' },
  headerSubtitle: { color: '#E5E0FA', fontSize: 13, marginTop: 4 },
  body: { padding: 16 },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
  },
  infoIcon: { marginRight: 8, fontSize: 14, marginTop: 1 },
  infoText: { flex: 1, color: '#1E3A8A', fontSize: 13, lineHeight: 18 },
  infoBold: { fontWeight: '700' },
  label: { fontSize: 14, fontWeight: '600', color: '#111827', marginBottom: 6 },
  required: { color: '#DC2626' },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
  },
  helperText: { fontSize: 12, color: '#6B7280', marginTop: 6, marginBottom: 20 },
  buttonRow: { flexDirection: 'row', gap: 10 },
  bypassButton: {
    flex: 1,
    backgroundColor: '#89a8c7',
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bypassButtonDisabled: { opacity: 0.5 },
  bypassButtonText: { color: '#00549A', fontWeight: '600', fontSize: 14 },
  clearButton: {
    backgroundColor: '#FCA5A5',
    borderWidth: 0.5,
    borderColor: '#FCA5A5',
    borderRadius: 8,
    paddingVertical: 13,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButtonText: { color: '#B91C1C', fontWeight: '600', fontSize: 14 },
  securityBox: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 20,
  },
  securityIcon: { marginRight: 8, fontSize: 14, marginTop: 1 },
  securityText: { flex: 1, color: '#92400E', fontSize: 13, lineHeight: 18 },
  securityBold: { fontWeight: '700' },
});