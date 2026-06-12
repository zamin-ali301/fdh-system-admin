import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

const API_BASE_URL = 'http://68.178.167.169/fdh';

// TODO: confirm exact path/method/body shape against Swagger once available.
const OTP_BYPASS_ENDPOINT = `${API_BASE_URL}/admin/otp/bypass`;

const readErr = async (response: Response): Promise<string> => {
  try {
    const data = await response.json();
    return data?.message || data?.error || `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
};

export default function OtpBypassScreen() {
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

      const response = await fetch(OTP_BYPASS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        // TODO: confirm field name(s) expected by the API (e.g. fdhId vs userId vs fdh_id)
        body: JSON.stringify({ fdhId: trimmedId }),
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
    <ScrollView style={styles.screen} contentContainerStyle={styles.contentContainer}>
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>OTP Bypass</Text>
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
            Enter the exact FDH ID of the user whose OTP verification you want to bypass.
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
  );
}

const styles = StyleSheet.create({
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
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: '700' },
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
    backgroundColor: '#9CA3AF',
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bypassButtonDisabled: { opacity: 0.6 },
  bypassButtonText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  clearButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingVertical: 13,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButtonText: { color: '#374151', fontWeight: '600', fontSize: 14 },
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
