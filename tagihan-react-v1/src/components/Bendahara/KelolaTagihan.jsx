import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { db } from "../../firebase";
import {
  collection,
  addDoc,
  query,
  where,
  getDocs,
  updateDoc,
  doc,
} from "firebase/firestore";

export default function KelolaTagihan() {
  const { uid } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [siswa, setSiswa] = useState(null);
  const [tagihanList, setTagihanList] = useState([]);
  const [form, setForm] = useState({ jenis: "", jumlah: "" });

  useEffect(() => {
    const fetchSiswa = async () => {
      const q = query(collection(db, "students"), where("__name__", "==", uid));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        setSiswa(snapshot.docs[0].data());
      }
    };

    const fetchTagihan = async () => {
      const q = query(
        collection(db, "tagihan"),
        where("studentUID", "==", uid)
      );
      const snapshot = await getDocs(q);
      const list = snapshot.docs.map((doc) => {
        const data = doc.data();

        let tanggalStr = "-";
        if (data.tanggal) {
          if (typeof data.tanggal === "string") {
            tanggalStr = data.tanggal;
          } else if (data.tanggal.seconds) {
            tanggalStr = new Date(
              data.tanggal.seconds * 1000
            ).toLocaleDateString("id-ID", {
              year: "numeric",
              month: "long",
              day: "numeric",
            });
          }
        }

        return {
          id: doc.id,
          ...data,
          tanggal: tanggalStr,
        };
      });
      setTagihanList(list);
    };

    fetchSiswa();
    fetchTagihan();
  }, [uid]);

  const handleTambah = async (e) => {
    e.preventDefault();
    if (!form.jenis || !form.jumlah) return;

    await addDoc(collection(db, "tagihan"), {
      studentUID: uid,
      jenisTagihan: form.jenis,
      jumlah: parseInt(form.jumlah),
      status: "belum",
      konfirmasi: false,
      tanggal: new Date().toISOString().split("T")[0],
    });

    setForm({ jenis: "", jumlah: "" });
    window.location.reload();
  };

  const handleSetLunas = async (tagihanId) => {
    const tagihanRef = doc(db, "tagihan", tagihanId);
    await updateDoc(tagihanRef, { status: "lunas", konfirmasi: false });
    window.location.reload();
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h2 style={styles.heading}>Kelola Tagihan</h2>
        {siswa && (
          <div style={styles.infoBox}>
            <p>
              <strong>Nama:</strong> {siswa.nama}
            </p>
            <p>
              <strong>NIS:</strong> {siswa.nis}
            </p>
            <button
              style={styles.backBtn}
              onClick={() =>
                navigate("/dashboard-bendahara", {
                  state: {
                    activeCase: location.state?.activeCase || "default",
                  },
                })
              }
            >
              ← Kembali
            </button>
          </div>
        )}

        <form onSubmit={handleTambah} style={styles.form}>
          <input
            type="text"
            placeholder="Jenis Tagihan (misal: SPP)"
            value={form.jenis}
            onChange={(e) => setForm({ ...form, jenis: e.target.value })}
            required
            style={styles.input}
          />
          <input
            type="number"
            placeholder="Jumlah (contoh: 250000)"
            value={form.jumlah}
            onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
            required
            style={styles.input}
          />
          <button type="submit" style={styles.addBtn}>
            + Tambah Tagihan
          </button>
        </form>

        <div style={styles.listBox}>
          <h3 style={styles.subheading}>Daftar Tagihan</h3>
          {tagihanList.length === 0 ? (
            <p style={styles.emptyText}>Belum ada tagihan.</p>
          ) : (
            <ul style={styles.list}>
              {tagihanList.map((item) => (
                <li key={item.id} style={styles.listItem}>
                  <div>
                    <strong>{item.jenisTagihan}</strong> - Rp
                    {item.jumlah.toLocaleString()} <br />
                    <span
                      style={
                        item.status === "lunas" ? styles.lunas : styles.belum
                      }
                    >
                      {item.status.toUpperCase()}
                    </span>
                    {item.konfirmasi && item.status !== "lunas" && (
                      <p style={{ color: "#ffa500", marginTop: 6 }}>
                        Siswa telah memilih pembayaran cash
                      </p>
                    )}
                  </div>
                  <div>
                    <div style={styles.date}>{item.tanggal}</div>
                    {item.status !== "lunas" && (
                      <button
                        style={styles.confirmBtn}
                        onClick={() => handleSetLunas(item.id)}
                      >
                        Tandai Lunas
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: {
    backgroundColor: "#1c1c1e",
    minHeight: "100vh",
    padding: "30px 20px",
    color: "#f1f1f1",
    fontFamily: "Segoe UI, sans-serif",
  },
  container: {
    maxWidth: "700px",
    margin: "auto",
    backgroundColor: "#2c2c2e",
    padding: "30px",
    borderRadius: "10px",
    boxShadow: "0 0 10px rgba(255,255,255,0.1)",
  },
  heading: {
    marginBottom: "20px",
    fontSize: "24px",
    borderBottom: "1px solid #444",
    paddingBottom: "10px",
  },
  infoBox: {
    marginBottom: "30px",
    backgroundColor: "#3a3a3c",
    padding: "15px 20px",
    borderRadius: "6px",
    fontSize: "16px",
  },
  backBtn: {
    marginTop: "15px",
    padding: "8px 12px",
    backgroundColor: "#444",
    color: "#fff",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    marginBottom: "30px",
  },
  input: {
    marginBottom: "10px",
    padding: "10px",
    borderRadius: "6px",
    border: "1px solid #555",
    backgroundColor: "#1c1c1e",
    color: "#fff",
    fontSize: "16px",
  },
  addBtn: {
    padding: "10px",
    backgroundColor: "#0a84ff",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  listBox: {
    marginTop: "20px",
  },
  subheading: {
    fontSize: "20px",
    marginBottom: "10px",
  },
  emptyText: {
    color: "#aaa",
    fontStyle: "italic",
  },
  list: {
    listStyle: "none",
    paddingLeft: 0,
  },
  listItem: {
    backgroundColor: "#3a3a3c",
    padding: "15px 20px",
    borderRadius: "6px",
    marginBottom: "10px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  lunas: {
    color: "#32d74b",
    fontWeight: "bold",
  },
  belum: {
    color: "#ff453a",
    fontWeight: "bold",
  },
  date: {
    fontSize: "14px",
    color: "#ccc",
    marginBottom: "8px",
  },
  confirmBtn: {
    padding: "8px 10px",
    backgroundColor: "#4caf50",
    color: "#fff",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
  },
};
