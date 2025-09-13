// src/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";

// Ganti konfigurasi ini dengan konfigurasi Firebase milikmu
const firebaseConfig = {
  apiKey: "AIzaSyASILLLENpOjcjJ0xY18HPCyqkXNQuYFq0",
  authDomain: "tagihan-siswa.firebaseapp.com",
  projectId: "tagihan-siswa",
  storageBucket: "tagihan-siswa.firebasestorage.app",
  messagingSenderId: "186802027060",
  appId: "1:186802027060:web:b7f50ba4b0e27a9f0ae861",
  measurementId: "G-K672B36N56",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
