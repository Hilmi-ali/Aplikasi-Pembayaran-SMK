import React, { useEffect, useState } from "react";
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db } from "../../firebase";

export default function KelolaBeasiswa() {
  const [siswaList, setSiswaList] = useState([]);
  const [filteredSiswa, setFilteredSiswa] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedSiswa, setSelectedSiswa] = useState("");
  const [jenis, setJenis] = useState("BOP");
  const [nominal, setNominal] = useState("");
  const [beasiswaList, setBeasiswaList] = useState([]);

  // Ambil daftar siswa
  useEffect(() => {
    const fetchSiswa = async () => {
      const q = query(collection(db, "students"), where("role", "==", "siswa"));
      const snap = await getDocs(q);
      const data = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
      setSiswaList(data);
      setFilteredSiswa(data);
    };
    fetchSiswa();
  }, []);

  // Filter siswa berdasarkan search
  useEffect(() => {
    if (!search) {
      setFilteredSiswa(siswaList);
    } else {
      const lowerSearch = search.toLowerCase();
      setFilteredSiswa(
        siswaList.filter(
          (s) =>
            s.nama.toLowerCase().includes(lowerSearch) ||
            s.nis.toLowerCase().includes(lowerSearch)
        )
      );
    }
  }, [search, siswaList]);

  // Ambil daftar beasiswa
  useEffect(() => {
    const fetchBeasiswa = async () => {
      const q = query(collection(db, "beasiswa"), orderBy("dibuat", "desc"));
      const snap = await getDocs(q);
      setBeasiswaList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    fetchBeasiswa();
  }, []);

  const handleSubmit = async () => {
    if (!selectedSiswa || !nominal) return alert("Lengkapi data!");
    const siswa = siswaList.find((s) => s.uid === selectedSiswa);

    await addDoc(collection(db, "beasiswa"), {
      studentUID: siswa.uid,
      namaSiswa: siswa.nama,
      nis: siswa.nis,
      jenisBeasiswa: jenis,
      nominal: Number(nominal),
      status: "belum_diklaim",
      dibuat: new Date(),
    });

    alert("Beasiswa berhasil ditambahkan!");
    setSelectedSiswa("");
    setNominal("");

    // Update daftar beasiswa setelah tambah
    const q = query(collection(db, "beasiswa"), orderBy("dibuat", "desc"));
    const snap = await getDocs(q);
    setBeasiswaList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  };

  return (
    <div
      style={{ padding: 20, maxWidth: 800, margin: "0 auto", color: "#fff" }}
    >
      <h2 style={{ marginBottom: 20 }}>Kelola Beasiswa</h2>

      {/* Search Siswa */}
      <input
        type="text"
        placeholder="Cari siswa (nama / NIS)..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{
          width: "100%",
          padding: 10,
          borderRadius: 8,
          border: "1px solid #555",
          marginBottom: 16,
          background: "#222",
          color: "#eee",
        }}
      />

      {/* Form Tambah Beasiswa */}
      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 24,
          background: "#1e1e1e",
          padding: 16,
          borderRadius: 12,
        }}
      >
        <select
          value={selectedSiswa}
          onChange={(e) => setSelectedSiswa(e.target.value)}
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#222",
            border: "1px solid #555",
            color: "#fff",
            flex: 2,
          }}
        >
          <option value="">Pilih Siswa</option>
          {filteredSiswa.map((s) => (
            <option key={s.uid} value={s.uid}>
              {s.nama} ({s.nis})
            </option>
          ))}
        </select>

        <select
          value={jenis}
          onChange={(e) => setJenis(e.target.value)}
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#222",
            border: "1px solid #555",
            color: "#fff",
            flex: 1,
          }}
        >
          <option value="BOP">BOP</option>
          <option value="Bansos">Bansos</option>
          <option value="Sekolah">Sekolah</option>
        </select>

        <input
          type="number"
          placeholder="Nominal"
          value={nominal}
          onChange={(e) => setNominal(e.target.value)}
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#222",
            border: "1px solid #555",
            color: "#fff",
            flex: 1,
          }}
        />

        <button
          onClick={handleSubmit}
          style={{
            padding: "10px 16px",
            borderRadius: 8,
            border: "none",
            background: "rgba(0, 36, 156, 1)",
            color: "#ffffffff",
            fontWeight: 600,
            cursor: "pointer",
            flex: 1,
          }}
        >
          Simpan
        </button>
      </div>

      {/* Daftar Beasiswa */}
      <h3 style={{ marginBottom: 12 }}>Daftar Beasiswa</h3>
      {beasiswaList.length === 0 ? (
        <p style={{ color: "#aaa" }}>Belum ada beasiswa yang dibuat.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {beasiswaList.map((b) => (
            <div
              key={b.id}
              style={{
                background: "#222",
                padding: 16,
                borderRadius: 12,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
              }}
            >
              <div>
                <p style={{ margin: 0, fontWeight: 600 }}>
                  {b.namaSiswa} ({b.nis})
                </p>
                <p style={{ margin: 2 }}>
                  Jenis: <strong>{b.jenisBeasiswa}</strong> | Nominal:{" "}
                  <strong>Rp {b.nominal.toLocaleString()}</strong>
                </p>
                <p style={{ margin: 2, fontSize: 13, color: "#bbb" }}>
                  Status: {b.status} | Dibuat:{" "}
                  {b.dibuat?.toDate
                    ? b.dibuat.toDate().toLocaleDateString("id-ID")
                    : "-"}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
