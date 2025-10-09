import React, { useState, useEffect } from "react";
import {
  collection,
  query,
  getDocs,
  orderBy,
  where,
  doc,
  getDoc,
} from "firebase/firestore";
import { db } from "../../firebase";
import AddTagihanBox from "../Allert/AddTagihanBox";

export default function BuatTagihan() {
  const [showModal, setShowModal] = useState(false);
  const [tahunList, setTahunList] = useState([]);
  const [selectedTahun, setSelectedTahun] = useState("");
  const [tagihanList, setTagihanList] = useState([]);

  // Ambil daftar tahun ajaran dari tagihan
  const fetchTahunAjaran = async () => {
    const q = query(collection(db, "tagihan"));
    const snapshot = await getDocs(q);
    const tahunSet = new Set();
    snapshot.docs.forEach((doc) => {
      const data = doc.data();
      if (data.tahunAjaran) tahunSet.add(data.tahunAjaran);
    });
    const sortedTahun = Array.from(tahunSet).sort((a, b) => b.localeCompare(a));
    setTahunList(sortedTahun);
    if (!selectedTahun && sortedTahun.length > 0)
      setSelectedTahun(sortedTahun[0]);
  };

  // Ambil tagihan berdasarkan tahun ajaran + data siswa
  const fetchTagihanByTahun = async (tahun) => {
    if (!tahun) return setTagihanList([]);
    const q = query(
      collection(db, "tagihan"),
      where("tahunAjaran", "==", tahun),
      orderBy("tanggal", "desc")
    );
    const snapshot = await getDocs(q);

    // Ambil data siswa dan gabungkan
    const listWithSiswa = await Promise.all(
      snapshot.docs.map(async (docSnap) => {
        const data = docSnap.data();
        let tanggalStr = "-";
        if (data.tanggal?.seconds) {
          tanggalStr = new Date(data.tanggal.seconds * 1000).toLocaleDateString(
            "id-ID",
            { year: "numeric", month: "long", day: "numeric" }
          );
        }

        let kelas = "-";
        let jurusan = "-";
        if (data.studentUID) {
          const studentSnap = await getDoc(
            doc(db, "students", data.studentUID)
          );
          if (studentSnap.exists()) {
            const studentData = studentSnap.data();
            kelas = studentData.kelas || "-";
            jurusan = studentData.jurusan || "-";
          }
        }

        return {
          id: docSnap.id,
          ...data,
          tanggal: tanggalStr,
          kelas,
          jurusan,
        };
      })
    );

    // Hanya tampilkan satu tagihan per jenis
    const uniqueTagihan = Array.from(
      new Map(listWithSiswa.map((item) => [item.jenisTagihan, item])).values()
    );

    setTagihanList(uniqueTagihan);
  };

  useEffect(() => {
    fetchTahunAjaran();
  }, []);

  useEffect(() => {
    fetchTagihanByTahun(selectedTahun);
  }, [selectedTahun]);

  return (
    <div
      style={{
        padding: "0px 20px",
        backgroundColor: "#0C0C0C",
        minHeight: "100vh",
      }}
    >
      <h2 style={{ color: "#fff", marginBottom: 15 }}>Buat Tagihan Kolektif</h2>

      {/* Tombol Buat Tagihan Baru */}
      <button
        style={{
          padding: "10px 15px",
          backgroundColor: "#0a84ff",
          border: "none",
          borderRadius: 5,
          color: "#fff",
          cursor: "pointer",
          marginBottom: 20,
        }}
        onClick={() => setShowModal(true)}
      >
        Buat Tagihan Baru
      </button>

      {/* Modal Box untuk buat tagihan */}
      {showModal && (
        <AddTagihanBox
          onClose={() => setShowModal(false)}
          refreshData={() => fetchTagihanByTahun(selectedTahun)}
        />
      )}

      {/* Dropdown Tahun Ajaran */}
      <select
        value={selectedTahun}
        onChange={(e) => setSelectedTahun(e.target.value)}
        style={{
          width: "100%",
          padding: 8,
          borderRadius: 5,
          border: "1px solid #555",
          backgroundColor: "#0C0C0C",
          color: "#eee",
          marginBottom: 20,
        }}
      >
        <option value="">-- Pilih Tahun Ajaran --</option>
        {tahunList.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>

      {/* Daftar Tagihan */}
      <div
        style={{
          backgroundColor: "#0C0C0C",
          padding: 20,
          borderRadius: 10,
          boxShadow: "0 0 10px rgba(0,0,0,0.3)",
          border: "1px solid #555",
        }}
      >
        {tagihanList.length === 0 ? (
          <p style={{ color: "#ccc", fontStyle: "italic" }}>
            Tidak ada tagihan pada tahun ajaran ini.
          </p>
        ) : (
          <ul style={{ listStyle: "none", paddingLeft: 0 }}>
            {tagihanList.map((item) => (
              <li
                key={item.id}
                style={{
                  backgroundColor: "#333",
                  padding: "12px 15px",
                  borderRadius: 6,
                  marginBottom: 10,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <strong>{item.jenisTagihan}</strong> - Rp{" "}
                  {item.jumlah.toLocaleString()} | Kelas: {item.kelas} |
                  Jurusan: {item.jurusan} | Tanggal: {item.tanggal}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
