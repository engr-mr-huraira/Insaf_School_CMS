import { teacherNavIconMap } from "../icons/NavIcons";

const ACTIVE_LINE = "#14a96b";

export default function TeacherNavSubmenu({
  items,
  selected,
  onSelect,
  dark = true,
  onDarkSidebar = true,
  iconMap = teacherNavIconMap,
  schoolTheme = false,
}) {
  return (
    <div className="w-full space-y-0.5 pl-4">
      {items.map((subpage) => {
        const subpageActive = selected === subpage;
        const SubIcon = iconMap[subpage];
        const isAssignedClassesPage = subpage === "Assigned Classes & Sections";

        const activeClass = schoolTheme
          ? dark
            ? "bg-transparent text-emerald-300"
            : "bg-transparent text-[#1B5E3B]"
          : onDarkSidebar || dark
            ? "bg-transparent text-white"
            : "bg-transparent text-blue-700";

        const idleClass = schoolTheme
          ? dark
            ? "bg-transparent text-slate-400 hover:text-slate-200"
            : "bg-transparent text-[#4a5568] hover:text-[#1a2e22]"
          : onDarkSidebar || dark
            ? "bg-transparent text-white/72 hover:text-white"
            : "bg-transparent text-slate-500 hover:text-slate-900";

        const iconActive = schoolTheme
          ? dark
            ? "text-emerald-300"
            : "text-[#1B5E3B]"
          : onDarkSidebar || dark
            ? "text-white"
            : "text-blue-700";

        const iconIdle = schoolTheme
          ? dark
            ? "text-slate-500"
            : "text-[#8b95a5]"
          : onDarkSidebar || dark
            ? "text-white/90"
            : "text-blue-700";

        const lineColor = schoolTheme ? ACTIVE_LINE : onDarkSidebar || dark ? "#7c4dff" : "#2563eb";

        return (
          <button
            key={subpage}
            type="button"
            onClick={() => onSelect(subpage)}
            className={`group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl px-3.5 py-2.5 text-left text-[15px] font-medium outline-none transition-all duration-200 focus:outline-none ${
              subpageActive ? activeClass : idleClass
            }`}
          >
            <span
              className={`pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-200 ${
                subpageActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
              style={{
                background: schoolTheme
                  ? dark
                    ? "linear-gradient(to top, rgba(20, 169, 107, 0.48), rgba(20, 169, 107, 0.18) 48%, rgba(20, 169, 107, 0.04) 78%, transparent 100%)"
                    : "linear-gradient(to top, rgba(20, 169, 107, 0.38), rgba(20, 169, 107, 0.14) 48%, rgba(20, 169, 107, 0.03) 78%, transparent 100%)"
                  : onDarkSidebar || dark
                    ? "linear-gradient(to top, rgba(124, 77, 255, 0.36), rgba(124, 77, 255, 0.12) 48%, rgba(124, 77, 255, 0.03) 78%, transparent 100%)"
                    : "linear-gradient(to top, rgba(37, 99, 235, 0.28), rgba(37, 99, 235, 0.1) 48%, rgba(37, 99, 235, 0.03) 78%, transparent 100%)",
              }}
              aria-hidden="true"
            />
            <span
              className={`absolute bottom-0 left-0 h-[3px] w-full rounded-t-full transition-opacity duration-200 ${
                subpageActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
              style={{ backgroundColor: lineColor }}
              aria-hidden="true"
            />
            <span className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center ${subpageActive ? iconActive : iconIdle}`}>
              {SubIcon ? <SubIcon className="h-[18px] w-[18px]" /> : null}
            </span>
            {isAssignedClassesPage ? (
              <span className="relative z-10 truncate">Assigned Classes</span>
            ) : (
              <span className="relative z-10 truncate">{subpage}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
