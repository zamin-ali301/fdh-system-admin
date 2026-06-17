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
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { forgotPassword } from "../controllers/authController";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

export default function ForgotPasswordScreen() {
  const [email, setEmail]   = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent]     = useState(false);
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)

  const handleReset = async () => {
    if (!email.trim()) {
      Alert.alert("Error", "Please enter your email address.");
      return;
    }

    try {
      setLoading(true);
      await forgotPassword(email.trim());
      setSent(true);
    } catch (error: any) {
      let message = "Failed to send reset email. Please try again.";
      if (error.code === "auth/user-not-found")  message = "No account found with this email.";
      if (error.code === "auth/invalid-email")   message = "Please enter a valid email address.";
      Alert.alert("Error", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Back Button */}
<<<<<<< HEAD
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
=======
      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
        <Ionicons name="arrow-back" size={24} color="#1A56A4" />
      </TouchableOpacity>

      <View style={styles.content}>
        {/* Icon */}
        <View style={styles.iconCircle}>
          <Ionicons name="lock-closed-outline" size={40} color="#1A56A4" />
        </View>

        <Text style={styles.title}>Forgot Password?</Text>
        <Text style={styles.subtitle}>
          Enter the email linked to your account and we'll send you a password reset link.
        </Text>

        {sent ? (
          // Success state
          <View style={styles.successBox}>
            <Ionicons name="checkmark-circle" size={48} color="#10B981" />
            <Text style={styles.successTitle}>Email Sent!</Text>
            <Text style={styles.successText}>
              Check your inbox at{" "}
              <Text style={{ fontWeight: "700" }}>{email}</Text> for the reset link.
            </Text>
            <TouchableOpacity
              style={styles.backToLoginBtn}
<<<<<<< HEAD
              onPress={() => router.replace("/login")}
=======
              onPress={() => navigation.reset({ index: 0, routes: [{ name: "Login" }] })}
>>>>>>> 5399326 (add new fdh admin account creation screen)
            >
              <Text style={styles.backToLoginText}>Back to Sign In</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Email Input */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Email address"
                placeholderTextColor="#aaa"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoFocus
              />
            </View>

            {/* Send Button */}
            <TouchableOpacity
              style={[styles.sendBtn, loading && { opacity: 0.7 }]}
              onPress={handleReset}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.sendText}>Send Reset Link</Text>
              )}
            </TouchableOpacity>

            {/* Back to login */}
            <TouchableOpacity
              style={styles.loginLink}
<<<<<<< HEAD
              onPress={() => router.push("/login")}
=======
              onPress={() => navigation.navigate("/login")}
>>>>>>> 5399326 (add new fdh admin account creation screen)
            >
              <Text style={styles.loginLinkText}>Back to Sign In</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: "#F0F2F5" },
  backBtn:      { position: "absolute", top: 56, left: 20, zIndex: 10, padding: 8 },
  content: {
    flex: 1,
    paddingHorizontal: 28,
    paddingTop: 130,
    alignItems: "center",
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111",
    marginBottom: 12,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#777",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 32,
    paddingHorizontal: 8,
  },
  inputContainer: { width: "100%", marginBottom: 16 },
  input: {
    backgroundColor: "#fff",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: "#333",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  sendBtn: {
    width: "100%",
    backgroundColor: "#1A56A4",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 16,
  },
  sendText:      { color: "#fff", fontWeight: "700", fontSize: 15 },
  loginLink:     { marginTop: 4 },
  loginLinkText: { color: "#1A56A4", fontWeight: "600", fontSize: 14 },

  // Success state
  successBox: {
    alignItems: "center",
    padding: 24,
    backgroundColor: "#fff",
    borderRadius: 16,
    width: "100%",
    elevation: 2,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111",
    marginTop: 12,
    marginBottom: 8,
  },
  successText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 24,
  },
  backToLoginBtn: {
    backgroundColor: "#1A56A4",
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 32,
    alignItems: "center",
  },
  backToLoginText: { color: "#fff", fontWeight: "700", fontSize: 14 },
});
