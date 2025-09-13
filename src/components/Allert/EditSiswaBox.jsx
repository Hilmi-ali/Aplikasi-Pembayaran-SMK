import React, { useState } from "react";
import { toast } from "react-toastify";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../../firebase";

export default function EditSiswaBox({ onClose }) {
  const [nis, setNis] = useState("");
  const [dataSiswa, setDataSiswa] = useState(null);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  const handleCari = async () => {
    if (!nis.trim()) return;
    setLoading(true);
    try {
      const q = query(
        collection(db, "students"),
        where("nis", "==", nis.trim())
      );
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        const docRef = snapshot.docs[0];
        setDataSiswa({
          id: docRef.id,
          nama: docRef.data().nama,
          kelas: docRef.data().kelas || "",
          jurusan: docRef.data().jurusan || "",
          telp: docRef.data().telp || "",
        });
        toast.success(" Data ditemukan!");
      } else {
        setDataSiswa(null);
        toast.warn("⚠️ Data tidak ditemukan");
      }
    } catch (err) {
      toast.error("❌ Gagal mencari siswa: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!dataSiswa) return;
    setUpdating(true);
    try {
      const ref = doc(db, "students", dataSiswa.id);
      await updateDoc(ref, {
        nama: dataSiswa.nama,
        kelas: dataSiswa.kelas,
        jurusan: dataSiswa.jurusan,
        telp: dataSiswa.telp,
      });
      toast.success(" Data siswa berhasil diperbarui!");
      onClose(); // Tutup modal
    } catch (err) {
      toast.error("❌ Gagal update: " + err.message);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginBottom: 20 }}>Edit Data Siswa</h3>

        <label style={styles.label}>
          Cari berdasarkan NIS
          <input
            type="text"
            value={nis}
            onChange={(e) => setNis(e.target.value)}
            style={styles.input}
            placeholder="Masukkan NIS"
          />
        </label>
        <button
          style={{ ...styles.button, marginBottom: 20 }}
          onClick={handleCari}
          disabled={loading}
        >
          {loading ? "Mencari..." : "Cari"}
        </button>

        {dataSiswa && (
          <>
            <label style={styles.label}>
              Nama
              <input
                type="text"
                value={dataSiswa.nama}
                onChange={(e) =>
                  setDataSiswa({ ...dataSiswa, nama: e.target.value })
                }
                style={styles.input}
              />
            </label>
            <label style={styles.label}>
              Kelas
              <input
                type="text"
                value={dataSiswa.kelas}
                onChange={(e) =>
                  setDataSiswa({ ...dataSiswa, kelas: e.target.value })
                }
                style={styles.input}
              />
            </label>

            <label style={styles.label}>
              Jurusan
              <input
                type="text"
                value={dataSiswa.jurusan}
                onChange={(e) =>
                  setDataSiswa({ ...dataSiswa, jurusan: e.target.value })
                }
                style={styles.input}
              />
            </label>
            <label style={styles.label}>
              Telepon
              <input
                type="text"
                value={dataSiswa.telp}
                onChange={(e) =>
                  setDataSiswa({ ...dataSiswa, telp: e.target.value })
                }
                style={styles.input}
              />
            </label>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 20,
              }}
            >
              <button
                style={{ ...styles.button, backgroundColor: "#555" }}
                onClick={onClose}
              >
                Batal
              </button>
              <button
                style={styles.button}
                onClick={handleUpdate}
                disabled={updating}
              >
                {updating ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </>
        )}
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
    marginBottom: 10,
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
