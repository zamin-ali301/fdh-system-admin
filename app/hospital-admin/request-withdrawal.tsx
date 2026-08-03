// screens/hospitalAdmin/RequestWithdrawalScreen.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useLang } from '../../context/LangContext';

const API_BASE = 'http://68.178.167.169/fdh';
const API_VERSION = '1';

type TransferMethod = 'CHEQUE' | 'IBFT';

interface WithdrawalRequestItem {
  withdrawalRequestId: string;
  refId: string;
  amount: number;
  transferMethod: string;
  status: string;
  createdAt: string;
}

interface WalletBalance {
  walletId: string;
  available: number;
  onHold: number;
}

const PAGE_SIZE_OPTIONS = [10, 20, 50];

const statusColors: Record<string, { bg: string; text: string }> = {
  APPROVED: { bg: '#DFF6E3', text: '#1E8E3E' },
  PENDING: { bg: '#FFF4D6', text: '#B7791F' },
  REJECTED: { bg: '#FDE2E1', text: '#C0392B' },
};

export default function RequestWithdrawalScreen() {
  const navigation = useNavigation();
  const { t, theme, colors } = useLang();
  const isDark = theme === 'dark';
  const s = styles(colors, isDark);

  const [fhirOrganizationRef, setFhirOrganizationRef] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletBalance | null>(null);

  // form state
  const [transferMethod, setTransferMethod] = useState<TransferMethod>('CHEQUE');
  const [payeeName, setPayeeName] = useState('');
  const [collectionMethod, setCollectionMethod] = useState('Courier to Registered Address');
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  // IBFT-only fields
  const [bankName, setBankName] = useState('');
  const [accountTitle, setAccountTitle] = useState('');
  const [iban, setIban] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [swiftBic, setSwiftBic] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // recent activity
  const [items, setItems] = useState<WithdrawalRequestItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const getHeaders = async () => {
    const token = await AsyncStorage.getItem('fdh_access_token');
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ApplicationId: '1',
    };
  };

  const loadOrgRef = useCallback(async () => {
    const ref = await AsyncStorage.getItem('fdh_org_fhir_ref');
    setFhirOrganizationRef(ref);
    return ref;
  }, []);

  const fetchWalletBalance = useCallback(async (orgRef: string) => {
    const headers = await getHeaders();
    const res = await fetch(
      `${API_BASE}/api/v${API_VERSION}/Wallet/corporates/balances?fhirOrganizationRef=${encodeURIComponent(
        orgRef
      )}`,
      { headers }
    );
    const data = await res.json();
    setWallet(data?.cash ?? null);
  }, []);

  const fetchRecentActivity = useCallback(
    async (orgRef: string, pageNum = page, size = pageSize) => {
      const headers = await getHeaders();
      const params = new URLSearchParams({
        fhirOrganizationRef: orgRef,
        page: String(pageNum),
        pageSize: String(size),
      });
      const res = await fetch(
        `${API_BASE}/api/v${API_VERSION}/wallet/withdrawals/organization?${params.toString()}`,
        { headers }
      );
      const data = await res.json();
      setItems(data?.items ?? []);
      setTotal(data?.total ?? 0);
    },
    [page, pageSize]
  );

  useEffect(() => {
    (async () => {
      const orgRef = await loadOrgRef();
      if (orgRef) {
        fetchWalletBalance(orgRef);
        fetchRecentActivity(orgRef, 1, pageSize);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (fhirOrganizationRef) {
      fetchRecentActivity(fhirOrganizationRef, page, pageSize);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize]);

  const resetForm = () => {
    setPayeeName('');
    setAmount('');
    setRemarks('');
    setBankName('');
    setAccountTitle('');
    setIban('');
    setBranchCode('');
    setSwiftBic('');
  };

  const validate = (): string | null => {
    const amt = parseFloat(amount);
    if (!amount || isNaN(amt) || amt <= 0) return 'Please enter a valid amount.';
    if (wallet && amt > wallet.available) return 'Amount exceeds available wallet balance.';
    if (transferMethod === 'CHEQUE' && !payeeName.trim()) return 'Payee name is required for cheque.';
    if (transferMethod === 'IBFT') {
      if (!accountTitle.trim()) return 'Account title is required.';
      if (!iban.trim()) return 'IBAN is required.';
      if (!bankName.trim()) return 'Bank name is required.';
    }
    return null;
  };

  const handleInitiateRelease = async () => {
    const error = validate();
    if (error) {
      Alert.alert('Missing information', error);
      return;
    }
    if (!fhirOrganizationRef) {
      Alert.alert('Error', 'Hospital organization reference not found.');
      return;
    }

    try {
      setSubmitting(true);
      const headers = await getHeaders();
      const body = {
        fhirOrganizationRef,
        amount: parseFloat(amount),
        transferMethod,
        payeeName: payeeName || undefined,
        collectionMethod: collectionMethod || undefined,
        bankName: bankName || undefined,
        accountTitle: accountTitle || undefined,
        iban: iban || undefined,
        branchCode: branchCode || undefined,
        swiftBic: swiftBic || undefined,
        note: remarks || undefined,
      };

      const res = await fetch(`${API_BASE}/api/v${API_VERSION}/wallet/withdrawals/request`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || errData?.title || 'Failed to submit withdrawal request.');
      }

      Alert.alert('Success', 'Withdrawal request submitted for approval.');
      resetForm();
      fetchWalletBalance(fhirOrganizationRef);
      setPage(1);
      fetchRecentActivity(fhirOrganizationRef, 1, pageSize);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const renderStatus = (status: string) => {
    const colorsPill = statusColors[status?.toUpperCase()] ?? { bg: '#EEE', text: '#555' };
    return (
      <View style={[s.statusPill, { backgroundColor: colorsPill.bg }]}>
        <Text style={[s.statusText, { color: colorsPill.text }]}>{status}</Text>
      </View>
    );
  };

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={18} color={colors.primary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Request Withdrawal</Text>
          <Text style={s.headerSub}>Submit and track hospital wallet withdrawal requests</Text>
        </View>
      </View>

      {/* Wallet balance bar */}
      <View style={s.walletBar}>
        <Text style={s.walletLabel}>Hospital Wallet</Text>
        <Text style={s.walletAmount}>{wallet ? wallet.available.toLocaleString() : '—'}</Text>
      </View>

      <ScrollView contentContainerStyle={s.scrollContent}>
        {/* New request form */}
        <View style={s.card}>
          <Text style={s.cardTitle}>New Withdrawal Request</Text>

          <Text style={s.label}>Transfer Method</Text>
          <View style={s.pickerWrap}>
            <Picker
              selectedValue={transferMethod}
              onValueChange={(v) => setTransferMethod(v)}
              style={s.picker}
            >
              <Picker.Item label="CHEQUE" value="CHEQUE" />
              <Picker.Item label="IBFT" value="IBFT" />
            </Picker>
          </View>

          {transferMethod === 'CHEQUE' ? (
            <>
              <Text style={s.label}>
                Payee Name (on Cheque) <Text style={s.required}>*</Text>
              </Text>
              <TextInput
                style={s.input}
                placeholder="Name to be printed"
                value={payeeName}
                onChangeText={setPayeeName}
              />

              <Text style={s.label}>Collection Method</Text>
              <View style={s.pickerWrap}>
                <Picker
                  selectedValue={collectionMethod}
                  onValueChange={(v) => setCollectionMethod(v)}
                  style={s.picker}
                >
                  <Picker.Item label="Courier to Registered Address" value="Courier to Registered Address" />
                  <Picker.Item label="Pickup from Office" value="Pickup from Office" />
                </Picker>
              </View>
            </>
          ) : (
            <>
              <Text style={s.label}>
                Bank Name <Text style={s.required}>*</Text>
              </Text>
              <TextInput style={s.input} placeholder="e.g. HBL" value={bankName} onChangeText={setBankName} />

              <Text style={s.label}>
                Account Title <Text style={s.required}>*</Text>
              </Text>
              <TextInput
                style={s.input}
                placeholder="Account holder name"
                value={accountTitle}
                onChangeText={setAccountTitle}
              />

              <Text style={s.label}>
                IBAN <Text style={s.required}>*</Text>
              </Text>
              <TextInput style={s.input} placeholder="PKxxIBFT..." value={iban} onChangeText={setIban} />

              <Text style={s.label}>Branch Code</Text>
              <TextInput style={s.input} placeholder="Optional" value={branchCode} onChangeText={setBranchCode} />

              <Text style={s.label}>SWIFT / BIC</Text>
              <TextInput style={s.input} placeholder="Optional" value={swiftBic} onChangeText={setSwiftBic} />
            </>
          )}

          <Text style={s.label}>
            Amount to Release (Rs) <Text style={s.required}>*</Text>
          </Text>
          <TextInput
            style={s.input}
            placeholder="0"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />

          <Text style={s.label}>Remarks</Text>
          <TextInput
            style={[s.input, s.textArea]}
            placeholder="Add any remarks or notes (optional)"
            value={remarks}
            onChangeText={setRemarks}
            multiline
            numberOfLines={3}
          />

          <TouchableOpacity
            style={[s.submitBtn, submitting && { opacity: 0.6 }]}
            onPress={handleInitiateRelease}
            disabled={submitting}
          >
            <Text style={s.submitBtnText}>{submitting ? 'Submitting…' : 'Initiate Release'}</Text>
          </TouchableOpacity>
        </View>

        {/* Recent activity */}
        <View style={s.card}>
          <Text style={s.cardTitle}>My Recent Activity</Text>

          <View style={s.tableHeaderRow}>
            <Text style={[s.tableHeaderCell, { flex: 2.5 }]}>REF ID</Text>
            <Text style={[s.tableHeaderCell, { flex: 1.2 }]}>TRANSFER METHOD</Text>
            <Text style={[s.tableHeaderCell, { flex: 1 }]}>AMOUNT</Text>
            <Text style={[s.tableHeaderCell, { flex: 1 }]}>STATUS</Text>
          </View>

          {items.length === 0 ? (
            <Text style={s.emptyText}>No withdrawal requests yet.</Text>
          ) : (
            <FlatList
              data={items}
              keyExtractor={(item) => item.withdrawalRequestId}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <View style={s.tableRow}>
                  <Text style={[s.tableCell, { flex: 2.5, color: '#c0392b' }]} numberOfLines={1}>
                    {item.refId}
                  </Text>
                  <Text style={[s.tableCell, { flex: 1.2 }]}>{item.transferMethod}</Text>
                  <Text style={[s.tableCell, { flex: 1 }]}>{item.amount.toLocaleString()}</Text>
                  <View style={{ flex: 1 }}>{renderStatus(item.status)}</View>
                </View>
              )}
            />
          )}

          <View style={s.paginationRow}>
            <Text style={s.paginationInfo}>
              Showing {items.length === 0 ? 0 : (page - 1) * pageSize + 1}-
              {Math.min(page * pageSize, total)} of {total} withdrawals
            </Text>

            <View style={s.paginationControls}>
              <View style={s.pageSizePicker}>
                <Picker
                  selectedValue={pageSize}
                  onValueChange={(v) => {
                    setPageSize(v);
                    setPage(1);
                  }}
                  style={s.pageSizePickerInner}
                >
                  {PAGE_SIZE_OPTIONS.map((sz) => (
                    <Picker.Item key={sz} label={`${sz} per page`} value={sz} />
                  ))}
                </Picker>
              </View>

              <TouchableOpacity
                style={s.pageBtn}
                disabled={page === 1}
                onPress={() => setPage(1)}
              >
                <Text style={[s.pageBtnText, page === 1 && s.pageBtnTextDisabled]}>First</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.pageBtn}
                disabled={page === 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
              >
                <Text style={[s.pageBtnText, page === 1 && s.pageBtnTextDisabled]}>Previous</Text>
              </TouchableOpacity>
              <View style={[s.pageBtn, s.pageBtnActive]}>
                <Text style={s.pageBtnActiveText}>{page}</Text>
              </View>
              <TouchableOpacity
                style={s.pageBtn}
                disabled={page === totalPages}
                onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <Text style={[s.pageBtnText, page === totalPages && s.pageBtnTextDisabled]}>
                  Next
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.pageBtn}
                disabled={page === totalPages}
                onPress={() => setPage(totalPages)}
              >
                <Text style={[s.pageBtnText, page === totalPages && s.pageBtnTextDisabled]}>
                  Last
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function styles(colors: any, isDark: boolean) {
  const PRIMARY = colors?.primary ?? '#1a3a8f';
  const TEXT = colors?.text ?? (isDark ? '#F1F5F9' : '#111827');
  const MUTED = colors?.textMuted ?? (isDark ? '#64748B' : '#6B7280');
  const BG = colors?.background ?? (isDark ? '#0D1117' : '#f4f6fb');
  const SURFACE = isDark ? '#1E293B' : '#fff';
  const BORDER = isDark ? '#273449' : '#e6e9f5';

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: BG },

    // Header — matches PreIntimationStatusScreen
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

    walletBar: {
      backgroundColor: PRIMARY,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    walletLabel: { color: '#fff', fontWeight: '700', fontSize: 13 },
    walletAmount: { color: '#fff', fontWeight: '700', fontSize: 15 },
    scrollContent: { padding: 12, paddingBottom: 40 },
    card: {
      backgroundColor: SURFACE,
      borderRadius: 8,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: BORDER,
    },
    cardTitle: { fontWeight: '700', fontSize: 13, color: TEXT, marginBottom: 14, letterSpacing: 0.3 },
    label: { fontSize: 11, fontWeight: '700', color: MUTED, marginBottom: 4, marginTop: 10, letterSpacing: 0.3 },
    required: { color: '#c0392b' },
    input: {
      borderWidth: 1,
      borderColor: BORDER,
      borderRadius: 6,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 13,
      color: TEXT,
    },
    textArea: { minHeight: 70, textAlignVertical: 'top' },
    pickerWrap: { borderWidth: 1, borderColor: BORDER, borderRadius: 6, overflow: 'hidden' },
    picker: { height: 44, width: '100%' },
    submitBtn: {
      backgroundColor: PRIMARY,
      borderRadius: 6,
      paddingVertical: 12,
      alignItems: 'center',
      marginTop: 18,
    },
    submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    tableHeaderRow: {
      flexDirection: 'row',
      borderBottomWidth: 1,
      borderBottomColor: BORDER,
      paddingBottom: 8,
      marginBottom: 4,
    },
    tableHeaderCell: { fontSize: 10, fontWeight: '700', color: MUTED, letterSpacing: 0.3 },
    tableRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: BORDER,
    },
    tableCell: { fontSize: 12, color: TEXT },
    statusPill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
    statusText: { fontSize: 10, fontWeight: '700' },
    emptyText: { textAlign: 'center', color: MUTED, paddingVertical: 20, fontSize: 12 },
    paginationRow: { marginTop: 12, borderTopWidth: 1, borderTopColor: BORDER, paddingTop: 12 },
    paginationInfo: { fontSize: 11, color: MUTED, marginBottom: 8 },
    paginationControls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
    pageSizePicker: {
      borderWidth: 1,
      borderColor: BORDER,
      borderRadius: 6,
      marginRight: 8,
      marginBottom: 6,
      overflow: 'hidden',
    },
    pageSizePickerInner: { height: 36, width: 130 },
    pageBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: BORDER,
      marginRight: 6,
      marginBottom: 6,
    },
    pageBtnText: { fontSize: 11, color: TEXT },
    pageBtnTextDisabled: { color: MUTED },
    pageBtnActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
    pageBtnActiveText: { fontSize: 11, color: '#fff', fontWeight: '700' },
  });
}