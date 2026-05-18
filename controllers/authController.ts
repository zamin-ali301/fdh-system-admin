// controllers/authController.ts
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