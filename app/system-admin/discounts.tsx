// app/system-admin/discounts.tsx
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const { width: SCREEN_W } = Dimensions.get("window");

interface GeneralRule {
  fdhAllocation:   number;
  endUserDiscount: number;
}
interface CorporateAllocation {
  id:              string;
  companyName:     string;
  fdhAllocation:   number | null;
  partnerDiscount: number | null;
  isDefault:       boolean;
}
interface PartnerAllocation {
  id:              string;
  userName:        string;
  fdhId:           string;
  displayName:     string;
  fdhAllocation:   number;
  partnerDiscount: number;
}

const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};
const authHeaders = async () => {
  const t = await getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) };
};
const readErr = async (res: Response): Promise<string> => {
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      if (j?.errors && typeof j.errors === "object") return Object.values(j.errors).flat().join(", ");
      return j?.message ?? j?.Message ?? j?.error ?? j?.title ?? JSON.stringify(j);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};

// ─── TAB DEFINITIONS ───────────────────────────────────────────────────────────
const TABS = ["General Rule", "Corporate", "Partners"];

export default function DiscountsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation  = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s      = styles(colors, isDark);

  // Tab state
  const [activeTab, setActiveTab] = useState(0);
  const scrollRef  = useRef<ScrollView>(null);
  const tabAnim    = useRef(new Animated.Value(0)).current;

  const goToTab = (idx: number) => {
    setActiveTab(idx);
    scrollRef.current?.scrollTo({ x: idx * SCREEN_W, animated: true });
    Animated.spring(tabAnim, { toValue: idx, useNativeDriver: true }).start();
  };

  // ── General Rule state ──
  const [generalRule,  setGeneralRule]  = useState<GeneralRule | null>(null);
  const [grLoading,    setGrLoading]    = useState(true);
  const [grError,      setGrError]      = useState<string | null>(null);

  // ── Corporate state ──
  const [allCorporate, setAllCorporate] = useState<CorporateAllocation[]>([]);
  const [corporate,    setCorporate]    = useState<CorporateAllocation[]>([]);
  const [corpLoading,  setCorpLoading]  = useState(true);
  const [corpError,    setCorpError]    = useState<string | null>(null);
  const [corpSearch,   setCorpSearch]   = useState("");

  // ── Partner state ──
  const [allPartners,  setAllPartners]  = useState<PartnerAllocation[]>([]);
  const [partners,     setPartners]     = useState<PartnerAllocation[]>([]);
  const [partLoading,  setPartLoading]  = useState(true);
  const [partError,    setPartError]    = useState<string | null>(null);
  const [partSearch,   setPartSearch]   = useState("");

  // ── Modal state ──
  const [modalOpen,    setModalOpen]    = useState(false);
  const [modalType,    setModalType]    = useState<"general" | "partner">("general");
  const [modalLoading, setModalLoading] = useState(false);
  const [formFdh,      setFormFdh]      = useState("");
  const [formDiscount, setFormDiscount] = useState("");
  const [formUser,     setFormUser]     = useState("");

  // ── API calls ──────────────────────────────────────────────────────────────
  // Trying multiple endpoint variants since exact path is uncertain
  const fetchGeneralRule = useCallback(async () => {
    setGrLoading(true); setGrError(null);
    const endpoints = [
      `/api/v1/Discount/GeneralRule`,
      `/api/v1/discount/general-rule`,
      `/api/v1/Discount/general-rule`,
      `/api/v1/SystemAdmin/Discount/GeneralRule`,
    ];
    let lastErr = "";
    for (const ep of endpoints) {
      try {
        const res = await fetch(`${API_BASE}${ep}`, { headers: await authHeaders() });
        if (res.ok) {
          const json = await res.json();
          setGeneralRule({
            fdhAllocation:   json?.fdhAllocation   ?? json?.data?.fdhAllocation   ?? json?.FdhAllocation   ?? 100,
            endUserDiscount: json?.endUserDiscount  ?? json?.data?.endUserDiscount ?? json?.EndUserDiscount ?? 0,
          });
          setGrLoading(false);
          return;
        }
        lastErr = `${ep} → ${res.status}`;
      } catch (e: any) { lastErr = e?.message; }
    }
    setGrError(`Could not load: ${lastErr}`);
    setGrLoading(false);
  }, []);

  const fetchCorporate = useCallback(async () => {
    setCorpLoading(true); setCorpError(null);
    const endpoints = [
      `/api/v1/Discount/CorporateAllocations`,
      `/api/v1/discount/corporate-allocations`,
      `/api/v1/Discount/corporate-allocations`,
      `/api/v1/SystemAdmin/Discount/CorporateAllocations`,
    ];
    let lastErr = "";
    for (const ep of endpoints) {
      try {
        const res = await fetch(`${API_BASE}${ep}`, { headers: await authHeaders() });
        if (res.ok) {
          const json = await res.json();
          const raw: any[] =
            Array.isArray(json?.items) ? json.items :
            Array.isArray(json?.data)  ? json.data  :
            Array.isArray(json)        ? json       : [];
          setAllCorporate(raw.map((c: any) => ({
            id:              String(c.id ?? c.corporateId ?? Math.random()),
            companyName:     c.companyName ?? c.name ?? c.CompanyName ?? "—",
            fdhAllocation:   c.fdhAllocation   ?? c.FdhAllocation   ?? null,
            partnerDiscount: c.partnerDiscount  ?? c.PartnerDiscount ?? null,
            isDefault:       c.isDefault ?? (c.fdhAllocation == null),
          })));
          setCorpLoading(false);
          return;
        }
        lastErr = `${ep} → ${res.status}`;
      } catch (e: any) { lastErr = e?.message; }
    }
    setCorpError(`Could not load: ${lastErr}`);
    setCorpLoading(false);
  }, []);

  const fetchPartners = useCallback(async () => {
    setPartLoading(true); setPartError(null);
    const endpoints = [
      `/api/v1/Discount/PartnerAllocations`,
      `/api/v1/discount/partner-allocations`,
      `/api/v1/Discount/partner-allocations`,
      `/api/v1/SystemAdmin/Discount/PartnerAllocations`,
    ];
    let lastErr = "";
    for (const ep of endpoints) {
      try {
        const res = await fetch(`${API_BASE}${ep}`, { headers: await authHeaders() });
        if (res.ok) {
          const json = await res.json();
          const raw: any[] =
            Array.isArray(json?.items) ? json.items :
            Array.isArray(json?.data)  ? json.data  :
            Array.isArray(json)        ? json       : [];
          setAllPartners(raw.map((p: any) => ({
            id:              String(p.id ?? p.userId ?? Math.random()),
            userName:        p.userName  ?? p.UserName ?? p.fdhId  ?? "—",
            fdhId:           p.fdhId     ?? p.FdhId    ?? p.userId ?? "—",
            displayName:     p.fullName  ?? p.FullName ?? p.name   ?? "—",
            fdhAllocation:   p.fdhAllocation   ?? p.FdhAllocation   ?? 0,
            partnerDiscount: p.partnerDiscount  ?? p.PartnerDiscount ?? 0,
          })));
          setPartLoading(false);
          return;
        }
        lastErr = `${ep} → ${res.status}`;
      } catch (e: any) { lastErr = e?.message; }
    }
    setPartError(`Could not load: ${lastErr}`);
    setPartLoading(false);
  }, []);

  useEffect(() => { fetchGeneralRule(); fetchCorporate(); fetchPartners(); }, []);

  useEffect(() => {
    const q = corpSearch.toLowerCase();
    setCorporate(q ? allCorporate.filter(c => c.companyName.toLowerCase().includes(q)) : allCorporate);
  }, [allCorporate, corpSearch]);

  useEffect(() => {
    const q = partSearch.toLowerCase();
    setPartners(q ? allPartners.filter(p =>
      p.userName.toLowerCase().includes(q) || p.displayName.toLowerCase().includes(q)
    ) : allPartners);
  }, [allPartners, partSearch]);

  // ── Save General Rule ──
  const saveGeneralRule = async () => {
    try {
      setModalLoading(true);
      const headers = await authHeaders();
      const body    = JSON.stringify({ fdhAllocation: Number(formFdh), endUserDiscount: Number(formDiscount) });
      const endpoints = [
        { method: "PUT",  path: `/api/v1/Discount/GeneralRule` },
        { method: "POST", path: `/api/v1/Discount/GeneralRule` },
        { method: "PUT",  path: `/api/v1/discount/general-rule` },
      ];
      let saved = false;
      for (const { method, path } of endpoints) {
        const res = await fetch(`${API_BASE}${path}`, { method, headers, body });
        if (res.ok) { saved = true; break; }
      }
      if (!saved) throw new Error("All save endpoints failed");
      setModalOpen(false);
      fetchGeneralRule();
    } catch (e: any) { Alert.alert("Error", e?.message ?? "Save failed"); }
    finally { setModalLoading(false); }
  };

  // ── Save Partner Allocation ──
  const savePartnerAllocation = async () => {
    if (!formUser.trim()) { Alert.alert("Validation", "Please enter a username or FDH ID"); return; }
    try {
      setModalLoading(true);
      const res = await fetch(`${API_BASE}/api/v1/Discount/PartnerAllocation`, {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ userName: formUser.trim(), fdhAllocation: Number(formFdh), partnerDiscount: Number(formDiscount) }),
      });
      if (!res.ok) throw new Error(await readErr(res));
      setModalOpen(false);
      fetchPartners();
    } catch (e: any) { Alert.alert("Error", e?.message ?? "Save failed"); }
    finally { setModalLoading(false); }
  };

  const handleSave = () => modalType === "general" ? saveGeneralRule() : savePartnerAllocation();

  const handleDeletePartner = (p: PartnerAllocation) => {
    Alert.alert("Remove Allocation", `Remove allocation for "${p.displayName !== "—" ? p.displayName : p.userName}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove", style: "destructive", onPress: async () => {
          try {
            const res = await fetch(`${API_BASE}/api/v1/Discount/PartnerAllocation/${p.id}`, {
              method: "DELETE", headers: await authHeaders(),
            });
            if (!res.ok) throw new Error(await readErr(res));
            fetchPartners();
          } catch (e: any) { Alert.alert("Error", e?.message ?? "Delete failed"); }
        },
      },
    ]);
  };

  // ─── RENDER ────────────────────────────────────────────────────────────────
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safe}>

        {/* ── Header ── */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Discounts</Text>
            <Text style={s.subtitle}>Transparency in financial distribution</Text>
          </View>
        </View>

        {/* ── Tab Bar ── */}
        <View style={[s.tabBar, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF", borderBottomColor: isDark ? "#1E293B" : "#E5E7EB" }]}>
          {TABS.map((tab, idx) => (
            <TouchableOpacity
              key={tab}
              style={[s.tabItem, activeTab === idx && s.tabItemActive]}
              onPress={() => goToTab(idx)}
              activeOpacity={0.7}
            >
              <Text style={[s.tabLabel, activeTab === idx && { color: colors.primary, fontWeight: "700" }]}>
                {tab}
              </Text>
              {activeTab === idx && (
                <View style={[s.tabIndicator, { backgroundColor: colors.primary }]} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Swipeable Pages ── */}
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
            setActiveTab(idx);
          }}
          style={{ flex: 1 }}
        >

          {/* ══ PAGE 1: General Rule ══ */}
          <ScrollView style={{ width: SCREEN_W }} contentContainerStyle={s.pageContent} showsVerticalScrollIndicator={false}>
            {/* Edit button row */}
            <View style={s.pageTopRow}>
              <View>
                <Text style={s.pageHeading}>General Rule</Text>
                <Text style={s.pageDesc}>Default distribution policy for all users</Text>
              </View>
              <TouchableOpacity
                style={[s.editBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  setFormFdh(String(generalRule?.fdhAllocation ?? 100));
                  setFormDiscount(String(generalRule?.endUserDiscount ?? 0));
                  setModalType("general");
                  setModalOpen(true);
                }}
              >
                <Ionicons name="pencil-outline" size={13} color="#fff" />
                <Text style={s.editBtnTxt}>Edit</Text>
              </TouchableOpacity>
            </View>

            {grLoading ? (
              <View style={s.centered}><ActivityIndicator color={colors.primary} size="large" /></View>
            ) : grError ? (
              <View style={s.errorCard}>
                <View style={s.errorIconWrap}>
                  <Ionicons name="wifi-outline" size={28} color="#EF4444" />
                </View>
                <Text style={s.errorTitle}>Failed to Load</Text>
                <Text style={s.errorMsg}>{grError}</Text>
                <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={fetchGeneralRule}>
                  <Ionicons name="refresh-outline" size={14} color="#fff" />
                  <Text style={s.retryBtnTxt}>Try Again</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* Big stat cards */}
                <View style={s.bigStatRow}>
                  <View style={[s.bigStat, { backgroundColor: isDark ? "#1E3A5F" : "#EFF6FF", borderColor: isDark ? "#1D4ED840" : "#BFDBFE" }]}>
                    <View style={[s.bigStatIcon, { backgroundColor: isDark ? "#1D4ED820" : "#DBEAFE" }]}>
                      <Ionicons name="wallet-outline" size={20} color={isDark ? "#93C5FD" : "#2563EB"} />
                    </View>
                    <Text style={[s.bigStatLabel, { color: isDark ? "#93C5FD" : "#1D4ED8" }]}>FDH Allocation</Text>
                    <Text style={[s.bigStatValue, { color: isDark ? "#93C5FD" : "#1D4ED8" }]}>{generalRule?.fdhAllocation ?? 0}%</Text>
                  </View>
                  <View style={[s.bigStat, { backgroundColor: isDark ? "#14532D40" : "#F0FDF4", borderColor: isDark ? "#16A34A40" : "#BBF7D0" }]}>
                    <View style={[s.bigStatIcon, { backgroundColor: isDark ? "#16A34A20" : "#DCFCE7" }]}>
                      <Ionicons name="pricetag-outline" size={20} color={isDark ? "#86EFAC" : "#16A34A"} />
                    </View>
                    <Text style={[s.bigStatLabel, { color: isDark ? "#86EFAC" : "#15803D" }]}>End User Discount</Text>
                    <Text style={[s.bigStatValue, { color: isDark ? "#86EFAC" : "#15803D" }]}>{generalRule?.endUserDiscount ?? 0}%</Text>
                  </View>
                </View>

                {/* Info note */}
                <View style={[s.infoBox, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "30" }]}>
                  <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
                  <Text style={[s.infoTxt, { color: colors.primary }]}>
                    This is the default allocation applied to all users who don't have a specific corporate or partnership rule.
                  </Text>
                </View>
              </>
            )}
          </ScrollView>

          {/* ══ PAGE 2: Corporate Allocations ══ */}
          <ScrollView style={{ width: SCREEN_W }} contentContainerStyle={s.pageContent} showsVerticalScrollIndicator={false}>
            <View style={s.pageTopRow}>
              <View>
                <Text style={s.pageHeading}>Corporate Allocations</Text>
                <Text style={s.pageDesc}>Fixed rules for enterprise partners</Text>
              </View>
              <TouchableOpacity
                style={[s.editBtn, { backgroundColor: colors.primary }]}
                onPress={() => fetchCorporate()}
              >
                <Ionicons name="refresh-outline" size={13} color="#fff" />
                <Text style={s.editBtnTxt}>Refresh</Text>
              </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={s.searchBar}>
              <Ionicons name="search-outline" size={15} color={isDark ? "#475569" : "#9CA3AF"} />
              <TextInput
                style={s.searchInput}
                placeholder="Search corporate partner…"
                placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                value={corpSearch}
                onChangeText={setCorpSearch}
              />
              {corpSearch.length > 0 && (
                <TouchableOpacity onPress={() => setCorpSearch("")}>
                  <Ionicons name="close-circle" size={15} color={isDark ? "#475569" : "#9CA3AF"} />
                </TouchableOpacity>
              )}
            </View>

            {corpLoading ? (
              <View style={s.centered}><ActivityIndicator color={colors.primary} size="large" /></View>
            ) : corpError ? (
              <View style={s.errorCard}>
                <View style={s.errorIconWrap}>
                  <Ionicons name="wifi-outline" size={28} color="#EF4444" />
                </View>
                <Text style={s.errorTitle}>Failed to Load</Text>
                <Text style={s.errorMsg}>{corpError}</Text>
                <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={fetchCorporate}>
                  <Ionicons name="refresh-outline" size={14} color="#fff" />
                  <Text style={s.retryBtnTxt}>Try Again</Text>
                </TouchableOpacity>
              </View>
            ) : corporate.length === 0 ? (
              <View style={s.emptyWrap}>
                <View style={[s.emptyIcon, { backgroundColor: isDark ? "#1E293B" : "#F8FAFC" }]}>
                  <Ionicons name="business-outline" size={28} color={isDark ? "#334155" : "#CBD5E1"} />
                </View>
                <Text style={s.emptyTitle}>No Corporate Allocations</Text>
                <Text style={s.emptyDesc}>No corporate partners have been configured yet.</Text>
              </View>
            ) : (
              <View style={s.listCard}>
                {corporate.map((c, idx) => (
                  <View key={c.id} style={[s.listRow, idx < corporate.length - 1 && s.listRowBorder]}>
                    <View style={[s.listIcon, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]}>
                      <Ionicons name="business-outline" size={16} color={isDark ? "#64748B" : "#94A3B8"} />
                    </View>
                    <Text style={s.listName} numberOfLines={1}>{c.companyName}</Text>
                    {c.isDefault ? (
                      <View style={s.defaultBadge}><Text style={s.defaultTxt}>Default</Text></View>
                    ) : (
                      <View style={[s.splitBadge, { backgroundColor: colors.primary + "12" }]}>
                        <Text style={[s.splitTxt, { color: colors.primary }]}>FDH {c.fdhAllocation}%</Text>
                        <View style={[s.splitLine, { backgroundColor: colors.primary + "40" }]} />
                        <Text style={[s.splitTxt, { color: colors.primary }]}>Partner {c.partnerDiscount}%</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {/* ══ PAGE 3: Partnership Allocations ══ */}
          <ScrollView style={{ width: SCREEN_W }} contentContainerStyle={s.pageContent} showsVerticalScrollIndicator={false}>
            <View style={s.pageTopRow}>
              <View>
                <Text style={s.pageHeading}>Partnership Allocations</Text>
                <Text style={s.pageDesc}>Individual user discount rules</Text>
              </View>
              <TouchableOpacity
                style={[s.editBtn, { backgroundColor: colors.primary }]}
                onPress={() => { setFormUser(""); setFormFdh(""); setFormDiscount(""); setModalType("partner"); setModalOpen(true); }}
              >
                <Ionicons name="add" size={15} color="#fff" />
                <Text style={s.editBtnTxt}>Add</Text>
              </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={s.searchBar}>
              <Ionicons name="search-outline" size={15} color={isDark ? "#475569" : "#9CA3AF"} />
              <TextInput
                style={s.searchInput}
                placeholder="Search by username or name…"
                placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                value={partSearch}
                onChangeText={setPartSearch}
              />
              {partSearch.length > 0 && (
                <TouchableOpacity onPress={() => setPartSearch("")}>
                  <Ionicons name="close-circle" size={15} color={isDark ? "#475569" : "#9CA3AF"} />
                </TouchableOpacity>
              )}
            </View>

            {partLoading ? (
              <View style={s.centered}><ActivityIndicator color={colors.primary} size="large" /></View>
            ) : partError ? (
              <View style={s.errorCard}>
                <View style={s.errorIconWrap}>
                  <Ionicons name="wifi-outline" size={28} color="#EF4444" />
                </View>
                <Text style={s.errorTitle}>Failed to Load</Text>
                <Text style={s.errorMsg}>{partError}</Text>
                <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={fetchPartners}>
                  <Ionicons name="refresh-outline" size={14} color="#fff" />
                  <Text style={s.retryBtnTxt}>Try Again</Text>
                </TouchableOpacity>
              </View>
            ) : partners.length === 0 ? (
              <View style={s.emptyWrap}>
                <View style={[s.emptyIcon, { backgroundColor: isDark ? "#1E293B" : "#F8FAFC" }]}>
                  <Ionicons name="people-outline" size={28} color={isDark ? "#334155" : "#CBD5E1"} />
                </View>
                <Text style={s.emptyTitle}>No Partnership Allocations</Text>
                <Text style={s.emptyDesc}>Tap Add to create a custom allocation for a partner.</Text>
              </View>
            ) : (
              <View style={s.listCard}>
                {partners.map((p, idx) => (
                  <View key={p.id} style={[s.listRow, idx < partners.length - 1 && s.listRowBorder]}>
                    <View style={[s.avatarBox, { backgroundColor: colors.primary + "18" }]}>
                      <Text style={[s.avatarTxt, { color: colors.primary }]}>
                        {(p.displayName !== "—" ? p.displayName : p.userName).charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={s.listName} numberOfLines={1}>{p.userName}</Text>
                      {p.fdhId !== p.userName && (
                        <Text style={s.listSub} numberOfLines={1}>{p.fdhId}</Text>
                      )}
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
                      <View style={[s.splitBadge, { backgroundColor: colors.primary + "12" }]}>
                        <Text style={[s.splitTxt, { color: colors.primary }]}>FDH {p.fdhAllocation}%</Text>
                        <View style={[s.splitLine, { backgroundColor: colors.primary + "40" }]} />
                        <Text style={[s.splitTxt, { color: colors.primary }]}>Partner {p.partnerDiscount}%</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleDeletePartner(p)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        style={s.deleteBtn}
                      >
                        <Ionicons name="trash-outline" size={14} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

        </ScrollView>

        {/* ══ Modal ══ */}
        <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
          <View style={s.overlay}>
            <View style={s.mCard}>
              <View style={s.mTop}>
                <View style={[s.mIconWrap, { backgroundColor: colors.primary + "18" }]}>
                  <Ionicons
                    name={modalType === "general" ? "options-outline" : "person-add-outline"}
                    size={22} color={colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.mTitle}>
                    {modalType === "general" ? "Edit General Rule" : "Add Partnership Allocation"}
                  </Text>
                  <Text style={s.mSubtitle}>
                    {modalType === "general" ? "Update default allocation percentages" : "Assign custom allocation to a partner"}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setModalOpen(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close" size={22} color={isDark ? "#64748B" : "#94A3B8"} />
                </TouchableOpacity>
              </View>

              <View style={[s.mDivider, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]} />

              <View style={{ padding: 20, gap: 14 }}>
                {modalType === "partner" && (
                  <View>
                    <Text style={s.fLabel}>Username / FDH ID</Text>
                    <TextInput
                      style={s.fInput}
                      placeholder="Enter username or FDH ID"
                      placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                      value={formUser}
                      onChangeText={setFormUser}
                      autoCapitalize="none"
                    />
                  </View>
                )}
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.fLabel}>FDH Allocation (%)</Text>
                    <TextInput
                      style={s.fInput}
                      placeholder="e.g. 70"
                      placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                      value={formFdh}
                      onChangeText={setFormFdh}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.fLabel}>{modalType === "general" ? "End User Discount (%)" : "Partner Discount (%)"}</Text>
                    <TextInput
                      style={s.fInput}
                      placeholder="e.g. 30"
                      placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                      value={formDiscount}
                      onChangeText={setFormDiscount}
                      keyboardType="numeric"
                    />
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                  <TouchableOpacity
                    style={[s.mBtn, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9", flex: 1 }]}
                    onPress={() => setModalOpen(false)}
                  >
                    <Text style={[s.mBtnTxt, { color: isDark ? "#94A3B8" : "#64748B" }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.mBtn, { backgroundColor: colors.primary, flex: 1.4 }, modalLoading && { opacity: 0.7 }]}
                    onPress={handleSave} disabled={modalLoading}
                  >
                    {modalLoading
                      ? <ActivityIndicator color="#fff" size="small" />
                      : <Text style={[s.mBtnTxt, { color: "#fff" }]}>Save Changes</Text>}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function styles(colors: any, isDark: boolean) {
  const TEXT   = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED  = colors.textMuted  ?? (isDark ? "#64748B" : "#6B7280");
  const BG     = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const CARD   = isDark ? "#131C2E" : "#FFFFFF";
  const BORDER = isDark ? "#1E293B" : "#E5E7EB";
  const INPUT  = isDark ? "#0F172A" : "#F8FAFC";
  const PRI    = colors.primary ?? "#2563EB";

  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: BG },

    header: {
      flexDirection: "row", alignItems: "center", gap: 10,
      paddingHorizontal: 14, paddingVertical: 12,
      backgroundColor: CARD, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    backBox: {
      width: 36, height: 36, borderRadius: 10,
      backgroundColor: PRI + "18", alignItems: "center", justifyContent: "center",
    },
    title:    { fontSize: 15, fontWeight: "700", color: TEXT },
    subtitle: { fontSize: 11, color: MUTED, marginTop: 1 },

    // Tab bar
    tabBar: {
      flexDirection: "row",
      borderBottomWidth: 1,
    },
    tabItem: {
      flex: 1, alignItems: "center", paddingVertical: 12, position: "relative",
    },
    tabItemActive: {},
    tabLabel: { fontSize: 13, fontWeight: "500", color: MUTED },
    tabIndicator: {
      position: "absolute", bottom: 0, left: "15%", right: "15%", height: 2, borderRadius: 2,
    },

    // Page layout
    pageContent: { padding: 14, paddingBottom: 40, gap: 14 },
    pageTopRow:  { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
    pageHeading: { fontSize: 17, fontWeight: "800", color: TEXT, marginBottom: 3 },
    pageDesc:    { fontSize: 12, color: MUTED },

    editBtn: {
      flexDirection: "row", alignItems: "center", gap: 5,
      borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, flexShrink: 0,
    },
    editBtnTxt: { color: "#fff", fontSize: 12, fontWeight: "700" },

    // General Rule stats
    bigStatRow: { flexDirection: "row", gap: 12 },
    bigStat: {
      flex: 1, borderRadius: 14, borderWidth: 1, padding: 16,
    },
    bigStatIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 12 },
    bigStatLabel: { fontSize: 11, fontWeight: "600", marginBottom: 6 },
    bigStatValue: { fontSize: 38, fontWeight: "800" },

    infoBox: {
      flexDirection: "row", alignItems: "flex-start", gap: 8,
      borderRadius: 10, borderWidth: 1, padding: 12,
    },
    infoTxt: { fontSize: 12, lineHeight: 18, flex: 1 },

    // Search
    searchBar: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 10,
      backgroundColor: CARD, borderRadius: 10, borderWidth: 1, borderColor: BORDER,
    },
    searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },

    // List card
    listCard: {
      backgroundColor: CARD, borderRadius: 14, borderWidth: 1, borderColor: BORDER, overflow: "hidden",
    },
    listRow: {
      flexDirection: "row", alignItems: "center", gap: 10,
      paddingHorizontal: 14, paddingVertical: 13,
    },
    listRowBorder: { borderBottomWidth: 1, borderBottomColor: BORDER },
    listIcon:  { width: 34, height: 34, borderRadius: 9, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    avatarBox: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    avatarTxt: { fontSize: 13, fontWeight: "800" },
    listName:  { fontSize: 13, fontWeight: "600", color: TEXT, flex: 1 },
    listSub:   { fontSize: 11, color: MUTED, marginTop: 1 },

    // Badges
    splitBadge: { flexDirection: "row", alignItems: "center", borderRadius: 6, overflow: "hidden", flexShrink: 0 },
    splitTxt:   { fontSize: 11, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 5 },
    splitLine:  { width: 1, alignSelf: "stretch" },
    defaultBadge: {
      borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5,
      backgroundColor: isDark ? "#1E293B" : "#F1F5F9",
      borderWidth: 1, borderColor: BORDER,
    },
    defaultTxt: { fontSize: 11, fontWeight: "600", color: MUTED },
    deleteBtn:  { width: 30, height: 30, borderRadius: 8, backgroundColor: "#FEF2F2", alignItems: "center", justifyContent: "center" },

    // States
    centered: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
    errorCard: {
      backgroundColor: CARD, borderRadius: 14, borderWidth: 1, borderColor: BORDER,
      padding: 24, alignItems: "center", gap: 8,
    },
    errorIconWrap: {
      width: 56, height: 56, borderRadius: 14,
      backgroundColor: "#FEF2F2", alignItems: "center", justifyContent: "center", marginBottom: 4,
    },
    errorTitle: { fontSize: 15, fontWeight: "700", color: TEXT },
    errorMsg:   { fontSize: 12, color: MUTED, textAlign: "center", lineHeight: 18 },
    retryBtn:   { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, marginTop: 8 },
    retryBtnTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },

    emptyWrap:  { alignItems: "center", paddingVertical: 48, gap: 10 },
    emptyIcon:  { width: 60, height: 60, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 4 },
    emptyTitle: { fontSize: 15, fontWeight: "700", color: TEXT },
    emptyDesc:  { fontSize: 13, color: MUTED, textAlign: "center" },

    // Modal
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", padding: 20 },
    mCard: {
      width: "100%", backgroundColor: CARD, borderRadius: 20, overflow: "hidden",
      shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 16,
    },
    mTop:     { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 20, paddingBottom: 16 },
    mIconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    mTitle:   { fontSize: 15, fontWeight: "800", color: TEXT, marginBottom: 2 },
    mSubtitle: { fontSize: 12, color: MUTED },
    mDivider: { height: 1 },
    fLabel:   { fontSize: 12, fontWeight: "600", color: MUTED, marginBottom: 7 },
    fInput: {
      backgroundColor: INPUT, borderRadius: 10, borderWidth: 1, borderColor: BORDER,
      paddingHorizontal: 12, paddingVertical: Platform.OS === "android" ? 10 : 12,
      fontSize: 13, color: TEXT,
    },
    mBtn:    { borderRadius: 10, paddingVertical: 13, alignItems: "center", justifyContent: "center" },
    mBtnTxt: { fontSize: 14, fontWeight: "700" },
  });
}