import React, { useState } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { useNavigate } from "react-router-dom";

export default function Login() {
  const [nis, setNis] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();

    try {
      // Admin login (kode khusus)
      if (nis === "RIZKI00") {
        navigate("/dashboard-bendahara");
        return;
      }

      // Cari hanya siswa
      const q = query(
        collection(db, "students"),
        where("nis", "==", nis),
        where("role", "==", "siswa")
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        setMessage("NIS tidak ditemukan");
        return;
      }

      const userDoc = snapshot.docs[0];
      const userData = userDoc.data();

      // Simpan ke localStorage
      localStorage.setItem("uid", userDoc.id);
      localStorage.setItem("nama", userData.nama);
      localStorage.setItem("nis", userData.nis);
      navigate("/dashboard");
    } catch (err) {
      console.error(err);
      setMessage("Terjadi kesalahan saat login.");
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

        {message && <p style={styles.message}>{message}</p>}
      </form>
    </div>
  );
}

const styles = {
  pageContainer: {
    height: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f0f2f5",
    padding: "20px",
  },
  formContainer: {
    backgroundColor: "#fff",
    padding: "30px 40px",
    borderRadius: "8px",
    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
    width: "320px",
    boxSizing: "border-box",
  },
  title: {
    marginBottom: "24px",
    textAlign: "center",
    color: "#333",
  },
  input: {
    width: "100%",
    padding: "12px 15px",
    marginBottom: "15px",
    borderRadius: "6px",
    border: "1px solid #ccc",
    fontSize: "16px",
    boxSizing: "border-box",
    outline: "none",
  },
  button: {
    width: "100%",
    padding: "12px",
    backgroundColor: "#4a90e2",
    border: "none",
    borderRadius: "6px",
    color: "white",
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
