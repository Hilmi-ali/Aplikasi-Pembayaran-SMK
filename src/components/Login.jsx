// Login.jsx
import React, { useState } from "react";
import { db } from "../firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { color } from "framer-motion";

export default function Login() {
  const [nis, setNis] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      // 🔹 Role bendahara pakai kode khusus
      if (nis === "RIZKI00") {
        navigate("/dashboard-bendahara");
        return;
      }

      // 🔹 Query siswa di Firestore
      const q = query(collection(db, "students"), where("nis", "==", nis));
      const snap = await getDocs(q);

      if (snap.empty) {
        setError("NIS tidak ditemukan");
        return;
      }

      const userDoc = snap.docs[0];
      const userData = { ...userDoc.data(), id: userDoc.id };

      // 🔹 Simpan session di sessionStorage
      sessionStorage.setItem("studentSession", JSON.stringify(userData));

      // Navigasi ke dashboard siswa
      navigate("/dashboard-siswa");
    } catch (err) {
      console.error(err);
      setError("Terjadi kesalahan saat login.");
    }
  };

  return (
    <div style={styles.pageContainer}>
      <form onSubmit={handleLogin} style={styles.formContainer}>
        <h2 style={styles.title}>Login</h2>
        <input
          type="text"
          placeholder="Masukkan NIS"
          value={nis}
          onChange={(e) => setNis(e.target.value)}
          required
          style={styles.input}
        />
        <button type="submit" style={styles.button}>
          Masuk
        </button>
        {error && <p style={styles.message}>{error}</p>}
      </form>
    </div>
  );
}

// Styles sama seperti sebelumnya
const styles = {
  pageContainer: {
    height: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1d1d1dff",
    padding: "20px",
  },
  formContainer: {
    backgroundColor: "#151515ff",
    padding: "30px 40px",
    borderRadius: "8px",
    boxShadow: "0 4px 12px rgba(50, 50, 50, 0.1)",
    width: "320px",
    boxSizing: "border-box",
    border: "1px solid rgba(63, 63, 63, 0.6)",
  },
  title: { marginBottom: "24px", textAlign: "center", color: "#fff" },
  input: {
    width: "100%",
    padding: "12px 15px",
    marginBottom: "15px",
    borderRadius: "6px",
    backgroundColor: "#1d1d1dff",
    color: "#fff",
    border: "1px solid #ccc",
    fontSize: "16px",
    boxSizing: "border-box",
    outline: "none",
  },
  button: {
    width: "100%",
    padding: "12px",
    backgroundColor: "#CEFE06",
    border: "none",
    borderRadius: "6px",
    color: "#000",
    fontSize: "16px",
    cursor: "pointer",
    fontWeight: "bold",
  },
  message: {
    marginTop: "15px",
    textAlign: "center",
    color: "#e74c3c",
  },
};
