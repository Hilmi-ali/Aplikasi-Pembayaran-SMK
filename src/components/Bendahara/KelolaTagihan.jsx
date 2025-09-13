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
  getDoc,
  deleteDoc,
} from "firebase/firestore";
import { toast } from "react-toastify";

// Helper functions
const formatTanggal = (tanggal) => {
  if (!tanggal) return "-";
  if (typeof tanggal === "string") return tanggal;
  if (tanggal.seconds)
    return new Date(tanggal.seconds * 1000).toLocaleDateString("id-ID", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  return "-";
};

const formatRupiah = (num) => `Rp ${num?.toLocaleString() || 0}`;

export default function KelolaTagihan() {
  const { uid } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const returnMenu = location.state?.returnMenu || "dashboard";

  const [siswa, setSiswa] = useState(null);
  const [tagihanList, setTagihanList] = useState([]);
  const [form, setForm] = useState({ jenis: "", nominal: "" });
  const [modalTagihan, setModalTagihan] = useState(null);
  const [pendingPembayaran, setPendingPembayaran] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch siswa
        const siswaSnap = await getDocs(
          query(collection(db, "students"), where("__name__", "==", uid))
        );
        if (!siswaSnap.empty) setSiswa(siswaSnap.docs[0].data());

        // Fetch tagihan
        const tagihanSnap = await getDocs(
          query(collection(db, "tagihan"), where("studentUID", "==", uid))
        );

        const list = tagihanSnap.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            nominal: data.nominal ?? data.jumlah ?? 0, // pastikan pakai nominal
            sudahBayar: data.sudahBayar ?? 0,
            sisaTagihan:
              (data.nominal ?? data.jumlah ?? 0) - (data.sudahBayar ?? 0),
            tanggal: formatTanggal(data.tanggal),
            pembayaranPending: [],
          };
        });

        // Fetch pending pembayaran
        const listWithPending = await Promise.all(
          list.map(async (item) => {
            const bayarSnap = await getDocs(
              collection(db, "tagihan", item.id, "pendingPembayaran")
            );
            item.pembayaranPending = bayarSnap.docs
              .filter((d) => d.data().status === "menunggu")
              .map((d) => ({ id: d.id, ...d.data() }));
            return item;
          })
        );

        setTagihanList(listWithPending);
      } catch (err) {
        console.error(err);
        toast.error("Gagal memuat data siswa/tagihan");
      }
    };

    fetchData();
  }, [uid]);

  // Tambah tagihan baru
  const handleTambah = async (e) => {
    e.preventDefault();
    if (!form.jenis || !form.nominal) return;

    try {
      const docRef = await addDoc(collection(db, "tagihan"), {
        studentUID: uid,
        jenisTagihan: form.jenis,
        nominal: parseInt(form.nominal, 10),
        status: "belum",
        konfirmasi: false,
        sudahBayar: 0,
        tanggal: new Date().toISOString().split("T")[0],
      });

      const newTagihan = {
        id: docRef.id,
        jenisTagihan: form.jenis,
        nominal: parseInt(form.nominal, 10),
        sudahBayar: 0,
        sisaTagihan: parseInt(form.nominal, 10),
        status: "belum",
        tanggal: new Date().toISOString().split("T")[0],
        pembayaranPending: [],
      };

      setTagihanList((prev) => [...prev, newTagihan]);
      setForm({ jenis: "", nominal: "" });
      toast.success("Tagihan berhasil ditambahkan!");
    } catch (err) {
      console.error(err);
      toast.error("Gagal menambahkan tagihan");
    }
  };

  // Buka modal pembayaran
  const handleBukaModal = async (tagihan) => {
    setModalTagihan(tagihan);
    try {
      const pembayaranSnap = await getDocs(
        collection(db, `tagihan/${tagihan.id}/pendingPembayaran`)
      );
      const pending = pembayaranSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setPendingPembayaran(pending);
    } catch (err) {
      console.error(err);
      toast.error("Gagal memuat pembayaran pending");
    }
  };

  // Konfirmasi cicilan
  const handleKonfirmasiCicilan = async (tagihanId, pembayaranId, nominal) => {
    try {
      const tagihanRef = doc(db, "tagihan", tagihanId);
      const pembayaranRef = doc(
        db,
        `tagihan/${tagihanId}/pendingPembayaran`,
        pembayaranId
      );

      const tagihanSnap = await getDoc(tagihanRef);
      const tagihanData = tagihanSnap.data();

      const sudahBayarBaru = (tagihanData.sudahBayar || 0) + nominal;
      const sisaTagihanBaru = (tagihanData.nominal || 0) - sudahBayarBaru;
      const statusBaru = sisaTagihanBaru <= 0 ? "lunas" : "belum";

      // Update total bayar tagihan
      await updateDoc(tagihanRef, {
        sudahBayar: sudahBayarBaru,
        sisaTagihan: sisaTagihanBaru,
        status: statusBaru,
      });

      // Simpan ke riwayatPembayaran
      const pembayaranSnap = await getDoc(pembayaranRef);
      const pembayaranData = pembayaranSnap.data();
      await addDoc(collection(db, `tagihan/${tagihanId}/riwayatPembayaran`), {
        ...pembayaranData,
        status: "diterima",
        dikonfirmasiPada: new Date(),
      });

      // Hapus dari pendingPembayaran
      await deleteDoc(pembayaranRef);

      // Update state lokal
      setTagihanList((prev) =>
        prev.map((t) =>
          t.id === tagihanId
            ? {
                ...t,
                sudahBayar: sudahBayarBaru,
                sisaTagihan: sisaTagihanBaru,
                status: statusBaru,
                pembayaranPending: t.pembayaranPending.filter(
                  (p) => p.id !== pembayaranId
                ),
              }
            : t
        )
      );

      setModalTagihan(
        (prev) =>
          prev && {
            ...prev,
            sudahBayar: sudahBayarBaru,
            sisaTagihan: sisaTagihanBaru,
            status: statusBaru,
            pembayaranPending: prev.pembayaranPending.filter(
              (p) => p.id !== pembayaranId
            ),
          }
      );

      setPendingPembayaran((prev) => prev.filter((p) => p.id !== pembayaranId));

      toast.success(`Cicilan ${formatRupiah(nominal)} berhasil dikonfirmasi!`);
    } catch (err) {
      console.error(err);
      toast.error("Gagal mengonfirmasi cicilan");
    }
  };

  const handleCloseKelola = () => {
    navigate("/dashboard-bendahara", { state: { activeMenu: returnMenu } });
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
            <button style={styles.backBtn} onClick={handleCloseKelola}>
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
            placeholder="Nominal (contoh: 350000)"
            value={form.nominal}
            onChange={(e) => setForm({ ...form, nominal: e.target.value })}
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
                <li
                  key={item.id}
                  style={styles.listItem}
                  onClick={() => handleBukaModal(item)}
                >
                  <div>
                    <strong>{item.jenisTagihan}</strong> -{" "}
                    {formatRupiah(item.nominal)}
                    <br />
                    <small>
                      Total: {formatRupiah(item.nominal)} | Sudah Bayar:{" "}
                      {formatRupiah(item.sudahBayar)} | Sisa:{" "}
                      {formatRupiah(item.sisaTagihan)}
                    </small>
                    <br />
                    <span
                      style={
                        item.status === "lunas" ? styles.lunas : styles.belum
                      }
                    >
                      {item.status.toUpperCase()}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Modal pembayaran */}
      {modalTagihan && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.7)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 9999,
          }}
          onClick={() => setModalTagihan(null)}
        >
          <div
            style={{
              background: "#1b1b1b",
              padding: 24,
              borderRadius: 12,
              minWidth: 350,
              color: "#eee",
              maxHeight: "80vh",
              overflowY: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Konfirmasi Pembayaran: {modalTagihan.jenisTagihan}</h3>
            <p>
              Total Tagihan: {formatRupiah(modalTagihan.nominal)} <br />
              Sudah Bayar: {formatRupiah(modalTagihan.sudahBayar)} <br />
              Sisa Tagihan: {formatRupiah(modalTagihan.sisaTagihan)}
            </p>

            <h4 style={{ marginTop: 20 }}>Pembayaran Pending:</h4>
            <ul style={{ listStyle: "none", paddingLeft: 0 }}>
              {pendingPembayaran.length > 0 ? (
                pendingPembayaran.map((p) => (
                  <li
                    key={p.id}
                    style={{
                      backgroundColor: "#2c2c2e",
                      padding: "10px 15px",
                      borderRadius: 6,
                      marginBottom: 10,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      {formatRupiah(p.nominal)} - {p.metode} <br />
                      <small>
                        {formatTanggal(p.tanggal)} | Status: {p.status}
                      </small>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        style={{
                          padding: "6px 10px",
                          borderRadius: 5,
                          border: "none",
                          backgroundColor: "#0af",
                          color: "#121212",
                          cursor: "pointer",
                        }}
                        onClick={() =>
                          handleKonfirmasiCicilan(
                            modalTagihan.id,
                            p.id,
                            p.nominal
                          )
                        }
                      >
                        Konfirmasi
                      </button>
                    </div>
                  </li>
                ))
              ) : (
                <li style={{ color: "#aaa", fontStyle: "italic" }}>
                  Tidak ada pembayaran pending
                </li>
              )}
            </ul>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: 10,
              }}
            >
              <button
                style={{
                  padding: "8px 14px",
                  borderRadius: 6,
                  border: "none",
                  background: "#555",
                  color: "#eee",
                }}
                onClick={() => setModalTagihan(null)}
              >
                Kembali
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Styles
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
  form: { display: "flex", flexDirection: "column", marginBottom: "30px" },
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
  listBox: { marginTop: "20px" },
  subheading: { fontSize: "20px", marginBottom: "10px" },
  emptyText: { color: "#aaa", fontStyle: "italic" },
  list: { listStyle: "none", paddingLeft: 0 },
  listItem: {
    backgroundColor: "#3a3a3c",
    padding: "15px 20px",
    borderRadius: "6px",
    marginBottom: "10px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    cursor: "pointer",
  },
  lunas: { color: "#32d74b", fontWeight: "bold" },
  belum: { color: "#ff453a", fontWeight: "bold" },
};
