// src/components/Allert/AddSiswaModal.jsx
import React, { useState } from "react";
import { addDoc, collection } from "firebase/firestore";
import { db } from "../../firebase";

export default function AddSiswaModal({ open, onClose, onSuccess }) {
  const [formNIS, setFormNIS] = useState("");
  const [formNama, setFormNama] = useState("");
  const [formJurusan, setFormJurusan] = useState("");
  const [formTelp, setFormTelp] = useState("");
  const [loading, setLoading] = useState(false);
  const [formKelas, setFormKelas] = useState("");

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      !formNIS.trim() ||
      !formNama.trim() ||
      !formKelas.trim() ||
      !formJurusan.trim() ||
      !formTelp.trim()
    ) {
      alert("Semua field harus diisi!");
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, "students"), {
        nis: formNIS.trim(),
        nama: formNama.trim(),
        kelas: formKelas.trim(),
        jurusan: formJurusan.trim(),
        telp: formTelp.trim(),
        role: "siswa",
      });
      alert("Siswa berhasil ditambahkan!");
      onSuccess();
      onClose();
    } catch (error) {
      alert("Gagal menambahkan siswa: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginBottom: 20 }}>Tambah Siswa Manual</h3>
        <form onSubmit={handleSubmit}>
          <label style={styles.label}>
            NIS
            <input
              type="text"
              value={formNIS}
              onChange={(e) => setFormNIS(e.target.value)}
              style={styles.input}
              disabled={loading}
              autoFocus
            />
          </label>
          <label style={styles.label}>
            Nama
            <input
              type="text"
              value={formNama}
              onChange={(e) => setFormNama(e.target.value)}
              style={styles.input}
              disabled={loading}
            />
          </label>
          <label style={styles.label}>Kelas</label>
          <input
            type="text"
            placeholder="Masukkan kelas (misal: 10, 11, 12)"
            value={formKelas}
            onChange={(e) => setFormKelas(e.target.value)}
            style={styles.input}
          />
          <label style={styles.label}>
            Jurusan
            <input
              type="text"
              value={formJurusan}
              onChange={(e) => setFormJurusan(e.target.value)}
              style={styles.input}
              disabled={loading}
            />
          </label>
          <label style={styles.label}>
            No. Telepon
            <input
              type="text"
              value={formTelp}
              onChange={(e) => setFormTelp(e.target.value)}
              style={styles.input}
              disabled={loading}
            />
          </label>

          <div
            style={{
              marginTop: 20,
              display: "flex",
              justifyContent: "flex-end",
              gap: 10,
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                ...styles.button,
                backgroundColor: "#555",
                cursor: loading ? "not-allowed" : "pointer",
              }}
              disabled={loading}
            >
              Batal
            </button>
            <button type="submit" style={styles.button} disabled={loading}>
              {loading ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const styles = {
  modalOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    width: "100vw",
    height: "100vh",
    backgroundColor: "rgba(0,0,0,0.6)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },
  modalContent: {
    backgroundColor: "#222",
    padding: 30,
    borderRadius: 10,
    width: "350px",
    boxShadow: "0 0 15px rgba(10, 132, 255, 0.8)",
    color: "#eee",
  },
  label: {
    display: "block",
    marginBottom: 10,
    fontSize: 14,
    color: "#ccc",
  },
  input: {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 5,
    border: "1px solid #555",
    backgroundColor: "#333",
    color: "#eee",
    fontSize: 14,
    marginTop: 4,
    marginBottom: 15,
  },
  button: {
    padding: "8px 14px",
    backgroundColor: "#0a84ff",
    border: "none",
    borderRadius: "5px",
    color: "#fff",
    cursor: "pointer",
  },
};
