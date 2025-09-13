import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  writeBatch,
  deleteDoc,
  limit,
  doc,
  addDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "../../firebase";
import { getAuth, signOut } from "firebase/auth";
import { useNavigate, useLocation } from "react-router-dom";
import AturKetBiaya from "./AturKetBiaya";
import UpdateKelas from "./UpdateKelas";

import {
  FaUserGraduate,
  FaChartBar,
  FaClipboardList,
  FaFileInvoiceDollar,
  FaCalendarAlt,
  FaMoneyBillWave,
} from "react-icons/fa";
import EditSiswaBox from "../Allert/EditSiswaBox";
import AddSiswaModal from "../Allert/AddSiswaBox";
import ImportExcelModal from "../Allert/ImportExcelBox";
import BuatTagihan from "./BuatTagihan";
import TahunAjaranManage from "./TahunAjaranManage";
import KelolaBeasiswa from "./Beasiswa";

export default function DashboardBendahara() {
  const [siswaList, setSiswaList] = useState([]);
  const [activeMenu, setActiveMenu] = useState("dashboard");
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [loadingTambah, setLoadingTambah] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // Pencarian dan Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState("terbaru");

  const [showAddChoiceModal, setShowAddChoiceModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const auth = getAuth();

  const [showBuatTagihanModal, setShowBuatTagihanModal] = useState(false);

  const openAddChoiceModal = () => setShowAddChoiceModal(true);
  const closeAddChoiceModal = () => setShowAddChoiceModal(false);

  const handleOpenAddManual = () => {
    setShowAddChoiceModal(false);
    setShowAddModal(true);
  };

  const handleOpenImportExcel = () => {
    setShowAddChoiceModal(false);
    setShowImportModal(true);
  };

  // Fungsi konversi tanggal agar aman untuk Timestamp atau string
  const parseTanggal = (tanggal) => {
    if (!tanggal) return null;
    if (tanggal instanceof Timestamp) return tanggal.toDate();
    if (typeof tanggal === "string") return new Date(tanggal);
    return null;
  };

  //Filter
  const getFilteredAndSortedSiswa = () => {
    let filtered = siswaList.filter((siswa) => {
      const q = searchQuery.toLowerCase();
      return (
        siswa.nama?.toLowerCase().includes(q) ||
        siswa.nis?.toLowerCase().includes(q)
      );
    });

    switch (sortOption) {
      case "terbaru":
        return [...filtered].reverse(); // Asumsinya data terbaru paling akhir
      case "terlama":
        return filtered;
      case "akl":
        return [...filtered].sort((a, b) => {
          if (a.jurusan === "AKL" && b.jurusan !== "AKL") return -1;
          if (a.jurusan !== "AKL" && b.jurusan === "AKL") return 1;
          return 0;
        });
      case "tkj":
        return [...filtered].sort((a, b) => {
          if (a.jurusan === "TKJ" && b.jurusan !== "TKJ") return -1;
          if (a.jurusan !== "TKJ" && b.jurusan === "TKJ") return 1;
          return 0;
        });
      case "nis":
        return [...filtered].sort((a, b) => a.nis.localeCompare(b.nis));
      default:
        return filtered;
    }
  };

  // Form inputs modal
  const [formNIS, setFormNIS] = useState("");
  const [formNama, setFormNama] = useState("");
  const [formJurusan, setFormJurusan] = useState("");

  const navigate = useNavigate();

  const location = useLocation();
  const [activeCase, setActiveCase] = useState("default");

  useEffect(() => {
    if (location.state?.activeMenu) {
      setActiveMenu(location.state.activeMenu);
    }
  }, [location.state]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/");
    } catch (error) {
      alert("Gagal logout: " + error.message);
    }
  };

  useEffect(() => {
    fetchSiswa();
  }, []);

  const fetchSiswa = async () => {
    const q = query(collection(db, "students"), where("role", "==", "siswa"));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map((doc) => ({ uid: doc.id, ...doc.data() }));
    setSiswaList(list);
  };

  const handleKelolaTagihan = (uid) => {
    navigate(`/kelola-tagihan/${uid}`, {
      state: { returnMenu: "dataSiswa" },
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formNIS.trim() || !formNama.trim() || !formJurusan.trim()) {
      alert("Semua field harus diisi!");
      return;
    }

    setLoadingTambah(true);
    try {
      await addDoc(collection(db, "students"), {
        nis: formNIS.trim(),
        nama: formNama.trim(),
        jurusan: formJurusan.trim(),
        role: "siswa",
      });
      alert("Siswa berhasil ditambahkan!");
      setShowModal(false);
      await fetchSiswa();
    } catch (error) {
      alert("Gagal menambahkan siswa: " + error.message);
    } finally {
      setLoadingTambah(false);
    }
  };

  const fetchRecentTransactions = async () => {
    try {
      const tagihanSnapshot = await getDocs(collection(db, "tagihan"));
      let transactions = [];

      for (let tagihanDoc of tagihanSnapshot.docs) {
        const tagihanData = tagihanDoc.data();
        const riwayatRef = collection(
          db,
          "tagihan",
          tagihanDoc.id,
          "riwayatPembayaran"
        );
        const riwayatSnapshot = await getDocs(riwayatRef);

        riwayatSnapshot.forEach((riwayatDoc) => {
          const rData = riwayatDoc.data();
          transactions.push({
            id: riwayatDoc.id,
            nama: rData.siswaNama || "-", // fallback jika kosong
            nis: tagihanData.nis || "-", // bisa disesuaikan, jika ada field NIS di tagihan
            jenis: tagihanData.jenisTagihan,
            jumlah: rData.nominal,
            tanggal: rData.tanggal?.toDate?.() || null,
          });
        });
      }

      // Urutkan transaksi terbaru berdasarkan tanggal
      transactions.sort((a, b) => b.tanggal - a.tanggal);

      // Ambil maksimal 10 transaksi terbaru (opsional)
      setRecentTransactions(transactions.slice(0, 10));
    } catch (error) {
      console.error("Gagal fetch transaksi terbaru:", error);
    }
  };
  useEffect(() => {
    fetchRecentTransactions();
  }, []);

  const renderContent = () => {
    switch (activeMenu) {
      case "dashboard":
        return (
          <div style={styles.contentBox}>
            <h2 style={styles.pageTitle}>Selamat Datang, Bendahara 🎉</h2>
            <div style={styles.statsContainer}>
              <div style={styles.statCard}>
                📦 Total Siswa
                <div style={styles.statNumber}>{siswaList.length}</div>
              </div>
              <div style={styles.statCard}>
                📄 Total Tagihan
                <div style={styles.statNumber}>--</div>
              </div>
              <div style={styles.statCard}>
                ✅ Tagihan Lunas
                <div style={styles.statNumber}>--</div>
              </div>
            </div>

            <h3 style={{ marginTop: "30px", marginBottom: "10px" }}>
              Transaksi Terbaru
            </h3>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeader}>
                  <th style={styles.th}>Nama</th>
                  <th style={styles.th}>NIS</th>
                  <th style={styles.th}>Tagihan</th>
                  <th style={styles.th}>Jumlah</th>
                  <th style={styles.th}>Tanggal</th>
                </tr>
              </thead>
              <tbody>
                {recentTransactions.map((tx) => (
                  <tr key={tx.id} style={styles.tableRow}>
                    <td style={styles.td}>{tx.nama}</td>
                    <td style={styles.td}>{tx.nis}</td>
                    <td style={styles.td}>{tx.jenis}</td>
                    <td style={styles.td}>Rp {tx.jumlah.toLocaleString()}</td>
                    <td style={styles.td}>
                      {tx.tanggal
                        ? tx.tanggal.toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case "dataSiswa":
        return (
          <div style={styles.contentBox}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 20,
              }}
            >
              {/* Bagian pencarian & sorting  */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <h2 style={{ ...styles.pageTitle }}>Data Siswa</h2>
                <input
                  type="text"
                  placeholder="Cari Nama/NIS"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    ...styles.input,
                    width: 160,
                    height: 22,
                    fontSize: 13,
                  }}
                />
                <select
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value)}
                  style={{
                    ...styles.input,
                    width: 100,
                    height: 32,
                    fontSize: 13,
                    paddingRight: 20,
                  }}
                >
                  <option value="terbaru">Terbaru</option>
                  <option value="terlama">Terlama</option>
                  <option value="akl">AKL</option>
                  <option value="tkj">TKJ</option>
                  <option value="nis">Urut NIS</option>
                </select>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  onClick={() => setShowEditModal(true)}
                  style={styles.button}
                >
                  Edit Siswa
                </button>

                {/* Ganti onClick openModal jadi openAddChoiceModal */}
                <button
                  onClick={openAddChoiceModal}
                  style={styles.button}
                  disabled={loadingTambah}
                >
                  Tambah Siswa
                </button>
              </div>
            </div>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeader}>
                  <th style={styles.th}>NIS</th>
                  <th style={styles.th}>Nama</th>
                  <th style={styles.th}>Kelas</th>
                  <th style={styles.th}>Jurusan</th>
                  <th style={styles.th}>Telp</th>
                  <th style={styles.th}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {getFilteredAndSortedSiswa().map((siswa) => (
                  <tr key={siswa.uid} style={styles.tableRow}>
                    <td style={styles.td}>{siswa.nis}</td>
                    <td style={styles.td}>{siswa.nama}</td>
                    <td style={styles.td}>{siswa.kelas || "-"}</td>
                    <td style={styles.td}>{siswa.jurusan || "-"}</td>
                    <td style={styles.td}>{siswa.telp}</td>
                    <td style={styles.td}>
                      <button
                        style={styles.button}
                        onClick={() => handleKelolaTagihan(siswa.uid)}
                      >
                        Kelola Tagihan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {showEditModal && (
              <EditSiswaBox onClose={() => setShowEditModal(false)} />
            )}

            {/* Modal pilihan tambah siswa */}
            {showAddChoiceModal && (
              <div style={styles.modalOverlay} onClick={closeAddChoiceModal}>
                <div
                  style={{ ...styles.modalContent, width: 350 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <h3>Pilih Cara Tambah Siswa</h3>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 15,
                    }}
                  >
                    <button style={styles.button} onClick={handleOpenAddManual}>
                      Tambah Manual
                    </button>
                    <button
                      style={styles.button}
                      onClick={handleOpenImportExcel}
                    >
                      Import Excel
                    </button>
                    <button
                      style={{ ...styles.button, backgroundColor: "#555" }}
                      onClick={closeAddChoiceModal}
                    >
                      Batal
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal tambah manual (seperti modal yang sudah ada sekarang) */}
            {showAddModal && (
              <AddSiswaModal
                open={showAddModal}
                onClose={() => setShowAddModal(false)}
                onSuccess={fetchSiswa}
              />
            )}

            {/* Modal import excel (buat file ImportExcelModal.jsx dan panggil di sini nanti) */}
            {showImportModal && (
              <ImportExcelModal
                open={showImportModal}
                onClose={() => setShowImportModal(false)}
                onSuccess={fetchSiswa}
              />
            )}
          </div>
        );
      case "buatTagihan":
        return <BuatTagihan />;
      case "updateKelas":
        return <UpdateKelas />;

      case "tahunAjaran":
        return <TahunAjaranManage />;
      case "aturKetBiaya":
        return <AturKetBiaya />;
      case "kelolaBeasiswa":
        return <KelolaBeasiswa />;

      case "laporan":
        return (
          <div style={styles.contentBox}>
            <h2 style={styles.pageTitle}>Laporan Pembayaran</h2>
            <p style={{ color: "#aaa" }}>Fitur ini dalam pengembangan...</p>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div style={styles.container}>
      <aside style={styles.sidebar}>
        <h2 style={styles.logo}>Bendahara</h2>
        <button
          onClick={() => setActiveMenu("dashboard")}
          style={
            activeMenu === "dashboard" ? styles.activeMenuItem : styles.menuItem
          }
        >
          <FaChartBar style={styles.icon} /> Dashboard
        </button>
        <button
          onClick={() => setActiveMenu("dataSiswa")}
          style={
            activeMenu === "dataSiswa" ? styles.activeMenuItem : styles.menuItem
          }
        >
          <FaUserGraduate style={styles.icon} /> Data Siswa
        </button>
        <button
          onClick={() => setActiveMenu("buatTagihan")}
          style={
            activeMenu === "buatTagihan"
              ? styles.activeMenuItem
              : styles.menuItem
          }
        >
          <FaFileInvoiceDollar style={styles.icon} /> Kelola Tagihan
        </button>
        <button
          onClick={() => setActiveMenu("tahunAjaran")}
          style={
            activeMenu === "tahunAjaran"
              ? styles.activeMenuItem
              : styles.menuItem
          }
        >
          <FaCalendarAlt style={styles.icon} /> Tahun Ajaran
        </button>
        <button
          onClick={() => setActiveMenu("updateKelas")}
          style={
            activeMenu === "updateKelas"
              ? styles.activeMenuItem
              : styles.menuItem
          }
        >
          <FaUserGraduate style={styles.icon} /> Kenaikan Kelas
        </button>

        <button
          onClick={() => setActiveMenu("aturKetBiaya")}
          style={
            activeMenu === "aturKetBiaya"
              ? styles.activeMenuItem
              : styles.menuItem
          }
        >
          <FaMoneyBillWave style={styles.icon} /> Atur Ket Biaya
        </button>
        <button
          onClick={() => setActiveMenu("kelolaBeasiswa")}
          style={
            activeMenu === "kelolaBeasiswa"
              ? styles.activeMenuItem
              : styles.menuItem
          }
        >
          🎓 Kelola Beasiswa
        </button>

        <button
          onClick={() => setActiveMenu("laporan")}
          style={
            activeMenu === "laporan" ? styles.activeMenuItem : styles.menuItem
          }
        >
          <FaClipboardList style={styles.icon} /> Laporan
        </button>

        {/* Tombol Logout */}
        <div style={{ marginTop: "auto" }}>
          <button
            onClick={() => setShowLogoutModal(true)}
            style={{ ...styles.menuItem, color: "#ff6666" }}
          >
            🔓 Logout
          </button>
        </div>
      </aside>
      <main style={styles.main}>{renderContent()}</main>
      {showLogoutModal && (
        <div
          style={styles.modalOverlay}
          onClick={() => setShowLogoutModal(false)}
        >
          <div
            style={{ ...styles.modalContent, width: 320 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Apakah Anda yakin ingin logout?</h3>
            <div
              style={{
                display: "flex",
                gap: 20,
                marginTop: 20,
                justifyContent: "center",
              }}
            >
              <button
                style={{
                  ...styles.button,
                  backgroundColor: "#ff3b30",
                  flex: 1,
                }}
                onClick={handleLogout}
              >
                Ya
              </button>
              <button
                style={{ ...styles.button, backgroundColor: "#555", flex: 1 }}
                onClick={() => setShowLogoutModal(false)}
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    minHeight: "100vh",
    fontFamily: "Segoe UI, sans-serif",
    backgroundColor: "#1c1c1e",
    color: "#f1f1f1",
  },
  sidebar: {
    width: "230px",
    backgroundColor: "#2c2c2e",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "15px",
  },
  logo: {
    fontSize: "20px",
    fontWeight: "bold",
    marginBottom: "30px",
  },
  menuItem: {
    background: "none",
    border: "none",
    color: "#aaa",
    padding: "10px 15px",
    borderRadius: "6px",
    cursor: "pointer",
    textAlign: "left",
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  activeMenuItem: {
    backgroundColor: "#0a84ff",
    color: "#fff",
    padding: "10px 15px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  icon: {
    fontSize: "16px",
  },
  main: {
    flex: 1,
    padding: "30px",
  },
  contentBox: {
    backgroundColor: "#2c2c2e",
    borderRadius: "10px",
    padding: "25px",
    boxShadow: "0 0 10px rgba(255,255,255,0.05)",
  },
  pageTitle: {
    fontSize: "22px",
    marginBottom: "20px",
  },
  statsContainer: {
    display: "flex",
    gap: "20px",
  },
  statCard: {
    backgroundColor: "#3a3a3c",
    flex: 1,
    padding: "20px",
    borderRadius: "8px",
    fontSize: "16px",
    color: "#ddd",
  },
  statNumber: {
    fontSize: "22px",
    fontWeight: "bold",
    marginTop: "8px",
    color: "#0a84ff",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
  },
  tableHeader: {
    backgroundColor: "#3a3a3c",
    textAlign: "left",
  },
  th: {
    padding: "12px",
    color: "#fff",
    fontWeight: "bold",
    borderBottom: "1px solid #555",
  },
  tableRow: {
    borderBottom: "1px solid #444",
  },
  td: {
    padding: "10px",
  },
  button: {
    padding: "8px 12px",
    backgroundColor: "#0a84ff",
    border: "none",
    borderRadius: "4px",
    color: "#fff",
    cursor: "pointer",
  },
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
    width: "320px",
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
};
