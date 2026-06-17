// app/corporate/AddSubAdminScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";

const API_BASE = "http://68.178.167.169/fdh";

// ─── Header ───────────────────────────────────────────────────────────────
function ScreenHeader({ title, subtitle, onBack, colors, topInset }: {
  title: string; subtitle: string; onBack: () => void; colors: any; topInset: number;
}) {
  return (
    <View style={[hdr.wrapper, {
      backgroundColor: colors.background,
      borderBottomColor: colors.border,
      paddingTop: topInset + 10,
    }]}>
      <TouchableOpacity
        onPress={onBack}
        style={[hdr.backBtn, {
          borderColor: colors.border,
          backgroundColor: colors.primaryLight ?? colors.surface,
        }]}
      >
        <Ionicons name="arrow-back" size={20} color={colors.primary} />
      </TouchableOpacity>
      <View style={hdr.textBox}>
        <Text style={[hdr.title, { color: colors.text }]}>{title}</Text>
        <Text style={[hdr.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>
      </View>
    </View>
  );
}
const hdr = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 0.1,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  textBox:  { flex: 1 },
  title:    { fontSize: 17, fontWeight: "700" },
  subtitle: { fontSize: 11, marginTop: 1 },
});

// ─── Required-asterisk label helper ─────────────────────────────────────────
function RequiredLabel({ text, colors, style }: {
  text: string; colors: any; style?: any;
}) {
  const hasAsterisk = text.trim().endsWith("*");
  const base = hasAsterisk ? text.trim().slice(0, -1).trimEnd() : text;
  return (
    <Text style={style}>
      <Text style={{ color: colors.text }}>{base}</Text>
      {hasAsterisk && <Text style={{ color: "#dc2626", fontWeight: "800" }}> *</Text>}
    </Text>
  );
}

