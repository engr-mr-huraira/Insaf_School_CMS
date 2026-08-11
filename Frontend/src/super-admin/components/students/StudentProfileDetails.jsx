function ProfileField({ label, value, dark = false, className = "", align = "left" }) {
  const alignClass = align === "center" ? "text-center" : align === "right" ? "text-right" : "text-left";
  return (
    <div className={`${alignClass} ${className}`.trim()}>
      <p className={`text-xs ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>{label}</p>
      <p className={`font-medium ${dark ? "text-white" : "text-slate-800"}`}>{value || "-"}</p>
    </div>
  );
}

export function StudentProfileHeaderMeta({ student, dark = false }) {
  const classSection = [student?.className, student?.section || "A"].filter(Boolean).join(" - ") || "-";
  const rollNo = student?.rollNumber || "-";

  return (
    <div
      className={`mt-4 grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-3 sm:items-start ${
        dark ? "border-white/[0.06]" : "border-slate-100"
      }`}
    >
      <ProfileField label="Student Mobile" value={student?.phoneNumber} dark={dark} align="left" />
      <ProfileField
        label="Student CNIC"
        value={student?.cnicBForm}
        dark={dark}
        align="center"
        className="sm:pr-12"
      />
      <ProfileField
        label="Class / Section + Roll #"
        value={`${classSection} · Roll ${rollNo}`}
        dark={dark}
        align="left"
        className="sm:pl-2"
      />
    </div>
  );
}

export default function StudentProfileDetails({ student, dark = false }) {
  if (!student) return null;

  const subjects = (student.subjects || []).length ? student.subjects.join(", ") : "-";
  const dateOfBirth = student.dateOfBirth ? new Date(student.dateOfBirth).toLocaleDateString() : "-";
  const admissionDate = student.admissionDate ? new Date(student.admissionDate).toLocaleDateString() : "-";

  return (
    <div className="modal-body-enter space-y-4 px-6 py-5 text-sm">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ProfileField label="Father Name" value={student.fatherName || student.guardianName} dark={dark} />
        <ProfileField label="Father CNIC" value={student.fatherCnic} dark={dark} />
        <ProfileField label="Call Number" value={student.guardianPhone} dark={dark} />
        <ProfileField label="WhatsApp Number" value={student.alternativePhone} dark={dark} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ProfileField label="Gender" value={student.gender} dark={dark} />
        <ProfileField label="Date of Birth" value={dateOfBirth} dark={dark} />
        <ProfileField label="Admission Date" value={admissionDate} dark={dark} />
        <ProfileField label="Father Occupation" value={student.fatherOccupation} dark={dark} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ProfileField label="Nationality" value={student.nationality || "-"} dark={dark} />
        <ProfileField label="Subjects" value={subjects} dark={dark} className="lg:col-span-3" />
      </div>

      <ProfileField label="Address" value={student.address} dark={dark} />
    </div>
  );
}
