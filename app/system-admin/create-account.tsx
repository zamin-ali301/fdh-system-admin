// app/system-admin/create-account.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useNavigation } from "@react-navigation/native";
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

const ADMIN_ROLES = [
  "System Admin",
  "FDH Admin",
  "Hospital Admin",
  "Lab Admin",
  "Pharmacy Admin",
  "Hospital Group Admin",
];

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
  // 1) Direct key, as originally stored (may not exist on some login paths)
  try {
    const val = await AsyncStorage.getItem("fdh_application_id");
    if (val != null && val !== "" && !isNaN(Number(val))) return Number(val);
  } catch {}

  // 2) Nested inside the stored user object (common field-name variants)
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

  // 3) Decoded from the JWT access token claims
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

export default function CreateAccountScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  // Role selector state
  const [selectedRole, setSelectedRole]   = useState("");
  const [roleDropOpen, setRoleDropOpen]   = useState(false);

  // Group Details modal state (for Hospital Group Admin)
  const [groupModalOpen, setGroupModalOpen]   = useState(false);
  const [groupName, setGroupName]             = useState("");
  const [groupInfo, setGroupInfo]             = useState("");
  const [groupRemarks, setGroupRemarks]       = useState("");
  const [groupSaved, setGroupSaved]           = useState(false);

  // Form fields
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

  const handleRoleSelect = (role: string) => {
    setSelectedRole(role);
    setRoleDropOpen(false);
    if (role === "Hospital Group Admin") {
      setGroupSaved(false);
      setGroupName("");
      setGroupInfo("");
      setGroupRemarks("");
      setGroupModalOpen(true);
    }
  };

  const handleGroupSave = () => {
    if (!groupName.trim()) {
      Alert.alert("Validation Error", "Group Name is required.");
      return;
    }
    setGroupSaved(true);
    setGroupModalOpen(false);
  };

  const handleGroupCancel = () => {
    setGroupModalOpen(false);
    if (!groupSaved) {
      setSelectedRole("");
      setGroupName("");
      setGroupInfo("");
      setGroupRemarks("");
    }
  };

  const validate = () => {
    if (!selectedRole)       return "Please select an admin role.";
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
    if (selectedRole === "Hospital Group Admin" && !groupSaved)
      return "Please complete Group Details before registering.";
    return null;
  };

  const handleRegister = async () => {
    const err = validate();
    if (err) { Alert.alert("Validation Error", err); return; }

    try {
      setLoading(true);
      const token         = await getToken();
      const applicationId = await getApplicationId();

      // No longer a hard block — many backends resolve applicationId
      // server-side from the auth token. We just log it for debugging.
      if (applicationId == null) {
        console.warn("[CreateAccount] applicationId not found in storage/token — defaulting to 1.");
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
      const userName    = fdhIdValue.trim();
      const mobileAlias = phone.trim();

      const payload: Record<string, any> = {
        firstName, lastName, userName,
        role:          selectedRole,
        phoneNumber:   phone.trim(),
        email:         email.trim().toLowerCase(),
        password, dateOfBirth: formattedDate, mobileAlias,
        gender,
        address:       "N/A",
        applicationId: applicationId ?? 1, // system-wide default per API spec
        ...(fdhIdType === "CNIC"
          ? { cnic: fdhIdValue.trim() }
          : { passportNumber: fdhIdValue.trim(), country: passportLocation }),
        ...(selectedRole === "Hospital Group Admin"
          ? { groupName: groupName.trim(), groupInfo: groupInfo.trim(), groupRemarks: groupRemarks.trim() }
          : {}),
      };

      const res     = await fetch(`${API_BASE}/api/v1/SystemAdmin/Register`, {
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
        // If the backend rejects due to a missing/invalid applicationId
        // specifically, surface a clearer message pointing at the real cause.
        if (/application\s*id/i.test(msg)) {
          msg += " (applicationId could not be resolved from your session — try logging out and back in.)";
        }
        throw new Error(msg);
      }

      Alert.alert("Success", "Account created successfully!", [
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
            <Text style={s.headerTitle}>Create Admin Account</Text>
            <Text style={s.headerSub}>Register a new administrator</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={s.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* ── ROLE SELECTOR ── */}
          <View style={[s.fieldFull, { zIndex: 1000 }]}>
            <Text style={s.label}>Admin Role <Text style={s.req}>*</Text></Text>
            <TouchableOpacity
              style={[s.input, s.dropdown]}
              onPress={() => setRoleDropOpen(v => !v)}
              activeOpacity={0.8}
            >
              <Text style={[s.dropText, !selectedRole && s.dropPh]} numberOfLines={1}>
                {selectedRole || "Select Admin Role"}
              </Text>
              <Ionicons
                name={roleDropOpen ? "chevron-up" : "chevron-down"}
                size={16}
                color={isDark ? "#64748B" : "#9CA3AF"}
              />
            </TouchableOpacity>
            {roleDropOpen && (
              <View style={s.dropList}>
                {ADMIN_ROLES.map(role => (
                  <TouchableOpacity
                    key={role}
                    style={[s.dropItem, selectedRole === role && s.dropItemActive]}
                    onPress={() => handleRoleSelect(role)}
                  >
                    <Text style={[s.dropItemText, selectedRole === role && s.dropItemTextActive]}>
                      {role}
                    </Text>
                    {selectedRole === role && (
                      <Ionicons name="checkmark" size={16} color={colors.primary ?? "#2563EB"} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Group saved badge */}
            {selectedRole === "Hospital Group Admin" && groupSaved && (
              <TouchableOpacity
                style={s.groupBadge}
                onPress={() => setGroupModalOpen(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="people-outline" size={14} color={colors.primary ?? "#2563EB"} />
                <Text style={s.groupBadgeText} numberOfLines={1}>
                  Group: {groupName}
                </Text>
                <Ionicons name="pencil-outline" size={13} color={colors.primary ?? "#2563EB"} />
              </TouchableOpacity>
            )}

            {/* Prompt to fill group details if not saved */}
            {selectedRole === "Hospital Group Admin" && !groupSaved && (
              <TouchableOpacity
                style={s.groupPrompt}
                onPress={() => setGroupModalOpen(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="alert-circle-outline" size={14} color="#EF4444" />
                <Text style={s.groupPromptText}>Tap to fill in Group Details</Text>
              </TouchableOpacity>
            )}
          </View>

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
        </ScrollView>

        {/* ══════════════════════════════════════════
            GROUP DETAILS MODAL (Hospital Group Admin)
        ══════════════════════════════════════════ */}
        <Modal
          visible={groupModalOpen}
          transparent
          animationType="fade"
          onRequestClose={handleGroupCancel}
        >
          <View style={s.overlay}>
            <View style={s.groupSheet}>

              {/* Modal Header */}
              <View style={s.groupSheetHeader}>
                <Text style={s.groupSheetTitle}>Group Details</Text>
                <TouchableOpacity onPress={handleGroupCancel} style={s.groupCloseBtn}>
                  <Ionicons name="close" size={20} color={isDark ? "#94A3B8" : "#6B7280"} />
                </TouchableOpacity>
              </View>

              <ScrollView
                contentContainerStyle={s.groupSheetBody}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* Group Name */}
                <View style={s.groupField}>
                  <Text style={s.groupLabel}>
                    Group Name <Text style={s.req}>*</Text>
                  </Text>
                  <TextInput
                    style={s.groupInput}
                    value={groupName}
                    onChangeText={setGroupName}
                    placeholder="Group name"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                  />
                </View>

                {/* Info */}
                <View style={s.groupField}>
                  <Text style={s.groupLabel}>Info</Text>
                  <TextInput
                    style={s.groupInput}
                    value={groupInfo}
                    onChangeText={setGroupInfo}
                    placeholder="Brief description"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                  />
                </View>

                {/* Remarks */}
                <View style={s.groupField}>
                  <Text style={s.groupLabel}>Remarks</Text>
                  <TextInput
                    style={[s.groupInput, s.groupTextarea]}
                    value={groupRemarks}
                    onChangeText={setGroupRemarks}
                    placeholder="Additional remarks…"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                  />
                </View>

                {/* Action Buttons */}
                <View style={s.groupActions}>
                  <TouchableOpacity
                    style={s.groupCancelBtn}
                    onPress={handleGroupCancel}
                    activeOpacity={0.8}
                  >
                    <Text style={s.groupCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={s.groupSaveBtn}
                    onPress={handleGroupSave}
                    activeOpacity={0.85}
                  >
                    <Text style={s.groupSaveText}>Save & Continue</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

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

    // Group badge (shown after group is saved)
    groupBadge: {
      flexDirection: "row", alignItems: "center", gap: 6,
      marginTop: 8, paddingHorizontal: 12, paddingVertical: 8,
      borderRadius: 6, borderWidth: 1,
      borderColor: PRIMARY + "40",
      backgroundColor: PRIMARY + "10",
    },
    groupBadgeText: {
      flex: 1, fontSize: 13, fontWeight: "600", color: PRIMARY,
    },

    // Group prompt (shown when not yet saved)
    groupPrompt: {
      flexDirection: "row", alignItems: "center", gap: 6,
      marginTop: 8, paddingHorizontal: 12, paddingVertical: 8,
      borderRadius: 6, borderWidth: 1,
      borderColor: "#EF444440",
      backgroundColor: "#EF444410",
    },
    groupPromptText: { fontSize: 12, color: "#EF4444", fontWeight: "500" },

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
    registerBtnDisabled: { opacity: 0.7 },
    registerBtnText:     { color: "#fff", fontSize: 16, fontWeight: "700" },

    // ── Overlay shared by both modals ──
    overlay: {
      flex: 1, backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "center", alignItems: "center",
      padding: 20,
    },

    // ── Group Details modal (centred card) ──
    groupSheet: {
      width: "100%", maxWidth: 420,
      backgroundColor: SHEET_BG,
      borderRadius: 16,
      maxHeight: "88%",
      shadowColor: "#000", shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.18, shadowRadius: 24, elevation: 24,
    },
    groupSheetHeader: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 18, paddingTop: 18, paddingBottom: 14,
      borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    groupSheetTitle: { fontSize: 16, fontWeight: "800", color: TEXT },
    groupCloseBtn: {
      width: 30, height: 30, borderRadius: 15,
      backgroundColor: isDark ? "#1E293B" : "#F3F4F6",
      alignItems: "center", justifyContent: "center",
    },
    groupSheetBody: { padding: 18, paddingBottom: 24 },
    groupField:     { marginBottom: 16 },
    groupLabel:     { fontSize: 13, fontWeight: "600", color: TEXT, marginBottom: 6 },
    groupInput: {
      borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === "android" ? 10 : 13,
      fontSize: 14, color: TEXT, backgroundColor: INPUT_BG,
    },
    groupTextarea: {
      minHeight: 90,
      paddingTop: 12,
    },
    groupActions: {
      flexDirection: "row", gap: 12, marginTop: 4,
    },
    groupCancelBtn: {
      flex: 1, borderRadius: 8,
      borderWidth: 1, borderColor: "#EF4444" + "60",
      backgroundColor: "#EF444410",
      paddingVertical: 13, alignItems: "center",
    },
    groupCancelText: { fontSize: 14, fontWeight: "700", color: "#EF4444" },
    groupSaveBtn: {
      flex: 1, borderRadius: 8,
      backgroundColor: PRIMARY,
      paddingVertical: 13, alignItems: "center",
    },
    groupSaveText: { fontSize: 14, fontWeight: "700", color: "#fff" },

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