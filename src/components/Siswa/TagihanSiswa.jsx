import React, { useState, useEffect } from "react";
import {
  collection,
  onSnapshot,
  addDoc,
  query,
  where,
  updateDoc,
  doc,
  getDocs,
  orderBy as orderFirestore,
} from "firebase/firestore";
import { db } from "../../firebase";
import { useNavigate } from "react-router-dom";

export default function TagihanSiswa({ userData, formatRupiah }) {
  const navigate = useNavigate();

  const [localTagihanList, setLocalTagihanList] = useState([]);
  const [selectedTagihan, setSelectedTagihan] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [nominalBayar, setNominalBayar] = useState("");
  const [pendingList, setPendingList] = useState([]);
  const [selectedTahunAjaran, setSelectedTahunAjaran] = useState("");

  // State untuk custom alert modern
  const [alertMessage, setAlertMessage] = useState("");
  const [showAlertBox, setShowAlertBox] = useState(false);

  // Ambil session dari sessionStorage
  const sessionUserData = JSON.parse(
    sessionStorage.getItem("studentSession") || "{}"
  );
  const uidSiswa = sessionUserData.id;

  // Validasi login
  useEffect(() => {
    if (!uidSiswa) {
      showAlert("Silakan login terlebih dahulu.");
      navigate("/");
    }
  }, [uidSiswa, navigate]);

  const showAlert = (msg) => {
    setAlertMessage(msg);
    setShowAlertBox(true);

    // Tutup otomatis setelah 3 detik
    setTimeout(() => {
      setShowAlertBox(false);
    }, 3000);
  };

  // Ambil tagihan realtime
  useEffect(() => {
    if (!uidSiswa) return;

    const q = query(
      collection(db, "tagihan"),
      where("studentUID", "==", uidSiswa),
      orderFirestore("jenisTagihan", "asc") // urutkan berdasar abjad dulu dari Firestore
    );

    const unsubTagihan = onSnapshot(
      q,
      async (snapshot) => {
        const updatedList = snapshot.docs.map((doc) => {
          const data = doc.data();
          let tanggalStr = "-";
          if (data.tanggalBuat?.toDate) {
            tanggalStr = data.tanggalBuat.toDate().toLocaleDateString("id-ID");
          } else if (data.tanggalBuat) {
            tanggalStr = new Date(data.tanggalBuat).toLocaleDateString("id-ID");
          }
          return {
            id: doc.id,
            ...data,
            sisaTagihan: (data.nominal ?? 0) - (data.sudahBayar ?? 0),
            tanggal: tanggalStr,
          };
        });

        setLocalTagihanList(updatedList);

        if (updatedList.length > 0 && !selectedTahunAjaran) {
          setSelectedTahunAjaran(updatedList[0].tahunAjaran);
        }

        // Terapkan beasiswa otomatis
        await applyBeasiswaAutomatis(updatedList);
      },
      (err) => console.error("Error fetching tagihan:", err)
    );

    return () => unsubTagihan();
  }, [uidSiswa]);

  // Ambil dan terapkan beasiswa
  const applyBeasiswaAutomatis = async (tagihanList) => {
    try {
      const beasiswaSnap = await getDocs(
        query(
          collection(db, "beasiswa"),
          where("studentUID", "==", uidSiswa),
          where("status", "==", "sudah_diklaim")
        )
      );

      const beasiswaList = beasiswaSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      for (const b of beasiswaList) {
        // Cari tagihan yang belum lunas untuk dikurangi
        const tagihan = tagihanList.find((t) => t.status === "belum");
        if (tagihan) {
          const nominal = b.nominal ?? 0;

          // Cek apakah beasiswa sudah masuk riwayat (hindari duplikasi)
          const riwayatSnap = await getDocs(
            query(
              collection(db, "tagihan", tagihan.id, "riwayatPembayaran"),
              where("metode", "==", "beasiswa"),
              where("keterangan", "==", b.jenisBeasiswa)
            )
          );

          if (riwayatSnap.empty && nominal > 0) {
            // Tambahkan ke riwayatPembayaran
            await addDoc(
              collection(db, "tagihan", tagihan.id, "riwayatPembayaran"),
              {
                nominal: nominal,
                metode: "beasiswa",
                tanggal: new Date(),
                status: "lunas",
                keterangan: b.jenisBeasiswa,
                siswaUID: uidSiswa,
                siswaNama: userData?.nama ?? "-",
              }
            );

            // Update sisaTagihan dan sudahBayar
            const tagihanRef = doc(db, "tagihan", tagihan.id);
            await updateDoc(tagihanRef, {
              sudahBayar: (tagihan.sudahBayar ?? 0) + nominal,
              sisaTagihan:
                (tagihan.nominal ?? 0) - ((tagihan.sudahBayar ?? 0) + nominal),
            });
          }
        }
      }
    } catch (err) {
      console.error("Gagal menerapkan beasiswa:", err);
    }
  };

  // Ambil daftar tahun ajaran unik dari tagihan
  const tahunFromTagihan = [
    ...new Set(localTagihanList.map((t) => t.tahunAjaran)),
  ];

  // Filter tagihan berdasarkan tahun
  const filteredTagihan = localTagihanList.filter(
    (t) => t.tahunAjaran === selectedTahunAjaran
  );
  const order = ["SPP", "Uang Gedung", "Uang Praktik", "Osis & Pramuka"];

  const belumTagihan = filteredTagihan
    .filter((t) => t.status === "belum")
    .sort((a, b) => {
      const jenisA = (a.jenisTagihan || "").trim().toLowerCase();
      const jenisB = (b.jenisTagihan || "").trim().toLowerCase();

      const indexA = order.findIndex((x) => x.toLowerCase() === jenisA);
      const indexB = order.findIndex((x) => x.toLowerCase() === jenisB);

      return (
        (indexA === -1 ? order.length : indexA) -
        (indexB === -1 ? order.length : indexB)
      );
    });

  // Fungsi bayar cash
  const handleBayarCash = async () => {
    if (!selectedTagihan?.id) return showAlert("Tagihan belum dipilih");
    if (!nominalBayar || isNaN(nominalBayar) || Number(nominalBayar) <= 0)
      return showAlert("Masukkan nominal yang valid");

    const bayar = Number(nominalBayar);
    const sisa = selectedTagihan.sisaTagihan ?? 0;
    if (bayar > sisa) return showAlert("Nominal bayar melebihi sisa tagihan");

    try {
      const tagihanRef = collection(
        db,
        "tagihan",
        selectedTagihan.id,
        "pendingPembayaran"
      );
      const docRef = await addDoc(tagihanRef, {
        nominal: bayar,
        metode: "cash",
        tanggal: new Date(),
        status: "menunggu",
        siswaUID: uidSiswa,
        siswaNama: userData?.nama ?? "-",
        jenisBeasiswa: userData?.jenisBeasiswa ?? "tidak ada",
      });

      setPendingList((prev) => [
        ...prev,
        {
          id: docRef.id,
          nominal: bayar,
          metode: "cash",
          tanggal: new Date().toLocaleDateString("id-ID"),
          status: "menunggu",
          siswaNama: userData?.nama ?? "-",
        },
      ]);

      setNominalBayar("");
      setShowModal(false);
      showAlert(
        `Permintaan pembayaran cash Rp ${bayar.toLocaleString()} telah dikirim ke bendahara.`
      );
    } catch (err) {
      console.error("Gagal menyimpan pembayaran pending:", err);
      showAlert("Terjadi kesalahan, silakan coba lagi.");
    }
  };

  // Fungsi bayar transfer (Midtrans)
  const handleBayarTransfer = async () => {
    if (!selectedTagihan?.id) return;

    try {
      const payload = {
        orderId: "ORDER-" + Date.now(),
        amount: selectedTagihan?.sisaTagihan ?? 0,
        uid: uidSiswa,
        tagihanId: selectedTagihan?.id ?? "",
        nama: userData?.nama ?? "Siswa",
        email: userData?.email ?? "siswa@example.com",
        telp: userData?.telp ?? "08123456789",
      };

      const response = await fetch("http://localhost:5000/create-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!data.token) {
        showAlert("Gagal membuat transaksi. Cek server atau koneksi Midtrans.");
        return;
      }

      window.snap.pay(data.token, {
        onSuccess: (result) => console.log("Sukses:", result),
        onPending: (result) => console.log("Pending:", result),
        onError: (result) => console.error("Error:", result),
        onClose: () => console.log("Popup ditutup"),
      });
    } catch (err) {
      console.error("Gagal bayar transfer:", err);
      showAlert("Terjadi kesalahan saat memproses pembayaran.");
    }
  };

  return (
    <>
      <style>
        {`
          @keyframes blink {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.4; }
          }

          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }

          .fadeIn {
            animation: fadeIn 0.4s ease-out;
          }

          .blink {
            animation: blink 1.5s infinite;
          }
        `}
      </style>
      <h3
        style={{
          color: "rgba(255, 255, 255, 1)",
          fontSize: 16,
          fontWeight: "600",
          marginBottom: 16,
        }}
      >
        Daftar Tagihan
      </h3>

      {/* Tab Navigasi Tahun Ajaran */}
      {tahunFromTagihan.length > 0 && (
        <div
          style={{
            display: "flex",
            gap: "8px",
            marginBottom: "16px",
            flexWrap: "wrap",
          }}
        >
          {tahunFromTagihan.map((th) => (
            <button
              key={th}
              onClick={() => setSelectedTahunAjaran(th)}
              style={{
                padding: "6px 14px",
                fontSize: 11,
                borderRadius: 8,
                border: "1px solid #555",
                background:
                  selectedTahunAjaran === th ? "#CEFE06" : "transparent",
                color: selectedTahunAjaran === th ? "#000" : "#eee",
                fontWeight: selectedTahunAjaran === th ? 700 : 400,
                cursor: "pointer",
              }}
            >
              {th}
            </button>
          ))}
        </div>
      )}

      {/* List Tagihan */}
      {belumTagihan.length === 0 ? (
        <p style={{ color: "#666", fontStyle: "italic", fontSize: 17 }}>
          Tidak ada tagihan.
        </p>
      ) : (
        belumTagihan.map((item) => (
          <div
            key={item.id}
            style={{
              background: "#000",
              borderRadius: 16,
              height: "62px",
              border: "1px solid #555",
              padding: "15px 18px",
              marginBottom: 10,
              cursor: "pointer",
              boxShadow: "0 6px 16px rgba(0,0,0,0.1)",
            }}
            onClick={() => {
              setSelectedTagihan(item);
              setShowModal(true);
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 12,
              }}
            >
              <span
                style={{ fontSize: 14, fontWeight: 500, color: "#dce3ebff" }}
              >
                {item.jenisTagihan}
              </span>
              <span
                style={{
                  background: "#ff4757",
                  color: "#fff",
                  fontSize: 10,
                  fontWeight: 600,
                  padding: "4px 10px",
                  borderRadius: 12,
                  textTransform: "uppercase",
                  animation: "blink 2s infinite",
                }}
              >
                BAYAR
              </span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                lineHeight: 0.7,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  bottom: 14,
                  position: "relative",
                  color: "#dce3ebff",

                  // alignItems: "center",
                }}
              >
                <p>
                  <strong></strong>{" "}
                  <span
                    style={{ color: "#CEFE06", fontWeight: 600, fontSize: 13 }}
                  >
                    Rp {formatRupiah(item.sisaTagihan)}
                  </span>
                </p>
                <p>
                  Total:{" "}
                  <span style={{ color: "#2ecc71", fontWeight: 100 }}>
                    Rp {formatRupiah(item.nominal ?? 0)}
                  </span>
                </p>
              </div>
              <p
                style={{
                  color: "#6c6c6cff",
                  fontSize: 10,
                  top: 8,
                  position: "relative",
                }}
              >
                {item.tanggal
                  ? new Date(
                      item.tanggal.split("/")[2], // tahun
                      item.tanggal.split("/")[1] - 1, // bulan (0-based)
                      item.tanggal.split("/")[0] // tanggal
                    ).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : "-"}
              </p>
            </div>
          </div>
        ))
      )}

      {/* Modal Pembayaran */}
      {showModal && selectedTagihan && (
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
            padding: "12px",
          }}
        >
          <div
            style={{
              backgroundColor: "#1b1b1b",
              padding: 20,
              marginRight: 20,
              borderRadius: 12,
              width: "60%", // lebih fleksibel di layar kecil
              maxWidth: 420, // tetap ada batas di layar besar
              color: "#eee",
              display: "flex",
              flexDirection: "column",
              gap: 12,
              position: "relative",
              maxHeight: "80vh", // supaya tidak terlalu tinggi
              overflowY: "auto", // jika konten terlalu panjang
            }}
          >
            <h3
              style={{
                fontSize: "1rem",
                alignItems: "center",
                marginBottom: 0,
                marginTop: 25,
              }}
            >
              Konfirmasi Pembayaran
            </h3>

            <p style={{ marginBottom: 0 }}>
              <strong>{selectedTagihan.jenisTagihan}</strong>
            </p>
            <div style={{ lineHeight: 0.7, marginBottom: 15 }}>
              <p style={{ color: "#bbb", marginBottom: 0 }}>
                Sisa: Rp {formatRupiah(selectedTagihan.sisaTagihan)}
              </p>
              <p style={{ color: "#bbb", marginBottom: 0 }}>
                Sudah bayar: Rp {formatRupiah(selectedTagihan.sudahBayar ?? 0)}
              </p>
              <p style={{ color: "#bbb", marginBottom: 0 }}>
                Total: Rp {formatRupiah(selectedTagihan.nominal ?? 0)}
              </p>
            </div>
            <input
              type="number"
              placeholder="Masukkan nominal"
              value={nominalBayar}
              onChange={(e) => setNominalBayar(e.target.value)}
              style={{
                padding: "10px 12px",
                borderRadius: 6,
                border: "1px solid #555",
                marginBottom: 12,
                alignItems: "center",
                width: "90%",
                background: "#222",
                color: "#eee",
              }}
            />
            <div
              style={{
                justifyContent: "space-between",
                textAlign: "center",
                marginTop: 12,
              }}
            >
              {/* <button
                style={{
                  backgroundColor: "#0af",
                  border: "none",
                  padding: "10px 16px",
                  borderRadius: 6,
                  color: "#121212",
                  cursor: "pointer",
                }}
                onClick={handleBayarTransfer}
              >
                Transfer (Midtrans)
              </button> */}

              <button
                style={{
                  flex: 1,
                  backgroundColor: "rgba(0, 44, 165, 1)",
                  border: "none",
                  padding: "10px",
                  width: "100%",
                  borderRadius: 6,
                  color: "#ffffffff",
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
                onClick={handleBayarCash}
              >
                Bayar
              </button>
            </div>
            <div style={{ marginTop: 16 }}>
              <h4>Pembayaran Pending:</h4>
              {pendingList.length === 0 ? (
                <p>Tidak ada pembayaran pending</p>
              ) : (
                <ul>
                  {pendingList.map((p) => (
                    <li key={p.id}>
                      Rp {formatRupiah(p.nominal)} - {p.siswaNama} ({p.tanggal})
                      - Status: {p.status}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button
              onClick={() => setShowModal(false)}
              style={{
                position: "absolute",
                top: 12,
                right: 12,
                background: "#b72b2b",
                border: "none",
                padding: "6px 12px",
                borderRadius: 6,
                color: "#fff",
                cursor: "pointer",
              }}
            >
              Tutup
            </button>
          </div>
        </div>
      )}
      {showAlertBox && (
        <div
          style={{
            position: "fixed",
            bottom: "85%",
            // right: "50%",
            display: "flex",
            left: 20,
            alignItems: "center",
            background: "#1E1E1E",
            borderRadius: "12px",
            padding: "14px 20px",
            color: "#fff",
            boxShadow: "0 8px 25px rgba(0,0,0,0.3)",
            zIndex: 99999,
            animation: "slideUp 0.4s ease-out",
            borderLeft: "4px solid #22c55e", // hijau
            minWidth: "300px",
            maxWidth: "300px",
          }}
        >
          {/* Ikon centang */}
          <div
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "50%",
              background: "#22c55e33",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginRight: "12px",
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="#22c55e"
              style={{ width: "18px", height: "18px" }}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>

          {/* Pesan */}
          <div style={{ flex: 1, fontWeight: "500", fontSize: "15px" }}>
            {alertMessage}
          </div>
        </div>
      )}
    </>
  );
}
