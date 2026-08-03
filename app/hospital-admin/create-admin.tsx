// app/hospital-admin/create-account.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import type { RootStackParamList } from "../../navigation/types";

const NETWORKS = ["Jazz", "Zong", "Telenor", "Ufone", "Warid"];
const API_BASE = "http://68.178.167.169/fdh";
const GENDERS = ["Male", "Female", "Other"];

// Hospital Admin maps to the "Sub-System Admin" role on the backend.
const HOSPITAL_ADMIN_ROLE_NAME = "Sub-System Admin";

const COUNTRIES = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina",
  "Armenia", "Australia", "Austria", "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados",
  "Belarus", "Belgium", "Belize", "Benin", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana",
  "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cabo Verde", "Cambodia", "Cameroon", "Canada",
  "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo", "Costa Rica", "Croatia",
  "Cuba", "Cyprus", "Czech Republic", "Democratic Republic of the Congo", "Denmark", "Djibouti", "Dominica",
  "Dominican Republic", "East Timor", "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia",
  "Eswatini", "Ethiopia", "Fiji", "Finland", "France", "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Greece",
  "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana", "Haiti", "Honduras", "Hungary", "Iceland", "India",
  "Indonesia", "Iran", "Iraq", "Ireland", "Italy", "Ivory Coast", "Jamaica", "Japan", "Jordan", "Kazakhstan",
  "Kenya", "Kiribati", "Kuwait", "Kyrgyzstan", "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya",
  "Liechtenstein", "Lithuania", "Luxembourg", "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta",
  "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia",
  "Montenegro", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru", "Nepal", "Netherlands",
  "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea", "North Macedonia", "Norway", "Oman",
  "Pakistan", "Palau", "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines",
  "Poland", "Portugal", "Qatar", "Romania", "Russia", "Rwanda", "Saint Kitts and Nevis", "Saint Lucia",
  "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia",
  "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands",
  "Somalia", "South Africa", "South Korea", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden",
  "Switzerland", "Syria", "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Togo", "Tonga", "Trinidad and Tobago",
  "Tunisia", "Turkey", "Turkmenistan", "Tuvalu", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom",
  "United States", "Uruguay", "Uzbekistan", "Vanuatu", "Vatican City", "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe",
];

const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};

// ── JWT + defensive applicationId resolution ────────────────────────────
const decodeJwtPayload = (token: string): any => {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4) base64 += "=";
    const json = typeof atob === "function"
      ? atob(base64)
      : Buffer.from(base64, "base64").toString("utf-8");
    return JSON.parse(json);
  } catch { return null; }
};

const pickApplicationId = (obj: any): number | null => {
  if (!obj || typeof obj !== "object") return null;
  const candidates = [
    "applicationId", "ApplicationId", "application_id",
    "appId", "AppId", "app_id",
    "applicationID", "ApplicationID",
  ];
  for (const key of candidates) {
    const v = obj[key];
    if (v != null && v !== "" && !isNaN(Number(v))) return Number(v);
  }
  return null;
};

const getApplicationId = async (): Promise<number | null> => {
  try {
    const val = await AsyncStorage.getItem("fdh_application_id");
    if (val != null && val !== "" && !isNaN(Number(val))) return Number(val);
  } catch {}

  try {
    const userRaw = await AsyncStorage.getItem("fdh_user");
    if (userRaw) {
      const userObj = JSON.parse(userRaw);
      const fromUser =
        pickApplicationId(userObj) ??
        pickApplicationId(userObj?.data) ??
        pickApplicationId(userObj?.tokens);
      if (fromUser != null) return fromUser;
    }
  } catch {}

  try {
    const token = await AsyncStorage.getItem("fdh_access_token");
    if (token) {
      const payload = decodeJwtPayload(token);
      const fromToken = pickApplicationId(payload);
      if (fromToken != null) return fromToken;
    }
  } catch {}

  return null;
};

