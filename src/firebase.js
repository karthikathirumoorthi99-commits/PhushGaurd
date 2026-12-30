
import { initializeApp } from "firebase/app";

import {
  getFirestore,
  collection,
  getDocs,
  query,
  where,
  addDoc,
  serverTimestamp
} from "firebase/firestore";

import {
  getAuth,
  signInAnonymously
} from "firebase/auth";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "YOUR_EXISTING_API_KEY",
  authDomain: "phishgaurd-c1db1.firebaseapp.com",
  projectId: "phishgaurd-c1db1",
  storageBucket: "phishgaurd-c1db1.firebasestorage.app",
  messagingSenderId: "802913323303",
  appId: "1:802913323303:web:ebd6dd1d4c71751d6fc102",
  measurementId: "G-8KQVFHF1YS"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

// Save QR Report
export async function saveQRReport(qrText) {
  try {
    if (!auth.currentUser) {
      await signInAnonymously(auth);
    }

    await addDoc(collection(db, "qrReports"), {
      qrText: qrText,
      createdAt: serverTimestamp()
    });

    return true;

  } catch (error) {
    console.error("Firebase save error:", error);
    return false;
  }
}

// Check Duplicate QR
export async function checkDuplicateQR(qrText) {
  try {
    const q = query(
      collection(db, "qrReports"),
      where("qrText", "==", qrText)
    );

    const snapshot = await getDocs(q);

    return !snapshot.empty;

  } catch (error) {
    console.error("Duplicate check error:", error);
    return false;
  }
}
