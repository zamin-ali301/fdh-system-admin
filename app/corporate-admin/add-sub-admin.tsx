// app/corporate/AddSubAdminScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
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
import { useLang } from "../../context/LangContext";

const API_BASE = "http://68.178.167.169/fdh";

// ─── Header (matches Hospital Groups style) ───────────────────────────────────
function ScreenHeader({ title, subtitle, onBack, colors }: {
  title: string; subtitle: string; onBack: () => void; colors: any;
}) {
  return (
    <View style={[hdr.wrapper, {
      backgroundColor: colors.background,
      borderBottomColor: colors.border,
    }]}>
      <TouchableOpacity
        onPress={onBack}
        style={[hdr.backBtn, {
          borderColor: colors.border,
          backgroundColor: colors.card ?? "#fff",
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
    paddingTop: Platform.OS === "android" ? 44 : 14,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  textBox:  { flex: 1 },
  title:    { fontSize: 20, fontWeight: "800" },
  subtitle: { fontSize: 12, marginTop: 2 },
});

// ─── Role Picker (simple modal-less dropdown) ─────────────────────────────────
const ROLES = ["Sub Admin", "Medical Officer", "Finance Officer", "HR Manager"];

function RolePicker({ value, onChange, colors }: {
  value: string; onChange: (v: string) => void; colors: any;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <TouchableOpacity
        style={[rp.trigger, {
          backgroundColor: colors.inputBg ?? "#f9fafb",
          borderColor: open ? colors.primary : colors.border,
        }]}
        onPress={() => setOpen(!open)}
        activeOpacity={0.8}
      >
        <Text style={[rp.triggerText, { color: value ? colors.inputText : colors.placeholder }]}>
          {value || "Select Role"}
        </Text>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color={colors.textMuted}
        />
      </TouchableOpacity>

      {open && (
        <View style={[rp.dropdown, {
          backgroundColor: colors.card ?? "#fff",
          borderColor: colors.border,
          shadowColor: "#000",
        }]}>
          {ROLES.map((role) => (
            <TouchableOpacity
              key={role}
              style={[rp.option, {
                backgroundColor: value === role
                  ? (colors.primary + "12")
                  : "transparent",
              }]}
              onPress={() => { onChange(role); setOpen(false); }}
            >
              <Text style={[rp.optionText, {
                color: value === role ? colors.primary : colors.text,
                fontWeight: value === role ? "700" : "400",
              }]}>
                {role}
              </Text>
              {value === role && (
                <Ionicons name="checkmark" size={16} color={colors.primary} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}
const rp = StyleSheet.create({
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

// ─── Field ────────────────────────────────────────────────────────────────────
function Field({ label, value, onChange, placeholder, keyboardType, secureTextEntry, colors, rightIcon }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder: string; keyboardType?: any; secureTextEntry?: boolean;
  colors: any; rightIcon?: React.ReactNode;
}) {
  return (
    <View style={f.wrapper}>
      <Text style={[f.label, { color: colors.textMuted }]}>{label}</Text>
      <View style={{ position: "relative" }}>
        <TextInput
          style={[f.input, {
            backgroundColor: colors.inputBg ?? "#f9fafb",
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
  label:     { fontSize: 12, fontWeight: "700", marginBottom: 6, letterSpacing: 0.3 },
  input:     { borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14 },
  rightIcon: { position: "absolute", right: 14, top: 0, bottom: 0, justifyContent: "center" },
});

// ─── Two-column row helper ────────────────────────────────────────────────────
function Row({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", gap: 12, marginBottom: 14 }}>{children}</View>;
}

// ─── Checkbox ─────────────────────────────────────────────────────────────────
function Checkbox({ checked, onToggle, label, colors }: {
  checked: boolean; onToggle: () => void; label: string; colors: any;
}) {
  return (
    <TouchableOpacity
      style={cb.row}
      onPress={onToggle}
      activeOpacity={0.7}
    >
      <View style={[cb.box, {
        backgroundColor: checked ? colors.primary : "transparent",
        borderColor: checked ? colors.primary : colors.border,
      }]}>
        {checked && <Ionicons name="checkmark" size={13} color="#fff" />}
      </View>
      <Text style={[cb.label, { color: colors.text }]}>{label}</Text>
    </TouchableOpacity>
  );
}
const cb = StyleSheet.create({
  row:   { flexDirection: "row", alignItems: "center", gap: 10 },
  box:   { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 14 },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function AddSubAdminScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useLang();

  const [role,          setRole]          = useState("");
  const [isNewUser,     setIsNewUser]     = useState(true);
  const [fullName,      setFullName]      = useState("");
  const [email,         setEmail]         = useState("");
  const [phone,         setPhone]         = useState("");
  const [cnic,          setCnic]          = useState("");
  const [country,       setCountry]       = useState("Pakistan");
  const [password,      setPassword]      = useState("");
  const [confirmPass,   setConfirmPass]   = useState("");
  const [showPass,      setShowPass]      = useState(false);
  const [showConfirm,   setShowConfirm]   = useState(false);
  const [loading,       setLoading]       = useState(false);
  const [orgFhirId,     setOrgFhirId]     = useState<string | null>(null);
  const [loadingOrg,    setLoadingOrg]    = useState(true);

  // Guard against "GO_BACK was not handled by any navigator" — this fires
  // when the screen has no previous screen in its own stack (e.g. it was
  // reached via navigation.reset(), or it's the first screen pushed).
  // Falls back to a known route instead of silently failing.
  const goBackSafe = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("CorporateAdminHome");
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem("fdh_access_token");
        const res   = await fetch(`${API_BASE}/api/v1/Corporate/me/employee-details`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
        const json  = await res.json();
        const id    = json?.data?.fhirOrganizationId ?? json?.data?.organizationFhirId ?? null;
        setOrgFhirId(id);
      } catch (e) {
        console.warn("Could not fetch org fhir id:", e);
      } finally {
        setLoadingOrg(false);
      }
    })();
  }, []);

  const handleSubmit = async () => {
    if (!role || !fullName.trim() || !email.trim() || !password.trim()) {
      Alert.alert("Missing Fields", "Please fill in all required fields.");
      return;
    }
    if (password !== confirmPass) {
      Alert.alert("Password Mismatch", "Password and Confirm Password do not match.");
      return;
    }
    if (!orgFhirId) {
      Alert.alert("Error", "Organization ID not found. Please try again.");
      return;
    }
    const [firstName, ...rest] = fullName.trim().split(" ");
    const lastName = rest.join(" ");

    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("fdh_access_token");
      const res   = await fetch(`${API_BASE}/api/v1/Corporate/${orgFhirId}/sub-admins`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          role, cnic: cnic.trim(), firstName, lastName,
          email: email.trim(), phone: phone.trim(),
          password: password.trim(), country: country.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok) {
        Alert.alert("Success", json?.message ?? "Sub Admin registered successfully.", [
          { text: "OK", onPress: goBackSafe },
        ]);
      } else {
        Alert.alert("Failed", json?.message ?? "Could not register sub admin.");
      }
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Network error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>

      {/* Header — Hospital Groups style */}
      <ScreenHeader
        title="Add Sub Admin"
        subtitle="Register a new admin or sub admin"
        onBack={goBackSafe}
        colors={colors}
      />

      {loadingOrg ? (
        <ActivityIndicator color={colors.primary} size="large" style={{ flex: 1 }} />
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >

            {/* Card */}
            <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[s.cardTitle, { color: colors.text }]}>
                Register New Admin / Sub Admin
              </Text>
              <View style={[s.divider, { backgroundColor: colors.border }]} />

              {/* Role */}
              <View style={{ marginBottom: 14 }}>
                <Text style={[f.label, { color: colors.textMuted, marginBottom: 6 }]}>Role *</Text>
                <RolePicker value={role} onChange={setRole} colors={colors} />
              </View>

              {/* Is new user checkbox */}
              <View style={{ marginBottom: 18 }}>
                <Checkbox
                  checked={isNewUser}
                  onToggle={() => setIsNewUser(!isNewUser)}
                  label="This is a new user"
                  colors={colors}
                />
              </View>

              {/* Full Name */}
              <View style={{ marginBottom: 14 }}>
                <Field
                  label="Full Name *"
                  value={fullName}
                  onChange={setFullName}
                  placeholder="Enter full name"
                  colors={colors}
                />
              </View>

              {/* Email + Phone */}
              <Row>
                <Field label="Email *"         value={email} onChange={setEmail} placeholder="Enter email address"        keyboardType="email-address" colors={colors} />
                <Field label="Mobile Number *" value={phone} onChange={setPhone} placeholder="Enter 11-digit number"      keyboardType="phone-pad"     colors={colors} />
              </Row>

              {/* CNIC + Country */}
              <Row>
                <Field label="CNIC *"    value={cnic}    onChange={setCnic}    placeholder="Enter CNIC number" keyboardType="number-pad" colors={colors} />
                <Field label="Country *" value={country} onChange={setCountry} placeholder="Country"           colors={colors} />
              </Row>

              {/* Password + Confirm */}
              <Row>
                <Field
                  label="Password *"
                  value={password}
                  onChange={setPassword}
                  placeholder="Enter password"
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
                  placeholder="Re-enter password"
                  secureTextEntry={!showConfirm}
                  colors={colors}
                  rightIcon={
                    <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)}>
                      <Ionicons name={showConfirm ? "eye-outline" : "eye-off-outline"} size={20} color={colors.textMuted} />
                    </TouchableOpacity>
                  }
                />
              </Row>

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
            </View>

          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  card:      { borderRadius: 16, borderWidth: 1, padding: 20, marginBottom: 16 },
  cardTitle: { fontSize: 18, fontWeight: "800", marginBottom: 14 },
  divider:   { height: StyleSheet.hairlineWidth, marginBottom: 20 },
  submitBtn: { borderRadius: 12, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  submitTxt: { color: "#fff", fontWeight: "800", fontSize: 16 },
});