// Best-effort resolution of the hospital this admin session is scoped to.
// Falls back gracefully if not present — the backend may resolve it from
// the JWT / route param instead.
const getHospitalOrgFhirId = async (routeParam?: number | string): Promise<number | null> => {
  if (routeParam != null && !isNaN(Number(routeParam))) return Number(routeParam);
  try {
    const val = await AsyncStorage.getItem("fdh_hospital_org_fhir_id");
    if (val != null && val !== "" && !isNaN(Number(val))) return Number(val);
  } catch {}
  return null;
};

const formatDateForAPI = (dateStr: string) => {
  if (!dateStr) return "";
  const parts = dateStr.split('/');
  if (parts.length === 3) {
    const date = new Date(parseInt(parts[2]), parseInt(parts[0]) - 1, parseInt(parts[1]));
    if (!isNaN(date.getTime())) return date.toISOString().split('T')[0];
  }
  return "";
};

const splitName = (fullName: string) => {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? "";
  const lastName  = parts.length > 1 ? parts.slice(1).join(" ") : parts[0] ?? "";
  return { firstName, lastName };
};

type UserMode = "new" | "existing";

export default function HospitalAdminCreateAccountScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const route = useRoute<any>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  // route.params?.hospitalOrgFhirId can be passed in when opening this
  // screen from a specific hospital's admin-management screen.
  const hospitalOrgFhirIdParam = route?.params?.hospitalOrgFhirId;

  // ── New / Existing user toggle ──
  const [userMode, setUserMode] = useState<UserMode>("new");

  // ── Existing-user search state ──
  const [existingCnic, setExistingCnic]     = useState("");
  const [searchLoading, setSearchLoading]   = useState(false);
  const [foundUser, setFoundUser]           = useState<{
    userId: string;
    fhirResourceId?: string | null;
    name?: string | null;
  } | null>(null);
  const [assignLoading, setAssignLoading]   = useState(false);

  // Form fields (New user)
  const [fullName, setFullName]               = useState("");
  const [email, setEmail]                     = useState("");
  const [dob, setDob]                         = useState("");
  const [password, setPassword]               = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [network, setNetwork]                 = useState("");
  const [phone, setPhone]                     = useState("");
  const [gender, setGender]     = useState("");
  const [genderOpen, setGenderOpen] = useState(false);
  const [fdhIdType, setFdhIdType]             = useState<"CNIC" | "Passport" | "">("");
  const [fdhIdValue, setFdhIdValue]           = useState("");
  const [passportLocation, setPassportLocation] = useState("");

  const [showPassword, setShowPassword]               = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [networkOpen, setNetworkOpen]                 = useState(false);
  const [countryModalOpen, setCountryModalOpen]       = useState(false);
  const [countrySearch, setCountrySearch]             = useState("");
  const [loading, setLoading]                         = useState(false);

  const filteredCountries = useMemo(
    () => COUNTRIES.filter(c => c.toLowerCase().includes(countrySearch.toLowerCase())),
    [countrySearch]
  );

  const handleCnicChange = (text: string) => {
    setFdhIdValue(text.replace(/\D/g, "").slice(0, 13));
  };

  const handleExistingCnicChange = (text: string) => {
    setExistingCnic(text.replace(/\D/g, "").slice(0, 13));
    setFoundUser(null);
  };

  const handleModeSwitch = (mode: UserMode) => {
    setUserMode(mode);
    // Reset whichever branch's state so switching back and forth is clean.
    if (mode === "new") {
      setExistingCnic("");
      setFoundUser(null);
    }
  };

  // ── Existing user: search by CNIC ──
  const handleFindUser = async () => {
    if (!existingCnic.trim()) {
      Alert.alert("Validation Error", "Please enter a CNIC to search.");
      return;
    }
    if (existingCnic.length !== 13) {
      Alert.alert("Validation Error", "CNIC must be exactly 13 digits.");
      return;
    }

    try {
      setSearchLoading(true);
      setFoundUser(null);
      const token = await getToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const res = await fetch(
        `${API_BASE}/api/v1/Notification/Search-By-FDH-Id?username=${encodeURIComponent(existingCnic.trim())}`,
        { method: "GET", headers }
      );
      const rawText = await res.text();
      let json: any = null;
      if (rawText.trim()) {
        try { json = JSON.parse(rawText); } catch { json = null; }
      }

      if (!res.ok || !json) {
        throw new Error(json?.message || json?.title || `No user found with this CNIC (${res.status}).`);
      }

      const userId =
        json?.userId ?? json?.UserId ?? json?.data?.userId ?? json?.data?.UserId ?? null;
      const fhirResourceId =
        json?.fhirResourceId ?? json?.FhirResourceId ?? json?.data?.fhirResourceId ?? null;
      const name =
        json?.name ?? json?.fullName ?? json?.data?.name ?? json?.data?.fullName ?? null;

      if (!userId) {
        throw new Error("User not found for the given CNIC.");
      }

      setFoundUser({ userId, fhirResourceId, name });
    } catch (e: any) {
      setFoundUser(null);
      Alert.alert("Not Found", e?.message ?? "Could not find a user with this CNIC.");
    } finally {
      setSearchLoading(false);
    }
  };

  // ── Existing user: assign Hospital Admin role ──
  const handleAssignRole = async () => {
    if (!foundUser?.userId) {
      Alert.alert("Validation Error", "Please find a user by CNIC first.");
      return;
    }

    try {
      setAssignLoading(true);
      const token         = await getToken();
      const applicationId = await getApplicationId();
      const hospitalOrgFhirId = await getHospitalOrgFhirId(hospitalOrgFhirIdParam);

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const payload: Record<string, any> = {
        roleName: HOSPITAL_ADMIN_ROLE_NAME,
        applicationId: applicationId ?? 1,
        ...(hospitalOrgFhirId != null ? { hospitalOrgFhirId } : {}),
      };

      const res = await fetch(
        `${API_BASE}/api/v1/RoleSwitch/${foundUser.userId}/roles`,
        { method: "POST", headers, body: JSON.stringify(payload) }
      );
      const rawText = await res.text();
      let json: any = null;
      if (rawText.trim()) {
        try { json = JSON.parse(rawText); } catch { json = { message: rawText }; }
      }

      if (!res.ok) {
        const msg = json?.message || json?.title || json?.error || json?.detail || `Request failed (${res.status})`;
        throw new Error(msg);
      }

      Alert.alert("Success", "Hospital Admin role assigned successfully!", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Something went wrong. Please try again.");
    } finally {
      setAssignLoading(false);
    }
  };

  const validate = () => {
    if (!fullName.trim())    return "Full Name is required.";
    if (!gender)              return "Please select a gender.";
    if (!email.trim())       return "Email is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Please enter a valid email address.";
    if (!dob.trim())         return "Date of Birth is required.";
    if (!password)           return "Password is required.";
    if (password.length < 6) return "Password must be at least 6 characters.";
    if (password !== confirmPassword) return "Passwords do not match.";
    if (!network)            return "Please select a mobile network.";
    if (!phone.trim())       return "Phone Number is required.";
    if (phone.replace(/\D/g, "").length < 10)
      return "Phone number must contain at least 10 digits.";
    if (!fdhIdType)          return "Please select CNIC or Passport.";
    if (!fdhIdValue.trim())  return `${fdhIdType} number is required.`;
    if (fdhIdType === "CNIC" && fdhIdValue.length !== 13)
      return "CNIC must be exactly 13 digits.";
    if (fdhIdType === "Passport" && !passportLocation.trim())
      return "Passport issuing country is required.";
    return null;
  };

  // ── New user: register Hospital Admin ──
  const handleRegister = async () => {
    const err = validate();
    if (err) { Alert.alert("Validation Error", err); return; }

    try {
      setLoading(true);
      const token         = await getToken();
      const applicationId = await getApplicationId();

      if (applicationId == null) {
        console.warn("[HospitalAdminCreateAccount] applicationId not found in storage/token — defaulting to 1.");
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const formattedDate = formatDateForAPI(dob);
      if (!formattedDate) {
        Alert.alert("Validation Error", "Invalid date format. Please use MM/DD/YYYY");
        return;
      }

      const { firstName, lastName } = splitName(fullName);
      const mobileAlias = phone.trim();

      // Matches RegisterSubsystemAdminDto
      const payload: Record<string, any> = {
        userName: fdhIdValue.trim(),
        password,
        email: email.trim().toLowerCase(),
        phoneNumber: phone.trim(),
        gender,
        firstName,
        lastName,
        dateOfBirth: formattedDate,
        applicationId: applicationId ?? 1,
        roleName: HOSPITAL_ADMIN_ROLE_NAME,
        mobileAlias,
        address1: "N/A",
        ...(fdhIdType === "CNIC"
          ? { cnic: fdhIdValue.trim() }
          : { passportNumber: fdhIdValue.trim(), country: passportLocation }),
      };

      const res     = await fetch(`${API_BASE}/api/v1/SubSystemAdmin/register`, {
        method: "POST", headers, body: JSON.stringify(payload),
      });
      const rawText = await res.text();

      let json: any = null;
      if (rawText.trim()) {
        try { json = JSON.parse(rawText); } catch { json = { message: rawText }; }
      }

      if (!res.ok) {
        let msg = json?.message || json?.title || json?.error || json?.detail || "";
        if (json?.errors)     msg = Object.values(json.errors).flat().join(", ") || msg;
        if (json?.ModelState) msg = Object.values(json.ModelState).flat().join(", ") || msg;
        if (!msg) msg = `Request failed (${res.status})`;
        if (/application\s*id/i.test(msg)) {
          msg += " (applicationId could not be resolved from your session — try logging out and back in.)";
        }
        throw new Error(msg);
      }

      Alert.alert("Success", "Hospital Admin account created successfully!", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* ── HEADER ── */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBox}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Create Hospital Admin Account</Text>
            <Text style={s.headerSub}>Register a new hospital administrator</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={s.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* ── NEW / EXISTING USER TOGGLE BAR ── */}
          <View style={s.toggleBar}>
            <TouchableOpacity
              style={s.toggleOpt}
              onPress={() => handleModeSwitch("new")}
              activeOpacity={0.75}
            >
              <View style={[s.radioOuter, userMode === "new" && s.radioOuterSel]}>
                {userMode === "new" && <View style={s.radioInner} />}
              </View>
              <Text style={s.toggleLabel}>New User</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.toggleOpt}
              onPress={() => handleModeSwitch("existing")}
              activeOpacity={0.75}
            >
              <View style={[s.radioOuter, userMode === "existing" && s.radioOuterSel]}>
                {userMode === "existing" && <View style={s.radioInner} />}
              </View>
              <Text style={s.toggleLabel}>Existing User</Text>
            </TouchableOpacity>
          </View>
          <View style={s.toggleDivider} />

          {userMode === "existing" ? (
            <>
              {/* ── EXISTING USER: SEARCH BY CNIC ── */}
              <View style={s.searchPanel}>
                <Text style={s.searchPanelTitle}>Search By: CNIC</Text>

                <Text style={[s.label, { marginTop: 12 }]}>
                  CNIC: <Text style={s.req}>*</Text>
                </Text>
                <View style={s.searchRow}>
                  <TextInput
                    style={[s.input, s.searchInputField]}
                    value={existingCnic}
                    onChangeText={handleExistingCnicChange}
                    placeholder="Add CNIC without dashes"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                    keyboardType="numeric"
                    maxLength={13}
                  />
                  <TouchableOpacity
                    style={[s.findBtn, searchLoading && s.registerBtnDisabled]}
                    onPress={handleFindUser}
                    disabled={searchLoading}
                    activeOpacity={0.85}
                  >
                    {searchLoading
                      ? <ActivityIndicator color="#fff" size="small" />
                      : <Text style={s.findBtnText}>Find User</Text>
                    }
                  </TouchableOpacity>
                </View>

                {foundUser && (
                  <View style={s.foundBox}>
                    <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
                    <Text style={s.foundText} numberOfLines={1}>
                      {foundUser.name ? `User found: ${foundUser.name}` : "User found"}
                    </Text>
                  </View>
                )}
              </View>

              {/* ── ASSIGN ROLE BUTTON ── */}
              <TouchableOpacity
                style={[
                  s.registerBtn,
                  (!foundUser || assignLoading) && s.registerBtnDisabled,
                ]}
                onPress={handleAssignRole}
                disabled={!foundUser || assignLoading}
                activeOpacity={0.85}
              >
                {assignLoading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={s.registerBtnText}>Assign Role</Text>
                }
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* ── FULL NAME ── */}
              <View style={s.fieldFull}>
                <Text style={s.label}>Full Name <Text style={s.req}>*</Text></Text>
                <TextInput
                  style={s.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Enter full name"
                  placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                />
              </View>

              {/* ── GENDER ── */}
              <View style={[s.fieldFull, { zIndex: 998 }]}>
                <Text style={s.label}>Gender <Text style={s.req}>*</Text></Text>
                <TouchableOpacity
                  style={[s.input, s.dropdown]}
                  onPress={() => setGenderOpen(v => !v)}
                  activeOpacity={0.8}
                >
                  <Text style={[s.dropText, !gender && s.dropPh]} numberOfLines={1}>
                    {gender || "Select Gender"}
                  </Text>
                  <Ionicons
                    name={genderOpen ? "chevron-up" : "chevron-down"}
                    size={16}
                    color={isDark ? "#64748B" : "#9CA3AF"}
                  />
                </TouchableOpacity>
                {genderOpen && (
                  <View style={s.dropList}>
                    {GENDERS.map(g => (
                      <TouchableOpacity
                        key={g}
                        style={[s.dropItem, gender === g && s.dropItemActive]}
                        onPress={() => { setGender(g); setGenderOpen(false); }}
                      >
                        <Text style={[s.dropItemText, gender === g && s.dropItemTextActive]}>{g}</Text>
                        {gender === g && (
                          <Ionicons name="checkmark" size={16} color={colors.primary ?? "#2563EB"} />
                        )}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* ── EMAIL | DOB ── */}
              <View style={s.row}>
                <View style={s.half}>
                  <Text style={s.label}>Email <Text style={s.req}>*</Text></Text>
                  <TextInput
                    style={s.input}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholder="admin@example.com"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                  />
                </View>
                <View style={s.half}>
                  <Text style={s.label}>Date of Birth <Text style={s.req}>*</Text></Text>
                  <TextInput
                    style={s.input}
                    value={dob}
                    onChangeText={setDob}
                    placeholder="MM/DD/YYYY"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                    keyboardType="default"
                    maxLength={10}
                  />
                </View>
              </View>

              {/* ── PASSWORD | CONFIRM PASSWORD ── */}
              <View style={s.row}>
                <View style={s.half}>
                  <Text style={s.label}>Password <Text style={s.req}>*</Text></Text>
                  <View style={s.inputWrap}>
                    <TextInput
                      style={[s.input, s.inputPr]}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      placeholder="Min. 6 chars"
                      placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                    />
                    <TouchableOpacity style={s.eyeBtn} onPress={() => setShowPassword(v => !v)}>
                      <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={18}
                        color={isDark ? "#64748B" : "#9CA3AF"}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={s.half}>
                  <Text style={s.label}>Confirm Password <Text style={s.req}>*</Text></Text>
                  <View style={s.inputWrap}>
                    <TextInput
                      style={[s.input, s.inputPr]}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      secureTextEntry={!showConfirmPassword}
                      placeholder="Confirm"
                      placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                    />
                    <TouchableOpacity style={s.eyeBtn} onPress={() => setShowConfirmPassword(v => !v)}>
                      <Ionicons
                        name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                        size={18}
                        color={isDark ? "#64748B" : "#9CA3AF"}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* ── NETWORK | PHONE ── */}
              <View style={s.row}>
                <View style={[s.half, { zIndex: 999 }]}>
                  <Text style={s.label}>Network <Text style={s.req}>*</Text></Text>
                  <TouchableOpacity
                    style={[s.input, s.dropdown]}
                    onPress={() => setNetworkOpen(v => !v)}
                    activeOpacity={0.8}
                  >
                    <Text style={[s.dropText, !network && s.dropPh]} numberOfLines={1}>
                      {network || "Select Network"}
                    </Text>
                    <Ionicons
                      name={networkOpen ? "chevron-up" : "chevron-down"}
                      size={16}
                      color={isDark ? "#64748B" : "#9CA3AF"}
                    />
                  </TouchableOpacity>
                  {networkOpen && (
                    <View style={s.dropList}>
                      {NETWORKS.map(n => (
                        <TouchableOpacity
                          key={n}
                          style={[s.dropItem, network === n && s.dropItemActive]}
                          onPress={() => { setNetwork(n); setNetworkOpen(false); }}
                        >
                          <Text style={[s.dropItemText, network === n && s.dropItemTextActive]}>{n}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
                <View style={s.half}>
                  <Text style={s.label}>Phone Number <Text style={s.req}>*</Text></Text>
                  <TextInput
                    style={s.input}
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    placeholder="+923XXXXXXXXX"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                  />
                </View>
              </View>

              {/* ── FDH ID ── */}
              <View style={s.fieldFull}>
                <Text style={s.label}>FDH ID <Text style={s.req}>*</Text></Text>
                <Text style={s.fdhNote}>
                  <Text style={s.fdhBold}>Note:: </Text>
                  CNIC or Passport Number will be used as FDH ID
                </Text>

                <View style={s.radioRow}>
                  {(["CNIC", "Passport"] as const).map(opt => (
                    <TouchableOpacity
                      key={opt}
                      style={s.radioOpt}
                      onPress={() => { setFdhIdType(opt); setFdhIdValue(""); setPassportLocation(""); }}
                    >
                      <View style={[s.radioOuter, fdhIdType === opt && s.radioOuterSel]}>
                        {fdhIdType === opt && <View style={s.radioInner} />}
                      </View>
                      <Text style={s.radioLabel}>{opt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {fdhIdType === "CNIC" && (
                  <>
                    <TextInput
                      style={[s.input, { marginTop: 12 }]}
                      value={fdhIdValue}
                      onChangeText={handleCnicChange}
                      placeholder="13-digit CNIC (no dashes)"
                      placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                      keyboardType="numeric"
                      maxLength={13}
                    />
                    <Text style={s.hint}>{fdhIdValue.length}/13 digits</Text>
                  </>
                )}

                {fdhIdType === "Passport" && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={s.subLabel}>Country <Text style={s.req}>*</Text></Text>
                    <TouchableOpacity
                      style={[s.input, s.dropdown]}
                      onPress={() => { setCountrySearch(""); setCountryModalOpen(true); }}
                      activeOpacity={0.8}
                    >
                      <Text style={[s.dropText, !passportLocation && s.dropPh]} numberOfLines={1}>
                        {passportLocation || "Select Country"}
                      </Text>
                      <Ionicons name="chevron-down" size={16} color={isDark ? "#64748B" : "#9CA3AF"} />
                    </TouchableOpacity>
                    <Text style={[s.subLabel, { marginTop: 12 }]}>
                      Passport Number <Text style={s.req}>*</Text>
                    </Text>
                    <TextInput
                      style={s.input}
                      value={fdhIdValue}
                      onChangeText={setFdhIdValue}
                      placeholder="e.g., AB1234567"
                      placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                      autoCapitalize="characters"
                    />
                  </View>
                )}
              </View>

              {/* ── REGISTER BUTTON ── */}
              <TouchableOpacity
                style={[s.registerBtn, loading && s.registerBtnDisabled]}
                onPress={handleRegister}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={s.registerBtnText}>Register</Text>
                }
              </TouchableOpacity>
            </>
          )}
        </ScrollView>

        {/* ══════════════════════════════════════════
            COUNTRY PICKER MODAL
        ══════════════════════════════════════════ */}
        <Modal
          visible={countryModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setCountryModalOpen(false)}
        >
          <View style={s.overlay}>
            <View style={s.sheet}>
              <View style={s.sheetHeader}>
                <Text style={s.sheetTitle}>Select Country</Text>
                <TouchableOpacity onPress={() => setCountryModalOpen(false)}>
                  <Ionicons name="close" size={22} color={isDark ? "#94A3B8" : "#6B7280"} />
                </TouchableOpacity>
              </View>
              <View style={s.searchBox}>
                <Ionicons name="search-outline" size={16} color={isDark ? "#64748B" : "#9CA3AF"} />
                <TextInput
                  style={s.searchInput}
                  placeholder="Search country…"
                  placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                  value={countrySearch}
                  onChangeText={setCountrySearch}
                  autoFocus
                />
                {countrySearch.length > 0 && (
                  <TouchableOpacity onPress={() => setCountrySearch("")}>
                    <Ionicons name="close-circle" size={16} color={isDark ? "#64748B" : "#9CA3AF"} />
                  </TouchableOpacity>
                )}
              </View>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {filteredCountries.length === 0 ? (
                  <View style={s.emptyBox}>
                    <Text style={s.emptyText}>No countries found</Text>
                  </View>
                ) : (
                  filteredCountries.map(country => {
                    const sel = passportLocation === country;
                    return (
                      <TouchableOpacity
                        key={country}
                        style={[s.countryItem, sel && s.countryItemSel]}
                        onPress={() => {
                          setPassportLocation(country);
                          setCountryModalOpen(false);
                          setCountrySearch("");
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={[s.countryItemText, sel && s.countryItemTextSel]}>{country}</Text>
                        {sel && <Ionicons name="checkmark" size={16} color={colors.primary} />}
                      </TouchableOpacity>
                    );
                  })
                )}
                <View style={{ height: 24 }} />
              </ScrollView>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function styles(colors: any, isDark: boolean) {
  const BORDER    = isDark ? "#1E293B" : "#D1D5DB";
  const TEXT      = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const BG        = colors.background ?? (isDark ? "#0D1117" : "#FFFFFF");
  const SURFACE   = isDark ? "#111827" : "#FFFFFF";
  const INPUT_BG  = isDark ? "#1E293B" : "#FFFFFF";
  const PRIMARY   = colors.primary    ?? "#2563EB";
  const MUTED     = colors.textMuted  ?? (isDark ? "#64748B" : "#9CA3AF");
  const SHEET_BG  = isDark ? "#0F172A" : "#FFFFFF";
  const PANEL_BG  = isDark ? "#111827" : "#F3F4F6";

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },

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

    scroll: {
      paddingHorizontal: 16, paddingTop: 20, paddingBottom: 40,
      backgroundColor: BG,
    },

    // ── New / Existing user toggle bar ──
    toggleBar: {
      flexDirection: "row", alignItems: "center", gap: 28,
      paddingBottom: 14,
    },
    toggleOpt: { flexDirection: "row", alignItems: "center", gap: 8 },
    toggleLabel: { fontSize: 14, fontWeight: "700", color: TEXT },
    toggleDivider: {
      height: 1, backgroundColor: BORDER, marginBottom: 18,
    },

    // ── Existing-user search panel ──
    searchPanel: {
      backgroundColor: PANEL_BG,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: BORDER,
      padding: 16,
      marginBottom: 20,
    },
    searchPanelTitle: { fontSize: 14, fontWeight: "700", color: TEXT },
    searchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    searchInputField: { flex: 1 },
    findBtn: {
      backgroundColor: PRIMARY,
      borderRadius: 6,
      paddingHorizontal: 16,
      paddingVertical: Platform.OS === "android" ? 10 : 13,
      alignItems: "center", justifyContent: "center",
    },
    findBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
    foundBox: {
      flexDirection: "row", alignItems: "center", gap: 6,
      marginTop: 12,
    },
    foundText: { fontSize: 13, color: "#16A34A", fontWeight: "600", flexShrink: 1 },

    fieldFull: { marginBottom: 16 },
    row:       { flexDirection: "row", gap: 10, marginBottom: 16 },
    half:      { flex: 1, minWidth: 0 },
    label:    { fontSize: 13, fontWeight: "600", color: TEXT, marginBottom: 6 },
    subLabel: { fontSize: 13, fontWeight: "600", color: TEXT, marginBottom: 6 },
    req:      { color: "#EF4444" },
    hint:     { fontSize: 11, color: isDark ? "#64748B" : "#6B7280", marginTop: 4 },

    input: {
      borderWidth: 1, borderColor: BORDER, borderRadius: 6,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === "android" ? 10 : 13,
      fontSize: 14, color: TEXT, backgroundColor: INPUT_BG,
    },
    inputWrap: { position: "relative" },
    inputPr:   { paddingRight: 40 },
    eyeBtn: {
      position: "absolute", right: 10,
      top: 0, bottom: 0, justifyContent: "center",
    },

    dropdown:          { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    dropText:          { fontSize: 14, color: TEXT, flex: 1 },
    dropPh:            { color: isDark ? "#475569" : "#6B7280" },
    dropList: {
      position: "absolute", top: "100%", left: 0, right: 0,
      borderWidth: 1, borderColor: BORDER, borderRadius: 6,
      backgroundColor: SURFACE, marginTop: 2,
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1, shadowRadius: 6, elevation: 8,
      zIndex: 999,
    },
    dropItem: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 14, paddingVertical: 11,
      borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#F3F4F6",
    },
    dropItemActive:     { backgroundColor: PRIMARY + "15" },
    dropItemText:       { fontSize: 14, color: TEXT },
    dropItemTextActive: { color: PRIMARY, fontWeight: "700" },

    fdhNote: { fontSize: 12, color: "#EF4444", marginBottom: 10, lineHeight: 18 },
    fdhBold: { fontWeight: "700" },
    radioRow: { flexDirection: "row", gap: 24, marginBottom: 2 },
    radioOpt: { flexDirection: "row", alignItems: "center", gap: 8 },
    radioOuter: {
      width: 18, height: 18, borderRadius: 9,
      borderWidth: 2, borderColor: isDark ? "#334155" : "#D1D5DB",
      alignItems: "center", justifyContent: "center",
    },
    radioOuterSel: { borderColor: PRIMARY },
    radioInner:    { width: 8, height: 8, borderRadius: 4, backgroundColor: PRIMARY },
    radioLabel:    { fontSize: 14, color: TEXT },

    registerBtn: {
      marginTop: 8, backgroundColor: PRIMARY,
      borderRadius: 6, paddingVertical: 16, alignItems: "center",
    },
    registerBtnDisabled: { opacity: 0.6 },
    registerBtnText:     { color: "#fff", fontSize: 16, fontWeight: "700" },

    // ── Overlay shared by modals ──
    overlay: {
      flex: 1, backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "center", alignItems: "center",
      padding: 20,
    },

    // ── Country picker modal (bottom sheet) ──
    sheet: {
      position: "absolute", bottom: 0, left: 0, right: 0,
      backgroundColor: SHEET_BG,
      borderTopLeftRadius: 20, borderTopRightRadius: 20,
      maxHeight: "82%",
      paddingBottom: Platform.OS === "android" ? 16 : 32,
      shadowColor: "#000", shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.12, shadowRadius: 16, elevation: 20,
    },
    sheetHeader: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 18, paddingTop: 18, paddingBottom: 10,
      borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    sheetTitle:  { fontSize: 16, fontWeight: "800", color: TEXT },
    searchBox: {
      flexDirection: "row", alignItems: "center", gap: 8,
      margin: 12,
      borderWidth: 1, borderColor: isDark ? "#1E293B" : "#D1D5DB",
      borderRadius: 10,
      paddingHorizontal: 12, paddingVertical: Platform.OS === "android" ? 9 : 11,
      backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
    searchInput:        { flex: 1, fontSize: 14, color: TEXT, padding: 0 },
    countryItem: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 18, paddingVertical: 14,
      borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#F3F4F6",
    },
    countryItemSel:     { backgroundColor: PRIMARY + "12" },
    countryItemText:    { fontSize: 14, color: TEXT },
    countryItemTextSel: { color: PRIMARY, fontWeight: "700" },
    emptyBox:  { paddingVertical: 40, alignItems: "center" },
    emptyText: { fontSize: 14, color: isDark ? "#64748B" : "#9CA3AF" },
  });
}