// screens/LoginScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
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
import type { RootStackParamList } from "../App";
import { Colors, useLang } from "../context/LangContext";
import { auth, db } from "../services/firebase";

const API_BASE = "http://68.178.167.169/fdh";

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// ─── Role Config ──────────────────────────────────────────────────────────────
// Hospital Admin = "Sub-System Admin" in the backend (confirmed via swagger:
// SubSystemAdmin/register summary — "Assigns Sub-System Admin (RoleId 3) and
// Patient (RoleId 4) roles." Also referenced in HospitalGroup/{groupId}/AddHospital
// as "the Hospital Admin (Sub-System Admin) FHIR pattern".)
const ROLE_CONFIGS = [
  { roleId: 2,  role: "System Admin",     roleName: "System Admin",    screen: "SystemAdminHome"   },
  { roleId: 12, role: "Corporate Admin",  roleName: "Corporate Admin", screen: "Home"               },
  { roleId: 3,  role: "Sub-System Admin", roleName: "Hospital Admin",  screen: "HospitalAdminHome"  },
] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────
const toFirebaseEmail = (username: string): string => {
  if (username.includes("@")) return username.toLowerCase().trim();
  return `${username.toLowerCase().trim().replace(/[^a-z0-9]/g, "_")}@fdhadminapp.internal`;
};

const extractToken = (json: any): string | null =>
  json?.data?.tokens?.accessToken ??
  json?.data?.accessToken          ??
  json?.token                      ??
  null;

// ─── Component ────────────────────────────────────────────────────────────────
export default function LoginScreen() {
  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading]           = useState(false);
  const navigation                      = useNavigation<NavProp>();
  const { t, colors }                   = useLang();

  // ─── Firebase Sync (non-blocking) ─────────────────────────────────────────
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

      await setDoc(
        doc(db, "users", uid),
        {
          uid,
          email:         fbEmail,
          role,
          fdhUserId:     userData?.userId    ?? null,
          name:          userData?.name      ?? userData?.fullName ?? null,
          phone:         userData?.phoneNumber ?? userData?.phone  ?? null,
          lastLogin:     new Date().toISOString(),
          syncedFromFDH: true,
        },
        { merge: true }
      );

      await AsyncStorage.setItem("fdh_firebase_uid", uid);
    } catch (fbErr: any) {
      console.warn("Firebase sync warning:", fbErr?.message);
    }
  };

  // ─── Main Sign-In Handler ──────────────────────────────────────────────────
  const handleSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(t.error, "Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      // Test all combinations to find what works
      const attempts = [
        { roleId: 2,  role: "System Admin",     roleName: "System Admin",    screen: "SystemAdminHome"  },
        { roleId: 12, role: "Corporate Admin",  roleName: "Corporate Admin", screen: "Home"              },
        { roleId: 3,  role: "Sub-System Admin", roleName: "Hospital Admin",  screen: "HospitalAdminHome" },
      ];

      let successData: any = null;
      let matchedRole: any = null;

      for (const attempt of attempts) {
        // Try with roleId (number)
        try {
          const body1 = {
            userName:     email.trim(),
            password,
            roleId:       attempt.roleId,
            deviceType:   "Android",
            fcmToken:     "placeholder",
            imei:         "",
            buildVersion: "",
          };
          console.log(`\n=== Trying [${attempt.roleName}] with roleId:${attempt.roleId} ===`);
          console.log("Body:", JSON.stringify(body1));

          const res1 = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
            method:  "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body:    JSON.stringify(body1),
          });
          const text1 = await res1.text();
          console.log(`Status: ${res1.status} | Response: ${text1}`);

          if (res1.ok) {
            const json1  = JSON.parse(text1);
            const token1 = extractToken(json1);
            if (token1) {
              successData = json1;
              matchedRole = attempt;
              break;
            }
          }
        } catch (e: any) {
          console.log("roleId attempt error:", e.message);
        }

        // Try with role string
        try {
          const body2 = {
            userName:     email.trim(),
            password,
            role:         attempt.role,
            deviceType:   "Android",
            fcmToken:     "placeholder",
            imei:         "",
            buildVersion: "",
          };
          console.log(`\n=== Trying [${attempt.roleName}] with role string ===`);
          console.log("Body:", JSON.stringify(body2));

          const res2 = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
            method:  "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body:    JSON.stringify(body2),
          });
          const text2 = await res2.text();
          console.log(`Status: ${res2.status} | Response: ${text2}`);

          if (res2.ok) {
            const json2  = JSON.parse(text2);
            const token2 = extractToken(json2);
            if (token2) {
              successData = json2;
              matchedRole = attempt;
              break;
            }
          }
        } catch (e: any) {
          console.log("role string attempt error:", e.message);
        }

        // Try with both roleId + role string together
        try {
          const body3 = {
            userName:     email.trim(),
            password,
            roleId:       attempt.roleId,
            role:         attempt.role,
            deviceType:   "Android",
            fcmToken:     "placeholder",
            imei:         "",
            buildVersion: "",
          };
          console.log(`\n=== Trying [${attempt.roleName}] with roleId + role string ===`);

          const res3 = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
            method:  "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body:    JSON.stringify(body3),
          });
          const text3 = await res3.text();
          console.log(`Status: ${res3.status} | Response: ${text3}`);

          if (res3.ok) {
            const json3  = JSON.parse(text3);
            const token3 = extractToken(json3);
            if (token3) {
              successData = json3;
              matchedRole = attempt;
              break;
            }
          }
        } catch (e: any) {
          console.log("combined attempt error:", e.message);
        }
      }

      if (successData && matchedRole) {
        const token = extractToken(successData);
        await AsyncStorage.setItem("fdh_access_token",  token!);
        await AsyncStorage.setItem("fdh_refresh_token", successData.data?.tokens?.refreshToken ?? "");
        await AsyncStorage.setItem("fdh_role",          matchedRole.roleName);
        await AsyncStorage.setItem("fdh_user",          JSON.stringify(successData.data?.user ?? {}));

        const fbEmail = toFirebaseEmail(email.trim());
        await syncToFirebase(fbEmail, password, successData.data?.user ?? {}, matchedRole.roleName);

        navigation.reset({
          index:  0,
          routes: [{ name: matchedRole.screen as keyof RootStackParamList }],
        });
        return;
      }

      Alert.alert(
        "Login Failed",
        "Please check your internet connection and try again.",
      );

    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Network error.");
    } finally {
      setLoading(false);
    }
  };
  // ─── Render ───────────────────────────────────────────────────────────────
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
          <TouchableOpacity onPress={() => navigation.navigate("Signup")}>
            <Text style={styles.createAccountText}>{t.createAccount}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.illustrationContainer} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
