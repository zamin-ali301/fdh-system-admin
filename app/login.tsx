// app/login.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Ionicons from "react-native-vector-icons/Ionicons";
import { Colors, useLang } from "../context/LangContext";
import type { RootStackParamList } from "../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// ─── Token extractor ──────────────────────────────────────────────────────────
function extractToken(json: any): string | null {
  return (
    json?.data?.tokens?.accessToken ??
    json?.data?.accessToken         ??
    json?.data?.token               ??
    json?.accessToken               ??
    json?.token                     ??
    null
  );
}

function extractRefreshToken(json: any): string {
  return (
    json?.data?.tokens?.refreshToken ??
    json?.data?.refreshToken         ??
    json?.refreshToken               ??
    ""
  );
}

// ─── Fetch applicationId for System Admin ────────────────────────────────────
async function fetchSAApplicationId(
  userId: string | number,
  token: string
): Promise<string | null> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/SystemAdmin/GetSystemAdminById/${userId}`,
      { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
    );
    const json = await res.json();
    const appId =
      json?.data?.applicationId       ??
      json?.data?.user?.applicationId ??
      json?.applicationId             ?? null;
    return appId != null ? String(appId) : null;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
export default function LoginScreen() {
  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading]           = useState(false);

  const navigation = useNavigation<NavProp>();
  const { t, colors } = useLang();

  const handleSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(t.error, "Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      // ── 1. Wipe previous session ────────────────────────────────────────────
      await AsyncStorage.removeItem("fdh_access_token");
      await AsyncStorage.removeItem("fdh_refresh_token");
      await AsyncStorage.removeItem("fdh_role");
      await AsyncStorage.removeItem("fdh_user");
      await AsyncStorage.removeItem("fdh_application_id");

      // ── 2. Try System Admin ─────────────────────────────────────────────────
      const saRes  = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          userName:     email.trim(),
          password,
          role:         "System Admin",
          deviceType:   "Android",
          fcmToken:     "expo-placeholder",
          imei:         "",
          buildVersion: "1.0.0",
        }),
      });
      const saJson = await saRes.json();
      const saToken =
        saJson?.data?.tokens?.accessToken ??
        saJson?.data?.accessToken         ??
        saJson?.data?.token               ??
        saJson?.accessToken               ??
        saJson?.token                     ?? null;

      // 🔍 TEMP DEBUG — remove after diagnosis
      Alert.alert(
        "SA Debug",
        `Status: ${saRes.status}\nToken: ${saToken ? "✅ found" : "❌ null"}\nTop keys: ${Object.keys(saJson).join(", ")}\nData keys: ${Object.keys(saJson?.data ?? {}).join(", ")}\nMsg: ${saJson?.message ?? saJson?.data?.message ?? "none"}\nRaw: ${JSON.stringify(saJson).slice(0, 200)}`
      );

      if (saRes.ok && saToken) {
        const saRefresh =
          saJson?.data?.tokens?.refreshToken ??
          saJson?.data?.refreshToken         ??
          saJson?.refreshToken               ?? "";

        const user = saJson.data?.user ?? {};

        await AsyncStorage.setItem("fdh_access_token",  saToken);
        await AsyncStorage.setItem("fdh_refresh_token", saRefresh);
        await AsyncStorage.setItem("fdh_role",          "System Admin");
        await AsyncStorage.setItem("fdh_user",          JSON.stringify(user));

        const directAppId =
          saJson.data?.applicationId       ??
          saJson.data?.user?.applicationId ??
          saJson.applicationId             ?? null;

        if (directAppId != null) {
          await AsyncStorage.setItem("fdh_application_id", String(directAppId));
        } else {
          const userId = user?.id ?? user?.userId ?? saJson.data?.userId ?? null;
          if (userId) {
            const appId = await fetchSAApplicationId(userId, saToken);
            if (appId) await AsyncStorage.setItem("fdh_application_id", appId);
          }
        }

        navigation.reset({ index: 0, routes: [{ name: "SystemAdminHome" }] });
        return;
      }

      // ── 3. Try Corporate Admin ──────────────────────────────────────────────
      const caRes  = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          userName:     email.trim(),
          password,
          role:         "Corporate Admin",
          deviceType:   "Android",
          fcmToken:     "expo-placeholder",
          imei:         "",
          buildVersion: "1.0.0",
        }),
      });
      const caJson = await caRes.json();
      const caToken =
        caJson?.data?.tokens?.accessToken ??
        caJson?.data?.accessToken         ??
        caJson?.data?.token               ??
        caJson?.accessToken               ??
        caJson?.token                     ?? null;

      if (caRes.ok && caToken) {
        const caRefresh =
          caJson?.data?.tokens?.refreshToken ??
          caJson?.data?.refreshToken         ??
          caJson?.refreshToken               ?? "";

        await AsyncStorage.setItem("fdh_access_token",  caToken);
        await AsyncStorage.setItem("fdh_refresh_token", caRefresh);
        await AsyncStorage.setItem("fdh_role",          "Corporate Admin");
        await AsyncStorage.setItem("fdh_user",          JSON.stringify(caJson.data?.user ?? {}));

        navigation.reset({ index: 0, routes: [{ name: "Home" }] });
        return;
      }

      // ── 4. Both failed ──────────────────────────────────────────────────────
      const errMsg =
        saJson?.message  ??
        saJson?.data?.message ??
        caJson?.message  ??
        caJson?.data?.message ??
        "Invalid credentials. Please try again.";
      Alert.alert("Login Failed", errMsg);

    } catch (error: any) {
      Alert.alert(
        "Network Error",
        `Message: ${error?.message ?? "unknown"}\nCode: ${error?.code ?? "none"}`
      );
    } finally {
      setLoading(false);
    }
  };

  const styles = createStyles(colors);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require("../assets/images/icon.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* Title */}
        <View style={styles.titleContainer}>
          <Text style={styles.welcomeText}>{t.welcome}</Text>
          <Text style={styles.appName}>{t.appName}</Text>
          <Text style={styles.signInLabel}>{t.signIn}</Text>
        </View>

        {/* Email */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder={t.email}
            placeholderTextColor={colors.placeholder}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        </View>

        {/* Password */}
        <View style={styles.inputContainer}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            placeholder={t.password}
            placeholderTextColor={colors.placeholder}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowPassword(!showPassword)}
          >
            <Ionicons
              name={showPassword ? "eye-outline" : "eye-off-outline"}
              size={22}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        {/* Forgot Password */}
        <TouchableOpacity
          style={styles.forgotContainer}
          onPress={() => navigation.navigate("ForgotPassword")}
        >
          <Text style={styles.forgotText}>{t.forgotPassword}</Text>
        </TouchableOpacity>

        {/* Sign In */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.signInBtn, loading && { opacity: 0.7 }]}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.signInText}>{t.signIn}</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Create Account */}
        <View style={styles.createAccountRow}>
          <Text style={styles.noAccountText}>{t.noAccount}</Text>
          <TouchableOpacity onPress={() => navigation.navigate("Signup")}>
            <Text style={styles.createAccountText}>{t.createAccount}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.illustrationContainer} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: Colors) {
  return StyleSheet.create({
    container:      { flex: 1, backgroundColor: colors.background },
    scrollContent:  { flexGrow: 1, paddingHorizontal: 24, paddingTop: 50, paddingBottom: 30 },
    logoContainer:  { alignItems: "flex-start", marginBottom: 32 },
    logo:           { width: 100, height: 100 },
    titleContainer: { marginBottom: 32 },
    welcomeText:    { fontSize: 18, color: colors.textSecondary, fontWeight: "400" },
    appName:        { fontSize: 26, color: colors.text, fontWeight: "700", marginTop: 2 },
    signInLabel:    { fontSize: 18, color: colors.textSecondary, fontWeight: "400", marginTop: 6 },
    inputContainer: { marginBottom: 16, position: "relative" },
    input: {
      backgroundColor: colors.inputBg,
      borderRadius: 10,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 15,
      color: colors.inputText,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: colors.shadowOpacity,
      shadowRadius: 4,
      elevation: 2,
    },
    passwordInput:         { paddingRight: 50 },
    eyeIcon:               { position: "absolute", right: 14, top: "50%", transform: [{ translateY: -11 }] },
    forgotContainer:       { alignItems: "flex-end", marginBottom: 24 },
    forgotText:            { color: colors.primary, fontWeight: "600", fontSize: 14 },
    buttonRow:             { marginBottom: 24 },
    signInBtn: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
    },
    signInText:            { color: "#fff", fontWeight: "700", fontSize: 15 },
    createAccountRow:      { flexDirection: "row", justifyContent: "center", marginBottom: 30 },
    noAccountText:         { color: colors.textSecondary, fontSize: 14 },
    createAccountText:     { color: colors.primary, fontWeight: "700", fontSize: 14 },
    illustrationContainer: { flex: 1, minHeight: 120 },
  });
}