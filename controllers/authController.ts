// controllers/authController.ts
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE = "http://68.178.167.169/fdh";

export async function loginUser(email: string, password: string): Promise<void> {
  // Try System Admin
  const saRes  = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      userName: email, password,
      role: "System Admin", deviceType: "Android",
      fcmToken: "placeholder", imei: "", buildVersion: "",
    }),
  });
  const saJson = await saRes.json();
  const saToken = saJson?.data?.tokens?.accessToken ?? saJson?.data?.accessToken ?? saJson?.token ?? null;

  if (saRes.ok && saToken) {
    await AsyncStorage.setItem("fdh_access_token", saToken);
    await AsyncStorage.setItem("fdh_role", "System Admin");
    await AsyncStorage.setItem("fdh_user", JSON.stringify(saJson.data?.user ?? {}));
    return;
  }

  // Try Corporate Admin
  const caRes  = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      userName: email, password,
      role: "Corporate Admin", deviceType: "Android",
      fcmToken: "placeholder", imei: "", buildVersion: "1.0.0",
    }),
  });
  const caJson = await caRes.json();
  const caToken = caJson?.data?.tokens?.accessToken ?? caJson?.data?.accessToken ?? caJson?.token ?? null;

  if (caRes.ok && caToken) {
    await AsyncStorage.setItem("fdh_access_token", caToken);
    await AsyncStorage.setItem("fdh_role", "Corporate Admin");
    await AsyncStorage.setItem("fdh_user", JSON.stringify(caJson.data?.user ?? {}));
    return;
  }

  // Both failed — throw so LoginScreen catch block handles it
  const msg = saJson?.message ?? caJson?.message ?? "Invalid credentials.";
  throw new Error(msg);
}

export async function forgotPassword(email: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/Auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.message ?? "Failed to send reset email.");
  }
}

export async function logoutUser(): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem("fdh_access_token"),
    AsyncStorage.removeItem("fdh_refresh_token"),
    AsyncStorage.removeItem("fdh_role"),
    AsyncStorage.removeItem("fdh_user"),
  ]);
}