import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db } from "../../firebase";
import { MdCheckCircle, MdError } from "react-icons/md";
import Snackbar from "@mui/material/Snackbar";
import MuiAlert from "@mui/material/Alert";

const Alert = React.forwardRef(function Alert(props, ref) {
  return <MuiAlert elevation={6} ref={ref} variant="filled" {...props} />;
});

export default function KelolaBeasiswa() {
  const [siswaList, setSiswaList] = useState([]);
  const [beasiswaList, setBeasiswaList] = useState([]);
  const [loading, setLoading] = useState(false);

  // Filter state
  const [filterKelas, setFilterKelas] = useState("");
  const [filterJurusan, setFilterJurusan] = useState("");
  const [filterJenis, setFilterJenis] = useState("");

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [excelFile, setExcelFile] = useState(null);

  // Search state
  const [search, setSearch] = useState("");

  // 🔔 state alert
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState("success"); // success | error | warning | info
  const [alertMessage, setAlertMessage] = useState("");

  const showAlert = (message, type = "success") => {
    setAlertMessage(message);
    setAlertType(type);
    setAlertOpen(true);
  };

  const handleCloseAlert = (event, reason) => {
    if (reason === "clickaway") return;
    setAlertOpen(false);
  };

  // 🔄 Ambil daftar siswa
  useEffect(() => {
    const fetchSiswa = async () => {
      const q = query(collection(db, "students"), where("role", "==", "siswa"));
      const snap = await getDocs(q);
      const data = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
      setSiswaList(data);
    };
    fetchSiswa();
  }, []);

  // 🔄 Ambil daftar beasiswa
  useEffect(() => {
    const fetchBeasiswa = async () => {
      const q = query(collection(db, "beasiswa"), orderBy("dibuat", "desc"));
      const snap = await getDocs(q);
      setBeasiswaList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    fetchBeasiswa();
  }, []);

  // 📂 Saat memilih file
  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) setExcelFile(file);
  };

  const handleFileUpload = async () => {
    if (!excelFile) {
      showAlert(" Harap pilih file Excel terlebih dahulu.");
      return;
    }

    setLoading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);

        for (const row of data) {
          const nis = row.nis ? String(row.nis).trim() : null;

          const jenisBeasiswa = row.jenisBeasiswa || "BOP";
          const nominal = Number(row.nominal) || 0;

          if (!nis || nominal <= 0) continue;

          // cari siswa di Firestore
          const siswa = siswaList.find((s) => String(s.nis).trim() === nis);
          if (!siswa) {
            console.warn(`⚠️ Siswa dengan NIS ${nis} tidak ditemukan.`);
            continue;
          }

          await addDoc(collection(db, "beasiswa"), {
            studentUID: siswa.uid,
            namaSiswa: siswa.nama,
            nis: siswa.nis,
            kelas: siswa.kelas || "",
            jurusan: siswa.jurusan || "",
            jenisBeasiswa,
            nominal,
            status: "belum_diklaim",
            dibuat: new Date(),
          });
        }

        showAlert("✅ Import selesai!");
        const q = query(collection(db, "beasiswa"), orderBy("dibuat", "desc"));
        const snap = await getDocs(q);
        setBeasiswaList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      };
      reader.readAsBinaryString(excelFile);
    } catch (error) {
      console.error("🔥 Error import:", error);
      showAlert("Gagal import file Excel.");
    } finally {
      setLoading(false);
    }
  };

  // 🔍 Filter daftar beasiswa
  const filteredBeasiswa = beasiswaList.filter((b) => {
    return (
      (filterKelas ? b.kelas === filterKelas : true) &&
      (filterJurusan ? b.jurusan === filterJurusan : true) &&
      (filterJenis ? b.jenisBeasiswa === filterJenis : true)
    );
  });
  // Statistik ringkasan
  const totalBaru = beasiswaList.length;
  const totalPending = beasiswaList.filter(
    (b) => b.status === "belum_diklaim"
  ).length;
  const totalSelesai = beasiswaList.filter(
    (b) => b.status === "sudah_diklaim"
  ).length;

  // Search filter
  const searchFilteredBeasiswa = beasiswaList.filter((b) => {
    const q = search.toLowerCase();
    return (
      b.nis?.toString().includes(q) ||
      b.namaSiswa?.toLowerCase().includes(q) ||
      b.jenisBeasiswa?.toLowerCase().includes(q)
    );
  });

  return (
    <div
      style={{
        padding: "0px 24px",
        background: "#121212",
        minHeight: "100vh",
        color: "#fff",
        borderRadius: 14,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
        }}
      >
        <h2 style={{ marginBottom: 24 }}>📑 Kelola Beasiswa</h2>
        <div style={{ display: "flex", gap: 12 }}>
          <input
            type="text"
            placeholder="Cari NIS / Nama / Jenis"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid #555",
              background: "#1e1e1e",
              color: "#fff",
              minWidth: 250,
            }}
          />
          <button
            onClick={() => setShowModal(true)}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              background: "#0a84ff",
              color: "#fff",
              fontWeight: "bold",
              border: "none",
              cursor: "pointer",
            }}
          >
            + Tambah Beasiswa
          </button>
        </div>
      </div>

      {/* Modal Input Excel */}
      {showModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 999,
          }}
        >
          <div
            style={{
              background: "#1e1e1e",
              padding: 24,
              borderRadius: 12,
              width: "400px",
              textAlign: "center",
            }}
          >
            <h3 style={{ marginBottom: 16 }}>📂 Import Beasiswa Excel</h3>
            <p
              style={{
                fontSize: "0.9rem",
                marginBottom: 12,
                textAlign: "left",
              }}
            >
              <a
                href="/template-beasiswa.xlsx"
                download
                style={{ color: "#0a84ff", textDecoration: "underline" }}
              >
                Download Template
              </a>
            </p>

            <div
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) setExcelFile(file);
              }}
              onDragOver={(e) => e.preventDefault()}
              style={{
                border: "2px dashed #555",
                borderRadius: 12,
                padding: 30,
                marginBottom: 20,
              }}
            >
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                style={{ display: "none" }}
                id="fileInput"
              />
              <label
                htmlFor="fileInput"
                style={{ cursor: "pointer", color: "#CEFE06" }}
              >
                {excelFile
                  ? `📑 ${excelFile.name}`
                  : "Drag & Drop / Pilih File Excel"}
              </label>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <button
                onClick={() => setShowModal(false)}
                style={{
                  flex: 1,
                  padding: "8px",
                  borderRadius: 8,
                  background: "#444",
                  color: "#fff",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Batal
              </button>
              <button
                onClick={handleFileUpload}
                disabled={loading}
                style={{
                  flex: 1,
                  padding: "8px",
                  borderRadius: 8,
                  background: "#0a84ff",
                  color: "#fff",
                  fontWeight: "bold",
                  border: "none",
                  cursor: "pointer",
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Statistik */}
      <div
        style={{
          display: "flex",
          gap: 16,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            flex: 1,
            background: "#1f1f1f",
            padding: 20,
            borderRadius: 12,
          }}
        >
          <h4 style={{ margin: 0 }}>Jumlah Beasiswa</h4>
          <h2 style={{ color: "#4FC3F7" }}>{totalBaru}</h2>
        </div>
        <div
          style={{
            flex: 1,
            background: "#1f1f1f",
            padding: 20,
            borderRadius: 12,
          }}
        >
          <h4 style={{ margin: 0 }}>Belum Diklaim</h4>
          <h2 style={{ color: "#FFB74D" }}>{totalPending}</h2>
        </div>
        <div
          style={{
            flex: 1,
            background: "#1f1f1f",
            padding: 20,
            borderRadius: 12,
          }}
        >
          <h4 style={{ margin: 0 }}>Diklaim</h4>
          <h2 style={{ color: "#81C784" }}>{totalSelesai}</h2>
        </div>
      </div>

      {/* Filter */}
      <div
        style={{
          display: "flex",
          gap: 12,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        <select
          value={filterKelas}
          onChange={(e) => setFilterKelas(e.target.value)}
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#1e1e1e",
            border: "1px solid #555",
            color: "#fff",
          }}
        >
          <option value="">Filter Kelas</option>
          {[...new Set(siswaList.map((s) => s.kelas))].map(
            (kelas) =>
              kelas && (
                <option key={kelas} value={kelas}>
                  {kelas}
                </option>
              )
          )}
        </select>

        <select
          value={filterJurusan}
          onChange={(e) => setFilterJurusan(e.target.value)}
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#1e1e1e",
            border: "1px solid #555",
            color: "#fff",
          }}
        >
          <option value="">Filter Jurusan</option>
          {[...new Set(siswaList.map((s) => s.jurusan))].map(
            (jurusan) =>
              jurusan && (
                <option key={jurusan} value={jurusan}>
                  {jurusan}
                </option>
              )
          )}
        </select>

        <select
          value={filterJenis}
          onChange={(e) => setFilterJenis(e.target.value)}
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#1e1e1e",
            border: "1px solid #555",
            color: "#fff",
          }}
        >
          <option value="">Filter Jenis</option>
          <option value="BOP">BOP</option>
          <option value="Bansos">Bansos</option>
          <option value="Sekolah">Sekolah</option>
        </select>
      </div>

      {/* Tabel */}
      <div
        style={{
          overflowX: "auto",
          background: "#1e1e1e",
          borderRadius: 12,
          padding: 16,
        }}
      >
        {loading ? (
          <p>Sedang memproses...</p>
        ) : filteredBeasiswa.length === 0 ? (
          <p style={{ color: "#aaa" }}>Belum ada beasiswa.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#2c2c2c" }}>
                <th style={{ padding: 12, textAlign: "left" }}>NIS</th>
                <th style={{ padding: 12, textAlign: "left" }}>Nama</th>
                <th style={{ padding: 12, textAlign: "left" }}>Kelas</th>
                <th style={{ padding: 12, textAlign: "left" }}>Jurusan</th>
                <th style={{ padding: 12, textAlign: "left" }}>Jenis</th>
                <th style={{ padding: 12, textAlign: "left" }}>Nominal</th>
                <th style={{ padding: 12, textAlign: "left" }}>Status</th>
                <th style={{ padding: 12, textAlign: "left" }}>Tanggal</th>
              </tr>
            </thead>
            <tbody>
              {filteredBeasiswa.map((b) => (
                <tr key={b.id} style={{ borderBottom: "1px solid #333" }}>
                  <td style={{ padding: 12 }}>{b.nis}</td>
                  <td style={{ padding: 12 }}>{b.namaSiswa}</td>
                  <td style={{ padding: 12 }}>{b.kelas}</td>
                  <td style={{ padding: 12 }}>{b.jurusan}</td>
                  <td style={{ padding: 12 }}>{b.jenisBeasiswa}</td>
                  <td style={{ padding: 12 }}>
                    Rp {b.nominal.toLocaleString()}
                  </td>
                  <td style={{ padding: 12 }}>
                    {b.status === "sudah_diklaim" ? (
                      <span
                        style={{
                          color: "#22b427ff",
                          display: "flex",
                          alignItems: "center",
                        }}
                      >
                        Diklaim
                      </span>
                    ) : (
                      <span
                        style={{
                          color: "#0a84ff",
                          display: "flex",
                          alignItems: "center",
                        }}
                      >
                        Belum Diklaim
                      </span>
                    )}
                  </td>

                  <td style={{ padding: 12 }}>
                    {b.dibuat?.toDate
                      ? b.dibuat.toDate().toLocaleDateString("id-ID")
                      : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Snackbar
        open={alertOpen}
        autoHideDuration={4000}
        onClose={handleCloseAlert}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={handleCloseAlert}
          severity={alertType}
          sx={{ width: "100%" }}
        >
          {alertMessage}
        </Alert>
      </Snackbar>
    </div>
  );
}
