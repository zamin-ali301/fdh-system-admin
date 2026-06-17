// app/system-admin/organizations.tsx
<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";


>>>>>>> 5399326 (add new fdh admin account creation screen)
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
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
import ProfileSwitcher from "../../components/ProfileSwitcher";
import { useLang } from "../../context/LangContext";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

interface Admin {
  userId: number;
  fullName: string;
  fdhId?: string;
  cnic?: string;
  practitionerFhirId?: string;
  roleName?: string;
  isEnabled?: boolean;
  isApproved?: boolean;
  assignedDate?: string;
  phone?: string;
}

export interface Organization {
  orgId: string;
  organizationName: string;
  type: string;
  admin: Admin[];
  adminPhone: string;
  inclusionDate: string;
  status: "Active" | "Inactive";
}

const NAV_SIDEBAR_WIDTH = 260;
const SIDEBAR_WIDTH     = 240;

const NAV_ITEMS = [
  { label: "Home",                icon: "home-outline",             route: "/system-admin/home" },
  { label: "Create Account",      icon: "person-add-outline",       route: "/system-admin/create-account" },
  { label: "Discounts",           icon: "pricetag-outline",         route: "/system-admin/discounts" },
  { label: "Block Users",         icon: "ban-outline",              route: "/system-admin/block-users" },
  { label: "Delete Patient",      icon: "person-remove-outline",    route: "/system-admin/delete-patient" },
  { label: "Permanently Delete",  icon: "trash-outline",            route: "/system-admin/perm-delete" },
  { label: "Activity Log",        icon: "list-outline",             route: "/system-admin/activity-log" },
  { label: "OTP Bypass",          icon: "shield-half-outline",      route: "/system-admin/otp-bypass" },
  { label: "Withdrawal Requests", icon: "cash-outline",             route: "/system-admin/withdrawals" },
  { label: "Medical Cases",       icon: "medkit-outline",           route: "/system-admin/medical-cases" },
  { label: "Reports",             icon: "bar-chart-outline",        route: "/system-admin/reports", hasChildren: true },
  { label: "My Approvals",        icon: "checkmark-circle-outline", route: "/system-admin/approvals" },
  { label: "Organizations",       icon: "business-outline",         route: "/system-admin/organizations" },
  { label: "Hospital Group",      icon: "medical-outline",          route: "/system-admin/hospital-group" },
  { label: "Access Rights",       icon: "key-outline",              route: "/system-admin/access-rights" },
  { label: "Manage F-Pin",        icon: "lock-closed-outline",      route: "/system-admin/manage-fpin" },
  { label: "Send FDH-Coins",      icon: "wallet-outline",           route: "/system-admin/send-coins" },
];

const NAV_BOTTOM = [
  { label: "Settings", icon: "settings-outline",    route: "/system-admin/settings" },
  { label: "Help",     icon: "help-circle-outline", route: "/system-admin/help" },
  { label: "Logout",   icon: "log-out-outline",     route: "/logout", danger: true },
];

const FILTER_OPTIONS   = ["All", "Corporate", "Hospital", "Clinic", "Other"] as const;
const PER_PAGE_OPTIONS = [10, 25, 50];
const API_BASE         = "http://68.178.167.169/fdh";

const TYPE_ICON: Record<string, string> = {
  corporate: "briefcase-outline",
  hospital:  "medkit-outline",
  clinic:    "medical-outline",
  other:     "business-outline",
};
const getTypeIcon = (type: string) =>
  TYPE_ICON[type.toLowerCase()] ?? "business-outline";

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() ?? "?";
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const AVATAR_COLORS = ["#2563EB", "#7C3AED", "#DB2777", "#D97706", "#059669", "#DC2626"];
const avatarColor = (name: string) =>
  AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];

