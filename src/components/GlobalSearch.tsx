"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Search, FileText, Target, Building2, User as UserIcon, X, Loader2 } from "lucide-react";

interface SearchResults {
  documents: Array<{
    id: string;
    documentNumber: string;
    title: string;
    category: string;
    status: string;
    unit?: { name: string; code: string };
  }>;
  indicators: Array<{
    id: string;
    code: string;
    name: string;
    unit?: { name: string };
  }>;
  units: Array<{ id: string; code: string; name: string; category: string }>;
  users: Array<{ id: string; name: string; email: string; role: { name: string } }>;
}

export default function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>({
    documents: [],
    indicators: [],
    units: [],
    users: [],
  });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults({ documents: [], indicators: [], units: [], users: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data);
        }
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const hasResults =
    results.documents.length > 0 ||
    results.indicators.length > 0 ||
    results.units.length > 0 ||
    results.users.length > 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-xs lg:max-w-sm">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-[#6B7280] absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Cari surat, KPI, unit, pegawai..."
          className="w-full pl-9 pr-8 py-1.5 text-xs bg-[#F5F7F6] border border-[#E5E7EB] rounded-xl text-[#1F2937] placeholder:text-[#6B7280] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30 focus:border-[#005929] transition-all"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setOpen(false);
            }}
            className="absolute right-2.5 text-gray-400 hover:text-gray-600"
            aria-label="Hapus pencarian"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 mt-2 bg-white border border-[#E5E7EB] rounded-2xl shadow-xl z-50 max-h-96 overflow-y-auto p-2 space-y-2">
          {loading ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#6B7280]">
              <Loader2 className="w-4 h-4 animate-spin text-[#005929]" />
              Mencari...
            </div>
          ) : !hasResults ? (
            <div className="py-6 text-center text-xs text-[#6B7280]">
              Tidak ada hasil untuk &ldquo;{query}&rdquo;
            </div>
          ) : (
            <>
              {results.documents.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Surat &amp; Dokumen
                  </p>
                  {results.documents.map((doc) => (
                    <Link
                      key={doc.id}
                      href="/dashboard/documents"
                      onClick={() => setOpen(false)}
                      className="flex items-start gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#E8F4ED]/60 transition-colors"
                    >
                      <FileText className="w-4 h-4 text-[#005929] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1F2937] truncate">{doc.title}</p>
                        <p className="text-[10px] text-[#6B7280] font-mono">
                          {doc.documentNumber} {doc.unit ? `• ${doc.unit.code}` : ""}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {results.indicators.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Indikator KPI
                  </p>
                  {results.indicators.map((ind) => (
                    <Link
                      key={ind.id}
                      href="/dashboard/kpi/monitoring"
                      onClick={() => setOpen(false)}
                      className="flex items-start gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#E8F4ED]/60 transition-colors"
                    >
                      <Target className="w-4 h-4 text-[#087A50] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1F2937] truncate">{ind.name}</p>
                        <p className="text-[10px] text-[#6B7280] font-mono">
                          {ind.code} {ind.unit ? `• ${ind.unit.name}` : ""}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {results.units.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Unit Kerja
                  </p>
                  {results.units.map((u) => (
                    <Link
                      key={u.id}
                      href="/dashboard/kpi"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#E8F4ED]/60 transition-colors"
                    >
                      <Building2 className="w-4 h-4 text-[#D6AD50] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1F2937] truncate">{u.name}</p>
                        <p className="text-[10px] text-[#6B7280] font-mono">{u.code}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {results.users.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Pengguna
                  </p>
                  {results.users.map((usr) => (
                    <Link
                      key={usr.id}
                      href="/dashboard/users"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#E8F4ED]/60 transition-colors"
                    >
                      <UserIcon className="w-4 h-4 text-[#3B82F6] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1F2937] truncate">{usr.name}</p>
                        <p className="text-[10px] text-[#6B7280] truncate">
                          {usr.email} • {usr.role.name}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
