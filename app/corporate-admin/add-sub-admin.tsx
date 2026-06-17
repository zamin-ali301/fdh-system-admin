import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { useThemeLanguage } from "../../context/LangContext";

const BASE_URL = "http://68.178.167.169/fdh";
const API_VER  = "v1";

const ROLES = [
  { label: "Select Role", value: "" },
  { label: "Sub Admin",   value: "SubAdmin" },
  { label: "Admin",       value: "Admin" },
];

type Field = {
  key: string;
  label: string;
  placeholder: string;
  half?: boolean;
  secure?: boolean;
  keyboard?: "default" | "email-address" | "numeric" | "phone-pad";
};

const FIELDS: Field[] = [
  { key: "fullName",        label: "Full Name",        placeholder: "Enter full name",              keyboard: "default" },
  { key: "email",           label: "Email",            placeholder: "Enter email address",          keyboard: "email-address", half: true },
  { key: "mobileNumber",   label: "Mobile Number",    placeholder: "Enter 11-digit mobile number", keyboard: "phone-pad",     half: true },
  { key: "cnic",            label: "CNIC",             placeholder: "Enter CNIC number",            keyboard: "numeric",       half: true },
  { key: "country",         label: "Country",          placeholder: "Pakistan",                     keyboard: "default",       half: true },
  { key: "password",        label: "Password",         placeholder: "Enter password",               secure: true,              half: true },
  { key: "confirmPassword", label: "Confirm Password", placeholder: "Re-enter password",            secure: true,              half: true },
];

type FormData = { [key: string]: string };
type Errors   = { [key: string]: string };

