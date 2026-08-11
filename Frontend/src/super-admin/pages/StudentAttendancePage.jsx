import StudentActivityMonitor from "../components/students/StudentActivityMonitor";

export default function StudentAttendancePage({ dark = false, onToggleTheme, branchSection = "Boys" }) {
  return <StudentActivityMonitor dark={dark} onToggleTheme={onToggleTheme} branchSection={branchSection} />;
}
