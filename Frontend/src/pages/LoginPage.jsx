import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { login } from "../store/authSlice";
import { useAppTheme } from "../hooks/useAppTheme";

const ROLE_OPTIONS = [
  { id: "SUPER_ADMIN", label: "Super Admin" },
  { id: "ACCOUNTANT", label: "Finance Manager" },
  { id: "TEACHER", label: "Teacher" },
  { id: "STUDENT", label: "Student" },
];

const ROLE_FORM_DEFAULTS = {
  SUPER_ADMIN: {
    email: "admin@schoolerp.local",
    password: "Admin@123",
  },
  ACCOUNTANT: {
    email: "finance@schoolerp.local",
    password: "Finance@123",
  },
  TEACHER: {
    email: "teacher@schoolerp.local",
    password: "Teacher@123",
  },
  STUDENT: {
    email: "student@schoolerp.local",
    password: "Student@123",
  },
};

const SCHOOL_HIGHLIGHTS = [
  "Student records",
  "Fee and attendance",
  "Staff access",
  "Role-based security",
  "Reports and analytics",
  "Parent notifications",
];

const PRINCIPAL = {
  name: "Mr. Mudassir",
  quote: "Education is the most powerful weapon which you can use to change the world.",
};

const HIGHLIGHT_ICONS = ["users", "fees", "calendar", "staff", "shield", "chart"];

function getRoleDefaults(role) {
  return ROLE_FORM_DEFAULTS[role] || ROLE_FORM_DEFAULTS.ACCOUNTANT;
}

function SchoolLogo({ isDarkTheme, compact = false }) {
  const sizeClass = compact ? "h-10 w-10 sm:h-14 sm:w-14 lg:h-20 lg:w-20" : "h-28 w-28";

  return (
    <div className={`relative flex ${sizeClass} items-center justify-center`}>
      <img
        src="/Logo%20Insaf%20Grammar%20High%20School.png"
        alt="Insaaf Grammar High School logo"
        className="h-full w-full object-contain drop-shadow-[0_16px_30px_rgba(26,147,69,0.22)]"
      />
    </div>
  );
}