export default function AddSubAdmin() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors } = useThemeLanguage();

  const [role,        setRole]        = useState("");
  const [roleOpen,    setRoleOpen]    = useState(false);
  const [isNewUser,   setIsNewUser]   = useState(true);
  const [form,        setForm]        = useState<FormData>({
    fullName: "", email: "", mobileNumber: "",
    cnic: "", country: "Pakistan", password: "", confirmPassword: "",
  });
  const [errors,      setErrors]      = useState<Errors>({});
  const [showPass,    setShowPass]    = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading,     setLoading]     = useState(false);

  // ── Validation ─────────────────────────────────────────────────────────────
  function validate(): boolean {
    const e: Errors = {};
    if (!role)                                  e.role            = "This field is required";
    if (!form.fullName.trim())                  e.fullName        = "Full name is required";
    if (!form.email.includes("@"))              e.email           = "Valid email is required";
    if (form.mobileNumber.length < 10)          e.mobileNumber    = "Enter a valid mobile number";
    if (form.cnic.length < 13)                  e.cnic            = "Enter a valid CNIC number";
    if (!form.country.trim())                   e.country         = "Country is required";
    if (isNewUser) {
      if (form.password.length < 6)             e.password        = "Min 6 characters";
      if (form.password !== form.confirmPassword) e.confirmPassword = "Passwords do not match";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  // ── Submit ──────────────────────────────────────────────────────────────────
  async function handleRegister() {
    if (!validate()) return;
    setLoading(true);
    try {
      const [token, appId] = await Promise.all([
        AsyncStorage.getItem("fdh_access_token"),
        AsyncStorage.getItem("fdh_application_id"),
      ]);
      if (!token) { Alert.alert("Error", "Not authenticated."); return; }

      const body: Record<string, any> = {
        role,
        isNewUser,
        fullName:     form.fullName.trim(),
        email:        form.email.trim(),
        mobileNumber: form.mobileNumber.trim(),
        cnic:         form.cnic.trim(),
        country:      form.country.trim(),
      };
      if (isNewUser) {
        body.password        = form.password;
        body.confirmPassword = form.confirmPassword;
      }

      const res = await fetch(
        `${BASE_URL}/api/${API_VER}/SystemAdmin/register-sub-admin`,
        {
          method: "POST",
          headers: {
            Authorization:  `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept:         "application/json",
            ApplicationId:  appId ?? "1",
          },
          body: JSON.stringify(body),
        }
      );

      const text = await res.text();
      if (!res.ok) {
        const msg = (() => { try { return JSON.parse(text)?.message ?? text; } catch { return text; } })();
        Alert.alert("Registration Failed", msg);
        return;
      }

      Alert.alert("Success", "Sub-admin registered successfully!", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      console.warn("addSubAdmin:", err);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function setField(key: string, val: string) {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) setErrors((prev) => { const e = { ...prev }; delete e[key]; return e; });
  }

  const s = makeStyles(colors);

  // ── Role dropdown ───────────────────────────────────────────────────────────
  const selectedRole = ROLES.find((r) => r.value === role)?.label ?? "Select Role";

  return (
    <SafeAreaView style={s.safe}>

      {/* Top Bar */}
      <View style={s.topBar}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={s.topBarTitle}>Register New Admin / Sub Admin</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.card}>

            {/* Card Title */}
            <Text style={s.cardTitle}>Register New Admin / Sub Admin</Text>
            <View style={[s.divider, { backgroundColor: colors.border }]} />

            {/* ── Role ── */}
            <View style={s.fieldBlock}>
              <Text style={s.label}>Role <Text style={s.required}>*</Text></Text>
              <TouchableOpacity
                style={[
                  s.dropdown,
                  { borderColor: errors.role ? "#EF4444" : colors.border },
                ]}
                onPress={() => setRoleOpen((v) => !v)}
                activeOpacity={0.8}
              >
                <Text style={[s.dropdownText, !role && { color: colors.placeholder }]}>
                  {selectedRole}
                </Text>
                <Ionicons
                  name={roleOpen ? "chevron-up" : "chevron-down"}
                  size={16}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
              {roleOpen && (
                <View style={[s.dropdownMenu, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  {ROLES.filter((r) => r.value !== "").map((r) => (
                    <TouchableOpacity
                      key={r.value}
                      style={[s.dropdownItem, role === r.value && { backgroundColor: colors.primaryLight }]}
                      onPress={() => { setRole(r.value); setRoleOpen(false); if (errors.role) setErrors((p) => { const e = { ...p }; delete e.role; return e; }); }}
                    >
                      <Text style={[s.dropdownItemText, { color: role === r.value ? colors.primary : colors.text }]}>
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {errors.role ? <Text style={s.errorText}>{errors.role}</Text> : null}
            </View>

            {/* ── Is New User checkbox ── */}
            <TouchableOpacity
              style={s.checkRow}
              onPress={() => setIsNewUser((v) => !v)}
              activeOpacity={0.7}
            >
              <View style={[s.checkbox, isNewUser && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                {isNewUser && <Ionicons name="checkmark" size={12} color="#fff" />}
              </View>
              <Text style={s.checkLabel}>This is a new user</Text>
            </TouchableOpacity>

            {/* ── Full Name (full width) ── */}
            <View style={s.fieldBlock}>
              <Text style={s.label}>Full Name <Text style={s.required}>*</Text></Text>
              <TextInput
                style={[s.input, errors.fullName && s.inputError]}
                placeholder="Enter full name"
                placeholderTextColor={colors.placeholder}
                value={form.fullName}
                onChangeText={(v) => setField("fullName", v)}
              />
              {errors.fullName ? <Text style={s.errorText}>{errors.fullName}</Text> : null}
            </View>

            {/* ── Two-column rows ── */}
            {[
              [
                { key: "email",         label: "Email",         placeholder: "Enter email address",          keyboard: "email-address" as const, secure: false },
                { key: "mobileNumber",  label: "Mobile Number", placeholder: "Enter 11-digit mobile number", keyboard: "phone-pad"     as const, secure: false },
              ],
              [
                { key: "cnic",    label: "CNIC",    placeholder: "Enter CNIC number", keyboard: "numeric"  as const, secure: false },
                { key: "country", label: "Country", placeholder: "Pakistan",           keyboard: "default"  as const, secure: false },
              ],
              ...(isNewUser ? [[
                { key: "password",        label: "Password",         placeholder: "Enter password",   keyboard: "default" as const, secure: true  },
                { key: "confirmPassword", label: "Confirm Password", placeholder: "Re-enter password", keyboard: "default" as const, secure: true  },
              ]] : []),
            ].map((pair, pi) => (
              <View key={pi} style={s.row}>
                {pair.map((f) => {
                  const isPass    = f.key === "password";
                  const isConfirm = f.key === "confirmPassword";
                  const hidden    = f.secure ? (isPass ? !showPass : !showConfirm) : false;
                  return (
                    <View key={f.key} style={s.halfField}>
                      <Text style={s.label}>{f.label} <Text style={s.required}>*</Text></Text>
                      <View style={[s.inputWrap, errors[f.key] && s.inputWrapError]}>
                        <TextInput
                          style={s.inputInner}
                          placeholder={f.placeholder}
                          placeholderTextColor={colors.placeholder}
                          value={form[f.key]}
                          onChangeText={(v) => setField(f.key, v)}
                          keyboardType={f.keyboard}
                          secureTextEntry={hidden}
                          autoCapitalize="none"
                        />
                        {f.secure && (
                          <TouchableOpacity
                            onPress={() => isPass ? setShowPass((v) => !v) : setShowConfirm((v) => !v)}
                          >
                            <Ionicons
                              name={hidden ? "eye-off-outline" : "eye-outline"}
                              size={16}
                              color={colors.textMuted}
                            />
                          </TouchableOpacity>
                        )}
                      </View>
                      {errors[f.key] ? <Text style={s.errorText}>{errors[f.key]}</Text> : null}
                    </View>
                  );
                })}
              </View>
            ))}

            {/* ── Register Button ── */}
            <TouchableOpacity
              style={[s.registerBtn, loading && { opacity: 0.7 }]}
              onPress={handleRegister}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={s.registerBtnText}>Register</Text>
              }
            </TouchableOpacity>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
function makeStyles(colors: any) {
  return StyleSheet.create({
    safe:       { flex: 1, backgroundColor: colors.background ?? "#F5F7FA" },

    topBar: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 12,
      backgroundColor: colors.topBar ?? colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 10,
    },
    backBtn: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: colors.primaryLight,
      alignItems: "center", justifyContent: "center",
    },
    topBarTitle: { fontSize: 15, fontWeight: "700", color: colors.text, flex: 1 },

    scroll: { padding: 16, paddingBottom: 40 },

    card: {
      backgroundColor: colors.card ?? "#fff",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
    },
    cardTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: 14 },
    divider:   { height: 1, marginBottom: 20 },

    // ── Fields
    fieldBlock: { marginBottom: 16 },
    label:      { fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 6 },
    required:   { color: "#EF4444" },

    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === "ios" ? 12 : 9,
      fontSize: 13,
      color: colors.text,
      backgroundColor: colors.inputBg ?? colors.surface,
    },
    inputError: { borderColor: "#EF4444" },

    inputWrap: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === "ios" ? 12 : 9,
      backgroundColor: colors.inputBg ?? colors.surface,
    },
    inputWrapError: { borderColor: "#EF4444" },
    inputInner: { flex: 1, fontSize: 13, color: colors.text, padding: 0 },

    errorText: { fontSize: 11, color: "#EF4444", marginTop: 4 },

    // ── Dropdown
    dropdown: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderRadius: 6,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === "ios" ? 13 : 10,
      backgroundColor: colors.inputBg ?? colors.surface,
    },
    dropdownText: { fontSize: 13, color: colors.text },
    dropdownMenu: {
      borderWidth: 1,
      borderRadius: 8,
      marginTop: 4,
      overflow: "hidden",
      elevation: 4,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 6,
      zIndex: 999,
    },
    dropdownItem:     { paddingHorizontal: 14, paddingVertical: 12 },
    dropdownItemText: { fontSize: 13 },

    // ── Checkbox
    checkRow:  { flexDirection: "row", alignItems: "center", marginBottom: 18, gap: 10 },
    checkbox: {
      width: 18, height: 18, borderRadius: 4,
      borderWidth: 2, borderColor: colors.border,
      alignItems: "center", justifyContent: "center",
    },
    checkLabel: { fontSize: 13, color: colors.text },

    // ── Two-column row
    row:       { flexDirection: "row", gap: 12, marginBottom: 16 },
    halfField: { flex: 1 },

    // ── Register button
    registerBtn: {
      backgroundColor: "#6B7280",
      borderRadius: 6,
      paddingVertical: 14,
      alignItems: "center",
      marginTop: 8,
    },
    registerBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  });
}