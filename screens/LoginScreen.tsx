<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
=======
// screens/LoginScreen.tsx
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
>>>>>>> 5399326 (add new fdh admin account creation screen)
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
<<<<<<< HEAD
import { loginUser } from "../controllers/authController";
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../App";
import { auth, db } from "../services/firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";

const API_BASE = "http://68.178.167.169/fdh";

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// Converts FDH username to a Firebase-safe email format
const toFirebaseEmail = (username: string): string => {
  if (username.includes("@")) return username.toLowerCase().trim();
  return `${username.toLowerCase().trim().replace(/[^a-z0-9]/g, "_")}@fdhadminapp.internal`;
};
>>>>>>> 5399326 (add new fdh admin account creation screen)

export default function LoginScreen() {
  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading]           = useState(false);
<<<<<<< HEAD
  const router = useRouter();
  const { t, colors } = useLang();

=======
  const navigation                      = useNavigation<NavProp>();
  const { t, colors }                   = useLang();

  // ─── Firebase Sync (non-blocking) ───────────────────────────────────────────
  const syncToFirebase = async (
    fbEmail: string,
    password: string,
    userData: Record<string, any>,
    role: string
  ) => {
    try {
      let userCredential;

      try {
        userCredential = await signInWithEmailAndPassword(auth, fbEmail, password);
      } catch (signInErr: any) {
        if (
          signInErr.code === "auth/user-not-found" ||
          signInErr.code === "auth/invalid-credential"
        ) {
          userCredential = await createUserWithEmailAndPassword(auth, fbEmail, password);
        } else {
          throw signInErr;
        }
      }

      const uid = userCredential.user.uid;

      // Save / update user profile in Firestore
      await setDoc(
        doc(db, "users", uid),
        {
          uid,
          email:         fbEmail,
          role,
          fdhUserId:     userData?.userId    ?? null,
          name:          userData?.name      ?? userData?.fullName ?? null,
          phone:         userData?.phone     ?? null,
          lastLogin:     new Date().toISOString(),
          syncedFromFDH: true,
        },
        { merge: true } // won't overwrite fields not listed here
      );

      await AsyncStorage.setItem("fdh_firebase_uid", uid);
    } catch (fbErr: any) {
      // Non-blocking — FDH auth already succeeded
      console.warn("Firebase sync warning:", fbErr?.message);
    }
  };


  const testAPI = async () => {
    Alert.alert("Testing...", "Check your Metro console");
    
    // Test 1: Basic internet
    try {
      const google = await fetch("https://www.google.com");
      console.log("✅ Internet works, status:", google.status);
    } catch (e: any) {
      console.log("❌ No internet:", e.message);
    }

    // Test 2: Raw ping to your server
    try {
      const ping = await fetch("http://68.178.167.169/fdh");
      console.log("✅ Server reachable, status:", ping.status);
    } catch (e: any) {
      console.log("❌ Server unreachable:", e.message);
    }

    // Test 3: Actual login endpoint with hardcoded creds
    try {
      const res = await fetch("http://68.178.167.169/fdh/api/v1/Auth/Login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          userName: email.trim(),
          password: password.trim(),
          role: "System Admin",
          deviceType: "Android",
          fcmToken: "placeholder",
          imei: "",
          buildVersion: "",
        }),
      });

      console.log("📡 Status:", res.status);
      console.log("📡 Status Text:", res.statusText);
      console.log("📡 Headers:", JSON.stringify([...res.headers.entries()]));

      const text = await res.text();
      console.log("📡 Raw Response:", text);

      Alert.alert(
        `Status: ${res.status}`,
        text.length > 300 ? text.substring(0, 300) + "..." : text
      );
    } catch (e: any) {
      console.log("❌ Login request failed:", e.message);
      Alert.alert("Request Failed", e.message);
    }
  };

  // ─── Main Sign-In Handler ────────────────────────────────────────────────────
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const handleSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(t.error, "Please enter your email and password.");
      return;
    }
