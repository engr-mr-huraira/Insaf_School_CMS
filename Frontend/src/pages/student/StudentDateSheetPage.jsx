import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import api from "../../services/api/client";
import WaitingReleaseState from "../../components/ui/WaitingReleaseState";

export default function StudentDateSheetPage({ dark = false }) {
  const user = useSelector((state) => state.auth.user);
  const [dateSheet, setDateSheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const studentName = user?.fullName || `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || "Student";
  const className = `${user?.className || "-"} ${user?.section || ""}`.trim();

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get("/academic-documents/my", {
          params: { documentType: "DATE_SHEET" },
        });
        if (!cancelled) setDateSheet(data.data || null);
      } catch {
        if (!cancelled) setDateSheet(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [user?._id, user?.id]);

  const rows = Array.isArray(dateSheet?.payload?.rows) ? dateSheet.payload.rows : [];

  return (
    <section className="min-w-0 space-y-3 py-3 sm:space-y-6 sm:py-5">
      <div className="rounded-xl border border-sky-100 bg-gradient-to-r from-sky-50 via-white to-violet-50 p-3 shadow-sm sm:rounded-2xl sm:p-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-500 sm:text-[11px] sm:tracking-[0.22em]">Date Sheet</p>
        <div className="mt-1.5 flex flex-col gap-2 sm:mt-2 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className={`text-lg font-black sm:text-3xl ${dark ? "text-white" : "text-slate-950"}`}>Released Date Sheet</h1>
            <p className="mt-1 truncate text-xs font-medium text-slate-500 sm:mt-2 sm:text-sm">
              {studentName} - {className}
            </p>
          </div>
          <div className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-sky-600 shadow-sm sm:rounded-xl sm:px-4 sm:py-3 sm:text-sm">{dateSheet ? "Released" : "Waiting for release"}</div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-500 shadow-sm sm:rounded-2xl sm:p-8 sm:text-sm">Loading date sheet...</div>
      ) : dateSheet ? (
        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:rounded-2xl sm:p-5">
          <p className="text-[11px] font-bold uppercase text-slate-500 sm:text-sm">{dateSheet.term || "Exam"}</p>
          <div className="mt-2 overflow-x-auto scrollbar-hide sm:mt-4">
            <table className="w-full min-w-[480px] text-xs sm:min-w-full sm:text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-2 py-2 sm:px-4 sm:py-3">Sr.</th>
                  <th className="px-2 py-2 sm:px-4 sm:py-3">Subject</th>
                  <th className="px-2 py-2 sm:px-4 sm:py-3">Day</th>
                  <th className="px-2 py-2 sm:px-4 sm:py-3">Date</th>
                  <th className="px-2 py-2 sm:px-4 sm:py-3">Time</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const day =
                    String(row.day || "").trim() ||
                    (() => {
                      const raw = String(row.date || row.dateLabel || "").trim();
                      if (!raw) return "";
                      const iso = raw.slice(0, 10);
                      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(iso)
                        ? new Date(`${iso}T00:00:00`)
                        : new Date(raw);
                      if (Number.isNaN(parsed.getTime())) return "";
                      return parsed.toLocaleDateString("en-GB", { weekday: "long" });
                    })();
                  return (
                  <tr key={`${row.subject}-${index}`} className="border-t border-slate-100">
                    <td className="px-2 py-2 sm:px-4 sm:py-3">{index + 1}</td>
                    <td className="px-2 py-2 font-semibold sm:px-4 sm:py-3">{row.subject}</td>
                    <td className="px-2 py-2 sm:px-4 sm:py-3">{day}</td>
                    <td className="px-2 py-2 sm:px-4 sm:py-3">{row.dateLabel || row.date}</td>
                    <td className="px-2 py-2 sm:px-4 sm:py-3">{row.time}</td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <WaitingReleaseState
          accent="sky"
          title="Date sheet is not released yet"
          message="When the teacher creates and releases the date sheet, it will automatically appear here for this student portal."
        />
      )}
    </section>
  );
}
