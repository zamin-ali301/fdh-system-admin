// screens/hospitalAdmin/MyCasesScreen.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useLang } from '../../context/LangContext';

const API_BASE = 'http://68.178.167.169/fdh';
const API_VERSION = '1';

interface CaseItem {
  caseId: string;
  patientName?: string;
  patientFhirId?: number;
  patientUserId?: string;
  admissionId?: string;
  createdAt?: string;
  status?: string;
  caseType?: string; // "Indoor" | "Outdoor" style flag if present
}

const AVATAR_COLORS = ['#6c63d6', '#e67e22', '#2ecc71', '#e74c3c', '#3498db', '#9b59b6'];

function initialsFor(name?: string) {
  if (!name) return '?';
  return name.trim().charAt(0).toUpperCase();
}

function colorFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function formatAdmissionTime(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function elapsedSince(iso?: string) {
  if (!iso) return '';
  const start = new Date(iso).getTime();
  const now = Date.now();
  const diffMs = Math.max(0, now - start);
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  return `${days} days ${hours}h`;
}

export default function MyCasesScreen() {
  const navigation = useNavigation<any>();
  const { theme, colors } = useLang();
  const isDark = theme === 'dark';
  const s = styles(colors, isDark);

  const [tab, setTab] = useState<'indoor' | 'outdoor'>('indoor');
  const [indoorCases, setIndoorCases] = useState<CaseItem[]>([]);
  const [outdoorCases, setOutdoorCases] = useState<CaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);

  const getHeaders = async () => {
    const token = await AsyncStorage.getItem('fdh_access_token');
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ApplicationId: '1',
    };
  };

  const fetchMyCases = useCallback(async () => {
    try {
      const headers = await getHeaders();
      const hospitalOrgFhirId = await AsyncStorage.getItem('fdh_org_fhir_id');

      // NOTE: this previously also sent `patientUserId` (the logged-in staff
      // member's own user id), which scoped /InsuranceCase/list down to that
      // one patient's cases instead of every case at the hospital. The list
      // endpoint only supports filtering by patientUserId, corporateOrgFhirId,
      // hospitalOrgFhirId, status, and search — there's no "assigned to me"
      // filter — so for a hospital-wide case list we scope by
      // hospitalOrgFhirId only.
      const params = new URLSearchParams({
        page: '1',
        pageSize: '100',
      });
      if (hospitalOrgFhirId) params.append('hospitalOrgFhirId', hospitalOrgFhirId);

      const res = await fetch(
        `${API_BASE}/api/v${API_VERSION}/InsuranceCase/list?${params.toString()}`,
        { headers }
      );
      const data = await res.json();
      const allCases: CaseItem[] = data?.items ?? data ?? [];

      const indoor = allCases.filter(
        (c) => (c.caseType || '').toLowerCase() !== 'outdoor' && c.status !== 'Closed'
      );
      const outdoor = allCases.filter(
        (c) => (c.caseType || '').toLowerCase() === 'outdoor' && c.status !== 'Closed'
      );

      setIndoorCases(indoor);
      setOutdoorCases(outdoor);
    } catch (e) {
      console.warn('Failed to load cases', e);
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    fetchMyCases();
  }, [fetchMyCases]);

  const handleSync = () => {
    setSyncing(true);
    fetchMyCases();
  };

  const handleViewDetails = (item: CaseItem) => {
    navigation.navigate('CaseDetails', { caseId: item.caseId });
  };

  const handleCloseCase = (item: CaseItem) => {
    Alert.alert(
      'Close Case',
      `Are you sure you want to close the case for ${item.patientName || 'this patient'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close Case',
          style: 'destructive',
          onPress: async () => {
            try {
              setClosingId(item.caseId);
              const headers = await getHeaders();
              const res = await fetch(
                `${API_BASE}/api/v${API_VERSION}/InsuranceCase/${item.caseId}/encounter/end`,
                { method: 'POST', headers }
              );
              if (!res.ok) throw new Error('Failed to close case.');
              await fetchMyCases();
            } catch (e: any) {
              Alert.alert('Error', e?.message || 'Something went wrong while closing the case.');
            } finally {
              setClosingId(null);
            }
          },
        },
      ]
    );
  };

  const activeList = tab === 'indoor' ? indoorCases : outdoorCases;

  const renderCase = ({ item }: { item: CaseItem }) => {
    const avatarBg = colorFor(item.caseId);
    const isClosing = closingId === item.caseId;
    return (
      <View style={s.card}>
        <View style={s.cardHeaderRow}>
          <View style={[s.avatar, { backgroundColor: avatarBg }]}>
            <Text style={s.avatarText}>{initialsFor(item.patientName)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.patientName}>{item.patientName || 'Unknown Patient'}</Text>
            <Text style={s.infoLine}>
              <Text style={s.infoLabel}>Patient ID: </Text>
              {item.patientFhirId ?? '—'}
            </Text>
            <Text style={s.infoLine}>
              <Text style={s.infoLabel}>Admission ID: </Text>
              {item.admissionId ?? '—'}
            </Text>
            <Text style={s.infoLine}>
              <Text style={s.infoLabel}>Admission Time: </Text>
              <Text style={s.infoValueLink}>{formatAdmissionTime(item.createdAt)}</Text>
            </Text>
          </View>
        </View>

        <Text style={s.statusLine}>
          Status: <Text style={s.statusValue}>{elapsedSince(item.createdAt)}</Text>
        </Text>

        <TouchableOpacity style={s.viewDetailsBtn} onPress={() => handleViewDetails(item)}>
          <Text style={s.viewDetailsText}>View Details</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.closeCaseBtn, isClosing && { opacity: 0.6 }]}
          onPress={() => handleCloseCase(item)}
          disabled={isClosing}
        >
          {isClosing ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={s.closeCaseText}>Close Case</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={s.container}>
      {/* Header — matches PreIntimationStatusScreen / RequestWithdrawalScreen / HospitalWalletScreen */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={18} color={colors.primary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>My Patient Cases</Text>
          <Text style={s.headerSub}>Indoor and outdoor cases for your hospital</Text>
        </View>
      </View>

      <View style={s.tabsRow}>
        <TouchableOpacity style={s.tabBtn} onPress={() => setTab('indoor')}>
          <Text style={[s.tabText, tab === 'indoor' && s.tabTextActive]}>
            Indoor Patients ({indoorCases.length})
          </Text>
          {tab === 'indoor' && <View style={s.tabUnderline} />}
        </TouchableOpacity>
        <TouchableOpacity style={s.tabBtn} onPress={() => setTab('outdoor')}>
          <Text style={[s.tabText, tab === 'outdoor' && s.tabTextActive]}>
            Outdoor Patients ({outdoorCases.length})
          </Text>
          {tab === 'outdoor' && <View style={s.tabUnderline} />}
        </TouchableOpacity>
      </View>
      <View style={s.tabsDivider} />

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : activeList.length === 0 ? (
        <Text style={s.emptyText}>
          No {tab === 'indoor' ? 'indoor' : 'outdoor'} patient cases assigned.
        </Text>
      ) : (
        <FlatList
          data={activeList}
          keyExtractor={(item) => item.caseId}
          renderItem={renderCase}
          contentContainerStyle={{ padding: 16 }}
          refreshing={syncing}
          onRefresh={handleSync}
        />
      )}
    </View>
  );
}

function styles(colors: any, isDark: boolean) {
  const PRIMARY = colors?.primary ?? '#1a3a8f';
  const TEXT = colors?.text ?? (isDark ? '#F1F5F9' : '#111827');
  const MUTED = colors?.textMuted ?? (isDark ? '#64748B' : '#6B7280');
  const BG = colors?.background ?? (isDark ? '#0D1117' : '#fff');
  const SURFACE = isDark ? '#1E293B' : '#fff';
  const BORDER = isDark ? '#273449' : '#E5E7EB';

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: BG },

    // Header — matches PreIntimationStatusScreen / RequestWithdrawalScreen / HospitalWalletScreen
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: SURFACE,
      borderBottomWidth: 1,
      borderBottomColor: BORDER,
    },
    backBox: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: PRIMARY + '18',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: { fontSize: 15, fontWeight: '700', color: TEXT },
    headerSub: { fontSize: 11, color: MUTED, marginTop: 1 },

    tabsRow: { flexDirection: 'row', paddingHorizontal: 16, marginTop: 18 },
    tabBtn: { marginRight: 28 },
    tabText: { fontSize: 13, color: MUTED, paddingBottom: 8 },
    tabTextActive: { color: PRIMARY, fontWeight: '700' },
    tabUnderline: { height: 2, backgroundColor: PRIMARY, marginTop: -8, borderRadius: 1 },
    tabsDivider: { height: 1, backgroundColor: BORDER, marginHorizontal: 16 },

    emptyText: { textAlign: 'center', color: MUTED, marginTop: 40, fontSize: 13 },

    card: {
      backgroundColor: SURFACE,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: BORDER,
      padding: 16,
      marginBottom: 16,
      shadowColor: '#000',
      shadowOpacity: 0.04,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    cardHeaderRow: { flexDirection: 'row', marginBottom: 10 },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },
    patientName: { fontSize: 14, fontWeight: '700', color: TEXT, marginBottom: 3 },
    infoLine: { fontSize: 12, color: TEXT, marginBottom: 2 },
    infoLabel: { fontWeight: '700', color: TEXT },
    infoValueLink: { color: '#3a6bd6' },

    statusLine: { fontSize: 12, color: TEXT, marginBottom: 12 },
    statusValue: { color: '#1e8e3e', fontWeight: '700' },

    viewDetailsBtn: {
      borderWidth: 1,
      borderColor: BORDER,
      borderRadius: 6,
      paddingVertical: 10,
      alignItems: 'center',
      marginBottom: 10,
      backgroundColor: isDark ? '#111827' : '#f7f7f7',
    },
    viewDetailsText: { fontSize: 13, fontWeight: '600', color: MUTED },

    closeCaseBtn: {
      backgroundColor: '#e74c3c',
      borderRadius: 6,
      paddingVertical: 12,
      alignItems: 'center',
    },
    closeCaseText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  });
}