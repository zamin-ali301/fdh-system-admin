// controllers/authController.ts
<<<<<<< HEAD
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "../services/firebase";
import { clearTokens, login, saveToken } from "../services/insuranceApi";

export const loginUser = async (
  email: string,
  password: string,
  accountType: "corporate" | "system" = "corporate"
) => {
  // Step 1: Firebase auth
  const userCredential = await signInWithEmailAndPassword(auth, email, password);

  // Step 2: FDH JWT
  try {
    const fdhUsername = accountType === "system" ? "RetroSA12"      : "6110147305599";
    const fdhPassword = "Test1234@";
    const fdhRole     = accountType === "system" ? "System Admin"   : "Corporate Admin";

    console.log("🔐 FDH login:", fdhUsername, "| role:", fdhRole);

    const fdhRes = await login(fdhUsername, fdhPassword, fdhRole);
    console.log("🔍 FDH response:", JSON.stringify(fdhRes).slice(0, 200));
    await saveToken(fdhRes);
    console.log("✅ FDH token saved");
  } catch (fdhErr: any) {
    console.warn("⚠️ FDH token fetch failed:", fdhErr?.message ?? fdhErr);
  }

  return userCredential;
};

export const logoutUser = async () => {
  await signOut(auth);
  await clearTokens();
};

export const registerUser = async (
  email: string,
  password: string,
  extraData?: { fullName?: string; phone?: string; role?: string }
) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  await setDoc(doc(db, "users", user.uid), {
    uid:       user.uid,
    email:     user.email,
    fullName:  extraData?.fullName  ?? "",
    phone:     extraData?.phone     ?? "",
    role:      extraData?.role      ?? "corporate_admin",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return userCredential;
};

export const forgotPassword = async (email: string) => {
  await sendPasswordResetEmail(auth, email);
};

export const getUserProfile = async (uid: string) => {
  const docSnap = await getDoc(doc(db, "users", uid));
  return docSnap.exists() ? docSnap.data() : null;
};
=======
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

export async function logoutUser(): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem("fdh_access_token"),
    AsyncStorage.removeItem("fdh_refresh_token"),
    AsyncStorage.removeItem("fdh_role"),
    AsyncStorage.removeItem("fdh_user"),
  ]);
}
>>>>>>> 5399326 (add new fdh admin account creation screen)