function RoleIcon({ role }) {
  if (role === "ACCOUNTANT") {
    return (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
        <path
          d="M12 3a7 7 0 0 0-7 7v4a7 7 0 0 0 14 0v-4a7 7 0 0 0-7-7Zm-3 8h6m-6 3h4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (role === "TEACHER") {
    return (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
        <path
          d="M7 20v-2a5 5 0 0 1 5-5h0a5 5 0 0 1 5 5v2M9 8a3 3 0 1 0 6 0 3 3 0 0 0-6 0ZM17 8h5M19.5 5v6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (role === "STUDENT") {
    return (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
        <path
          d="M12 3 3 8l9 5 9-5-9-5ZM5 12v4c0 2.2 3.1 4 7 4s7-1.8 7-4v-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      <path
        d="M12 3 19 6v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3Zm-2.5 9 1.7 1.7 3.5-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FeatureIcon({ type }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      {type === "fees" ? (
        <>
          <path d="M7 4h8l3 3v13H7V4Z" {...common} />
          <path d="M15 4v4h3M10 12h5M10 16h5" {...common} />
        </>
      ) : type === "calendar" ? (
        <>
          <path d="M5 6h14v14H5V6ZM8 4v4M16 4v4M5 10h14" {...common} />
          <path d="m9 15 2 2 4-5" {...common} />
        </>
      ) : type === "staff" ? (
        <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21a7 7 0 0 1 14 0" {...common} />
      ) : type === "shield" ? (
        <>
          <path d="M12 3 19 6v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3Z" {...common} />
          <path d="m9 12 2 2 4-5" {...common} />
        </>
      ) : type === "chart" ? (
        <path d="M5 19V5M5 19h14M9 16v-5M13 16V8M17 16v-8" {...common} />
      ) : (
        <>
          <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" {...common} />
          <path d="M3 20a5 5 0 0 1 10 0M11 20a5 5 0 0 1 10 0" {...common} />
        </>
      )}
    </svg>
  );
}

export default function LoginPage({ exiting = false }) {
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const [role, setRole] = useState("SUPER_ADMIN");
  const [form, setForm] = useState(() => ({ ...getRoleDefaults("SUPER_ADMIN") }));
  const [showPassword, setShowPassword] = useState(false);
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [roleAnimKey, setRoleAnimKey] = useState(0);
  const [themeSpinning, setThemeSpinning] = useState(false);
  const { isDark: isDarkTheme, toggleTheme: toggleLoginTheme } = useAppTheme();

  const accent = isDarkTheme ? "#4CAF50" : "#1A9345";
  const brandRed = isDarkTheme ? "#ef5350" : "#C8232C";
  const brandRedHover = isDarkTheme ? "#e53935" : "#A81D25";
  const inputBg = isDarkTheme ? "#1a1b26" : "#ffffff";
  const selectedRole = ROLE_OPTIONS.find((option) => option.id === role) || ROLE_OPTIONS[0];

  const handleLoginThemeToggle = () => {
    setThemeSpinning(true);
    toggleLoginTheme();
    window.setTimeout(() => setThemeSpinning(false), 520);
  };

  const onRoleChange = (nextRole) => {
    setRoleDropdownOpen(false);
    if (nextRole === role) return;
    setRoleAnimKey((key) => key + 1);
    setRole(nextRole);
    setForm(getRoleDefaults(nextRole));
    setShowPassword(false);
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    await dispatch(login({ ...form, role }));
  };

  return (
    <div
      className={`login-theme-root min-h-screen [font-family:'Manrope','Inter','Segoe_UI',Arial,sans-serif] ${
        isDarkTheme ? "dashboard-dark bg-[#0b0c15]" : "bg-[#eef8f1]"
      } ${exiting ? "login-page-exit" : ""}`}
    >
      <div className={`login-theme-root flex min-h-screen w-full overflow-hidden ${isDarkTheme ? "bg-[#0b0c15]" : "bg-white"}`}>
        <aside
          className={`relative hidden w-[52%] overflow-hidden lg:block ${
            isDarkTheme ? "bg-[#0a1a12] text-white" : "bg-[#f5faf6] text-[#0F5C2E]"
          }`}
        >
          <div className={`absolute -left-24 -top-16 h-56 w-56 rounded-full ${isDarkTheme ? "bg-[#161722]" : "bg-[#e8f5ec]"}`} />
          <div className={`absolute -bottom-28 -left-28 h-64 w-64 rounded-full ${isDarkTheme ? "bg-[#4CAF50]/15" : "bg-[#e8f5ec]"}`} />
          <div
            className={`absolute left-8 top-6 h-20 w-20 bg-[radial-gradient(circle,currentColor_1.4px,transparent_1.4px)] [background-size:14px_14px] opacity-30 ${
              isDarkTheme ? "text-slate-500" : "text-slate-300"
            }`}
          />
          <div className={`absolute right-10 top-12 h-32 w-32 rounded-full border ${isDarkTheme ? "border-white/5" : "border-green-100"}`} />
          <div
            className={`absolute right-20 bottom-28 h-28 w-28 bg-[radial-gradient(circle,currentColor_1.5px,transparent_1.5px)] [background-size:13px_13px] ${
              isDarkTheme ? "text-white/10" : "text-green-200"
            }`}
          />

          <div className="relative z-10 mx-auto flex h-full max-w-3xl translate-x-8 flex-col justify-center px-10 py-8 lg:scale-[1.1] lg:origin-center xl:translate-x-12 xl:px-12">
            <div className="flex items-center gap-6">
              <SchoolLogo isDarkTheme={isDarkTheme} />
              <div>
                <h1
                  className={`text-5xl font-semibold uppercase leading-none tracking-tight [font-family:'Montserrat','Aptos_Display','Segoe_UI',Arial,sans-serif] ${
                    isDarkTheme ? "text-white" : "text-[#0F5C2E]"
                  }`}
                >
                  Insaaf Grammar
                </h1>
                <p
                  className="mt-2 text-xl font-semibold uppercase tracking-[0.28em] [font-family:'Montserrat','Aptos_Display','Segoe_UI',Arial,sans-serif]"
                  style={{ color: brandRed }}
                >
                  High School
                </p>
                <div className={`mt-3 flex items-center gap-3 text-sm ${isDarkTheme ? "text-slate-300" : "text-slate-600"}`}>
                  <span className="h-px w-10" style={{ backgroundColor: brandRed }} />
                  <span>Learn</span>
                  <span className="h-1 w-1 rounded-full" style={{ backgroundColor: brandRed }} />
                  <span>Grow</span>
                  <span className="h-1 w-1 rounded-full" style={{ backgroundColor: brandRed }} />
                  <span>Succeed</span>
                  <span className="h-px w-10" style={{ backgroundColor: brandRed }} />
                </div>
              </div>
            </div>

            <section className="mt-8 max-w-xl">
              <h2 className={`text-sm font-extrabold uppercase tracking-wide ${isDarkTheme ? "text-white" : "text-[#0F5C2E]"}`}>
                About Our School
              </h2>
              <div className="mt-1 h-1 w-14 rounded-full" style={{ backgroundColor: brandRed }} />
              <p className={`mt-4 max-w-xl text-base leading-8 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
                At Insaaf Grammar High School, we nurture young minds with quality
                education, strong values, and modern learning environments to help
                every student shine and succeed in life.
              </p>
            </section>

            <ul className="mt-7 grid max-w-2xl grid-cols-1 gap-x-12 gap-y-4 sm:grid-cols-2">
              {SCHOOL_HIGHLIGHTS.map((item, index) => (
                <li
                  key={item}
                  className={`flex items-center gap-3 text-lg font-semibold leading-6 ${
                    isDarkTheme ? "text-slate-100" : "text-[#0F5C2E]"
                  }`}
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <FeatureIcon type={HIGHLIGHT_ICONS[index % HIGHLIGHT_ICONS.length]} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <div className="ml-auto mt-20 max-w-xl xl:mt-24">
              <div className="flex items-center gap-7">
                <div
                  className={`relative h-40 w-40 shrink-0 overflow-hidden rounded-full bg-[#e8f5ec] shadow-[0_18px_36px_rgba(15,23,42,0.18)] ring-4 ${
                    isDarkTheme ? "ring-[#4CAF50]/60" : "ring-[#C8232C]"
                  }`}
                >
                  <img
                    src="/principal-profile.jpg"
                    alt={`${PRINCIPAL.name} profile`}
                    className="absolute inset-0 z-10 h-full w-full object-cover"
                  />
                  <div className="absolute left-1/2 top-8 h-14 w-14 -translate-x-1/2 rounded-full bg-[#9b6b50]" />
                  <div className="absolute left-1/2 top-6 h-16 w-20 -translate-x-1/2 rounded-t-full bg-slate-900" />
                  <div className="absolute bottom-0 left-1/2 h-24 w-28 -translate-x-1/2 rounded-t-[3.5rem] bg-[#0F5C2E]" />
                  <div className="absolute bottom-0 left-1/2 h-20 w-16 -translate-x-1/2 rounded-t-3xl bg-white" />
                  <div className="absolute bottom-0 left-1/2 h-20 w-7 -translate-x-1/2" style={{ backgroundColor: brandRed }} />
                </div>
                <div className="max-w-md">
                  <p className="text-sm font-extrabold uppercase tracking-wide" style={{ color: brandRed }}>
                    Principal
                  </p>
                  <h2 className={`mt-2 text-3xl font-bold ${isDarkTheme ? "text-white" : "text-[#0F5C2E]"}`}>{PRINCIPAL.name}</h2>
                  <div className="my-3 h-px w-28" style={{ backgroundColor: brandRed }} />
                  <p className={`text-base leading-7 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
                    <span className="mr-2 text-3xl font-serif leading-none" style={{ color: brandRed }}>
                      &ldquo;
                    </span>
                    {PRINCIPAL.quote}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <main
          className={`login-theme-root relative flex w-full flex-col items-center justify-center overflow-hidden px-4 py-3 sm:px-6 sm:py-6 lg:w-[48%] lg:px-10 lg:py-10 ${
            isDarkTheme ? "bg-[#0b0c15]" : "bg-white"
          }`}
        >
          <button
            type="button"
            onClick={handleLoginThemeToggle}
            className={`absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full border transition sm:right-4 sm:top-4 sm:h-9 sm:w-9 lg:right-6 lg:top-6 lg:h-11 lg:w-11 ${
              themeSpinning ? "theme-toggle-spin" : ""
            } ${
              isDarkTheme
                ? "border-white/[0.06] bg-[#161722] hover:bg-white/[0.04]"
                : "border-slate-200 bg-white text-[#1A9345] shadow-sm hover:bg-green-50"
            }`}
            style={isDarkTheme ? { color: accent } : undefined}
            aria-label={isDarkTheme ? "Switch to light theme" : "Switch to dark theme"}
          >
            {isDarkTheme ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5 lg:h-6 lg:w-6" aria-hidden="true">
                <path
                  d="M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5 lg:h-6 lg:w-6" aria-hidden="true">
                <path
                  d="M20 15.5A8.2 8.2 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>

          <div
            className={`absolute -right-10 -top-10 h-28 w-28 rounded-bl-[4rem] rounded-br-[1.5rem] rounded-tl-[1.5rem] rounded-tr-[4rem] sm:-right-16 sm:-top-16 sm:h-44 sm:w-44 sm:rounded-bl-[7rem] sm:rounded-br-[2.5rem] sm:rounded-tl-[2.5rem] sm:rounded-tr-[7rem] lg:-right-24 lg:-top-24 lg:h-64 lg:w-64 lg:rounded-bl-[9rem] lg:rounded-br-[3rem] lg:rounded-tl-[3rem] lg:rounded-tr-[9rem] ${
              isDarkTheme ? "bg-[#161722]" : "bg-[#1A9345]"
            }`}
          />
          <div className={`absolute -bottom-16 -right-14 h-40 w-40 rounded-full sm:-bottom-24 sm:-right-20 sm:h-56 sm:w-56 lg:h-72 lg:w-72 ${isDarkTheme ? "bg-[#1a1b26]" : "bg-[#e8f5ec]"}`} />
          <div className={`absolute bottom-0 left-0 h-32 w-32 rounded-tr-full sm:h-44 sm:w-44 lg:h-56 lg:w-56 ${isDarkTheme ? "bg-[#161722]/80" : "bg-[#e8f5ec]"}`} />
          <div className={`absolute left-10 bottom-20 hidden h-44 w-44 rounded-full border sm:block ${isDarkTheme ? "border-white/5" : "border-[#1A9345]/10"}`} />
          <div className={`absolute right-10 top-40 hidden h-32 w-32 rounded-full border sm:block ${isDarkTheme ? "border-white/5" : "border-[#1A9345]/10"}`} />
          <div
            className={`absolute left-6 top-6 h-16 w-16 bg-[radial-gradient(circle,currentColor_1.5px,transparent_1.5px)] [background-size:10px_10px] sm:left-12 sm:top-12 sm:h-28 sm:w-28 sm:[background-size:13px_13px] ${
              isDarkTheme ? "text-white/10" : "text-green-200"
            }`}
          />
          <div
            className={`absolute bottom-16 right-12 hidden h-28 w-28 bg-[radial-gradient(circle,currentColor_1.5px,transparent_1.5px)] [background-size:13px_13px] sm:block ${
              isDarkTheme ? "text-white/10" : "text-green-200"
            }`}
          />

          <div className="relative z-10 w-full max-w-[500px] lg:origin-center lg:scale-[1.1]">
            <div className="mb-3 text-center sm:mb-5 lg:mb-7 lg:hidden">
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-white/90 shadow-[0_8px_18px_rgba(26,147,69,0.12)] sm:mb-3 sm:h-16 sm:w-16 sm:rounded-2xl lg:mb-4 lg:h-20 lg:w-20">
                <SchoolLogo isDarkTheme={isDarkTheme} compact />
              </div>
              <h1 className={`text-lg font-bold sm:text-xl lg:text-2xl ${isDarkTheme ? "text-white" : "text-[#0F5C2E]"}`}>Insaaf Grammar High School</h1>
            </div>

            <div className="mb-4 text-center sm:mb-6 lg:mb-8">
              <h2 className={`text-2xl font-bold sm:text-3xl lg:text-4xl ${isDarkTheme ? "text-white" : "text-[#0F5C2E]"}`}>Welcome Back!</h2>
              <p className={`mt-1 text-sm sm:mt-2 sm:text-base ${isDarkTheme ? "text-[#9e9e9e]" : "text-slate-600"}`}>Please sign in to continue</p>
              <div className="mx-auto mt-2 h-1 w-10 rounded-full sm:mt-4 sm:w-12" style={{ backgroundColor: brandRed }} />
            </div>

            <div className="relative z-40 mb-3 sm:mb-5">
              <p className={`mb-1.5 text-sm font-semibold sm:mb-2 sm:text-base ${isDarkTheme ? "text-slate-200" : "text-slate-800"}`}>Login as:</p>
              <div
                key={`role-switch-${roleAnimKey}`}
                className="login-role-enter relative"
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    setRoleDropdownOpen(false);
                  }
                }}
              >
                <button
                  type="button"
                  onClick={() => setRoleDropdownOpen((value) => !value)}
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-sm font-semibold transition sm:gap-3 sm:px-5 sm:py-4 sm:text-base ${
                    isDarkTheme
                      ? "border-white/[0.06] bg-[#161722] text-white hover:bg-white/[0.04]"
                      : "border-slate-200 bg-white text-slate-900 shadow-sm hover:border-green-200 hover:bg-slate-50"
                  }`}
                  aria-expanded={roleDropdownOpen}
                  aria-haspopup="listbox"
                >
                  <span className="flex min-w-0 items-center gap-2 sm:gap-3">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white sm:h-10 sm:w-10"
                      style={{ backgroundColor: accent }}
                    >
                      <RoleIcon role={selectedRole.id} />
                    </span>
                    <span className="min-w-0 truncate">{selectedRole.label}</span>
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    className={`h-5 w-5 shrink-0 transition-transform duration-300 ${roleDropdownOpen ? "rotate-180" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

                {roleDropdownOpen ? (
                  <div
                    className={`login-role-menu absolute left-0 right-0 top-[calc(100%+0.5rem)] z-[80] overflow-hidden rounded-2xl border p-2 shadow-2xl ${
                      isDarkTheme
                        ? "border-white/[0.06] bg-[#161722] shadow-black/35"
                        : "border-slate-200 bg-white shadow-slate-950/12"
                    }`}
                    role="listbox"
                  >
                    {ROLE_OPTIONS.map((option, index) => {
                      const active = role === option.id;
                      return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onRoleChange(option.id)}
                      className={`login-role-option flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-base font-semibold transition ${
                        active
                          ? "text-white shadow-[0_10px_20px_rgba(26,147,69,0.25)]"
                          : isDarkTheme
                            ? "text-[#9e9e9e] hover:bg-white/5"
                            : "bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                      style={{
                        ...(active ? { backgroundColor: accent } : undefined),
                        animationDelay: `${index * 55}ms`,
                      }}
                      role="option"
                      aria-selected={active}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? "bg-white/15" : isDarkTheme ? "bg-white/[0.04]" : "bg-slate-100"}`}>
                        <RoleIcon role={option.id} />
                      </span>
                      <span>{option.label}</span>
                    </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </div>

            <form onSubmit={onSubmit} className="space-y-3 sm:space-y-5" key={`login-form-${role}-${roleAnimKey}`}>
              <div className="login-field-enter login-field-enter-delay-1">
                <label htmlFor="email" className={`mb-1 block text-sm font-semibold sm:mb-2 sm:text-base ${isDarkTheme ? "text-slate-200" : "text-slate-800"}`}>
                  {role === "STUDENT" ? "Login ID" : "Email ID"}
                </label>
                <div
                  className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 transition focus-within:ring-4 sm:gap-3 sm:px-5 sm:py-4 ${
                    isDarkTheme ? "border-white/[0.06] focus-within:ring-[#4CAF50]/15" : "border-slate-300 bg-white shadow-sm focus-within:border-[#1A9345] focus-within:ring-green-100"
                  }`}
                  style={isDarkTheme ? { backgroundColor: inputBg } : undefined}
                >
                  <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-slate-400 sm:h-5 sm:w-5" aria-hidden="true">
                    <path d="M3 5h14v10H3V5Zm0 0 7 6 7-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  </svg>
                  <input
                    id="email"
                    type={role === "STUDENT" ? "text" : "email"}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    style={{
                      "--login-autofill-bg": inputBg,
                      "--login-autofill-text": isDarkTheme ? "#f8fafc" : "#020617",
                      "--login-color-scheme": isDarkTheme ? "dark" : "light",
                    }}
                    className={`login-auth-input w-full bg-transparent text-base font-semibold outline-none placeholder:text-slate-500 sm:text-lg ${
                      isDarkTheme ? "text-slate-100" : "text-slate-950"
                    }`}
                    placeholder={role === "STUDENT" ? "Enter student login ID" : "Enter your email"}
                    required
                  />
                </div>
              </div>

              <div className="login-field-enter login-field-enter-delay-2">
                <label htmlFor="password" className={`mb-1 block text-sm font-semibold sm:mb-2 sm:text-base ${isDarkTheme ? "text-slate-200" : "text-slate-800"}`}>
                  Password
                </label>
                <div
                  className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 transition focus-within:ring-4 sm:gap-3 sm:px-5 sm:py-4 ${
                    isDarkTheme ? "border-white/[0.06] focus-within:ring-[#4CAF50]/15" : "border-slate-300 bg-white shadow-sm focus-within:border-[#1A9345] focus-within:ring-green-100"
                  }`}
                  style={isDarkTheme ? { backgroundColor: inputBg } : undefined}
                >
                  <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-slate-400 sm:h-5 sm:w-5" aria-hidden="true">
                    <path
                      d="M6 9V7a4 4 0 0 1 8 0v2M5 9h10v8H5V9Z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    style={{
                      "--login-autofill-bg": inputBg,
                      "--login-autofill-text": isDarkTheme ? "#f8fafc" : "#020617",
                      "--login-color-scheme": isDarkTheme ? "dark" : "light",
                    }}
                    className={`login-auth-input w-full bg-transparent text-base font-semibold outline-none placeholder:text-slate-500 sm:text-lg ${
                      isDarkTheme ? "text-slate-100" : "text-slate-950"
                    }`}
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className={`text-slate-400 transition ${isDarkTheme ? "hover:text-[#4CAF50]" : "hover:text-[#1A9345]"}`}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
                      <path d="M2.5 10s2.5-5 7.5-5 7.5 5 7.5 5-2.5 5-7.5 5-7.5-5-7.5-5Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs sm:text-base">
                <label className={`flex items-center gap-2 ${isDarkTheme ? "text-[#9e9e9e]" : "text-slate-500"}`}>
                  <input type="checkbox" defaultChecked className="h-4 w-4 rounded border-slate-300" style={{ accentColor: accent }} />
                  Remember me
                </label>
                <button type="button" className="font-medium" style={{ color: accent }}>
                  Forgot Password?
                </button>
              </div>

              {error ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-sm font-semibold text-rose-600">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="mt-0.5 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-white transition disabled:opacity-60 sm:mt-1 sm:gap-3 sm:py-4 sm:text-base"
                style={{ backgroundColor: brandRed, boxShadow: `0 12px 22px ${isDarkTheme ? "rgba(239,83,80,0.22)" : "rgba(200,35,44,0.22)"}` }}
                onMouseEnter={(e) => {
                  if (!loading) e.currentTarget.style.backgroundColor = brandRedHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = brandRed;
                }}
              >
                {loading ? (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
                ) : (
                  <svg viewBox="0 0 20 20" className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true">
                    <path
                      d="M8 5 13 10l-5 5M3 10h10M14 4h3v12h-3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <div className="mx-auto mt-4 flex max-w-xs items-center justify-center gap-3 text-left sm:mt-8 sm:gap-4 lg:mt-12">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full sm:h-10 sm:w-10 lg:h-12 lg:w-12"
                style={{ backgroundColor: isDarkTheme ? "rgba(76,175,80,0.15)" : "#e8f5ec", color: accent }}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5 lg:h-6 lg:w-6" aria-hidden="true">
                  <path
                    d="M12 3 19 6v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3ZM9.5 12l1.8 1.8 3.7-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <p className={`text-[11px] leading-4 sm:text-sm sm:leading-6 ${isDarkTheme ? "text-[#9e9e9e]" : "text-slate-600"}`}>
                Your data is safe with us.
                <br />
                We ensure secure and reliable access.
              </p>
            </div>

          </div>
        </main>
      </div>
    </div>
  );
}
