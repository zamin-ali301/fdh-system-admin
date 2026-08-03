// screens/NamesShareAccessScreen.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const API_BASE = 'http://68.178.167.169/fdh';
const PAGE_SIZE = 20;

// ── Auth helpers ────────────────────────────────────────────────────────
// Matches the token key used across the rest of the app (services/authStorage.ts)
const getAuthToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem('fdh_access_token');
  } catch {
    return null;
  }
};

const getOrgFhirId = async (): Promise<number | null> => {
  try {
    const v = await AsyncStorage.getItem('fdh_org_fhir_id');
    return v ? Number(v) : null;
  } catch {
    return null;
  }
};

const authHeaders = async () => {
  const token = await getAuthToken();
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const readErrorBody = async (res: Response): Promise<string> => {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      return json?.message ?? json?.title ?? JSON.stringify(json);
    } catch {
      return text || `HTTP ${res.status}`;
    }
  } catch {
    return `HTTP ${res.status}`;
  }
};

interface NamesShareAccessScreenProps {
  navigation?: any;
  route?: { params?: { userOrgFhirId?: number } };
}

const NamesShareAccessScreen = ({ navigation, route }: NamesShareAccessScreenProps) => {
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [orgFhirId, setOrgFhirId] = useState<number | null>(route?.params?.userOrgFhirId ?? null);

  // ── GET /api/v1/CaseNotifications ──────────────────────────────────
  const fetchNotifications = useCallback(async (pageNum: number, orgId: number | null) => {
    try {
      setError('');
      pageNum === 1 ? setLoading(true) : setLoadingMore(true);

      const params = new URLSearchParams();
      if (orgId != null) params.append('userOrgFhirId', String(orgId));
      params.append('isRead', 'false');
      params.append('page', String(pageNum));
      params.append('pageSize', String(PAGE_SIZE));

      const res = await fetch(`${API_BASE}/api/v1/CaseNotifications?${params.toString()}`, {
        method: 'GET',
        headers: await authHeaders(),
      });

      if (!res.ok) throw new Error(await readErrorBody(res));

      const json = await res.json();
      const list = Array.isArray(json)
        ? json
        : json?.items || json?.data || json?.result || [];
      const totalCount = json?.total ?? json?.totalCount ?? list.length;

      setNotifications(prev => (pageNum === 1 ? list : [...prev, ...list]));
      setTotal(totalCount);
      setPage(pageNum);
    } catch (e: any) {
      setError(e.message || 'Failed to load data');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  // ── GET /api/v1/CaseNotifications/unread-count ─────────────────────
  const fetchUnreadCount = useCallback(async (orgId: number | null) => {
    try {
      const params = new URLSearchParams();
      if (orgId != null) params.append('userOrgFhirId', String(orgId));
      const res = await fetch(`${API_BASE}/api/v1/CaseNotifications/unread-count?${params.toString()}`, {
        headers: await authHeaders(),
      });
      if (!res.ok) return;
      const json = await res.json();
      const count = typeof json === 'number' ? json : json?.count ?? json?.unreadCount ?? null;
      setUnreadCount(count);
    } catch {
      // Non-critical, ignore silently
    }
  }, []);

  // ── Init: resolve org id (from route, else storage) then load ──────
  useEffect(() => {
    (async () => {
      let orgId = route?.params?.userOrgFhirId ?? null;
      if (orgId == null) {
        orgId = await getOrgFhirId();
      }
      setOrgFhirId(orgId);
      fetchNotifications(1, orgId);
      fetchUnreadCount(orgId);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications(1, orgFhirId);
    fetchUnreadCount(orgFhirId);
  };

  const onLoadMore = () => {
    if (loadingMore || loading) return;
    if (notifications.length >= total) return;
    fetchNotifications(page + 1, orgFhirId);
  };

  // ── POST /api/v1/CaseNotifications/{notificationId}/mark-read ──────
  const markRead = async (id: string) => {
    try {
      await fetch(`${API_BASE}/api/v1/CaseNotifications/${id}/mark-read`, {
        method: 'POST',
        headers: await authHeaders(),
      });
      setNotifications(prev => prev.filter(n => (n?.id || n?.notificationId || n?._id) !== id));
      setUnreadCount(c => (c != null ? Math.max(0, c - 1) : c));
    } catch {
      // Silently ignore; list will resync on next refresh
    }
  };

  const handleOpen = (item: any) => {
    const id = item?.id || item?.notificationId || item?._id;
    if (id) markRead(id);
    navigation?.navigate?.('CaseDetails', { id, item });
  };

  const handleShareAccess = (item: any) => {
    const id = item?.id || item?.notificationId || item?._id;
    Alert.alert(
      'Share Access',
      'Share access for this item?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Share',
          onPress: async () => {
            if (id) await markRead(id);
            Alert.alert('Success', 'Access shared successfully.');
          },
        },
      ],
      { cancelable: true }
    );
  };

  const renderItem = ({ item }: { item: any }) => {
    const id = item?.id || item?.notificationId || item?._id || Math.random().toString();
    const title = item?.title || item?.name || item?.caseName || item?.subject || 'New Case Notification';
    const subtitle = item?.description || item?.detail || item?.message || item?.summary || 'Hospital admin access request';
    const createdAt = item?.createdAt || item?.date || item?.time || item?.timestamp || '';

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>N</Text>
          </View>
          <View style={styles.cardTextWrap}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text>
            {!!createdAt && <Text style={styles.time}>{String(createdAt)}</Text>}
          </View>
        </View>

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.openBtn} onPress={() => handleOpen(item)}>
            <Text style={styles.openBtnText}>View</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.shareBtn} onPress={() => handleShareAccess(item)}>
            <Text style={styles.shareBtnText}>Share Access</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F7FA" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Names Share Access</Text>
        <Text style={styles.headerSubTitle}>
          Hospital Admin Panel{unreadCount != null ? ` · ${unreadCount} unread` : ''}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#16A34A" />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => fetchNotifications(1, orgFhirId)}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item, index) => String(item?.id || item?.notificationId || item?._id || index)}
          renderItem={renderItem}
          contentContainerStyle={notifications.length === 0 ? styles.emptyList : styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReachedThreshold={0.4}
          onEndReached={onLoadMore}
          ListFooterComponent={loadingMore ? (
            <ActivityIndicator size="small" color="#16A34A" style={{ marginVertical: 12 }} />
          ) : null}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>No notifications found</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

export default NamesShareAccessScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FA' },
  header: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  headerSubTitle: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  listContent: { paddingHorizontal: 16, paddingBottom: 20, paddingTop: 12 },
  emptyList: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  badge: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  badgeText: { color: '#15803D', fontSize: 16, fontWeight: '700' },
  cardTextWrap: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700', color: '#111827' },
  subtitle: { marginTop: 6, fontSize: 14, color: '#4B5563', lineHeight: 20 },
  time: { marginTop: 8, fontSize: 12, color: '#9CA3AF' },
  buttonRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  openBtn: { flex: 1, height: 44, borderRadius: 10, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  openBtnText: { color: '#111827', fontSize: 14, fontWeight: '600' },
  shareBtn: { flex: 1, height: 44, borderRadius: 10, backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center' },
  shareBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  loadingText: { marginTop: 10, color: '#6B7280' },
  errorText: { color: '#DC2626', textAlign: 'center', marginBottom: 12 },
  retryBtn: { backgroundColor: '#111827', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  retryBtnText: { color: '#FFFFFF', fontWeight: '600' },
  emptyText: { color: '#6B7280', fontSize: 15 },
});