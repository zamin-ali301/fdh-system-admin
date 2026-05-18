// app/_layout.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeLanguageProvider } from "../context/LangContext";
import { auth } from "../services/firebase";
import { login, saveToken } from "../services/insuranceApi";

const FDH_USERNAME = "RetroSA12";
const FDH_PASSWORD = process.env.EXPO_PUBLIC_FDH_PASSWORD ?? "Test1234@";
const FDH_ROLE     = "System Admin";

async function ensureFdhToken() {
  try {
    const existing = await AsyncStorage.getItem("fdh_access_token");
    if (existing) {
      console.log("✅ FDH token already in storage");
      return;
    }
    console.log("🔐 No FDH token found — fetching now...");
    const res = await login(FDH_USERNAME, FDH_PASSWORD, FDH_ROLE);
    console.log("🔍 FDH login response:", JSON.stringify(res));
    await saveToken(res);
    console.log("✅ FDH token saved");
  } catch (err: any) {
    console.warn("⚠️ FDH token fetch failed:", err?.message ?? err);
  }
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        await ensureFdhToken();
      }
      setReady(true);
    });
    return unsub;
  }, []);

  if (!ready) {
    return (
      <SafeAreaProvider>
        <ThemeLanguageProvider>
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        </ThemeLanguageProvider>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeLanguageProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="signup" />
          <Stack.Screen name="forgot-password" />
          <Stack.Screen name="home" />
          <Stack.Screen name="panel" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="corporate-profile" />
          <Stack.Screen name="insurance" />
          <Stack.Screen name="reports" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="SplashVideo" />
          <Stack.Screen name="system-admin/home" />
          <Stack.Screen name="system-admin/organizations" />
          <Stack.Screen name="system-admin/activity-log" />
        </Stack>
      </ThemeLanguageProvider>
    </SafeAreaProvider>
  );
}