<<<<<<< HEAD
    try {
      setLoading(true);
      await loginUser(email.trim(), password);
      router.replace("/home");
    } catch (error: any) {
      let message = "Login failed. Please try again.";
      if (error.code === "auth/user-not-found")     message = "No account found with this email.";
      if (error.code === "auth/wrong-password")     message = "Incorrect password. Please try again.";
      if (error.code === "auth/invalid-email")      message = "Please enter a valid email address.";
      if (error.code === "auth/too-many-requests")  message = "Too many attempts. Please try again later.";
      if (error.code === "auth/invalid-credential") message = "Invalid email or password.";
      Alert.alert(t.loginFailed, message);
=======

    try {
      setLoading(true);

      const requestBody = {
        userName:     email.trim(),
        password,
        role:         "System Admin",
        deviceType:   "Android",
        fcmToken:     "placeholder",
        imei:         "",
        buildVersion: "",
      };

      console.log("=== LOGIN REQUEST ===");
      console.log("URL:", `${API_BASE}/api/v1/Auth/Login`);
      console.log("Body:", JSON.stringify(requestBody, null, 2));

      const res = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      const rawText = await res.text(); // read as text first
      console.log("=== LOGIN RESPONSE ===");
      console.log("Status:", res.status);
      console.log("Raw:", rawText);

      let json: any = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        Alert.alert("Error", `Server returned non-JSON:\n${rawText}`);
        return;
      }

      console.log("Parsed JSON:", JSON.stringify(json, null, 2));

      // Try every possible token location
      const token =
        json?.data?.tokens?.accessToken ??
        json?.data?.accessToken          ??
        json?.data?.token                ??
        json?.token                      ??
        json?.accessToken                ??
        null;

      console.log("Extracted token:", token ? "✓ found" : "✗ not found");
      console.log("res.ok:", res.ok, "| status:", res.status);

      if (res.ok && token) {
        await AsyncStorage.setItem("fdh_access_token", token);
        await AsyncStorage.setItem("fdh_role", "System Admin");
        await AsyncStorage.setItem("fdh_user", JSON.stringify(json.data?.user ?? {}));

        const fbEmail = toFirebaseEmail(email.trim());
        await syncToFirebase(fbEmail, password, json.data?.user ?? {}, "System Admin");

        navigation.reset({ index: 0, routes: [{ name: "SystemAdminHome" }] });
        return;
      }

      // Show the actual API message so we know what's wrong
      const errorMsg = json?.message ?? json?.error ?? json?.title ?? "Unknown error";
      console.log("Login failed reason:", errorMsg);
      Alert.alert(
        "Login Failed",
        `Status: ${res.status}\nMessage: ${errorMsg}\n\nCheck console for full response.`
      );

    } catch (e: any) {
      console.log("=== NETWORK ERROR ===", e);
      Alert.alert("Network Error", e?.message ?? "Could not reach server.");
>>>>>>> 5399326 (add new fdh admin account creation screen)
    } finally {
      setLoading(false);
    }
  };

<<<<<<< HEAD
=======
  // ─── Render ──────────────────────────────────────────────────────────────────
>>>>>>> 5399326 (add new fdh admin account creation screen)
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
<<<<<<< HEAD
          onPress={() => router.push("/forgot-password")}
=======
          onPress={() => navigation.navigate("ForgotPassword")}
>>>>>>> 5399326 (add new fdh admin account creation screen)
        >
          <Text style={styles.forgotText}>{t.forgotPassword}</Text>
        </TouchableOpacity>

<<<<<<< HEAD
=======
        {/* TEMP TEST BUTTON - remove after debugging */}
        <TouchableOpacity
          style={{
            backgroundColor: "red",
            borderRadius: 10,
            paddingVertical: 14,
            alignItems: "center",
            marginBottom: 12,
          }}
          onPress={testAPI}
        >
          <Text style={{ color: "#fff", fontWeight: "700" }}>TEST API</Text>
        </TouchableOpacity>

>>>>>>> 5399326 (add new fdh admin account creation screen)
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
<<<<<<< HEAD
          <TouchableOpacity onPress={() => router.push("/signup")}>
=======
          <TouchableOpacity onPress={() => navigation.navigate("Signup")}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
            <Text style={styles.createAccountText}>{t.createAccount}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.illustrationContainer} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

