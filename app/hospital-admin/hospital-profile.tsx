/**
 * HospitalProfileScreen.tsx
 *
 * "Hospital Profile" screen for the Hospital Admin section.
 * Mirrors the web reference screenshot: Hospital Info, Unique Identifiers,
 * Address, Key Personnel, Facilities & Services, Financial & Legal, and a
 * scrollable checkbox list of Hospital Departments grouped by category.
 *
 * Each section above is now its own swipeable page (swipe left/right, or tap
 * a tab) instead of one long vertical scroll, and every field is rendered
 * full-width, one per line.
 *
 * Endpoints used (from swagger.json):
 *  - GET   /api/v{version}/OrganizationProfile/{organizationFhirId}
 *  - PATCH /api/v{version}/OrganizationProfile/{organizationFhirId}
 *  - GET   /api/v{version}/Department/hospitals/{hospitalId}/departments
 *  - GET   /api/v{version}/lookup/departments   (full catalog, grouped by category)
 *
 * Drop into your screens/ directory and register the route name in
 * navigation/navItems.ts (e.g. "HospitalProfile") + wire it into the
 * Hospital Admin stack in App.tsx.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    NativeScrollEvent,
    NativeSyntheticEvent,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useLang } from '../../context/LangContext';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const API_BASE = 'http://68.178.167.169/fdh';
const API_VERSION = '1';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface DepartmentLookupItem {
  departmentId?: string;
  id?: string;
  name?: string;
  code?: string;
  category?: string;
}

interface HospitalDepartmentsByCategory {
  [category: string]: DepartmentLookupItem[];
}

interface HospitalProfileForm {
  // Hospital Info
  hospitalName: string;
  yearOfEstablishment: string;
  website: string;
  emergencyNumber: string;
  hospitalCode: string;
  hospitalEmail: string;
  // Unique Identifiers
  registrationNumber: string;
  licenseNumber: string;
  licenseExpiry: string;
  accreditationDetails: string;
  hospitalType: string;
  ntnNumber: string;
  // Address
  streetAddress: string;
  city: string;
  province: string;
  postalCode: string;
  // Key Personnel
  medicalDirectorName: string;
  ownerEmail: string;
  buildingOwnership: string;
  itAdminContactPerson: string;
  // Facilities - Services
  specializationName: string;
  specializationDescription: string;
  serviceName: string;
  serviceRate: string;
  serviceDiscounts: string;
  // Financial & Legal
  paymentMethod: string;
  bankNameDetails: string;
  accountTitle: string;
  accountNumber: string;
  branchCode: string;
  secpRegistrationNo: string;
}

const EMPTY_FORM: HospitalProfileForm = {
  hospitalName: '',
  yearOfEstablishment: '',
  website: '',
  emergencyNumber: '',
  hospitalCode: '',
  hospitalEmail: '',
  registrationNumber: '',
  licenseNumber: '',
  licenseExpiry: '',
  accreditationDetails: '',
  hospitalType: '',
  ntnNumber: '',
  streetAddress: '',
  city: '',
  province: '',
  postalCode: '',
  medicalDirectorName: '',
  ownerEmail: '',
  buildingOwnership: '',
  itAdminContactPerson: '',
  specializationName: '',
  specializationDescription: '',
  serviceName: '',
  serviceRate: '',
  serviceDiscounts: '',
  paymentMethod: '',
  bankNameDetails: '',
  accountTitle: '',
  accountNumber: '',
  branchCode: '',
  secpRegistrationNo: '',
};

// Maps our flat form fields to the several possible key spellings the API
// might use, since OrganizationProfile's schema is an open object in swagger.
const FIELD_KEY_CANDIDATES: Record<keyof HospitalProfileForm, string[]> = {
  hospitalName: ['hospitalName', 'name', 'organizationName'],
  yearOfEstablishment: ['yearOfEstablishment', 'year_of_Establishment', 'establishmentYear'],
  website: ['website', 'url'],
  emergencyNumber: ['emergencyNumber', 'emergency_Number', 'emergencyContact'],
  hospitalCode: ['hospitalCode', 'hospital_code', 'code'],
  hospitalEmail: ['hospitalEmail', 'email'],
  registrationNumber: ['registrationNumber', 'registration_Number', 'secpNumber'],
  licenseNumber: ['licenseNumber', 'license_Number'],
  licenseExpiry: ['licenseExpiry', 'licenseExpiryDate', 'license_expiry'],
  accreditationDetails: ['accreditationDetails', 'accreditation'],
  hospitalType: ['hospitalType', 'typeText', 'organizationType'],
  ntnNumber: ['ntnNumber', 'ntn_Number', 'registration_NTN_No'],
  streetAddress: ['streetAddress', 'street_Address', 'addressLine1'],
  city: ['city'],
  province: ['province', 'state'],
  postalCode: ['postalCode', 'postal_Code'],
  medicalDirectorName: ['medicalDirectorName', 'directorName', 'medicalDirectorCeoName'],
  ownerEmail: ['ownerEmail', 'owner_Email'],
  buildingOwnership: ['buildingOwnership', 'building_Ownership'],
  itAdminContactPerson: ['itAdminContactPerson', 'itAdminContact', 'it_Admin_Contact_Person'],
  specializationName: ['specializationName'],
  specializationDescription: ['specializationDescription'],
  serviceName: ['serviceName'],
  serviceRate: ['serviceRate'],
  serviceDiscounts: ['serviceDiscounts'],
  paymentMethod: ['paymentMethod', 'payment_Method'],
  bankNameDetails: ['bankNameDetails', 'bankName'],
  accountTitle: ['accountTitle', 'account_Title'],
  accountNumber: ['accountNumber', 'account_Number'],
  branchCode: ['branchCode', 'branch_Code'],
  secpRegistrationNo: ['secpRegistrationNo', 'secP_Registration_No'],
};

// -----------------------------------------------------------------------
// Section / page configuration — each entry becomes one swipeable page.
// Fields are rendered one per line (full width) within their page.
// -----------------------------------------------------------------------

type FieldOpts = { placeholder?: string; keyboardType?: 'default' | 'email-address' | 'numeric' | 'url' };

interface SectionFieldConfig {
  field: keyof HospitalProfileForm;
  label: string;
  opts?: FieldOpts;
}

interface SectionPageConfig {
  key: string;
  title: string;
  fields: SectionFieldConfig[];
}

const SECTION_PAGES: SectionPageConfig[] = [
  {
    key: 'hospitalInfo',
    title: 'Hospital Info',
    fields: [
      { field: 'hospitalName', label: 'Hospital Name' },
      { field: 'yearOfEstablishment', label: 'Year of Establishment', opts: { keyboardType: 'numeric' } },
      { field: 'website', label: 'Website', opts: { keyboardType: 'url' } },
      { field: 'emergencyNumber', label: 'Emergency Number', opts: { keyboardType: 'numeric' } },
      { field: 'hospitalCode', label: 'Hospital Code' },
      { field: 'hospitalEmail', label: 'Hospital Email', opts: { keyboardType: 'email-address' } },
    ],
  },
  {
    key: 'uniqueIdentifiers',
    title: 'Unique Identifiers',
    fields: [
      { field: 'registrationNumber', label: 'Registration Number' },
      { field: 'licenseNumber', label: 'License Number' },
      { field: 'licenseExpiry', label: 'License Expiry', opts: { placeholder: 'MM/DD/YYYY' } },
      { field: 'accreditationDetails', label: 'Accreditation Details' },
      { field: 'hospitalType', label: 'Hospital Type' },
      { field: 'ntnNumber', label: 'NTN Number' },
    ],
  },
  {
    key: 'address',
    title: 'Address',
    fields: [
      { field: 'streetAddress', label: 'Street Address' },
      { field: 'city', label: 'City' },
      { field: 'province', label: 'Province' },
      { field: 'postalCode', label: 'Postal Code', opts: { keyboardType: 'numeric' } },
    ],
  },
  {
    key: 'keyPersonnel',
    title: 'Key Personnel',
    fields: [
      { field: 'medicalDirectorName', label: 'Medical Director / CEO Name' },
      { field: 'ownerEmail', label: 'Owner Email', opts: { keyboardType: 'email-address' } },
      { field: 'buildingOwnership', label: 'Building Ownership' },
      { field: 'itAdminContactPerson', label: 'IT / Admin Contact Person' },
    ],
  },
  {
    key: 'facilitiesServices',
    title: 'Facilities - Services',
    fields: [
      { field: 'specializationName', label: 'Specialization Name' },
      { field: 'specializationDescription', label: 'Specialization Description' },
      { field: 'serviceName', label: 'Service Name' },
      { field: 'serviceRate', label: 'Service Rate', opts: { keyboardType: 'numeric' } },
      { field: 'serviceDiscounts', label: 'Service Discounts' },
    ],
  },
  {
    key: 'financialLegal',
    title: 'Financial & Legal',
    fields: [
      { field: 'paymentMethod', label: 'Payment Method (PDA Wallet)' },
      { field: 'bankNameDetails', label: 'Bank Name / Details' },
      { field: 'accountTitle', label: 'Account Title' },
      { field: 'accountNumber', label: 'Account Number', opts: { keyboardType: 'numeric' } },
      { field: 'branchCode', label: 'Branch Code' },
      { field: 'secpRegistrationNo', label: 'SECP Registration No' },
    ],
  },
];

// The departments page is appended after SECTION_PAGES (see PAGE_TITLES below).
const PAGE_TITLES = [...SECTION_PAGES.map((p) => p.title), 'Hospital Departments'];
const TOTAL_PAGES = PAGE_TITLES.length;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function pickFirst(source: Record<string, any>, candidates: string[]): string {
  for (const key of candidates) {
    const value = source?.[key];
    if (value !== undefined && value !== null) return String(value);
  }
  return '';
}

function flattenApiResponseToForm(raw: any): HospitalProfileForm {
  // API responses sometimes nest under `data`, or under sub-objects that
  // mirror the corporate registration shape (hospital_Info, address, etc).
  const source: Record<string, any> = {
    ...(raw ?? {}),
    ...(raw?.data ?? {}),
    ...(raw?.hospital_Info ?? raw?.hospitalInfo ?? {}),
    ...(raw?.address ?? {}),
    ...(raw?.unique_Identifiers ?? raw?.uniqueIdentifiers ?? {}),
    ...(raw?.key_Personnel ?? raw?.keyPersonnel ?? {}),
    ...(raw?.financial_Legal ?? raw?.financialLegal ?? {}),
  };

  const result = {} as HospitalProfileForm;
  (Object.keys(FIELD_KEY_CANDIDATES) as (keyof HospitalProfileForm)[]).forEach((field) => {
    result[field] = pickFirst(source, FIELD_KEY_CANDIDATES[field]);
  });
  return result;
}

function buildPatchPayload(form: HospitalProfileForm): Record<string, any> {
  // PATCH accepts an open object — send the primary key spelling for each field.
  const payload: Record<string, any> = {};
  (Object.keys(form) as (keyof HospitalProfileForm)[]).forEach((field) => {
    const primaryKey = FIELD_KEY_CANDIDATES[field][0];
    payload[primaryKey] = form[field];
  });
  return payload;
}

async function authHeaders() {
  const token = await AsyncStorage.getItem('fdh_access_token');
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

// Deliberately untyped against RootStackParamList: using the hooks below
// means this component takes no props, so it's assignable to
// `component={HospitalProfileScreen}` on any navigator regardless of
// whether "MyProfile"/"HospitalProfile" is registered there yet.
// If organizationFhirId isn't passed as a route param, it falls back to
// the logged-in user's own org id (see fdh_user in AsyncStorage).

export default function HospitalProfileScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const { colors } = useLang();
  // Cast to `any` at the point of use: this project's color token list is
  // large/evolving (see ThemeLanguageContextType), and we only need a
  // muted/secondary text color here. Swap `mutedColor` below for whatever
  // token your theme actually exposes (e.g. colors.textSecondary,
  // colors.subText, colors.placeholder) once you confirm the name.
  const themeColors = colors as any;
  const mutedColor: string = themeColors.textSecondary ?? themeColors.muted ?? themeColors.text;
  const styles = useMemo(() => makeStyles(themeColors, mutedColor), [themeColors, mutedColor]);

  const [organizationFhirId, setOrganizationFhirId] = useState<string | number | undefined>(
    route?.params?.organizationFhirId,
  );

  // Fall back to the logged-in user's own organization id if none was
  // passed via route params (e.g. when this screen is opened from a
  // sidebar/menu item rather than a "view hospital" list row).
  useEffect(() => {
    if (organizationFhirId) return;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('fdh_user');
        if (!raw) return;
        const user = JSON.parse(raw);
        const fallbackId =
          user?.organizationFhirId ?? user?.hospitalOrgFhirId ?? user?.orgFhirId ?? user?.organizationId;
        if (fallbackId) setOrganizationFhirId(fallbackId);
      } catch (err) {
        console.warn('[HospitalProfileScreen] could not resolve org id from fdh_user', err);
      }
    })();
  }, [organizationFhirId]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<HospitalProfileForm>(EMPTY_FORM);
  const [departmentsByCategory, setDepartmentsByCategory] = useState<HospitalDepartmentsByCategory>({});
  const [selectedDepartmentIds, setSelectedDepartmentIds] = useState<Set<string>>(new Set());

  // Swipeable-page state
  const [activePage, setActivePage] = useState(0);
  const pagerRef = useRef<ScrollView>(null);
  const tabsScrollRef = useRef<ScrollView>(null);

  const goBackSafe = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
  }, [navigation]);

  const updateField = useCallback((field: keyof HospitalProfileForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const goToPage = useCallback((index: number) => {
    pagerRef.current?.scrollTo({ x: index * SCREEN_WIDTH, animated: true });
    setActivePage(index);
  }, []);

  const onPagerScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setActivePage(idx);
  }, []);

  // -------------------------------------------------------------------------
  // Fetch profile + department catalog + currently-assigned departments
  // -------------------------------------------------------------------------
  const loadProfile = useCallback(async () => {
    if (!organizationFhirId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const headers = await authHeaders();

      const [profileRes, lookupRes, assignedRes] = await Promise.all([
        fetch(`${API_BASE}/api/v${API_VERSION}/OrganizationProfile/${organizationFhirId}`, { headers }),
        fetch(`${API_BASE}/api/v${API_VERSION}/lookup/departments`, { headers }),
        fetch(
          `${API_BASE}/api/v${API_VERSION}/Department/hospitals/${organizationFhirId}/departments?includeInactive=false`,
          { headers },
        ),
      ]);

      if (profileRes.ok) {
        const rawProfile = await profileRes.json().catch(() => ({}));
        setForm(flattenApiResponseToForm(rawProfile));
      }

      if (lookupRes.ok) {
        const rawLookup = await lookupRes.json().catch(() => []);
        const list: DepartmentLookupItem[] = Array.isArray(rawLookup)
          ? rawLookup
          : rawLookup?.data ?? rawLookup?.items ?? [];

        const grouped: HospitalDepartmentsByCategory = {};
        list.forEach((dep) => {
          const category = dep.category || 'Other';
          if (!grouped[category]) grouped[category] = [];
          grouped[category].push(dep);
        });
        setDepartmentsByCategory(grouped);
      }

      if (assignedRes.ok) {
        const rawAssigned = await assignedRes.json().catch(() => []);
        const assignedList: DepartmentLookupItem[] = Array.isArray(rawAssigned)
          ? rawAssigned
          : rawAssigned?.data ?? rawAssigned?.items ?? [];
        const ids = new Set(
          assignedList
            .map((d) => d.departmentId || d.id)
            .filter((v): v is string => Boolean(v)),
        );
        setSelectedDepartmentIds(ids);
      }
    } catch (err) {
      console.warn('[HospitalProfileScreen] load failed', err);
      Alert.alert('Error', 'Could not load hospital profile.');
    } finally {
      setLoading(false);
    }
  }, [organizationFhirId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const toggleDepartment = useCallback((departmentId?: string) => {
    if (!departmentId) return;
    setSelectedDepartmentIds((prev) => {
      const next = new Set(prev);
      if (next.has(departmentId)) next.delete(departmentId);
      else next.add(departmentId);
      return next;
    });
  }, []);

  // -------------------------------------------------------------------------
  // Save (optimistic — revert form/selection on failure)
  // -------------------------------------------------------------------------
  const handleUpdateProfile = useCallback(async () => {
    if (!organizationFhirId) return;

    const previousForm = form;
    const previousSelected = new Set(selectedDepartmentIds);

    setSaving(true);
    try {
      const headers = await authHeaders();

      const patchRes = await fetch(
        `${API_BASE}/api/v${API_VERSION}/OrganizationProfile/${organizationFhirId}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify(buildPatchPayload(form)),
        },
      );

      if (!patchRes.ok) {
        throw new Error(`Profile update failed (${patchRes.status})`);
      }

      const departmentRes = await fetch(
        `${API_BASE}/api/v${API_VERSION}/Department/hospital/${organizationFhirId}/add`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(
            Array.from(selectedDepartmentIds).map((id) => ({ id })),
          ),
        },
      );

      if (!departmentRes.ok) {
        throw new Error(`Department update failed (${departmentRes.status})`);
      }

      Alert.alert('Success', 'Hospital profile updated.');
    } catch (err) {
      console.warn('[HospitalProfileScreen] save failed', err);
      setForm(previousForm);
      setSelectedDepartmentIds(previousSelected);
      Alert.alert('Error', 'Could not update hospital profile.');
    } finally {
      setSaving(false);
    }
  }, [organizationFhirId, form, selectedDepartmentIds]);

  // -------------------------------------------------------------------------
  // Render helpers
  // -------------------------------------------------------------------------

  const renderField = (label: string, field: keyof HospitalProfileForm, opts?: FieldOpts) => (
    <View style={styles.fieldWrap} key={field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={form[field]}
        placeholder={opts?.placeholder ?? `Enter ${label.toLowerCase()}`}
        placeholderTextColor={mutedColor}
        keyboardType={opts?.keyboardType ?? 'default'}
        onChangeText={(val) => updateField(field, val)}
      />
    </View>
  );

  const selectedCount = selectedDepartmentIds.size;

  if (loading) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.centerFill}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header — matches pre-intimation-status.tsx style */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBox}
            onPress={goBackSafe}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Hospital Profile</Text>
            <Text style={styles.headerSub}>Manage hospital administration details</Text>
          </View>
        </View>

        {/* Section tabs — tap to jump, also reflects swipe position */}
        <ScrollView
          ref={tabsScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabsBar}
          contentContainerStyle={styles.tabsBarContent}
        >
          {PAGE_TITLES.map((title, index) => {
            const active = index === activePage;
            return (
              <TouchableOpacity
                key={title}
                style={[styles.tabChip, active && styles.tabChipActive]}
                onPress={() => goToPage(index)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabChipText, active && styles.tabChipTextActive]}>{title}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Swipeable pages — swipe left/right between sections */}
        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onPagerScrollEnd}
          style={styles.pager}
        >
          {SECTION_PAGES.map((section) => (
            <ScrollView
              key={section.key}
              style={{ width: SCREEN_WIDTH }}
              contentContainerStyle={styles.pageContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {section.fields.map((f) => renderField(f.label, f.field, f.opts))}
            </ScrollView>
          ))}

          {/* Hospital Departments page */}
          <ScrollView
            style={{ width: SCREEN_WIDTH }}
            contentContainerStyle={styles.pageContent}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            {Object.keys(departmentsByCategory).length === 0 ? (
              <Text style={styles.emptyText}>No departments available.</Text>
            ) : (
              Object.entries(departmentsByCategory).map(([category, deps]) => (
                <View key={category} style={styles.categoryBlock}>
                  <Text style={styles.categoryTitle}>{category}</Text>
                  {deps.map((dep) => {
                    const id = dep.departmentId || dep.id || dep.name || '';
                    const checked = selectedDepartmentIds.has(id);
                    return (
                      <TouchableOpacity
                        key={id}
                        style={styles.checkboxRow}
                        onPress={() => toggleDepartment(id)}
                        activeOpacity={0.7}
                      >
                        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                          {checked && <Ionicons name="checkmark" size={13} color="#fff" />}
                        </View>
                        <Text style={styles.checkboxLabel}>
                          {dep.name} {dep.code ? `(${dep.code})` : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))
            )}
            <Text style={styles.selectedCountText}>selected {selectedCount} department(s)</Text>
          </ScrollView>
        </ScrollView>

        {/* Page dots */}
        <View style={styles.dotsRow}>
          {PAGE_TITLES.map((_, index) => (
            <View key={index} style={[styles.dot, index === activePage && styles.dotActive]} />
          ))}
        </View>

        {/* Update button */}
        <TouchableOpacity
          style={[styles.updateButton, saving && styles.updateButtonDisabled]}
          onPress={handleUpdateProfile}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.updateButtonText}>Update Profile</Text>
          )}
        </TouchableOpacity>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

function makeStyles(colors: any, mutedColor: string) {
  const PRIMARY = colors.primary ?? '#2563EB';

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    centerFill: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // Header — matches pre-intimation-status.tsx
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backBox: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: PRIMARY + '18',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    headerSub: {
      fontSize: 11,
      color: mutedColor,
      marginTop: 1,
    },

    // Section tabs
    tabsBar: {
      height: 52,
      flexGrow: 0,
      flexShrink: 0,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    tabsBarContent: {
      alignItems: 'center',   // stops chips stretching to full height
      paddingHorizontal: 12,
      gap: 8,
    },
    tabChip: {
      alignSelf: 'center',
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 16,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      marginRight: 8,
    },
    tabChipActive: {
      backgroundColor: PRIMARY,
      borderColor: PRIMARY,
    },
    tabChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
    },
    tabChipTextActive: {
      color: '#fff',
    },

    // Pager
    pager: {
      flex: 1,
    },
    pageContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 24,
    },

    fieldWrap: {
      width: '100%',
      marginBottom: 14,
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === 'ios' ? 10 : 8,
      fontSize: 13,
      color: colors.text,
      backgroundColor: colors.surface,
      width: '100%',
    },

    emptyText: {
      color: mutedColor,
      fontSize: 13,
      textAlign: 'center',
      paddingVertical: 12,
    },
    categoryBlock: {
      marginBottom: 14,
    },
    categoryTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
      marginBottom: 6,
    },
    checkboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
    },
    checkbox: {
      width: 18,
      height: 18,
      borderRadius: 4,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 8,
    },
    checkboxChecked: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    checkboxLabel: {
      fontSize: 13,
      color: colors.text,
      flexShrink: 1,
    },
    selectedCountText: {
      fontSize: 11,
      color: mutedColor,
      marginTop: 8,
    },

    // Dots
    dotsRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 8,
      backgroundColor: colors.surface,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.border,
    },
    dotActive: {
      width: 16,
      backgroundColor: PRIMARY,
    },

    updateButton: {
      backgroundColor: colors.primary,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    updateButtonDisabled: {
      opacity: 0.6,
    },
    updateButtonText: {
      color: '#fff',
      fontSize: 15,
      fontWeight: '700',
    },
  });
}