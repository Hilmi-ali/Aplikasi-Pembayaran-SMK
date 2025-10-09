import React, { useEffect, useState } from "react";
import { db } from "../../firebase";
import { collection, getDocs } from "firebase/firestore";
import { motion, AnimatePresence } from "framer-motion";
import { FaCheckCircle } from "react-icons/fa";

export default function RiwayatSiswa({ tagihanList, userData }) {
  console.log("RiwayatSiswa render, tagihanList:", tagihanList);
  const [groupedRiwayat, setGroupedRiwayat] = useState({});
  const [loading, setLoading] = useState(true);
  const [showRiwayat, setShowRiwayat] = useState(false);
  const [riwayatPembayaran, setRiwayatPembayaran] = useState([]);
  const [selectedTagihan, setSelectedTagihan] = useState(null);
  const [expandedTahun, setExpandedTahun] = useState(null);

  const [showStruk, setShowStruk] = useState(false);
  const [selectedRiwayat, setSelectedRiwayat] = useState(null);

  const safeFormatRupiah = (nominal) => {
    if (nominal === undefined || nominal === null) return "Rp 0";
    return "Rp " + Number(nominal).toLocaleString("id-ID");
  };
  // Ambil ulang status tagihan dari Firestore biar selalu update
  useEffect(() => {
    const fetchTagihanWithStatus = async () => {
      try {
        const updatedList = [];
        for (const t of tagihanList) {
          const docSnap = await getDocs(
            collection(db, "tagihan", t.id, "riwayatPembayaran")
          );

          let totalBayar = 0;
          docSnap.forEach((d) => {
            totalBayar += d.data().nominal || 0;
          });

          const sisa = (t.nominal || 0) - totalBayar;
          const statusTerbaru = sisa <= 0 ? "lunas" : "belum";

          updatedList.push({ ...t, status: statusTerbaru });
        }

        const grouped = {};
        updatedList.forEach((tagihan) => {
          const tahun = tagihan.tahunAjaran || "Tanpa Tahun";
          if (!grouped[tahun]) grouped[tahun] = [];
          grouped[tahun].push(tagihan);
        });

        setGroupedRiwayat(grouped);
        setLoading(false);
      } catch (err) {
        console.error("Gagal memuat status tagihan:", err);
        setLoading(false);
      }
    };

    if (tagihanList.length > 0) {
      fetchTagihanWithStatus();
    } else {
      setGroupedRiwayat({});
      setLoading(false);
    }
  }, [tagihanList]);

  // Kelompokkan tagihan berdasarkan tahun ajaran
  useEffect(() => {
    if (tagihanList.length > 0) {
      const grouped = {};
      tagihanList.forEach((tagihan) => {
        const tahun = tagihan.tahunAjaran || "Tanpa Tahun";
        if (!grouped[tahun]) grouped[tahun] = [];
        grouped[tahun].push(tagihan);
      });
      console.log("Grouped Riwayat:", grouped);
      setGroupedRiwayat(grouped);
    } else {
      setGroupedRiwayat({});
    }
    setLoading(false);
  }, [tagihanList]);

  const fetchRiwayatPembayaran = async (tagihan) => {
    console.log("Mengambil riwayat untuk tagihan:", tagihan.id);
    try {
      const snap = await getDocs(
        collection(db, "tagihan", tagihan.id, "riwayatPembayaran")
      );
      const data = snap.docs.map((doc) => {
        const d = doc.data();
        let tanggalStr = "-";
        if (d.tanggal?.seconds) {
          tanggalStr = new Date(d.tanggal.seconds * 1000).toLocaleString(
            "id-ID"
          );
        } else if (d.tanggal) {
          tanggalStr = new Date(d.tanggal).toLocaleString("id-ID");
        }
        return { id: doc.id, ...d, tanggalStr };
      });
      console.log("Data Riwayat Pembayaran:", data);

      setRiwayatPembayaran(data);
      setSelectedTagihan(tagihan);
      setShowRiwayat(true);
    } catch (err) {
      console.error("Gagal ambil riwayat pembayaran:", err);
    }
  };

  if (loading) return <p>Memuat riwayat...</p>;
  if (Object.keys(groupedRiwayat).length === 0)
    return <p>Belum ada tagihan.</p>;

  return (
    <div style={{ padding: 0 }}>
      <h2 style={{ marginBottom: 15, fontSize: 16, fontWeight: "600" }}>
        Riwayat Pembayaran
      </h2>
      {Object.keys(groupedRiwayat).map((tahun) => (
        <div key={tahun} style={{ marginBottom: 20 }}>
          {/* Header Tahun Ajaran */}
          <div
            style={styles.tahunHeader}
            onClick={() =>
              setExpandedTahun(expandedTahun === tahun ? null : tahun)
            }
          >
            <span>{tahun}</span>
            <span>{expandedTahun === tahun ? "▲" : "▼"}</span>
          </div>

          {/* Daftar tagihan di tahun ini */}
          <AnimatePresence>
            {expandedTahun === tahun && (
              <motion.div
                key={tahun}
                initial={{ opacity: 0, y: -20 }} // mulai sedikit di atas
                animate={{ opacity: 1, y: 0 }} // geser ke posisi normal
                exit={{ opacity: 0, y: -20 }} // geser ke atas lagi saat ditutup
                transition={{ duration: 0.35, ease: "easeOut" }}
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 13,
                  marginTop: 8,
                }}
              >
                {groupedRiwayat[tahun].map((item) => (
                  <div key={item.id} style={styles.card}>
                    <div
                      style={styles.clickableTitle}
                      onClick={() => fetchRiwayatPembayaran(item)}
                    >
                      {item.jenisTagihan}
                    </div>
                    <div style={styles.status}>
                      {item.status?.toUpperCase() || "-"}
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}

      {/* Modal Riwayat */}
      {showRiwayat && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "rgba(0,0,0,0.8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "0px", // jarak dari tepi layar
          }}
        >
          <div
            style={{
              backgroundColor: "#1b1b1b",
              padding: 16,
              borderRadius: 12,
              width: "75%",
              maxWidth: 400,
              color: "#eee",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              height: "60vh", // <-- ukuran modal setengah layar
              overflowY: "auto", // scroll kalau konten banyak
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                paddingTop: 15,
                marginBottom: 20,
              }}
            >
              <h3
                style={{
                  margin: 0,
                  fontSize: "clamp(12px, 4vw, 14px)",
                  fontWeight: 400,
                }}
              >
                Riwayat Pembayaran <br></br>
                <strong>{selectedTagihan?.jenisTagihan}</strong>
              </h3>
              <button
                onClick={() => setShowRiwayat(false)}
                style={{
                  background: "#b72b2b",
                  border: "none",
                  padding: "6px 10px",
                  borderRadius: 6,
                  color: "#fff",
                  cursor: "pointer",
                  fontSize: "0.85rem",
                }}
              >
                Tutup
              </button>
            </div>

            {riwayatPembayaran.length === 0 ? (
              <p
                style={{
                  fontSize: "0.9rem",
                  textAlign: "center",
                }}
              >
                Belum ada pembayaran.
              </p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {riwayatPembayaran.map((r) => (
                  <li
                    key={r.id}
                    style={{
                      marginBottom: 6,
                      background: "#1d2027ff",
                      padding: "8px 10px",
                      borderRadius: 6,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "clamp(13px, 3.5vw, 14px)",
                    }}
                  >
                    <span
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 2,
                      }}
                    >
                      <span>
                        <b>{safeFormatRupiah(r.nominal)}</b> - {r.metode}
                      </span>
                      <small
                        style={{
                          fontSize: "0.7rem",
                          marginTop: 6,
                          color: "#909090",
                          letterSpacing: "0.3px",
                        }}
                      >
                        {(() => {
                          if (!r.tanggalStr) return "-";

                          const cleanTanggal = r.tanggalStr.trim();
                          const parts = cleanTanggal
                            .split("/")
                            .map((p) => parseInt(p, 10));

                          if (parts.length !== 3 || parts.some(isNaN)) {
                            return cleanTanggal;
                          }

                          const [day, month, year] = parts;
                          const namaBulan = [
                            "Januari",
                            "Februari",
                            "Maret",
                            "April",
                            "Mei",
                            "Juni",
                            "Juli",
                            "Agustus",
                            "September",
                            "Oktober",
                            "November",
                            "Desember",
                          ];

                          return `${day} ${namaBulan[month - 1]} ${year}`;
                        })()}
                      </small>
                    </span>

                    <button
                      onClick={() => {
                        setSelectedRiwayat(r);
                        setShowStruk(true);
                      }}
                      style={{
                        background: "rgba(0, 22, 133, 1)",
                        border: "none",
                        padding: "6px 10px",
                        borderRadius: 6,
                        color: "#ccccccff",
                        cursor: "pointer",
                        fontSize: "0.8rem",
                        fontWeight: "bold",
                      }}
                    >
                      Struk
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Modal Struk */}
      {showStruk && selectedRiwayat && (
        <div style={styles.modalOverlay}>
          <div
            style={{
              backgroundColor: "#1b1b1b",
              padding: "20px",
              paddingTop: 70,
              borderRadius: 16,
              minWidth: 300,
              width: "90%",
              height: 720,
              marginTop: 70,
              maxHeight: "72%",
              maxWidth: 420,
              color: "#fff",
              boxShadow: "0 8px 24px rgba(0,0,0,0.6)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
            }}
          >
            <div style={{ textAlign: "center", marginBottom: 16 }}>
              <FaCheckCircle
                size={70} // ukuran ikon
                color="#4caf50" // hijau
                style={{ marginBottom: 8 }}
              />
            </div>
            {/* Divider */}
            <hr style={{ width: "100%", border: "1px solid #333" }} />
            {/* Nama + Tanggal */}
            <div style={{ textAlign: "center", marginBottom: 40 }}>
              <h3 style={{ margin: 0, fontSize: 20 }}>
                {userData?.nama || "Tidak diketahui"}
              </h3>
              <p style={{ margin: 0, fontSize: 14 }}>
                <b></b> {userData?.nis || "Tidak diketahui"}
              </p>
            </div>

            {/* Nominal */}
            <div style={{ textAlign: "center", lineHeight: 1.2 }}>
              <p style={{ margin: 0, fontSize: 14, color: "#bbb" }}>
                Total Bayar
              </p>
              <h2
                style={{
                  margin: "8px 0",
                  fontSize: 28,
                  color: "#CEFE06",
                }}
              >
                {safeFormatRupiah(selectedRiwayat.nominal)}
              </h2>
              <p
                style={{
                  margin: 0,
                  marginTop: 0,
                  fontSize: 15,
                  color: "#edededff",

                  marginBottom: 40,
                }}
              >
                {selectedRiwayat.metode}
              </p>
              {selectedRiwayat.jenisBeasiswa && (
                <p
                  style={{
                    marginTop: 8,
                    fontSize: 14,
                    color: "#80ff80",
                    fontWeight: "600",
                  }}
                >
                  {selectedRiwayat.jenisBeasiswa}
                </p>
              )}

              <p
                style={{
                  margin: 0,
                  fontSize: 17,
                  marginTop: 50,
                  marginBottom: 15,
                }}
              >
                <b></b> {selectedTagihan?.jenisTagihan}
              </p>
              <p style={{ margin: 0, fontSize: 13, color: "#aaa" }}>
                {(() => {
                  if (!selectedRiwayat.tanggalStr) return "-";

                  const namaBulan = [
                    "Januari",
                    "Februari",
                    "Maret",
                    "April",
                    "Mei",
                    "Juni",
                    "Juli",
                    "Agustus",
                    "September",
                    "Oktober",
                    "November",
                    "Desember",
                  ];

                  // Hilangkan spasi dan ambil bagian tanggal saja (kalau ada jamnya)
                  const clean = selectedRiwayat.tanggalStr.trim().split(" ")[0];

                  // Pisahkan berdasarkan "/" → hasil: ["24", "9", "2025"]
                  const parts = clean.split("/");
                  if (parts.length !== 3) return clean; // fallback kalau format beda

                  const day = parseInt(parts[0], 10);
                  const month = parseInt(parts[1], 10);
                  const year = parseInt(parts[2], 10);

                  if (isNaN(day) || isNaN(month) || isNaN(year)) return clean;

                  return `${day} ${namaBulan[month - 1]} ${year}`;
                })()}
              </p>
            </div>

            {/* Divider */}
            <hr
              style={{
                width: "100%",
                border: "1px solid #333",
                marginTop: 100,
              }}
            />

            {/* Button */}
            <button
              onClick={() => setShowStruk(false)}
              style={{
                marginTop: 10,
                backgroundColor: "#CEFE06",
                border: "none",
                padding: "10px 20px",
                borderRadius: 12,
                fontWeight: 600,
                color: "#121212",
                cursor: "pointer",
                width: "100%",
                maxWidth: 220,
              }}
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  tahunHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#2c2c2e",
    padding: "10px 12px",
    borderRadius: 6,
    color: "#fff",
    fontSize: 14,
    cursor: "pointer",
  },
  card: {
    backgroundColor: "#1c1c1e",
    color: "#fff",
    borderRadius: 8,
    padding: 12,
    boxShadow: "0 2px 8px rgba(0,0,0,0.5)",
    display: "flex",
    flexDirection: "column",
  },
  clickableTitle: {
    fontWeight: "bold",
    fontSize: 12,
    cursor: "pointer",
    marginBottom: 6,
    color: "#fff",
  },
  status: {
    fontSize: 12,
    fontWeight: "bold",
    color: "green",
    marginBottom: 8,
  },
  modalOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",

    backgroundColor: "rgba(0,0,0,0.6)",
    // display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  modalContent: {
    backgroundColor: "#1d2027ff",
    padding: 20,
    borderRadius: 8,
    width: "80%", // lebih fleksibel di layar kecil
    maxWidth: 420,
    width: 400,
    maxHeight: "70vh",
    overflowY: "auto",
    boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
  },
  strukButton: {
    backgroundColor: "#0a84ff",
    color: "#fff",
    padding: "4px 10px",
    border: "none",
    borderRadius: 6,
    cursor: "pointer",
  },
  closeButton: {
    margin: "2px 25px",
    backgroundColor: "red",
    color: "#fff",
    padding: "6px 12px",
    borderRadius: 6,
    height: 35,
    cursor: "pointer",
    width: "15%",
  },
};
