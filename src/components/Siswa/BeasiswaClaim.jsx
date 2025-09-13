import React, { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  arrayUnion,
} from "firebase/firestore";
import { db } from "../../firebase";

export default function BeasiswaClaim({ studentUID }) {
  const [beasiswaList, setBeasiswaList] = useState([]);
  const [loading, setLoading] = useState(true);

  // 🔄 Fetch semua beasiswa untuk siswa ini
  useEffect(() => {
    const fetchBeasiswa = async () => {
      if (!studentUID) {
        console.warn("⚠ studentUID kosong, skip fetch beasiswa");
        setLoading(false); // supaya tidak stuck loading
        return;
      }

      try {
        console.log("🔍 Fetching beasiswa untuk siswa:", studentUID);

        const q = query(
          collection(db, "beasiswa"),
          where("studentUID", "==", studentUID)
        );

        const snapshot = await getDocs(q);

        if (snapshot.empty) {
          console.log("❌ Tidak ada beasiswa untuk siswa ini.");
          setBeasiswaList([]);
        } else {
          const data = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          console.log("✅ Beasiswa ditemukan:", data);
          setBeasiswaList(data);
        }
      } catch (error) {
        console.error("🔥 Gagal fetch beasiswa:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBeasiswa();
  }, [studentUID]);

  // 🔄 Fungsi klaim beasiswa + update tagihan
  const handleKlaim = async (beasiswa) => {
    try {
      if (beasiswa.status === "sudah_diklaim") return;

      // 1️⃣ Update status beasiswa jadi sudah_diklaim
      await updateDoc(doc(db, "beasiswa", beasiswa.id), {
        status: "sudah_diklaim",
      });

      // 2️⃣ Cari tagihan SPP dari koleksi global
      const q = query(
        collection(db, "tagihan"),
        where("studentUID", "==", studentUID),
        where("jenisTagihan", "==", "SPP"),
        where("status", "==", "belum")
      );

      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        console.warn("⚠ Tidak ada tagihan SPP yang belum lunas.");
      } else {
        const tagihanDoc = snapshot.docs[0];
        const tagihanData = tagihanDoc.data();

        const nominalBaru = Math.max(tagihanData.nominal - beasiswa.nominal, 0);

        await updateDoc(tagihanDoc.ref, {
          nominal: nominalBaru,
          lastUpdate: new Date(),
          ...(nominalBaru === 0 && { status: "lunas" }),
          historyBeasiswa: arrayUnion({
            beasiswaId: beasiswa.id,
            jenis: beasiswa.jenisBeasiswa,
            nominal: beasiswa.nominal,
            tanggal: new Date(),
          }),
        });

        console.log("✅ Tagihan berhasil dikurangi.");
      }

      // Update UI
      setBeasiswaList((prev) =>
        prev.map((b) =>
          b.id === beasiswa.id ? { ...b, status: "sudah_diklaim" } : b
        )
      );

      alert(
        `Beasiswa ${beasiswa.jenisBeasiswa} berhasil diklaim! 
       Mengurangi tagihan Rp ${beasiswa.nominal.toLocaleString()}`
      );
    } catch (error) {
      console.error("🔥 Gagal klaim beasiswa:", error);
      alert("Terjadi kesalahan saat klaim beasiswa.");
    }
  };

  return (
    <div className="p-4">
      <h2 style={{ fontSize: 18, fontWeight: 700 }}>Beasiswa</h2>

      {beasiswaList.length === 0 ? (
        <p className="text-gray-600 text-sm text-center bg-white rounded-lg p-4 shadow">
          Belum ada beasiswa untuk Anda.
        </p>
      ) : (
        <div className="space-y-2">
          {beasiswaList.map((b) => (
            <div
              key={b.id}
              style={{
                paddingLeft: "12px",
                paddingRight: "12px",
                border: "1px solid #fff134ff",
                lineHeight: 0.6,
                borderRadius: "15px",
                backgroundColor: "#1b1b1b",
                boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                transform:
                  b.status === "sudah_diklaim" ? "opacity(0.7)" : "none",
                transition: "transform 0.2s ease",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.transform = "scale(1.01)")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.transform = "scale(1)")
              }
            >
              <div style={{ marginBottom: 8 }}>
                <p>{b.jenisBeasiswa}</p>
                <p style={{ fontWeight: "bold" }}>
                  Rp {b.nominal.toLocaleString()}
                </p>
                <p style={{ fontSize: 11 }}>
                  {" "}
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
                    fontFamily: "sans-serif",
                    padding: 7,
                    fontWeight: "bold",
                    borderRadius: 5,
                  }}
                >
                  Klaim
                </button>
              ) : (
                <button
                  disabled
                  style={{
                    backgroundColor: "#4a4a4aff",
                    color: "white",
                    fontFamily: "sans-serif",
                    padding: 7,
                    fontWeight: "bold",
                    borderRadius: 5,
                  }}
                >
                  Diklaim
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
