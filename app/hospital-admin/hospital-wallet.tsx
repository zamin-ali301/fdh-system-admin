// screens/hospitalAdmin/HospitalWalletScreen.tsx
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

interface WalletTransactionItem {
  transactionId: string;
  transactionType: string | null;
  status: string | null;
  amount: number;
  currency: string | null;
  notes: string | null;
  direction: 'credit' | 'debit' | string | null;
  flowType: string | null;
  submittedDate: string;
}

export default function HospitalWalletScreen() {
  const navigation = useNavigation();
  const { t, theme, colors } = useLang();
  const isDark = theme === 'dark';
  const s = styles(colors, isDark);

  const [hospitalName, setHospitalName] = useState('');
  const [walletId, setWalletId] = useState<string | null>(null);
  const [available, setAvailable] = useState<number | null>(null);
  const [balanceVisible, setBalanceVisible] = useState(false);
  const [balanceLoading, setBalanceLoading] = useState(true);

  const [transactions, setTransactions] = useState<WalletTransactionItem[]>([]);
  const [txLoading, setTxLoading] = useState(true);
  const [txPage, setTxPage] = useState(1);
  const [txTotal, setTxTotal] = useState(0);
  const pageSize = 20;

  const getHeaders = async () => {
    const token = await AsyncStorage.getItem('fdh_access_token');
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ApplicationId: '1',
    };
  };

  const loadHospitalName = useCallback(async () => {
    const name = await AsyncStorage.getItem('fdh_org_name');
    setHospitalName(name || 'Hospital');
  }, []);

  const fetchBalance = useCallback(async () => {
    try {
      setBalanceLoading(true);
      const orgRef = await AsyncStorage.getItem('fdh_org_fhir_ref');
      if (!orgRef) return;
      const headers = await getHeaders();
      const res = await fetch(
        `${API_BASE}/api/v${API_VERSION}/Wallet/corporates/balances?fhirOrganizationRef=${encodeURIComponent(
          orgRef
        )}`,
        { headers }
      );
      const data = await res.json();
      setWalletId(data?.cash?.walletId ?? null);
      setAvailable(data?.cash?.available ?? 0);
    } catch (e) {
      console.warn('Failed to load wallet balance', e);
    } finally {
      setBalanceLoading(false);
    }
  }, []);

  // Fetch a page of the transaction history. Page 1 replaces the list,
  // subsequent pages are appended (functional update, so it's safe to
  // fire even if txPage/transactions haven't settled yet).
  const fetchTransactions = useCallback(async (id: string, page = 1) => {
    try {
      setTxLoading(true);
      const headers = await getHeaders();
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      const res = await fetch(`${API_BASE}/api/v${API_VERSION}/Wallet/${id}/transactions?${params}`, {
        headers,
      });
      const data = await res.json();
      const newItems: WalletTransactionItem[] = data?.items ?? [];

      setTransactions((prev) => (page === 1 ? newItems : [...prev, ...newItems]));
      setTxTotal(data?.total ?? 0);
      setTxPage(page);
    } catch (e) {
      console.warn('Failed to load transactions', e);
    } finally {
      setTxLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHospitalName();
    fetchBalance();
  }, [loadHospitalName, fetchBalance]);

  useEffect(() => {
    if (walletId) {
      fetchTransactions(walletId, 1);
    }
  }, [walletId, fetchTransactions]);

  const loadMore = () => {
    if (!walletId || txLoading || transactions.length >= txTotal) return;
    fetchTransactions(walletId, txPage + 1);
  };

  const handleDownload = () => {
    // Hook this up to a CSV export endpoint / share sheet once available.
    Alert.alert('Download', 'Transaction history export is not yet wired to an endpoint.');
  };

  const formatDate = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const isCredit = (item: WalletTransactionItem) =>
    (item.direction || '').toLowerCase() === 'credit' ||
    (item.direction || '').toLowerCase() === 'in';

  const renderTransaction = ({ item }: { item: WalletTransactionItem }) => {
    const credit = isCredit(item);
    return (
      <View style={s.txRow}>
        <View style={[s.txIcon, { backgroundColor: credit ? '#2ecc71' : '#e74c3c' }]}>
          <Icon name={credit ? 'arrow-up' : 'arrow-down'} size={14} color="#fff" />
        </View>

        <View style={s.txTextBlock}>
          <Text style={[s.txAmount, { color: credit ? '#2ecc71' : '#e74c3c' }]}>
            {credit ? '+' : '-'} PKR {item.amount.toLocaleString()}
          </Text>
          <Text style={s.txNote} numberOfLines={1}>
            {item.notes || item.flowType || item.transactionType || ''}
          </Text>
        </View>

        <View style={s.txStatusBlock}>
          <Text style={s.txStatus}>{item.status?.toLowerCase() || 'completed'}</Text>
          <Text style={s.txDate}>{formatDate(item.submittedDate)}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={s.container}>
      {/* Header — matches PreIntimationStatusScreen / RequestWithdrawalScreen */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={18} color={colors.primary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Hospital Wallet</Text>
          <Text style={s.headerSub}>Balance and transaction history for {hospitalName || 'your hospital'}</Text>
        </View>
      </View>

      <View style={s.body}>
        {/* Account balance card */}
        <View style={s.balanceCard}>
          <Text style={s.balanceLabel}>Account Balance</Text>
          <View style={s.balanceRow}>
            {balanceLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : balanceVisible ? (
              <Text style={s.balanceValue}>
                {available !== null ? available.toLocaleString() : '—'}
              </Text>
            ) : (
              <Text style={s.balanceDots}>{'\u25CF'.repeat(7)}</Text>
            )}
            <TouchableOpacity onPress={() => setBalanceVisible((v) => !v)} style={s.eyeBtn}>
              <Icon name={balanceVisible ? 'eye-off-outline' : 'eye-outline'} size={16} color="#555" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Transaction history */}
        <View style={s.historyCard}>
          <View style={s.historyHeaderRow}>
            <Text style={s.historyTitle}>Transaction History</Text>
            <TouchableOpacity style={s.downloadBtn} onPress={handleDownload}>
              <Icon name="download-outline" size={13} color="#fff" style={{ marginRight: 4 }} />
              <Text style={s.downloadBtnText}>Download</Text>
            </TouchableOpacity>
          </View>

          {txLoading && transactions.length === 0 ? (
            <ActivityIndicator style={{ marginVertical: 24 }} color={colors.primary} />
          ) : transactions.length === 0 ? (
            <Text style={s.emptyText}>No transactions yet.</Text>
          ) : (
            <FlatList
              data={transactions}
              keyExtractor={(item) => item.transactionId}
              renderItem={renderTransaction}
              style={s.txList}
              persistentScrollbar
              onEndReachedThreshold={0.3}
              onEndReached={loadMore}
              ItemSeparatorComponent={() => <View style={s.separator} />}
              ListFooterComponent={
                txLoading && transactions.length > 0 ? (
                  <ActivityIndicator style={{ marginVertical: 12 }} color={colors.primary} />
                ) : null
              }
            />
          )}
        </View>
      </View>
    </View>
  );
}

function styles(colors: any, isDark: boolean) {
  const PRIMARY = colors?.primary ?? '#1a3a8f';
  const TEXT = colors?.text ?? (isDark ? '#F1F5F9' : '#111827');
  const MUTED = colors?.textMuted ?? (isDark ? '#64748B' : '#6B7280');
  const BG = colors?.background ?? (isDark ? '#0D1117' : '#fff');
  const SURFACE = isDark ? '#1E293B' : '#fff';
  const BORDER = isDark ? '#273449' : '#5b9bf0';
  const PANEL_BG = isDark ? '#111827' : '#f0f2f5';
  const PANEL_BORDER = isDark ? '#273449' : '#5b9bf0';

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: BG },

    // Header — matches PreIntimationStatusScreen / RequestWithdrawalScreen
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: SURFACE,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#273449' : '#E5E7EB',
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

    body: { flex: 1, padding: 16 },

    balanceCard: {
      borderWidth: 1,
      borderColor: BORDER,
      borderRadius: 8,
      padding: 16,
      marginBottom: 20,
      backgroundColor: SURFACE,
    },
    balanceLabel: { fontSize: 13, fontWeight: '700', color: TEXT, marginBottom: 8 },
    balanceRow: { flexDirection: 'row', alignItems: 'center' },
    balanceDots: { fontSize: 14, letterSpacing: 3, color: TEXT, marginRight: 10 },
    balanceValue: { fontSize: 18, fontWeight: '700', color: PRIMARY, marginRight: 10 },
    eyeBtn: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: '#ddd',
      justifyContent: 'center',
      alignItems: 'center',
    },

    historyCard: {
      flex: 1,
      backgroundColor: PANEL_BG,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: PANEL_BORDER,
      padding: 14,
    },
    historyHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    historyTitle: { fontSize: 14, fontWeight: '700', color: TEXT },
    downloadBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: PRIMARY,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 5,
    },
    downloadBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },

    txList: { maxHeight: 260 },
    txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
    txIcon: {
      width: 26,
      height: 26,
      borderRadius: 13,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 10,
    },
    txTextBlock: { flex: 1 },
    txAmount: { fontSize: 12, fontWeight: '700' },
    txNote: { fontSize: 11, color: MUTED, marginTop: 1 },
    txStatusBlock: { alignItems: 'flex-end' },
    txStatus: { fontSize: 11, fontWeight: '700', color: TEXT },
    txDate: { fontSize: 10, color: '#3a6bd6', marginTop: 1 },
    separator: { height: 1, backgroundColor: isDark ? '#273449' : '#e2e5ee' },
    emptyText: { textAlign: 'center', color: MUTED, paddingVertical: 24, fontSize: 12 },
  });
}