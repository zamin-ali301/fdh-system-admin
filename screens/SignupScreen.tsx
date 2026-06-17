<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";


>>>>>>> 5399326 (add new fdh admin account creation screen)
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors, useThemeLanguage } from "../context/LangContext";
import { registerUser } from "../controllers/authController";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

export default function SignupScreen() {
  const [fullName, setFullName]               = useState("");
  const [email, setEmail]                     = useState("");
  const [phone, setPhone]                     = useState("");
  const [password, setPassword]               = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword]       = useState(false);
  const [loading, setLoading]                 = useState(false);
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { t, colors } = useThemeLanguage();   // ← fixed hook

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      Alert.alert(t.error, "Please fill all required fields.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert(t.error, "Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      Alert.alert(t.error, "Password must be at least 6 characters.");
      return;
    }
    try {
      setLoading(true);
      await registerUser(email.trim(), password, {
        fullName: fullName.trim(),
        phone:    phone.trim(),
        role:     "corporate_admin",
      });
      Alert.alert(t.success, "Account created successfully!", [
<<<<<<< HEAD
        { text: "OK", onPress: () => router.replace("/login") },
=======
        { text: "OK", onPress: () => navigation.reset({ index: 0, routes: [{ name: "Login" }] }) },
>>>>>>> 5399326 (add new fdh admin account creation screen)
      ]);
    } catch (error: any) {
      let message = "Registration failed. Please try again.";
      if (error.code === "auth/email-already-in-use") message = "An account with this email already exists.";
      if (error.code === "auth/invalid-email")        message = "Please enter a valid email address.";
      if (error.code === "auth/weak-password")        message = "Password is too weak. Use at least 6 characters.";
      Alert.alert(t.registrationFailed, message);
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
        <View style={styles.titleContainer}>
          <Text style={styles.welcomeText}>{t.welcome}</Text>
          <Text style={styles.appName}>{t.appName}</Text>
          <Text style={styles.signInLabel}>{t.createAccountTitle}</Text>
        </View>

        {/* Full Name */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder={t.fullName}
            placeholderTextColor={colors.placeholder}
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
          />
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

        {/* Phone */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder={t.phone}
            placeholderTextColor={colors.placeholder}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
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

        {/* Confirm Password */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder={t.confirmPassword}
            placeholderTextColor={colors.placeholder}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showPassword}
          />
        </View>

        {/* Submit */}
        <TouchableOpacity
          style={[styles.signInBtn, loading && { opacity: 0.7 }]}
          onPress={handleRegister}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.signInText}>{t.createAccount}</Text>
          )}
        </TouchableOpacity>

        {/* Sign In Link */}
        <View style={styles.createAccountRow}>
          <Text style={styles.noAccountText}>{t.alreadyHaveAccount}</Text>
<<<<<<< HEAD
          <TouchableOpacity onPress={() => router.push("/login")}>
=======
          <TouchableOpacity onPress={() => navigation.navigate("/login")}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
            <Text style={styles.createAccountText}>{t.signIn}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: Colors) {
  return StyleSheet.create({
    container:         { flex: 1, backgroundColor: colors.background },
    scrollContent:     { flexGrow: 1, paddingHorizontal: 24, paddingTop: 80, paddingBottom: 30 },
    titleContainer:    { marginBottom: 32 },
    welcomeText:       { fontSize: 18, color: colors.textSecondary, fontWeight: "400" },
    appName:           { fontSize: 26, color: colors.text, fontWeight: "700", marginTop: 2 },
    signInLabel:       { fontSize: 18, color: colors.textSecondary, fontWeight: "400", marginTop: 6 },
    inputContainer:    { marginBottom: 16, position: "relative" },
    input: {
      backgroundColor: colors.inputBg,
      borderRadius: 10,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 15,
      color: colors.inputText,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: 2,
    },
    passwordInput:     { paddingRight: 50 },
    eyeIcon:           { position: "absolute", right: 14, top: "50%", transform: [{ translateY: -11 }] },
    signInBtn: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
      marginBottom: 24,
    },
    signInText:        { color: "#fff", fontWeight: "700", fontSize: 15 },
    createAccountRow:  { flexDirection: "row", justifyContent: "center" },
    noAccountText:     { color: colors.textSecondary, fontSize: 14 },
    createAccountText: { color: colors.primary, fontWeight: "700", fontSize: 14 },
  });
}