function createStyles(colors: Colors) {
  return StyleSheet.create({
    container: {
      flex:            1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      flexGrow:          1,
      paddingHorizontal: 24,
      paddingTop:        50,
      paddingBottom:     30,
    },
    logoContainer: {
      alignItems:   "flex-start",
      marginBottom: 32,
    },
    logo: {
      width:  100,
      height: 100,
    },
    titleContainer: {
      marginBottom: 32,
    },
    welcomeText: {
      fontSize:   18,
      color:      colors.textSecondary,
      fontWeight: "400",
    },
    appName: {
      fontSize:   26,
      color:      colors.text,
      fontWeight: "700",
      marginTop:  2,
    },
    signInLabel: {
      fontSize:   18,
      color:      colors.textSecondary,
      fontWeight: "400",
      marginTop:  6,
    },
    inputContainer: {
      marginBottom: 16,
      position:     "relative",
    },
    input: {
      backgroundColor:   colors.inputBg,
      borderRadius:      10,
      paddingHorizontal: 16,
      paddingVertical:   14,
      fontSize:          15,
      color:             colors.inputText,
      borderWidth:       1,
      borderColor:       colors.border,
      shadowColor:       colors.shadow,
      shadowOffset:      { width: 0, height: 1 },
      shadowOpacity:     colors.shadowOpacity,
      shadowRadius:      4,
      elevation:         2,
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
      alignItems:   "flex-end",
      marginBottom: 24,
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
      color:      "#fff",
      fontWeight: "700",
      fontSize:   15,
    },
    createAccountRow: {
      flexDirection:  "row",
      justifyContent: "center",
      marginBottom:   30,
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
  });
}