<<<<<<< HEAD
function createStyles(colors: Colors) {
  return StyleSheet.create({
    container:     { flex: 1, backgroundColor: colors.background },
    scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 50, paddingBottom: 30 },
    logoContainer: { alignItems: "flex-start", marginBottom: 32 },
    logo:          { width: 100, height: 100 },
    titleContainer:{ marginBottom: 32 },
    welcomeText:   { fontSize: 18, color: colors.textSecondary, fontWeight: "400" },
    appName:       { fontSize: 26, color: colors.text, fontWeight: "700", marginTop: 2 },
    signInLabel:   { fontSize: 18, color: colors.textSecondary, fontWeight: "400", marginTop: 6 },
    inputContainer:{ marginBottom: 16, position: "relative" },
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
    passwordInput:       { paddingRight: 50 },
    eyeIcon:             { position: "absolute", right: 14, top: "50%", transform: [{ translateY: -11 }] },
    forgotContainer:     { alignItems: "flex-end", marginBottom: 24 },
    forgotText:          { color: colors.primary, fontWeight: "600", fontSize: 14 },
    buttonRow:           { marginBottom: 24 },
    signInBtn: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
    },
    signInText:          { color: "#fff", fontWeight: "700", fontSize: 15 },
    createAccountRow:    { flexDirection: "row", justifyContent: "center", marginBottom: 30 },
    noAccountText:       { color: colors.textSecondary, fontSize: 14 },
    createAccountText:   { color: colors.primary, fontWeight: "700", fontSize: 14 },
    illustrationContainer: { flex: 1, minHeight: 120 },
=======
// ─── Styles ────────────────────────────────────────────────────────────────────
function createStyles(colors: Colors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 24,
      paddingTop: 50,
      paddingBottom: 30,
    },
    logoContainer: {
      alignItems: "flex-start",
      marginBottom: 32,
    },
    logo: {
      width: 100,
      height: 100,
    },
    titleContainer: {
      marginBottom: 32,
    },
    welcomeText: {
      fontSize: 18,
      color: colors.textSecondary,
      fontWeight: "400",
    },
    appName: {
      fontSize: 26,
      color: colors.text,
      fontWeight: "700",
      marginTop: 2,
    },
    signInLabel: {
      fontSize: 18,
      color: colors.textSecondary,
      fontWeight: "400",
      marginTop: 6,
    },
    inputContainer: {
      marginBottom: 16,
      position: "relative",
    },
    input: {
      backgroundColor:  colors.inputBg,
      borderRadius:     10,
      paddingHorizontal: 16,
      paddingVertical:  14,
      fontSize:         15,
      color:            colors.inputText,
      borderWidth:      1,
      borderColor:      colors.border,
      shadowColor:      colors.shadow,
      shadowOffset:     { width: 0, height: 1 },
      shadowOpacity:    colors.shadowOpacity,
      shadowRadius:     4,
      elevation:        2,
    },
    passwordInput: {
      paddingRight: 50,
    },
    eyeIcon: {
      position:  "absolute",
      right:     14,
      top:       "50%",
      transform: [{ translateY: -11 }],
    },
    forgotContainer: {
      alignItems:    "flex-end",
      marginBottom:  24,
    },
    forgotText: {
      color:      colors.primary,
      fontWeight: "600",
      fontSize:   14,
    },
    buttonRow: {
      marginBottom: 24,
    },
    signInBtn: {
      backgroundColor: colors.primary,
      borderRadius:    10,
      paddingVertical: 14,
      alignItems:      "center",
    },
    signInText: {
      color:      "#ffffff",
      fontWeight: "700",
      fontSize:   15,
    },
    createAccountRow: {
      flexDirection:   "row",
      justifyContent:  "center",
      marginBottom:    30,
    },
    noAccountText: {
      color:    colors.textSecondary,
      fontSize: 14,
    },
    createAccountText: {
      color:      colors.primary,
      fontWeight: "700",
      fontSize:   14,
    },
    illustrationContainer: {
      flex:      1,
      minHeight: 120,
    },
>>>>>>> 5399326 (add new fdh admin account creation screen)
  });
}