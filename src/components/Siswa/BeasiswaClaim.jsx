import React, { useEffect, useState } from "react";
import {
  collection,
  addDoc,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../../firebase";
import Snackbar from "@mui/material/Snackbar";
import MuiAlert from "@mui/material/Alert";

const Alert = React.forwardRef(function Alert(props, ref) {
  return <MuiAlert elevation={6} ref={ref} variant="filled" {...props} />;
});

export default function BeasiswaClaim({ studentUID }) {
  const [beasiswaList, setBeasiswaList] = useState([]);
  const [loading, setLoading] = useState(true);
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

  // 🔄 Fetch semua beasiswa untuk siswa ini
  useEffect(() => {
    const fetchBeasiswa = async () => {
      if (!studentUID) {
        console.warn("⚠ studentUID kosong, skip fetch beasiswa");
        setLoading(false);
        return;
      }

      try {
        const q = query(
          collection(db, "beasiswa"),
          where("studentUID", "==", studentUID)
        );
        const snapshot = await getDocs(q);

        if (snapshot.empty) {
          setBeasiswaList([]);
        } else {
          const data = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          setBeasiswaList(data);
        }
      } catch (error) {
        console.error("🔥 Gagal fetch beasiswa:", error);
        showAlert("Gagal memuat data beasiswa", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchBeasiswa();
  }, [studentUID]);

  const handleKlaim = async (beasiswa) => {
    try {
      if (beasiswa.status === "sudah_diklaim") return;

      // 1️⃣ Update status beasiswa jadi sudah_diklaim
      await updateDoc(doc(db, "beasiswa", beasiswa.id), {
        status: "sudah_diklaim",
      });

      // 2️⃣ Ambil semua tagihan yang masih ada sisaTagihan > 0
      const q = query(
        collection(db, "tagihan"),
        where("studentUID", "==", studentUID),
        where("status", "==", "belum")
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        showAlert("Tidak ada tagihan yang belum lunas.", "info");
        return;
      }

      const tagihanList = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ref: docSnap.ref,
        ...docSnap.data(),
      }));

      let sisaBeasiswa = beasiswa.nominal;

      for (let tagihan of tagihanList) {
        if (sisaBeasiswa <= 0) break;
        if ((tagihan.sisaTagihan ?? 0) <= 0) continue;

        // 💡 Cek apakah beasiswa ini sudah pernah masuk ke riwayat tagihan ini
        const riwayatSnap = await getDocs(
          query(
            collection(db, "tagihan", tagihan.id, "riwayatPembayaran"),
            where("metode", "==", "beasiswa"),
            where("keterangan", "==", beasiswa.jenisBeasiswa)
          )
        );

        if (!riwayatSnap.empty) continue; // skip kalau sudah pernah masuk

        let bayar = Math.min(sisaBeasiswa, tagihan.sisaTagihan ?? 0);
        let sisaBaru = (tagihan.sisaTagihan ?? 0) - bayar;

        // 3️⃣ Update tagihan (sisaTagihan & sudahBayar)
        await updateDoc(tagihan.ref, {
          sisaTagihan: sisaBaru,
          sudahBayar: (tagihan.sudahBayar ?? 0) + bayar,
          status: sisaBaru === 0 ? "lunas" : "belum",
          lastUpdate: new Date(),
        });

        // 4️⃣ Simpan riwayat pembayaran
        await addDoc(
          collection(db, `tagihan/${tagihan.id}/riwayatPembayaran`),
          {
            keterangan: beasiswa.jenisBeasiswa,
            metode: "beasiswa",
            nominal: bayar,
            siswaUID: studentUID,
            status: "lunas",
            tanggal: new Date(),
            jenisTagihan: tagihan.jenisTagihan || "",
            tahunAjaran: tagihan.tahunAjaran,
            sisaTagihan: sisaBaru,
          }
        );

        sisaBeasiswa -= bayar;
      }

      // 5️⃣ Update UI
      setBeasiswaList((prev) =>
        prev.map((b) =>
          b.id === beasiswa.id ? { ...b, status: "sudah_diklaim" } : b
        )
      );

      showAlert(
        `Beasiswa ${
          beasiswa.jenisBeasiswa
        } berhasil diklaim! Total Rp ${beasiswa.nominal.toLocaleString()} dialokasikan.`,
        "success"
      );
    } catch (error) {
      console.error("🔥 Gagal klaim beasiswa:", error);
      showAlert("Terjadi kesalahan saat klaim beasiswa.");
    }
  };

  return (
    <div className="p-4">
      <h2 style={{ fontSize: 16, fontWeight: "600" }}>Beasiswa</h2>

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : beasiswaList.length === 0 ? (
        <p
          className="text-gray-600 text-sm text-center bg-white rounded-lg p-4 shadow"
          style={{ fontSize: 14 }}
        >
          Tidak ada Beasiswa
        </p>
      ) : (
        <div className="space-y-2">
          {beasiswaList.map((b) => (
            <div
              key={b.id}
              style={{
                padding: "12px",
                border: "1px solid #fff134",
                borderRadius: "12px",
                backgroundColor: "#1b1b1b",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                opacity: b.status === "sudah_diklaim" ? 0.7 : 1,
              }}
            >
              <div>
                <p>{b.jenisBeasiswa}</p>
                <p style={{ fontWeight: "bold" }}>
                  Rp {b.nominal.toLocaleString()}
                </p>
                <p style={{ fontSize: 11 }}>
                  <span
                    className={`font-medium ${
                      b.status === "sudah_diklaim"
                        ? "text-green-600"
                        : "text-yellow-600"
                    }`}
                  >
                    {b.status === "sudah_diklaim"
                      ? "Sudah Diklaim ✅"
                      : "Belum Diklaim"}
                  </span>
                </p>
              </div>

              {b.status === "belum_diklaim" ? (
                <button
                  onClick={() => handleKlaim(b)}
                  style={{
                    backgroundColor: "#CEFE06",
                    color: "#000",
                    padding: "6px 10px",
                    fontWeight: "bold",
                    borderRadius: "6px",
                  }}
                >
                  Klaim
                </button>
              ) : (
                <button
                  disabled
                  style={{
                    backgroundColor: "#4a4a4a",
                    color: "white",
                    padding: "6px 10px",
                    fontWeight: "bold",
                    borderRadius: "6px",
                  }}
                >
                  Sukses
                </button>
              )}
            </div>
          ))}
        </div>
      )}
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
