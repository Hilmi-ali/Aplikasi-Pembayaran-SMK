import React, { useState, useEffect } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import { toast } from "react-toastify";

export default function BuatTagihan({ onClose }) {
  const [kelas, setKelas] = useState("");
  const [jurusan, setJurusan] = useState("");
  const [jenisTagihan, setJenisTagihan] = useState("");
  const [jumlah, setJumlah] = useState("");
  const [loading, setLoading] = useState(false);

  // Optional: Ambil daftar kelas dan jurusan unik dari students untuk dropdown
  const [kelasList, setKelasList] = useState([]);
  const [jurusanList, setJurusanList] = useState([]);

  useEffect(() => {
    const fetchUniqueKelasJurusan = async () => {
      const q = query(collection(db, "students"), where("role", "==", "siswa"));
      const snapshot = await getDocs(q);
      const kelasSet = new Set();
      const jurusanSet = new Set();
      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        if (data.kelas) kelasSet.add(data.kelas);
        if (data.jurusan) jurusanSet.add(data.jurusan);
      });
      setKelasList(Array.from(kelasSet).sort());
      setJurusanList(Array.from(jurusanSet).sort());
    };
    fetchUniqueKelasJurusan();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!jenisTagihan.trim() || !jumlah.trim()) {
      toast.warn("Jenis tagihan dan jumlah harus diisi!");
      return;
    }
    setLoading(true);
    try {
      // Query siswa sesuai filter kelas & jurusan jika dipilih
      let conditions = [where("role", "==", "siswa")];
      if (kelas) conditions.push(where("kelas", "==", kelas));
      if (jurusan) conditions.push(where("jurusan", "==", jurusan));
      const q = query(collection(db, "students"), ...conditions);
      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        toast.warn("Tidak ditemukan siswa dengan filter yang dipilih.");
        setLoading(false);
        return;
      }

      // Buat tagihan untuk setiap siswa
      const batchPromises = snapshot.docs.map((doc) => {
        return addDoc(collection(db, "tagihan"), {
          studentUID: doc.id,
          jenisTagihan: jenisTagihan.trim(),
          jumlah: parseInt(jumlah),
          status: "belum",
          tanggal: serverTimestamp(),
        });
      });

      await Promise.all(batchPromises);
      toast.success("Tagihan berhasil dibuat untuk siswa yang dipilih!");
      onClose();
    } catch (error) {
      toast.error("Gagal membuat tagihan: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <h3>Buat Tagihan Massal</h3>
        <form onSubmit={handleSubmit}>
          <label style={styles.label}>
            Pilih Kelas (opsional)
            <select
              value={kelas}
              onChange={(e) => setKelas(e.target.value)}
              style={styles.input}
            >
              <option value="">Semua Kelas</option>
              {kelasList.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>

          <label style={styles.label}>
            Pilih Jurusan (opsional)
            <select
              value={jurusan}
              onChange={(e) => setJurusan(e.target.value)}
              style={styles.input}
            >
              <option value="">Semua Jurusan</option>
              {jurusanList.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </label>

          <label style={styles.label}>
            Jenis Tagihan
            <input
              type="text"
              value={jenisTagihan}
              onChange={(e) => setJenisTagihan(e.target.value)}
              style={styles.input}
              placeholder="Contoh: Uang Gedung"
              required
            />
          </label>

          <label style={styles.label}>
            Jumlah (Rp)
            <input
              type="number"
              value={jumlah}
              onChange={(e) => setJumlah(e.target.value)}
              style={styles.input}
              min="0"
              required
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
              type="button"
              style={{ ...styles.button, backgroundColor: "#555" }}
              onClick={onClose}
              disabled={loading}
            >
              Batal
            </button>
            <button type="submit" style={styles.button} disabled={loading}>
              {loading ? "Membuat..." : "Buat Tagihan"}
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
