
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAZt3x7gYEdLjO78N6lOBrTYdjCPBGIQxc",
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

export { signInAnonymously };
