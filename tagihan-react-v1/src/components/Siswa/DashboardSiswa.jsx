import React, { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../../firebase";
import { useNavigate } from "react-router-dom";

export default function DashboardSiswa() {
  const [userData, setUserData] = useState(null);
  const [tagihanList, setTagihanList] = useState([]);
  const [activeMenu, setActiveMenu] = useState("tagihan");
  const [selectedTagihan, setSelectedTagihan] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const uid = localStorage.getItem("uid");
    if (!uid) {
      navigate("/");
      return;
    }

    const fetchData = async () => {
      const docRef = doc(db, "students", uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        setUserData(docSnap.data());
      }

      const q = query(
        collection(db, "tagihan"),
        where("studentUID", "==", uid)
      );
      const snapshot = await getDocs(q);

      const list = snapshot.docs.map((doc) => {
        const data = doc.data();
        let tanggalStr = "-";
        if (data.tanggal) {
          if (typeof data.tanggal === "object" && data.tanggal.seconds) {
            tanggalStr = new Date(
              data.tanggal.seconds * 1000
            ).toLocaleDateString("id-ID", {
              year: "numeric",
              month: "long",
              day: "numeric",
            });
          } else if (typeof data.tanggal === "string") {
            tanggalStr = data.tanggal;
          }
        }
        return {
          id: doc.id,
          ...data,
          tanggal: tanggalStr,
        };
      });

      setTagihanList(list);
      setLoading(false);
    };

    fetchData();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  const handleBayarCash = async () => {
    try {
      const tagihanRef = doc(db, "tagihan", selectedTagihan.id);
      await updateDoc(tagihanRef, { konfirmasi: "cash" });
      alert("Konfirmasi pembayaran cash telah dikirim ke bendahara.");
      setShowModal(false);
      window.location.reload();
    } catch (err) {
      console.error("Gagal konfirmasi cash:", err);
    }
  };

  const renderContent = () => {
    if (activeMenu === "tagihan") {
      const belum = tagihanList.filter((t) => t.status === "belum");
      return (
        <>
          <h3 style={styles.sectionTitle}>Tagihan Anda</h3>
          {belum.length === 0 ? (
            <p style={styles.emptyText}>Tidak ada tagihan.</p>
          ) : (
            belum.map((item) => (
              <div
                key={item.id}
                style={styles.tagihanCard}
                onClick={() => {
                  setSelectedTagihan(item);
                  setShowModal(true);
                }}
                tabIndex={0}
                role="button"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setSelectedTagihan(item);
                    setShowModal(true);
                  }
                }}
              >
                <div style={styles.tagihanHeader}>
                  <strong style={styles.tagihanTitle}>
                    {item.jenisTagihan}
                  </strong>
                  <span style={styles.statusBelum}>
                    {item.status.toUpperCase()}
                  </span>
                </div>
                <p style={styles.tagihanAmount}>
                  Rp {item.jumlah.toLocaleString()}
                </p>
                <p style={styles.tagihanDate}>Tanggal: {item.tanggal}</p>
              </div>
            ))
          )}
        </>
      );
    }

    if (activeMenu === "riwayat") {
      const lunas = tagihanList.filter((t) => t.status === "lunas");
      return (
        <>
          <h3 style={styles.sectionTitle}>Riwayat Pembayaran</h3>
          {lunas.length === 0 ? (
            <p style={styles.emptyText}>Belum ada riwayat pembayaran.</p>
          ) : (
            lunas.map((item) => (
              <div
                key={item.id}
                style={styles.tagihanCard}
                onClick={() =>
                  navigate("/struk-pembayaran", {
                    state: {
                      nama: userData.nama,
                      nis: userData.nis,
                      jenisTagihan: item.jenisTagihan,
                      jumlah: item.jumlah,
                      tanggal: item.tanggal,
                    },
                  })
                }
                tabIndex={0}
                role="button"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    navigate("/struk-pembayaran", {
                      state: {
                        nama: userData.nama,
                        nis: userData.nis,
                        jenisTagihan: item.jenisTagihan,
                        jumlah: item.jumlah,
                        tanggal: item.tanggal,
                      },
                    });
                  }
                }}
              >
                <div style={styles.tagihanHeader}>
                  <strong style={styles.tagihanTitle}>
                    {item.jenisTagihan}
                  </strong>
                  <span style={styles.statusLunas}>
                    {item.status.toUpperCase()}
                  </span>
                </div>
                <p style={styles.tagihanAmount}>
                  Rp {item.jumlah.toLocaleString()}
                </p>
                <p style={styles.tagihanDate}>Tanggal: {item.tanggal}</p>
              </div>
            ))
          )}
        </>
      );
    }

    return (
      <>
        <h3 style={styles.sectionTitle}>Cara Pembayaran</h3>
        <ul style={styles.paymentList}>
          <li>Transfer ke rekening sekolah (Midtrans - Coming Soon)</li>
          <li>Pembayaran via E-Wallet</li>
          <li>Bayar langsung ke sekolah (Cash)</li>
        </ul>
      </>
    );
  };

  if (loading)
    return (
      <p style={{ color: "#ddd", textAlign: "center", marginTop: 50 }}>
        Memuat data...
      </p>
    );

  return (
    <div style={styles.pageContainer}>
      <aside style={styles.sidebar}>
        <h2 style={styles.sidebarTitle}>Dashboard Siswa</h2>
        <nav style={styles.nav}>
          <button
            style={
              activeMenu === "tagihan"
                ? styles.navButtonActive
                : styles.navButton
            }
            onClick={() => setActiveMenu("tagihan")}
          >
            Tagihan
          </button>
          <button
            style={
              activeMenu === "riwayat"
                ? styles.navButtonActive
                : styles.navButton
            }
            onClick={() => setActiveMenu("riwayat")}
          >
            Riwayat
          </button>
          <button
            style={
              activeMenu === "cara" ? styles.navButtonActive : styles.navButton
            }
            onClick={() => setActiveMenu("cara")}
          >
            Cara Bayar
          </button>
          <button
            style={styles.logoutBtn}
            onClick={() => setShowLogoutModal(true)}
          >
            Logout
          </button>
        </nav>
      </aside>

      <main style={styles.mainContent}>
        {userData && (
          <section style={styles.userInfo}>
            <h1 style={styles.userName}>{userData.nama}</h1>
            <div style={styles.userMeta}>
              <span>{userData.nis}</span>
              <span>{userData.jurusan || "-"}</span>
              <span>{userData.kelas || "-"}</span> {/* Ini tambahan kelas */}
            </div>
          </section>
        )}

        <section style={styles.contentArea}>{renderContent()}</section>
      </main>

      {/* Modal Konfirmasi Pembayaran */}
      {showModal && selectedTagihan && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalBox}>
            <h3>Konfirmasi Pembayaran</h3>
            <p style={{ marginBottom: 6 }}>
              <strong>{selectedTagihan.jenisTagihan}</strong> - Rp{" "}
              {selectedTagihan.jumlah.toLocaleString()}
            </p>
            <p style={{ color: "#bbb" }}>Tanggal: {selectedTagihan.tanggal}</p>
            <div style={styles.modalActions}>
              <button style={styles.transferBtn} disabled>
                Transfer ke BRI (Coming Soon)
              </button>
              <button style={styles.cashBtn} onClick={handleBayarCash}>
                Bayar Cash
              </button>
            </div>
            <button
              onClick={() => setShowModal(false)}
              style={styles.closeBtn}
              aria-label="Tutup modal"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Modal Logout */}
      {showLogoutModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalBox}>
            <h3>Konfirmasi Logout</h3>
            <p>Apakah Anda yakin ingin keluar?</p>
            <div style={styles.modalActions}>
              <button style={styles.yesBtn} onClick={handleLogout}>
                Ya
              </button>
              <button
                style={styles.cancelBtn}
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
  pageContainer: {
    display: "flex",
    minHeight: "100vh",
    backgroundColor: "#121212",
    color: "#e0e0e0",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
  },
  sidebar: {
    width: 240,
    backgroundColor: "#1f1f1f",
    padding: 24,
    display: "flex",
    flexDirection: "column",
    boxShadow: "2px 0 6px rgba(0,0,0,0.7)",
  },
  sidebarTitle: {
    color: "#0af",
    fontWeight: "900",
    fontSize: 26,
    marginBottom: 32,
    letterSpacing: 1.5,
  },
  nav: {
    display: "flex",
    flexDirection: "column",
    gap: 14,
    flexGrow: 1,
  },
  navButton: {
    backgroundColor: "#333",
    border: "none",
    color: "#ddd",
    padding: "14px 18px",
    fontSize: 16,
    borderRadius: 8,
    cursor: "pointer",
    textAlign: "left",
    transition: "background-color 0.3s ease",
  },
  navButtonActive: {
    backgroundColor: "#0af",
    border: "none",
    color: "#121212",
    padding: "14px 18px",
    fontSize: 16,
    borderRadius: 8,
    cursor: "pointer",
    fontWeight: "700",
    textAlign: "left",
    // boxShadow: "0 0 10px #0af",
  },
  logoutBtn: {
    marginTop: "auto",
    backgroundColor: "#b72b2b",
    border: "none",
    padding: "14px 18px",
    color: "#fff",
    borderRadius: 8,
    cursor: "pointer",
    fontWeight: "700",
    // boxShadow: "0 0 8px #b72b2b",
    transition: "background-color 0.3s ease",
  },
  mainContent: {
    flex: 1,
    padding: 40,
    overflowY: "auto",
  },
  userInfo: {
    marginBottom: 30,
    borderBottom: "1px solid #333",
    paddingBottom: 20,
  },
  userName: {
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 6,
    color: "#0af",
  },
  userMeta: {
    display: "flex",
    gap: 24,
    color: "#888",
    fontSize: 15,
  },
  contentArea: {
    maxWidth: 720,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 16,
    color: "#0af",
  },
  emptyText: {
    color: "#666",
    fontStyle: "italic",
  },
  tagihanCard: {
    backgroundColor: "#222",
    padding: 18,
    borderRadius: 10,
    marginBottom: 16,
    cursor: "pointer",
    boxShadow: "0 0 5px rgba(10,170,255,0.3)",
    transition: "transform 0.2s ease",
  },
  tagihanCardHover: {
    transform: "scale(1.03)",
  },
  tagihanHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  tagihanTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0af",
  },
  statusBelum: {
    backgroundColor: "#e74c3c",
    color: "#fff",
    fontWeight: "700",
    padding: "4px 10px",
    borderRadius: 20,
    fontSize: 12,
  },
  statusLunas: {
    backgroundColor: "#4caf50",
    color: "#fff",
    fontWeight: "700",
    padding: "4px 10px",
    borderRadius: 20,
    fontSize: 12,
  },
  tagihanAmount: {
    fontSize: 16,
    color: "#ccc",
    marginBottom: 6,
  },
  tagihanDate: {
    fontSize: 13,
    color: "#888",
  },
  modalOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(18, 18, 18, 0.85)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1100,
  },
  modalBox: {
    backgroundColor: "#1a1a1a",
    padding: 32,
    borderRadius: 12,
    width: 380,
    maxWidth: "90vw",
    boxShadow: "0 0 10px rgba(10, 170, 255, 0.5)",
    color: "#eee",
    textAlign: "center",
  },
  modalActions: {
    display: "flex",
    justifyContent: "center",
    gap: 16,
    marginTop: 24,
  },
  transferBtn: {
    flex: 1,
    backgroundColor: "#555",
    color: "#999",
    padding: "12px 0",
    fontWeight: "600",
    border: "none",
    borderRadius: 8,
    cursor: "not-allowed",
    userSelect: "none",
  },
  cashBtn: {
    flex: 1,
    backgroundColor: "#f39c12",
    color: "#121212",
    padding: "12px 0",
    fontWeight: "700",
    border: "none",
    borderRadius: 8,
    cursor: "pointer",
    // boxShadow: "0 0 10px #f39c12",
    transition: "background-color 0.3s ease",
  },
  closeBtn: {
    marginTop: 28,
    backgroundColor: "#333",
    color: "#bbb",
    border: "none",
    padding: "12px 28px",
    borderRadius: 8,
    cursor: "pointer",
    transition: "color 0.3s ease",
  },
  closeBtnHover: {
    color: "#fff",
  },
  yesBtn: {
    flex: 1,
    backgroundColor: "#e74c3c",
    color: "#fff",
    padding: "12px 0",
    borderRadius: 8,
    fontWeight: "700",
    border: "none",
    cursor: "pointer",
    // boxShadow: "0 0 8px #e74c3c",
    transition: "background-color 0.3s ease",
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: "#555",
    color: "#ddd",
    padding: "12px 0",
    borderRadius: 8,
    fontWeight: "600",
    border: "none",
    cursor: "pointer",
    // boxShadow: "0 0 5px #555",
    transition: "background-color 0.3s ease",
  },
  paymentList: {
    listStyle: "inside disc",
    fontSize: 16,
    lineHeight: 1.5,
    color: "#ccc",
    paddingLeft: 8,
  },
};
