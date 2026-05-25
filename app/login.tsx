// app/login.tsx
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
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
import { Colors, useLang } from "../context/LangContext";

const API_BASE = "http://68.178.167.169/fdh";

export default function LoginScreen() {
  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading]           = useState(false);
  const router = useRouter();
  const { t, colors } = useLang();

  const handleSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(t.error, "Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      // ── Try System Admin first ─────────────────────────────────
      const saRes = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          userName:     email.trim(),
          password:     password,
          role:         "System Admin",
          deviceType:   "Android",
          fcmToken:     "expo-placeholder",
          imei:         "",
          buildVersion: "",
        }),
      });

      const saJson = await saRes.json();
      console.log("🔐 System Admin login status:", saRes.status);
      console.log("🔍 FULL SA JSON:", JSON.stringify(saJson, null, 2));

      if (saRes.ok && saJson?.data?.tokens?.accessToken) {
        const accessToken  = saJson.data.tokens.accessToken;
        const refreshToken = saJson.data.tokens.refreshToken ?? "";
        const user         = saJson.data.user ?? {};

        await AsyncStorage.setItem("fdh_access_token",  accessToken);
        await AsyncStorage.setItem("fdh_refresh_token", refreshToken);
        await AsyncStorage.setItem("fdh_role",          "System Admin");
        await AsyncStorage.setItem("fdh_user",          JSON.stringify(user));

        // ── Try to grab applicationId from login response first ──
        const directAppId =
          saJson.data.applicationId ??
          saJson.data.user?.applicationId ??
          saJson.applicationId ??
          null;

        if (directAppId != null) {
          await AsyncStorage.setItem("fdh_application_id", String(directAppId));
          console.log("✅ applicationId from login response:", directAppId);
        } else {
          // ── Fallback: fetch from GetSystemAdminById ──────────────
          const userId =
            user?.id       ??
            user?.userId   ??
            saJson.data.userId ??
            null;

          console.log("🔍 userId for profile fetch:", userId);

          if (userId) {
            try {
              const profileRes = await fetch(
                `${API_BASE}/api/v1/SystemAdmin/GetSystemAdminById/${userId}`,
                {
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`,
                  },
                }
              );
              const profileJson = await profileRes.json();
              console.log("🔍 profile response:", JSON.stringify(profileJson, null, 2));

              const appId =
                profileJson?.data?.applicationId ??
                profileJson?.data?.user?.applicationId ??
                profileJson?.applicationId ??
                null;

              if (appId != null) {
                await AsyncStorage.setItem("fdh_application_id", String(appId));
                console.log("✅ applicationId from profile:", appId);
              } else {
                console.warn("⚠️ applicationId not found in profile response either");
              }
            } catch (profileErr) {
              console.warn("⚠️ Failed to fetch profile:", profileErr);
            }
          } else {
            console.warn("⚠️ No userId found, cannot fetch profile for applicationId");
          }
        }

        console.log("✅ Logged in as System Admin");
        router.replace("/system-admin/home");
        return;
      }

      // ── Try Corporate Admin ────────────────────────────────────
      const caRes = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          userName:     email.trim(),
          password:     password,
          role:         "Corporate Admin",
          deviceType:   "Android",
          fcmToken:     "expo-placeholder",
          imei:         "",
          buildVersion: "1.0.0",
        }),
      });

      const caJson = await caRes.json();
      console.log("🔐 Corporate Admin login status:", caRes.status);
      console.log("🔍 CA response:", JSON.stringify(caJson).slice(0, 200));

      if (caRes.ok && caJson?.data?.tokens?.accessToken) {
        await AsyncStorage.setItem("fdh_access_token",  caJson.data.tokens.accessToken);
        await AsyncStorage.setItem("fdh_refresh_token", caJson.data.tokens.refreshToken ?? "");
        await AsyncStorage.setItem("fdh_role",          "Corporate Admin");
        await AsyncStorage.setItem("fdh_user",          JSON.stringify(caJson.data.user ?? {}));
        console.log("✅ Logged in as Corporate Admin");
        router.replace("/home");
        return;
      }

      // ── Both failed ────────────────────────────────────────────
      console.warn("❌ Both SA and CA login failed");
      const errMsg =
        saJson?.message ??
        caJson?.message ??
        "Invalid credentials. Please try again.";
      Alert.alert("Login Failed", errMsg);

    } catch (error: any) {
      console.error("Login error:", error?.message ?? error);
      Alert.alert("Login Failed", error?.message ?? "Network error. Check your connection.");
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

        {/* Email / Username */}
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
          onPress={() => router.push("/forgot-password")}
        >
          <Text style={styles.forgotText}>{t.forgotPassword}</Text>
        </TouchableOpacity>

        {/* Sign In Button */}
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
          <TouchableOpacity onPress={() => router.push("/signup")}>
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