"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Building2, Calendar, Plus, Trash2, CheckCircle2, ShieldAlert } from "lucide-react";
import { SessionUser } from "@/types";

export default function OrganizationAndPeriodPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [units, setUnits] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);

  // Unit Form
  const [unitCode, setUnitCode] = useState("");
  const [unitName, setUnitName] = useState("");
  const [unitCategory, setUnitCategory] = useState("UNIT");

  // Period Form
  const [periodName, setPeriodName] = useState("2027/2028");
  const [periodStart, setPeriodStart] = useState("2027-07-01");
  const [periodEnd, setPeriodEnd] = useState("2028-06-30");

  const fetchAll = async () => {
    const [oRes, pRes] = await Promise.all([
      fetch("/api/kpi/organization").then((r) => r.json()),
      fetch("/api/kpi/periods").then((r) => r.json()),
    ]);
    setUnits(oRes.units || []);
    setPeriods(pRes.data || []);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  if (!user) return null;
  if (user.role !== "SUPERADMIN") {
    return (
      <div className="p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
        <p className="text-sm font-bold text-rose-900">Hanya Superadmin yang dapat mengakses menu ini.</p>
      </div>
    );
  }

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/kpi/organization", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: unitCode, name: unitName, category: unitCategory }),
    });
    const json = await res.json();
    if (!res.ok) alert(json.message);
    else {
      setUnitCode("");
      setUnitName("");
      fetchAll();
    }
  };

  const handleDeleteUnit = async (id: string, name: string) => {
    if (!confirm(`Hapus struktur "${name}"?`)) return;
    const res = await fetch(`/api/kpi/organization?id=${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) alert(json.message);
    else fetchAll();
  };

  const handleAddPeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/kpi/periods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: periodName,
        label: `Tahun Pelajaran ${periodName}`,
        startDate: periodStart,
        endDate: periodEnd,
        isActive: false,
      }),
    });
    const json = await res.json();
    if (!res.ok) alert(json.message);
    else fetchAll();
  };

  const handleActivatePeriod = async (id: string) => {
    await fetch("/api/kpi/periods", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: true }),
    });
    fetchAll();
  };

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
          <Building2 className="w-6 h-6 text-[#005929]" />
          Struktur Organisasi & Periode Penilaian
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Kelola hierarki Bidang, Satgas, Unit Sekolah YPI THI serta Tahun Pelajaran KPI.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Periode Penilaian */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#005929] flex items-center gap-2 border-b border-gray-100 pb-3">
            <Calendar className="w-4 h-4 text-[#C6A15B]" />
            Periode Penilaian (Tahun Pelajaran)
          </h2>

          <form onSubmit={handleAddPeriod} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input
              required
              value={periodName}
              onChange={(e) => setPeriodName(e.target.value)}
              placeholder="2027/2028"
              className="px-3 py-2 rounded-xl border border-gray-200"
            />
            <input
              type="date"
              required
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200"
            />
            <input
              type="date"
              required
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200"
            />
            <button
              type="submit"
              className="px-3 py-2 bg-[#005929] hover:bg-[#00834A] text-white font-bold rounded-xl inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Buat
            </button>
          </form>

          <div className="space-y-2">
            {periods.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl bg-[#F5F7F6] border border-gray-200 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-bold text-gray-900">{p.label}</p>
                  <span className="text-[10px] text-gray-500">
                    {new Date(p.startDate).toLocaleDateString("id-ID")} –{" "}
                    {new Date(p.endDate).toLocaleDateString("id-ID")}
                  </span>
                </div>
                {p.isActive ? (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-[#005929] font-bold text-[10px] flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Aktif
                  </span>
                ) : (
                  <button
                    onClick={() => handleActivatePeriod(p.id)}
                    className="px-3 py-1 rounded-lg bg-white border border-gray-300 hover:border-[#005929] text-[11px] font-semibold"
                  >
                    Aktifkan
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Struktur Organisasi */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#005929] flex items-center gap-2 border-b border-gray-100 pb-3">
            <Building2 className="w-4 h-4 text-[#C6A15B]" />
            Struktur Organisasi (Bidang, Satgas & Unit)
          </h2>

          <form onSubmit={handleAddUnit} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input
              required
              value={unitCode}
              onChange={(e) => setUnitCode(e.target.value)}
              placeholder="Kode (SDIT_2)"
              className="px-3 py-2 rounded-xl border border-gray-200 font-mono"
            />
            <input
              required
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              placeholder="Nama Bidang / Unit"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-gray-200"
            />
            <select
              value={unitCategory}
              onChange={(e) => setUnitCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 bg-white"
            >
              <option value="UNIT">UNIT SEKOLAH</option>
              <option value="BIDANG">BIDANG</option>
              <option value="SATGAS">SATGAS</option>
              <option value="YAYASAN">YAYASAN / BPH</option>
            </select>
            <button
              type="submit"
              className="sm:col-span-4 px-4 py-2 bg-[#005929] hover:bg-[#00834A] text-white font-bold rounded-xl inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Struktur Organisasi
            </button>
          </form>

          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100 border border-gray-100 rounded-xl">
            {units.map((u) => (
              <div key={u.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs hover:bg-gray-50">
                <div>
                  <span className="font-mono text-[10px] font-bold text-[#005929] bg-emerald-50 px-1.5 py-0.5 rounded mr-2">
                    {u.code}
                  </span>
                  <span className="font-semibold text-gray-800">{u.name}</span>
                  <span className="ml-2 text-[10px] text-gray-400">({u.category})</span>
                </div>
                {u.code !== "YAYASAN" && (
                  <button
                    onClick={() => handleDeleteUnit(u.id, u.name)}
                    className="p-1 text-gray-400 hover:text-rose-600 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