// ─── Generic Dropdown (Role / Network) ─────────────────────────────────────
function Dropdown({ value, onChange, options, placeholder, colors }: {
  value: string; onChange: (v: string) => void; options: string[];
  placeholder: string; colors: any;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <TouchableOpacity
        style={[dd.trigger, {
          backgroundColor: colors.inputBg ?? "#f9fafb",
          borderColor: open ? colors.primary : colors.border,
        }]}
        onPress={() => setOpen(!open)}
        activeOpacity={0.8}
      >
        <Text style={[dd.triggerText, { color: value ? colors.inputText : colors.placeholder }]}>
          {value || placeholder}
        </Text>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color={colors.textMuted}
        />
      </TouchableOpacity>

      {open && (
        <View style={[dd.dropdown, {
          backgroundColor: colors.card ?? "#fff",
          borderColor: colors.border,
          shadowColor: "#000",
        }]}>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt}
              style={[dd.option, {
                backgroundColor: value === opt
                  ? (colors.primary + "12")
                  : "transparent",
              }]}
              onPress={() => { onChange(opt); setOpen(false); }}
            >
              <Text style={[dd.optionText, {
                color: value === opt ? colors.primary : colors.text,
                fontWeight: value === opt ? "700" : "400",
              }]}>
                {opt}
              </Text>
              {value === opt && (
                <Ionicons name="checkmark" size={16} color={colors.primary} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}
const dd = StyleSheet.create({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  triggerText: { fontSize: 14 },
  dropdown: {
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
    overflow: "hidden",
    elevation: 4,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    zIndex: 99,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  optionText: { fontSize: 14 },
});

// ─── Field ────────────────────────────────────────────────────────────────
function Field({ label, value, onChange, placeholder, keyboardType, secureTextEntry, colors, rightIcon }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder: string; keyboardType?: any; secureTextEntry?: boolean;
  colors: any; rightIcon?: React.ReactNode;
}) {
  return (
    <View style={f.wrapper}>
      {!!label && (
        <RequiredLabel text={label} colors={colors} style={f.label} />
      )}
      <View style={{ position: "relative" }}>
        <TextInput
          style={[f.input, {
            backgroundColor: colors.inputBg ?? "#fff",
            borderColor: colors.border,
            color: colors.inputText,
            paddingRight: rightIcon ? 46 : 14,
          }]}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          keyboardType={keyboardType ?? "default"}
          secureTextEntry={secureTextEntry}
          autoCapitalize="none"
        />
        {rightIcon && (
          <View style={f.rightIcon}>{rightIcon}</View>
        )}
      </View>
    </View>
  );
}
const f = StyleSheet.create({
  wrapper:   { flex: 1 },
  label:     { fontSize: 15, fontWeight: "700", marginBottom: 8 },
  input:     { borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 14, fontSize: 15 },
  rightIcon: { position: "absolute", right: 14, top: 0, bottom: 0, justifyContent: "center" },
});

// ─── Two-column row helper ──────────────────────────────────────────────────
function Row({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", gap: 12, marginBottom: 18 }}>{children}</View>;
}

// ─── Radio Button (CNIC / Passport) ─────────────────────────────────────────
function RadioOption({ selected, onSelect, label, colors }: {
  selected: boolean; onSelect: () => void; label: string; colors: any;
}) {
  return (
    <TouchableOpacity style={rd.row} onPress={onSelect} activeOpacity={0.7}>
      <View style={[rd.circle, { borderColor: selected ? colors.primary : colors.border }]}>
        {selected && <View style={[rd.innerDot, { backgroundColor: colors.primary }]} />}
      </View>
      <Text style={[rd.label, { color: colors.text }]}>{label}</Text>
    </TouchableOpacity>
  );
}
const rd = StyleSheet.create({
  row:       { flexDirection: "row", alignItems: "center", marginRight: 28 },
  circle:    { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: "center", justifyContent: "center", marginRight: 8 },
  innerDot:  { width: 11, height: 11, borderRadius: 6 },
  label:     { fontSize: 15 },
});

// ─── Main Screen ────────────────────────────────────────────────────────────
const ROLES = ["Admin", "Sub Admin"];
const NETWORKS = ["Network A", "Network B", "Network C"];

export default function AddSubAdminScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useLang();
  const insets = useSafeAreaInsets();

  const [role,          setRole]          = useState("");
  const [fullName,      setFullName]      = useState("");
  const [email,         setEmail]         = useState("");
  const [dob,           setDob]           = useState("");
  const [password,      setPassword]      = useState("");
  const [confirmPass,   setConfirmPass]   = useState("");
  const [showPass,      setShowPass]      = useState(false);
  const [showConfirm,   setShowConfirm]   = useState(false);
  const [network,       setNetwork]       = useState("");
  const [phone,         setPhone]         = useState("");
  const [address,       setAddress]       = useState("");
  const [idType,        setIdType]        = useState<"CNIC" | "Passport" | "">("");
  const [cnic,          setCnic]          = useState("");
  const [passportNumber, setPassportNumber] = useState("");
  const [country,       setCountry]       = useState("Pakistan");

  const [loading,       setLoading]       = useState(false);
  const [orgFhirId,     setOrgFhirId]     = useState<string | null>(null);
  const [loadingOrg,    setLoadingOrg]    = useState(true);
  const [orgError,      setOrgError]      = useState<string | null>(null);

  const goBackSafe = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("CorporateAdminHome");
    }
  };

  // isValidOrgId: explicitly rejects null/undefined/0/"" — a plain "??"
  // chain would let a stray 0 slip through as if it were a real id, which
  // is exactly what caused "Organization 0 does not exist" previously.
  const isValidOrgId = (v: any) => {
    if (v === null || v === undefined || v === "") return false;
    const n = Number(v);
    return !Number.isNaN(n) && n > 0;
  };

  // Fetches the org id fresh from the backend — used as the final fallback
  // when nothing usable is found in route params or stored user data.
  const fetchOrgIdFromBackend = async (): Promise<string | null> => {
    try {
      const token = await AsyncStorage.getItem("fdh_access_token");
      const appId = (await AsyncStorage.getItem("fdh_application_id")) ?? "1";

      const res = await fetch(`${API_BASE}/api/v1/Corporate/list?page=1&pageSize=1`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          ApplicationId: appId,
        },
      });

      if (!res.ok) {
        console.warn("[AddSubAdmin] /Corporate/list failed with status", res.status);
        return null;
      }

      const json = await res.json();
      const first = json?.data?.[0] ?? json?.items?.[0] ?? null;
      const fallbackId =
        first?.organizationFhirId ?? first?.fhirOrganizationId ?? first?.id ?? null;

      return isValidOrgId(fallbackId) ? String(fallbackId) : null;
    } catch (e) {
      console.warn("[AddSubAdmin] Error fetching org list from backend:", e);
      return null;
    }
  };

  const resolveOrgFhirId = async () => {
    setLoadingOrg(true);
    setOrgError(null);
    try {
      // 1. Check if an org id was passed in via navigation params
      const paramOrgId =
        (navigation.getState?.()?.routes ?? [])
          .find((r: any) => r.name === "AddSubAdmin")?.params?.organizationFhirId ?? null;

      if (isValidOrgId(paramOrgId)) {
        setOrgFhirId(String(paramOrgId));
        setLoadingOrg(false);
        return;
      }

      // 2. Check the logged-in user's stored profile
      const userStr = await AsyncStorage.getItem("fdh_user");
      const user = userStr ? JSON.parse(userStr) : null;

      console.log("[AddSubAdmin] fdh_user contents:", user);

      const candidates = [
        user?.organizationFhirId,
        user?.fhirOrganizationId,
        user?.corporateOrgFhirId,
        user?.organization?.fhirId,
        user?.organization?.id,
      ];
      const id = candidates.find(isValidOrgId) ?? null;

      if (isValidOrgId(id)) {
        setOrgFhirId(String(id));
        setLoadingOrg(false);
        return;
      }

      // 3. Nothing local — fetch a real org id from the backend directly
      const backendId = await fetchOrgIdFromBackend();

      if (isValidOrgId(backendId)) {
        setOrgFhirId(backendId);
      } else {
        console.warn("[AddSubAdmin] Could not resolve a valid org id from params, fdh_user, or backend.", {
          paramOrgId, user,
        });
        setOrgFhirId(null);
        setOrgError(
          "We couldn't determine which organization this admin belongs to. " +
          "Please go back and re-enter this screen, or contact support if the issue persists."
        );
      }
    } catch (e) {
      console.warn("[AddSubAdmin] Could not resolve org fhir id:", e);
      setOrgFhirId(null);
      setOrgError("Something went wrong while loading organization details. Please try again.");
    } finally {
      setLoadingOrg(false);
    }
  };

  useEffect(() => {
    resolveOrgFhirId();
  }, []);

  const handleSubmit = async () => {
    if (
      !role || !fullName.trim() || !email.trim() || !dob.trim() ||
      !password.trim() || !network || !phone.trim() || !address.trim() ||
      !idType
    ) {
      Alert.alert("Missing Fields", "Please fill in all required fields.");
      return;
    }
    if (idType === "CNIC" && !cnic.trim()) {
      Alert.alert("Missing Fields", "Please enter your CNIC.");
      return;
    }
    if (idType === "Passport" && !passportNumber.trim()) {
      Alert.alert("Missing Fields", "Please enter your Passport Number.");
      return;
    }
    if (password !== confirmPass) {
      Alert.alert("Password Mismatch", "Password and Confirm Password do not match.");
      return;
    }
    if (!orgFhirId || Number(orgFhirId) <= 0) {
      Alert.alert(
        "Error",
        "Organization ID not found. Please go back and re-enter this screen, or contact support if the issue persists."
      );
      return;
    }

    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("fdh_access_token");
      const appId = (await AsyncStorage.getItem("fdh_application_id")) ?? "1";

      const isAdminRole = role === "Admin";

      const payload = {
        applicationId: parseInt(appId, 10),
        languageCode: "en",
        admin: {
          cnic: idType === "CNIC" ? cnic.trim() : "",
          passportNumber: idType === "Passport" ? passportNumber.trim() : "",
          isNewUser: true,
          fullName: fullName.trim(),
          email: email.trim(),
          mobile: phone.trim(),
          password: password.trim(),
          country: country.trim(),
          dateOfBirth: dob.trim(),
          address: address.trim(),
          network,
        },
      };

      const endpoint = isAdminRole
        ? `${API_BASE}/api/v1/Corporate/${orgFhirId}/admins`
        : `${API_BASE}/api/v1/Corporate/${orgFhirId}/sub-admins`;

      console.log("[AddSubAdmin] SUBMIT — orgFhirId:", orgFhirId, typeof orgFhirId, "endpoint:", endpoint);

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          ApplicationId: appId,
        },
        body: JSON.stringify(payload),
      });

      const raw = await res.text();
      let json: any = null;
      try { json = raw ? JSON.parse(raw) : null; } catch { /* non-JSON response */ }

      if (res.ok) {
        Alert.alert("Success", json?.message ?? "Registered successfully.", [
          { text: "OK", onPress: goBackSafe },
        ]);
      } else {
        const detail =
          json?.message ??
          json?.title ??
          (Array.isArray(json?.errors) ? json.errors.join(", ") : json?.errors) ??
          raw ??
          `Request failed with status ${res.status}`;
        console.warn("[AddSubAdmin] Register failed:", res.status, payload, json ?? raw);
        Alert.alert("Failed", `Could not register.\n\n${detail}`);
      }
    } catch (e: any) {
      console.warn("[AddSubAdmin] Network/JS error:", e);
      Alert.alert("Error", e?.message ?? "Network error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={colors.background}
        translucent
      />

      <ScreenHeader
        title="Add Sub Admin"
        subtitle="Register a new admin or sub admin"
        onBack={goBackSafe}
        colors={colors}
        topInset={insets.top}
      />

      {loadingOrg ? (
        <ActivityIndicator color={colors.primary} size="large" style={{ flex: 1 }} />
      ) : orgError ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
          <Ionicons name="alert-circle-outline" size={40} color="#dc2626" style={{ marginBottom: 12 }} />
          <Text style={{ color: colors.text, fontSize: 15, textAlign: "center", marginBottom: 20 }}>
            {orgError}
          </Text>
          <TouchableOpacity
            style={[s.submitBtn, { backgroundColor: colors.primary, paddingHorizontal: 24 }]}
            onPress={resolveOrgFhirId}
          >
            <Text style={s.submitTxt}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 48 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >

            {/* Role */}
            <View style={{ marginBottom: 18 }}>
              <RequiredLabel text="Role *" colors={colors} style={f.label} />
              <Dropdown
                value={role}
                onChange={setRole}
                options={ROLES}
                placeholder="Select Role"
                colors={colors}
              />
            </View>

            {/* Full Name */}
            <View style={{ marginBottom: 18 }}>
              <Field
                label="Full Name *"
                value={fullName}
                onChange={setFullName}
                placeholder="Enter full name"
                colors={colors}
              />
            </View>

            {/* Email + Date of Birth */}
            <Row>
              <Field label="Email *"         value={email} onChange={setEmail} placeholder="admin@example" keyboardType="email-address" colors={colors} />
              <Field label="Date of Birth *" value={dob}   onChange={setDob}   placeholder="MM/DD/YYYY"                                  colors={colors} />
            </Row>

            {/* Password + Confirm */}
            <Row>
              <Field
                label="Password *"
                value={password}
                onChange={setPassword}
                placeholder="Min. 6 chars"
                secureTextEntry={!showPass}
                colors={colors}
                rightIcon={
                  <TouchableOpacity onPress={() => setShowPass(!showPass)}>
                    <Ionicons name={showPass ? "eye-outline" : "eye-off-outline"} size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                }
              />
              <Field
                label="Confirm Password *"
                value={confirmPass}
                onChange={setConfirmPass}
                placeholder="Confirm"
                secureTextEntry={!showConfirm}
                colors={colors}
                rightIcon={
                  <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)}>
                    <Ionicons name={showConfirm ? "eye-outline" : "eye-off-outline"} size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                }
              />
            </Row>

            {/* Network + Phone Number */}
            <View style={{ flexDirection: "row", gap: 12, marginBottom: 18 }}>
              <View style={{ flex: 1 }}>
                <RequiredLabel text="Network *" colors={colors} style={f.label} />
                <Dropdown
                  value={network}
                  onChange={setNetwork}
                  options={NETWORKS}
                  placeholder="Select Network"
                  colors={colors}
                />
              </View>
              <Field
                label="Phone Number *"
                value={phone}
                onChange={setPhone}
                placeholder="+923XXXXXXXXX"
                keyboardType="phone-pad"
                colors={colors}
              />
            </View>

            {/* Address */}
            <View style={{ marginBottom: 18 }}>
              <Field
                label="Address *"
                value={address}
                onChange={setAddress}
                placeholder="Full address"
                colors={colors}
              />
            </View>

            {/* FDH ID */}
            <View style={{ marginBottom: 18 }}>
              <RequiredLabel text="FDH ID *" colors={colors} style={f.label} />
              <Text style={{ color: "#dc2626", fontSize: 13, marginBottom: 12 }}>
                <Text style={{ fontWeight: "700" }}>Note:: </Text>
                CNIC or Passport Number will be used as FDH ID
              </Text>

              <View style={{ flexDirection: "row", marginBottom: idType ? 12 : 0 }}>
                <RadioOption
                  selected={idType === "CNIC"}
                  onSelect={() => setIdType("CNIC")}
                  label="CNIC"
                  colors={colors}
                />
                <RadioOption
                  selected={idType === "Passport"}
                  onSelect={() => setIdType("Passport")}
                  label="Passport"
                  colors={colors}
                />
              </View>

              {idType === "CNIC" && (
                <Field
                  label=""
                  value={cnic}
                  onChange={setCnic}
                  placeholder="Enter CNIC number"
                  keyboardType="number-pad"
                  colors={colors}
                />
              )}
              {idType === "Passport" && (
                <Field
                  label=""
                  value={passportNumber}
                  onChange={setPassportNumber}
                  placeholder="Enter Passport number"
                  colors={colors}
                />
              )}
            </View>

            {/* Register Button */}
            <TouchableOpacity
              style={[s.submitBtn, {
                backgroundColor: colors.primary,
                opacity: loading ? 0.7 : 1,
              }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.submitTxt}>Register</Text>
              }
            </TouchableOpacity>

          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  submitBtn: { borderRadius: 12, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  submitTxt: { color: "#fff", fontWeight: "800", fontSize: 16 },
});