export default function OrganizationsScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const [navOpen, setNavOpen]                   = useState(false);
  const [switcherVisible, setSwitcherVisible]   = useState(false);
  const [activeRoute, setActiveRoute]           = useState("/system-admin/organizations");

  const [filter, setFilter]             = useState<(typeof FILTER_OPTIONS)[number]>("All");
  const [filterOpen, setFilterOpen]     = useState(false);
  const [search, setSearch]             = useState("");
  const [page, setPage]                 = useState(1);
  const [perPage, setPerPage]           = useState(10);
  const [statusFilter, setStatusFilter] = useState<"All" | "Active" | "Inactive">("All");

  const [data, setData]       = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  const [detailOrg, setDetailOrg] = useState<Organization | null>(null);

  const s = styles(colors, isDark);

  useEffect(() => { fetchOrganizations(); }, []);
  useEffect(() => { setPage(1); }, [filter, search, perPage, statusFilter]);

  const fetchOrganizations = async () => {
    try {
      setLoading(true); setError(null);
      const params = new URLSearchParams({ page: "1", pageSize: "100" });
      if (filter !== "All") params.set("types", filter);

      const response = await fetch(`${API_BASE}/api/v1/Organization/listing?${params}`, {
        method: "GET",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
      });
      if (!response.ok) throw new Error(`Server error: ${response.status}`);
      const json = await response.json();

      const list: any[] =
        Array.isArray(json?.items)       ? json.items      :
        Array.isArray(json?.data?.items) ? json.data.items :
        Array.isArray(json?.data)        ? json.data       :
        Array.isArray(json)              ? json            : [];

      setData(list.map((item: any, idx: number) => ({
        orgId:            item?.orgId?.toString() ?? `org-${idx}`,
        organizationName: item?.name ?? item?.organizationName ?? "Unknown",
        type:             item?.typeText ?? item?.type ?? "Other",
        admin: Array.isArray(item?.admins) ? item.admins : item?.admin ? [item.admin] : [],
        adminPhone:       item?.adminPhone ?? item?.phone ?? "",
        inclusionDate: item?.inclusionDate
          ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" })
              .format(new Date(item.inclusionDate))
          : "—",
        status: item.status,
      })));
    } catch (err: any) {
      setError(err?.message ?? "Failed to fetch organizations");
    } finally {
      setLoading(false);
    }
  };

  const handleNav = (route: string) => {
    setActiveRoute(route);
    setNavOpen(false);
    if (route === activeRoute) return;
<<<<<<< HEAD
    router.replace(route as any);
=======
    navigation.reset({ index: 0, routes: [{ name: route as any }] });
>>>>>>> 5399326 (add new fdh admin account creation screen)
  };

  const filtered = data.filter((org) => {
    const matchType   = filter === "All" ? true : org.type.toLowerCase().includes(filter.toLowerCase());
    const matchStatus = statusFilter === "All" ? true : org.status === statusFilter;
    const matchSearch = !search.trim() ||
      org.organizationName.toLowerCase().includes(search.toLowerCase()) ||
      org.orgId.toLowerCase().includes(search.toLowerCase());
    return matchType && matchStatus && matchSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const pageData   = filtered.slice((page - 1) * perPage, page * perPage);
  const startIdx   = filtered.length > 0 ? (page - 1) * perPage + 1 : 0;
  const endIdx     = Math.min(page * perPage, filtered.length);

  const getPageNumbers = () => {
    const pages: number[] = [];
    let start = Math.max(1, page - 2);
    let end   = Math.min(totalPages, start + 4);
    if (end - start < 4) start = Math.max(1, end - 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  };

  const OrgCard = ({ org, isEven }: { org: Organization; isEven: boolean }) => (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => setDetailOrg(org)}
      style={[s.card, isEven && s.cardEven]}
    >
      <View style={s.cardRow1}>
        <View style={s.cardIconWrap}>
          <Ionicons name={getTypeIcon(org.type) as any} size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.cardName} numberOfLines={1}>{org.organizationName}</Text>
          <Text style={s.cardType} numberOfLines={1}>{org.type}</Text>
        </View>
        <View style={[s.statusBadge, org.status === "Active" ? s.statusBadgeActive : s.statusBadgeInactive]}>
          <View style={[s.statusDot, { backgroundColor: org.status === "Active" ? "#22C55E" : "#EF4444" }]} />
          <Text style={[s.statusText, { color: org.status === "Active" ? "#16A34A" : isDark ? "#F1F5F9" : "#ff0000" }]}>
            {org.status}
          </Text>
        </View>
      </View>

      <View style={s.cardMeta}>
        <Ionicons name="barcode-outline" size={13} color={isDark ? "#64748B" : "#9CA3AF"} />
        <Text style={s.cardMetaText}>ID: {org.orgId}</Text>
        <View style={s.metaDot} />
        <Ionicons name="calendar-outline" size={13} color={isDark ? "#64748B" : "#9CA3AF"} />
        <Text style={s.cardMetaText}>{org.inclusionDate}</Text>
      </View>
    </TouchableOpacity>
  );

  const DetailModal = () => {
    if (!detailOrg) return null;
    const org = detailOrg;
    return (
      <Modal
        visible={!!detailOrg}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailOrg(null)}
      >
        <TouchableOpacity
          style={s.detailBackdrop}
          activeOpacity={1}
          onPress={() => setDetailOrg(null)}
        />
        <View style={s.detailWrapper} pointerEvents="box-none">
          <View style={s.detailCard}>

            <View style={s.detailHeader}>
              <View style={{ flex: 1 }}>
                <Text style={s.detailName}>{org.organizationName}</Text>
                <View style={s.detailTypeBadge}>
                  <Text style={s.detailTypeBadgeText}>{org.type.toUpperCase()}</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setDetailOrg(null)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={s.detailCloseBtn}
              >
                <Ionicons name="close" size={20} color={isDark ? "#94A3B8" : "#6B7280"} />
              </TouchableOpacity>
            </View>

            <View style={s.detailInfoRow}>
              <View style={s.detailInfoBox}>
                <Text style={s.detailInfoLabel}>SYSTEM ID</Text>
                <Text style={s.detailInfoValue}>#{org.orgId}</Text>
              </View>
              <View style={s.detailInfoBox}>
                <Text style={s.detailInfoLabel}>JOINED ON</Text>
                <Text style={s.detailInfoValue}>{org.inclusionDate}</Text>
              </View>
            </View>

            <View style={s.detailAdminSection}>
              <Text style={s.detailAdminTitle}>Administrator</Text>

              {org.admin.length === 0 ? (
                <Text style={s.detailNoAdmin}>No administrator assigned.</Text>
              ) : (
                org.admin.map((admin, i) => {
                  const initials = getInitials(admin.fullName);
                  const bgColor  = avatarColor(admin.fullName);
                  return (
                    <View key={i} style={[s.detailAdminRow, i > 0 && { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: isDark ? "#1E293B" : "#F1F5F9" }]}>
                      <View style={[s.detailAvatar, { backgroundColor: bgColor }]}>
                        <Text style={s.detailAvatarText}>{initials}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.detailAdminName}>{admin.fullName}</Text>
                        {admin.fdhId ? (
                          <Text style={s.detailAdminFdhId}>{admin.fdhId}</Text>
                        ) : null}
                        {admin.roleName ? (
                          <Text style={s.detailAdminRole}>{admin.roleName}</Text>
                        ) : null}
                        {admin.phone ? (
                          <Text style={s.detailAdminRole}>{admin.phone}</Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })
              )}
            </View>

          </View>
        </View>
      </Modal>
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* ══ HEADER with back arrow + title + description ══ */}
        <View style={s.header}>
<<<<<<< HEAD
          <TouchableOpacity style={s.backBox} onPress={() => router.back()}>
=======
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Organizations</Text>
            <Text style={s.headerSub}>Manage and view all organizations</Text>
          </View>
        </View>

        {/* ══ SEARCH + FILTER ROW ══ */}
        <View style={s.searchRow}>
          <View style={s.searchBox}>
            <Ionicons name="search-outline" size={16} color={isDark ? "#64748B" : "#9CA3AF"} />
            <TextInput
              style={s.searchInput}
              placeholder="Search by name or ID…"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={16} color={isDark ? "#64748B" : "#9CA3AF"} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={s.filterIconBtn} onPress={() => setFilterOpen(true)}>
            <Ionicons name="options-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={s.filterIconBtn} onPress={fetchOrganizations}>
            <Ionicons name="refresh-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* ══ TYPE FILTER CHIPS ══ */}
        <ScrollView
          horizontal showsHorizontalScrollIndicator={false}
          style={s.typeChipRow}
          contentContainerStyle={{ paddingHorizontal: 14, gap: 8, paddingVertical: 8 }}
        >
          {FILTER_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt}
              style={[s.typeChip, filter === opt && s.typeChipActive]}
              onPress={() => setFilter(opt)}
            >
              <Text style={[s.typeChipText, filter === opt && s.typeChipTextActive]}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* ══ BODY ══ */}
        {loading ? (
          <View style={s.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.centerStateText}>Loading organizations…</Text>
          </View>
        ) : error ? (
          <View style={s.centerState}>
            <Ionicons name="cloud-offline-outline" size={48} color="#EF4444" />
            <Text style={s.errorTitle}>Failed to load</Text>
            <Text style={s.errorSub}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={fetchOrganizations}>
              <Text style={s.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
              {pageData.length === 0 ? (
                <View style={s.centerState}>
                  <Ionicons name="business-outline" size={48} color={isDark ? "#334155" : "#CBD5E1"} />
                  <Text style={s.centerStateText}>No organizations found</Text>
                </View>
              ) : (
                pageData.map((org, idx) => (
                  <OrgCard key={`org-${org.orgId}-${idx}`} org={org} isEven={idx % 2 !== 0} />
                ))
              )}
            </ScrollView>

            {/* ── FOOTER ── */}
            <View style={s.footer}>
              <Text style={s.footerCount}>
                {filtered.length > 0 ? `${startIdx}–${endIdx} of ${filtered.length}` : "No results"}
              </Text>
              <View style={s.footerRight}>
                <View style={s.perPageRow}>
                  {PER_PAGE_OPTIONS.map((n) => (
                    <TouchableOpacity
                      key={`pp-${n}`}
                      style={[s.perPageBtn, perPage === n && s.perPageBtnActive]}
                      onPress={() => setPerPage(n)}
                    >
                      <Text style={[s.perPageText, perPage === n && s.perPageTextActive]}>{n}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={s.paginationRow}>
                    <TouchableOpacity
                      style={[s.pageBtn, page === 1 && s.pageBtnDisabled]}
                      onPress={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                    >
                      <Ionicons name="chevron-back" size={13} color={isDark ? "#94A3B8" : "#374151"} />
                    </TouchableOpacity>
                    {getPageNumbers().map((n) => (
                      <TouchableOpacity
                        key={`pg-${n}`}
                        style={[s.pageBtn, n === page && s.pageBtnActive]}
                        onPress={() => setPage(n)}
                      >
                        <Text style={[s.pageBtnText, n === page && s.pageBtnActiveText]}>{n}</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      style={[s.pageBtn, page === totalPages && s.pageBtnDisabled]}
                      onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                    >
                      <Ionicons name="chevron-forward" size={13} color={isDark ? "#94A3B8" : "#374151"} />
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>
            </View>
          </View>
        )}

        {/* ══ DETAIL MODAL ══ */}
        <DetailModal />

        {/* ══ FILTER DRAWER ══ */}
        <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
          <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setFilterOpen(false)} />
          <View style={[s.filterDrawer, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
            <View style={s.drawerHeader}>
              <Text style={s.drawerTitle}>Filters</Text>
              <TouchableOpacity onPress={() => { setFilter("All"); setStatusFilter("All"); }}>
                <Text style={[s.clearAllText, { color: colors.primary }]}>Clear all</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setFilterOpen(false)} style={{ marginLeft: 12 }}>
                <Ionicons name="close" size={22} color={isDark ? "#fff" : "#1E293B"} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={s.filterSection}>
                <Text style={s.filterSectionTitle}>ORGANIZATION TYPE</Text>
                {FILTER_OPTIONS.map((opt) => (
                  <TouchableOpacity key={opt} style={s.filterOption} onPress={() => setFilter(opt)}>
                    <View style={[s.radioOuter, filter === opt && s.radioOuterActive]}>
                      {filter === opt && <View style={s.radioInner} />}
                    </View>
                    <Text style={s.filterOptionText}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={s.filterDivider} />

              <View style={s.filterSection}>
                <Text style={s.filterSectionTitle}>STATUS</Text>
                {(["All", "Active", "Inactive"] as const).map((opt) => (
                  <TouchableOpacity key={opt} style={s.filterOption} onPress={() => setStatusFilter(opt)}>
                    <View style={[s.radioOuter, statusFilter === opt && s.radioOuterActive]}>
                      {statusFilter === opt && <View style={s.radioInner} />}
                    </View>
                    <Text style={s.filterOptionText}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ height: 24 }} />
            </ScrollView>

            <View style={s.drawerFooter}>
              <TouchableOpacity
                style={[s.applyBtn, { backgroundColor: colors.primary }]}
                onPress={() => setFilterOpen(false)}
              >
                <Text style={s.applyBtnText}>Apply Filters</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* ══ RIGHT NAV DRAWER ══ */}
        <Modal visible={navOpen} transparent animationType="fade" onRequestClose={() => setNavOpen(false)}>
          <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setNavOpen(false)} />
          <View style={[s.navDrawer, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
            <View style={s.drawerHeader}>
              <Image source={require("../../assets/images/icon.png")} style={{ width: 32, height: 32 }} resizeMode="contain" />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={s.drawerTitle}>FDH Admin</Text>
                <Text style={s.drawerSubtitle}>System Administrator</Text>
              </View>
              <TouchableOpacity onPress={() => setNavOpen(false)}>
                <Ionicons name="close" size={22} color={isDark ? "#fff" : "#1E293B"} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={s.navSection}>
                {NAV_ITEMS.map((item, i) => {
                  const isActive = activeRoute === item.route;
                  return (
                    <TouchableOpacity
                      key={`nav-${i}`}
                      style={[s.navItem, isActive && s.navItemActive]}
                      onPress={() => handleNav(item.route)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name={item.icon as any} size={19} color={isActive ? colors.primary : isDark ? "#94A3B8" : "#64748B"} />
                      <Text style={[s.navLabel, isActive && s.navLabelActive]}>{item.label}</Text>
                      {item.hasChildren && (
                        <Ionicons name="chevron-down" size={13} color={isDark ? "#94A3B8" : "#64748B"} style={{ marginLeft: "auto" }} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={[s.filterDivider, { marginHorizontal: 16 }]} />
              <Text style={s.navSectionLabel}>MORE</Text>
              <View style={s.navSection}>
                {NAV_BOTTOM.map((item, i) => (
                  <TouchableOpacity key={`nav-bot-${i}`} style={s.navItem} onPress={() => handleNav(item.route)} activeOpacity={0.7}>
                    <Ionicons name={item.icon as any} size={19} color={(item as any).danger ? "#EF4444" : isDark ? "#94A3B8" : "#64748B"} />
                    <Text style={[s.navLabel, (item as any).danger && { color: "#EF4444" }]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        </Modal>

        <ProfileSwitcher visible={switcherVisible} onClose={() => setSwitcherVisible(false)} currentRole="system" />

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function styles(colors: any, isDark: boolean) {
  const BORDER  = isDark ? "#1E293B" : "#E5E7EB";
  const TEXT    = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED   = colors.textMuted  ?? (isDark ? "#64748B" : "#9CA3AF");
  const PRIMARY = colors.primary    ?? "#2563EB";
  const BG      = colors.background ?? (isDark ? "#0D1117" : "#F8FAFC");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const CARD    = isDark ? "#0F172A" : "#FFFFFF";
  const CARD2   = isDark ? "#1E293B" : "#F9FAFB";

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },

    // ── UPDATED HEADER (matches hospital-group style) ──
    header: {
      flexDirection: "row", alignItems: "center", gap: 10,
      paddingHorizontal: 14, paddingVertical: 12,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    backBox: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: PRIMARY + "18", alignItems: "center", justifyContent: "center",
    },
    headerTitle: { fontSize: 15, fontWeight: "700", color: TEXT },
    headerSub:   { fontSize: 11, color: MUTED, marginTop: 1 },

    searchRow: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 10,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    searchBox: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 1, borderColor: BORDER, borderRadius: 10,
      paddingHorizontal: 10, paddingVertical: 9,
      backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
    searchInput:   { flex: 1, fontSize: 14, color: TEXT, padding: 0 },
    filterIconBtn: {
      width: 38, height: 38, borderRadius: 10,
      backgroundColor: isDark ? "#1E293B" : "#F1F5F9",
      alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: BORDER,
    },

    typeChipRow: { backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER, flexGrow: 0 },
    typeChip: {
      paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20,
      borderWidth: 1, borderColor: BORDER,
      backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
    typeChipActive:     { backgroundColor: PRIMARY, borderColor: PRIMARY },
    typeChipText:       { fontSize: 13, color: TEXT, fontWeight: "500" },
    typeChipTextActive: { color: "#fff", fontWeight: "700" },

    card: {
      backgroundColor: CARD, marginHorizontal: 12, marginVertical: 4,
      borderRadius: 12, padding: 14,
      shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.06, shadowRadius: 4, elevation: 2,
      borderWidth: 1, borderColor: isDark ? "#1E293B" : "#F1F5F9",
    },
    cardEven: { backgroundColor: CARD2 },

    cardRow1: { flexDirection: "row", alignItems: "center", marginBottom: 8, gap: 10 },
    cardIconWrap: {
      width: 40, height: 40, borderRadius: 10,
      backgroundColor: PRIMARY + "18",
      alignItems: "center", justifyContent: "center",
    },
    cardName: { fontSize: 15, fontWeight: "700", color: TEXT },
    cardType: { fontSize: 12, color: MUTED, marginTop: 1 },

    statusBadge: {
      flexDirection: "row", alignItems: "center", gap: 4,
      paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20,
    },
    statusBadgeActive:   { backgroundColor: isDark ? "#052E16" : "#DCFCE7" },
    statusBadgeInactive: {
      backgroundColor: isDark ? "#ffffff" : "#ebd1d1",
      borderWidth: 0, borderColor: isDark ? "#fff8f8" : "#ffffff",
    },
    statusDot:  { width: 6, height: 6, borderRadius: 3 },
    statusText: { fontSize: 12, fontWeight: "600" },

    cardMeta: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 8 },
    cardMetaText: { fontSize: 12, color: MUTED },
    metaDot:      { width: 3, height: 3, borderRadius: 2, backgroundColor: isDark ? "#334155" : "#D1D5DB" },

    adminRow: {
      flexDirection: "row", alignItems: "flex-start", gap: 6,
      paddingTop: 8, borderTopWidth: 1, borderTopColor: isDark ? "#1E293B" : "#F1F5F9",
    },
    adminText:  { fontSize: 12, color: TEXT, fontWeight: "500" },
    adminMore:  { fontSize: 11, color: MUTED, marginTop: 2 },
    detailsBtn: { padding: 4 },

    footer: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 14, paddingVertical: 10,
      borderTopWidth: 1, borderTopColor: BORDER, backgroundColor: SURFACE,
      flexWrap: "wrap", gap: 6,
    },
    footerCount:       { fontSize: 12, color: MUTED },
    footerRight:       { flexDirection: "row", alignItems: "center", gap: 8 },
    perPageRow:        { flexDirection: "row", alignItems: "center", gap: 3 },
    perPageBtn:        { paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: BORDER, borderRadius: 5 },
    perPageBtnActive:  { backgroundColor: PRIMARY, borderColor: PRIMARY },
    perPageText:       { fontSize: 12, color: TEXT },
    perPageTextActive: { color: "#fff", fontWeight: "600" },
    paginationRow:     { flexDirection: "row", alignItems: "center", gap: 4 },
    pageBtn:           { minWidth: 30, height: 30, borderRadius: 6, borderWidth: 1, borderColor: BORDER, backgroundColor: SURFACE, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
    pageBtnActive:     { backgroundColor: PRIMARY, borderColor: PRIMARY },
    pageBtnDisabled:   { opacity: 0.35 },
    pageBtnText:       { fontSize: 12, color: TEXT },
    pageBtnActiveText: { color: "#fff", fontWeight: "700" },

    centerState:     { flex: 1, justifyContent: "center", alignItems: "center", gap: 10, padding: 40, minHeight: 200 },
    centerStateText: { color: MUTED, fontSize: 14 },
    errorTitle:      { fontSize: 18, fontWeight: "700", color: "#ff0000" },
    errorSub:        { color: MUTED, marginTop: 4, textAlign: "center", paddingHorizontal: 20 },
    retryBtn:        { marginTop: 12, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 8 },
    retryText:       { color: "#fff", fontWeight: "600" },
    backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
    detailBackdrop: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.45)",
    },
    detailWrapper: {
      flex: 1, alignItems: "center", justifyContent: "center",
      paddingHorizontal: 20,
    },
    detailCard: {
      width: "100%", backgroundColor: SURFACE,
      borderRadius: 20, padding: 22,
      shadowColor: "#000", shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.18, shadowRadius: 24, elevation: 16,
    },

    detailHeader: {
      flexDirection: "row", alignItems: "flex-start",
      marginBottom: 18,
    },
    detailName: {
      fontSize: 22, fontWeight: "800", color: TEXT,
      marginBottom: 8,
    },
    detailTypeBadge: {
      alignSelf: "flex-start",
      backgroundColor: isDark ? "#1E293B" : "#EFF6FF",
      borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4,
      borderWidth: 1, borderColor: isDark ? "#334155" : "#BFDBFE",
    },
    detailTypeBadgeText: {
      fontSize: 11, fontWeight: "700",
      color: PRIMARY, letterSpacing: 0.5,
    },
    detailCloseBtn: {
      width: 32, height: 32, borderRadius: 16,
      backgroundColor: isDark ? "#1E293B" : "#F3F4F6",
      alignItems: "center", justifyContent: "center",
      marginLeft: 8, marginTop: 2,
    },

    detailInfoRow: {
      flexDirection: "row", gap: 10, marginBottom: 16,
    },
    detailInfoBox: {
      flex: 1,
      backgroundColor: isDark ? "#0F172A" : "#F8FAFC",
      borderRadius: 10, padding: 14,
      borderWidth: 1, borderColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    detailInfoLabel: {
      fontSize: 10, fontWeight: "700", color: MUTED,
      letterSpacing: 0.6, marginBottom: 6,
    },
    detailInfoValue: {
      fontSize: 16, fontWeight: "700", color: TEXT,
    },

    detailAdminSection: {
      borderWidth: 1, borderColor: isDark ? "#1E293B" : "#E5E7EB",
      borderRadius: 12, padding: 14,
    },
    detailAdminTitle: {
      fontSize: 15, fontWeight: "700", color: PRIMARY,
      marginBottom: 14,
    },
    detailNoAdmin: { fontSize: 13, color: MUTED, fontStyle: "italic" },
    detailAdminRow: {
      flexDirection: "row", alignItems: "center", gap: 12,
    },
    detailAvatar: {
      width: 46, height: 46, borderRadius: 23,
      alignItems: "center", justifyContent: "center",
      flexShrink: 0,
    },
    detailAvatarText: {
      fontSize: 18, fontWeight: "800", color: "#fff",
    },
    detailAdminName: {
      fontSize: 15, fontWeight: "700", color: TEXT, marginBottom: 2,
    },
    detailAdminFdhId: {
      fontSize: 13, color: PRIMARY, fontWeight: "500", marginBottom: 1,
    },
    detailAdminRole: {
      fontSize: 12, color: MUTED,
    },

    filterDrawer: {
      position: "absolute", top: 0, right: 0, bottom: 0,
      width: SIDEBAR_WIDTH,
      paddingTop: Platform.OS === "android" ? 40 : 54,
      shadowColor: "#000", shadowOffset: { width: 4, height: 0 },
      shadowOpacity: 0.18, shadowRadius: 16, elevation: 24,
    },
    drawerHeader: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingBottom: 14,
      borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#E5E7EB",
      marginBottom: 4, gap: 8,
    },
    drawerTitle:    { fontSize: 16, fontWeight: "800", color: isDark ? "#F1F5F9" : "#1E293B", flex: 1 },
    drawerSubtitle: { fontSize: 10, color: MUTED, marginTop: 1 },
    clearAllText:   { fontSize: 13, fontWeight: "600" },
    drawerFooter: {
      padding: 14, borderTopWidth: 1,
      borderTopColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    applyBtn:     { borderRadius: 10, paddingVertical: 13, alignItems: "center" },
    applyBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },

    filterSection:      { paddingHorizontal: 16, paddingVertical: 12 },
    filterSectionTitle: { fontSize: 10, fontWeight: "800", color: MUTED, letterSpacing: 0.8, marginBottom: 10 },
    filterOption:       { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
    filterOptionText:   { fontSize: 14, color: TEXT },
    radioOuter: {
      width: 18, height: 18, borderRadius: 9,
      borderWidth: 2, borderColor: isDark ? "#334155" : "#D1D5DB",
      alignItems: "center", justifyContent: "center",
    },
    radioOuterActive: { borderColor: PRIMARY },
    radioInner:       { width: 8, height: 8, borderRadius: 4, backgroundColor: PRIMARY },
    filterDivider:    { height: 1, backgroundColor: isDark ? "#1E293B" : "#F1F5F9" },

    navDrawer: {
      position: "absolute", top: 0, right: 0, bottom: 0,
      width: NAV_SIDEBAR_WIDTH,
      paddingTop: Platform.OS === "android" ? 40 : 54,
      shadowColor: "#000", shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.18, shadowRadius: 16, elevation: 24,
    },
    navSection:      { paddingHorizontal: 10, paddingTop: 4 },
    navItem: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 12, paddingVertical: 11,
      borderRadius: 10, marginBottom: 2, gap: 12,
    },
    navItemActive:   { backgroundColor: PRIMARY + "18" },
    navLabel:        { fontSize: 13, fontWeight: "500", color: isDark ? "#94A3B8" : "#64748B", flex: 1 },
    navLabelActive:  { color: PRIMARY, fontWeight: "700" },
    navSectionLabel: {
      fontSize: 10, fontWeight: "700", letterSpacing: 1,
      color: isDark ? "#475569" : "#94A3B8",
      paddingHorizontal: 22, marginBottom: 4, marginTop: 4,
    },
  });
}