import React from "react";
import * as XLSX from "xlsx";
import {
  collection,
  addDoc,
  query,
  where,
  getDocs,
  updateDoc,
  doc,
} from "firebase/firestore";
import { db } from "../../firebase"; // sesuaikan path firebase.js

export default function ImportSiswa() {
  const handleImport = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });

        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        console.log("Data dari Excel:", jsonData);

        const studentsRef = collection(db, "students");

        for (let row of jsonData) {
          const nis = row.nis?.toString().trim();
          if (!nis) continue; // skip kalau nis kosong

          // Cek apakah siswa sudah ada berdasarkan NIS
          const q = query(studentsRef, where("nis", "==", nis));
          const snapshot = await getDocs(q);

          if (!snapshot.empty) {
            // Kalau ada → update
            const docId = snapshot.docs[0].id;
            await updateDoc(doc(db, "students", docId), {
              nama: row.nama || "",
              kelas: row.kelas || "",
              jurusan: row.jurusan || "",
              telp: row.telp?.toString() || "",
              angkatan: row.angkatan?.toString() || "",
            });
            console.log(`🔄 Update siswa NIS ${nis}`);
          } else {
            // Kalau belum ada → tambah baru
            await addDoc(studentsRef, {
              nis,
              nama: row.nama || "",
              kelas: row.kelas || "",
              jurusan: row.jurusan || "",
              telp: row.telp?.toString() || "",
              angkatan: row.angkatan?.toString() || "",
            });
            console.log(`➕ Tambah siswa baru NIS ${nis}`);
          }
        }

        alert("✅ Import selesai (update/tambah)!");
      } catch (err) {
        console.error("❌ Error import:", err);
        alert("Gagal import data. Periksa format Excel.");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div>
      <h2>Import Data Siswa</h2>
      <input type="file" accept=".xlsx, .xls" onChange={handleImport} />
    </div>
  );
}

const styles = {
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
    width: "600px",
    maxHeight: "80vh",
    overflowY: "auto",
    boxShadow: "0 0 15px rgba(10, 132, 255, 0.8)",
    color: "#eee",
  },
  dropZone: {
    border: "2px dashed #0a84ff",
    borderRadius: 10,
    padding: 40,
    textAlign: "center",
    color: "#aaa",
    cursor: "pointer",
    position: "relative",
  },
  fileInput: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    opacity: 0,
    cursor: "pointer",
  },
  button: {
    padding: "8px 14px",
    backgroundColor: "#0a84ff",
    border: "none",
    borderRadius: "5px",
    color: "#fff",
    cursor: "pointer",
  },
};
