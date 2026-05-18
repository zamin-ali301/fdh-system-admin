import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC06EhxGu4aGXVeLS39YRJFWFT5fKF-y3k",
  authDomain: "corporateadmin-731f9.firebaseapp.com",
  projectId: "corporateadmin-731f9",
  storageBucket: "corporateadmin-731f9.firebasestorage.app",
  messagingSenderId: "59495884314",
  appId: "1:59495884314:web:5100fce81e79a4641353a3",
  measurementId: "G-X5R62BHM7L",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);