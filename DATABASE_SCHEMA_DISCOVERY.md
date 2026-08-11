# DATABASE SCHEMA DISCOVERY

**Project:** Insaf Grammar High School — School ERP / CMS  
**Database:** MongoDB via Mongoose 8  
**Backend:** Node.js + Express 4 (`Backend/src`)  
**Audit mode:** READ-ONLY (source code inspected; no schema/API/code changes)  
**Evidence priority:** SOURCE CODE > MODELS > SERVICES/CONTROLLERS > ROUTES > FRONTEND > README  

---

## 0. Discovery method

Inspected:

- `README.md`, root/`Backend`/`Frontend` `package.json`
- All files under `Backend/src/models/` (23 model files + `baseFields.js`)
- `Backend/src/app.js`, session middleware, auth middleware
- Module routes under `Backend/src/modules/**/*.routes.js`
- Services for fees, students, attendance, academic documents, assets, purchases, payroll, school-leaving, reports, dashboard
- Grep for `mongoose.model`, `Schema`, `ref`, `populate`, `aggregate`, indexes, enums, soft-delete fields

**Total Mongoose models found:** 22  
**Shared schema mixin:** `baseFields` (not a collection)

---

## 1. High-level system understanding (from docs + code)

| Item | Finding |
|------|---------|
| Product | School ERP for Insaf Grammar High School |
| Portals | Super Admin, Finance (`ACCOUNTANT`), Teacher, Student |
| Auth | Cookie `express-session` + RBAC middleware |
| Persistence | MongoDB/Mongoose; uploads on disk |
| Campus concept | Boys / Girls (implemented inconsistently — see §15) |
| Academic session | **No dedicated AcademicSession model** — year/term/month strings only |

README is high-level only. Schema facts below are from models + services.

---

## 2. Database code inventory

### Model files (`Backend/src/models/`)

| Model export | File |
|---|---|
| `User` | `User.js` |
| `Student` | `Student.js` |
| `Admission` | `Admission.js` |
| `Attendance` | `Attendance.js` |
| `FeeAssignment` | `FeeAssignment.js` |
| `FeePayment` | `FeePayment.js` |
| `FeeRefund` | `FeeRefund.js` |
| `Fine` | `Fine.js` |
| `Payroll` | `Payroll.js` |
| `TeacherProfile` | `TeacherProfile.js` |
| `TeacherClass` | `TeacherClass.js` |
| `TeacherSyllabus` | `TeacherSyllabus.js` |
| `TeacherDutyAssignment` | `TeacherDutyAssignment.js` |
| `TeacherDailyAttendance` | `TeacherDailyAttendance.js` |
| `TeacherReport` | `TeacherReport.js` |
| `TeacherActivity` | `TeacherActivity.js` |
| `AcademicDocument` | `AcademicDocument.js` |
| `AcademicRecord` | `AcademicRecord.js` |
| `CampusTimeTable` | `CampusTimeTable.js` |
| `LeavingCertificate` | `LeavingCertificate.js` |
| `SchoolPurchase` | `SchoolPurchase.js` |
| `AssetInventory` | `AssetInventory.js` |
| `baseFields` (mixin) | `baseFields.js` |

### Shared mixin — `baseFields`

| Field | Type | Default | Index |
|-------|------|---------|-------|
| `createdBy` | String | `null` | — |
| `updatedBy` | String | `null` | — |
| `isDeleted` | Boolean | `false` | yes |

**Used by:** all 22 models above.  
**Not present:** `deletedAt`, `deletedBy` as Date/ObjectId fields.

### Session storage (NOT MongoDB)

- `express-session` default **MemoryStore**
- Session fields: `userId`, `role` only
- No `connect-mongo` / Mongo session collection found

---

## 3. Complete Mongoose model inventory

> Collection names are **Mongoose defaults** (no custom `collection:` option found). Verify in live DB if needed: UNKNOWN — VERIFY IN RUNTIME.

### 3.1 User

| | |
|--|--|
| **MODEL** | `User` |
| **FILE** | `Backend/src/models/User.js` |
| **COLLECTION** | default (`users`) |
| **PURPOSE** | Staff accounts: Super Admin, Accountant, Teacher |
| **TIMESTAMPS** | yes |
| **MIDDLEWARE** | `pre("save")` bcrypt hash when password modified |
| **METHODS** | `comparePassword` |
| **VIRTUALS** | none |

**Fields**

| Field | Type | Required | Default | Unique | Index | Ref | Enum | Notes |
|-------|------|----------|---------|--------|-------|-----|------|-------|
| fullName | String | yes | — | — | — | — | — | trim |
| email | String | yes | — | yes | yes | — | — | lowercase |
| password | String | yes | — | — | — | — | — | select:false, minlength 6 |
| role | String | — | TEACHER | — | yes | — | SUPER_ADMIN, ACCOUNTANT, TEACHER | |
| isActive | Boolean | — | true | — | yes | — | — | |
| signatureDataUrl | String | — | "" | — | — | — | — | base64 image data URL |
| + baseFields | | | | | | | | |

**USED BY:** auth, teachers, payroll, fees (receivedBy), fines, refunds, dashboards

---

### 3.2 Student

| | |
|--|--|
| **MODEL** | `Student` |
| **FILE** | `Backend/src/models/Student.js` |
| **PURPOSE** | Student master + portal credentials |
| **TIMESTAMPS** | yes |
| **INDEXES** | `{ firstName, className, isDeleted }` + field indexes |

**Key fields**

| Field | Type | Required | Default | Unique | Index | Enum | Notes |
|-------|------|----------|---------|--------|-------|------|-------|
| admissionNo | String | yes | — | yes | yes | — | business Student ID (e.g. IGS-yy-###) |
| loginId | String | — | "" | — | yes | — | portal login |
| loginPassword | String | — | "" | — | — | — | **plaintext** in DB |
| rollNumber | String | — | "" | — | yes | — | per class/section |
| firstName / lastName | String | yes | — | — | firstName | — | |
| fatherName, fatherCnic, fatherOccupation | String | — | "" | — | — | — | |
| phoneNumber, alternativePhone | String | — | "" | — | — | — | |
| maritalStatus | String | — | SINGLE | — | — | SINGLE, MARRIED, OTHER | |
| previousClass/Result* | String | — | "" | — | — | — | |
| previousResults[] | embedded | — | [] | — | — | — | class/grade/%/documentUrl |
| subjects | [String] | — | [] | — | — | — | |
| schoolLeavingCertificate / characterCertificate | String | — | "" | — | — | — | URLs/paths |
| documents[] | embedded | — | [] | — | — | — | file metadata |
| cnicBForm | String | — | "" | — | yes | — | |
| gender | String | yes | — | — | — | MALE, FEMALE, OTHER | used as campus proxy |
| dateOfBirth | Date | yes | — | — | — | — | |
| guardianName / guardianPhone | String | yes | — | — | — | — | |
| address | String | — | "" | — | — | — | |
| academicStream / streamDetail | String | — | "" | — | — | — | |
| monthlyFee, annualFee, installmentCount, admissionFee | Number | — | 0 | — | — | — | min 0 |
| admissionFeePaid | Boolean | — | false | — | — | — | |
| className | String | yes | — | — | yes | — | string class label |
| section | String | — | A | — | — | — | |
| admissionDate | Date | — | Date.now | — | yes | — | |
| nationality | String | — | "" | — | — | — | |
| studentPhotoUrl | String | — | null | — | — | — | disk URL |
| status | String | — | ACTIVE | — | yes | ACTIVE, INACTIVE | |
| enrollmentStatus | String | — | ENROLLED | — | yes | ENROLLED, LEFT_SCHOOL, TERMINATED | |
| portalAccessEnabled | Boolean | — | true | — | yes | — | |
| leftSchoolAt | Date | — | null | — | — | — | |
| lastAttendanceDate | Date | — | null | — | — | — | |
| leavingReason / terminationRemarks | String | — | "" | — | — | — | |
| + baseFields | | | | | | | |

**NO dedicated campus/branch field on Student** — campus filtering maps Boys→MALE / Girls→FEMALE.

---

### 3.3 Admission

| Field | Type | Required | Default | Unique | Index | Ref | Enum |
|-------|------|----------|---------|--------|-------|-----|------|
| studentId | ObjectId | yes | — | — | yes | Student | — |
| admissionNo | String | — | "" | partial unique | yes | — | — |
| status | String | — | APPROVED | — | yes | — | PENDING, APPROVED, REJECTED |
| remarks | String | — | null | — | — | — | — |
| + baseFields | | | | | | | |

**Indexes:** `{ createdAt:-1, status, isDeleted }`; unique partial on non-empty `admissionNo`.  
**Note:** Admission `admissionNo` (ADM-yyyy-######) is **separate** from Student `admissionNo` (IGS…).

---

### 3.4 Attendance (student daily)

| Field | Type | Required | Default | Unique | Index | Ref | Enum |
|-------|------|----------|---------|--------|-------|-----|------|
| teacherId | ObjectId | yes | — | — | yes | User | — |
| studentId | ObjectId | yes | — | — | yes | Student | — |
| className | String | yes | — | — | — | — | — |
| section | String | — | A | — | — | — | — |
| date | Date | yes | — | — | yes | — | — |
| status | String | — | PRESENT | — | yes | — | PRESENT, ABSENT, LATE, LEAVE |
| remarks | String | — | "" | — | — | — | — |
| + baseFields | | | | | | | |

**Unique:** `{ teacherId, studentId, date }` — **does not include `isDeleted`** (re-insert risk after soft delete).

**Storage strategy:** **One document per student / teacher / day**.

---

### 3.5 FeeAssignment

| Field | Type | Required | Default | Enum / Ref | Notes |
|-------|------|----------|---------|------------|-------|
| studentId | ObjectId | yes | — | ref Student | indexed |
| feeType | String | — | TUITION | TUITION, TRANSPORT, EXAM, ADMISSION, LAB, LIBRARY, SPORTS, ANNUAL, OTHER | |
| title | String | yes | — | — | |
| amount | Number | yes | — | min 0 | |
| paidAmount | Number | — | 0 | min 0 | ledger counter |
| dueDate | Date | — | null | — | |
| month | String | — | "" | — | free-text month |
| academicYear | String | — | "" | — | calendar year string |
| status | String | — | PENDING | PENDING, PARTIAL, PAID | indexed |
| + baseFields | | | | | |

---

### 3.6 FeePayment

| Field | Type | Required | Default | Unique | Ref / Enum | Notes |
|-------|------|----------|---------|--------|------------|-------|
| studentId | ObjectId | yes | — | — | Student | |
| receiptNo | String | yes | — | yes | — | RCP-${Date.now()} |
| feeType | String | — | TUITION | — | includes **FINE** (+ assignment types) | |
| amount / discount / fineAmount / netAmount | Number | net required | 0 | — | — | |
| assignmentIds | [ObjectId] | — | — | — | FeeAssignment | |
| fineIds | [ObjectId] | — | — | — | Fine | |
| paymentMethod | String | — | CASH | — | CASH, BANK, ONLINE, CHEQUE | |
| chequeNo / transactionRef / month / academicYear / remarks | String | — | "" | — | — | |
| paidAt | Date | — | Date.now | — | indexed | |
| receivedBy | ObjectId | yes | — | — | User | |
| + baseFields | | | | | | |

**No payment `status` field** — document existence implies received payment.

---

### 3.7 FeeRefund

| Field | Type | Required | Default | Unique | Ref / Enum |
|-------|------|----------|---------|--------|------------|
| studentId | ObjectId | yes | — | — | Student |
| paymentId | ObjectId | — | null | — | FeePayment |
| refundNo | String | yes | — | yes | REF-${Date.now()} |
| amount | Number | yes | — | — | min 0 |
| reason | String | yes | — | — | |
| refundType | String | — | FEES | — | FEES, FINE, ADMISSION, TRANSPORT, OTHER |
| refundMethod | String | — | CASH | — | CASH, BANK, ONLINE, CHEQUE |
| status | String | — | PENDING | — | PENDING, APPROVED, REJECTED, PROCESSED |
| processedAt | Date | — | null | — | |
| remarks | String | — | "" | — | |
| requestedBy | ObjectId | yes | — | — | User |
| + baseFields | | | | | |

---

### 3.8 Fine

| Field | Type | Required | Default | Enum / Ref |
|-------|------|----------|---------|------------|
| studentId | ObjectId | yes | — | Student |
| fineType | String | — | OTHER | LATE_FEE, DISCIPLINE, LIBRARY, UNIFORM, DAMAGE, ABSENCE, OTHER |
| amount | Number | yes | — | min 0 |
| reason | String | yes | — | |
| status | String | — | PENDING | PENDING, PAID, WAIVED |
| dueDate / paidAt | Date | — | null | |
| paymentMethod | String | — | NONE | CASH, BANK, ONLINE, CHEQUE, NONE |
| waivedReason | String | — | "" | |
| issuedBy | ObjectId | yes | — | User |
| + baseFields | | | | |

---

### 3.9 Payroll

| Field | Type | Required | Default | Enum / Ref | Notes |
|-------|------|----------|---------|------------|-------|
| staffId | ObjectId | yes | — | User | |
| staffName / staffRole | String | yes | — | — | **snapshot** |
| month | String | yes | — | — | month name string |
| year | Number | yes | — | — | indexed |
| basicSalary / paySalary / allowances / deductions / bonus / netSalary | Number | basic+net req | 0 | — | |
| paymentMethod | String | — | BANK | CASH, BANK, ONLINE, CHEQUE | |
| status | String | — | PENDING | **PENDING, PAID only** | display PARTIAL computed in service |
| paidAt | Date | — | null | — | |
| payslipNo | String | — | "" | indexed | |
| transactionRef | String | — | "" | — | |
| campus / department / designation / employeeCode | String | — | "" | campus indexed | campus free-text |
| remarks | String | — | "" | — | |
| processedBy | ObjectId | yes | — | User | |
| + baseFields | | | | | |

**Index:** `{ staffId, month, year, isDeleted }` — **not unique** (multiple payment rows allowed).

---

### 3.10 TeacherProfile

| Field | Type | Required | Unique | Ref | Notes |
|-------|------|----------|--------|-----|-------|
| teacherId | ObjectId | yes | yes | User | 1:1 with User |
| cnic / cnicNormalized | String | — | partial unique on cnicNormalized | — | |
| address, phoneNumber, branch, designation, qualification, expertise | String | — | — | — | branch **no enum** |
| salary | Number | — | — | — | default null |
| classInchargeClasses | [String] | — | — | — | |
| joiningDate | Date | — | — | — | |
| allowPasswordReset | Boolean | — | — | — | default true |
| loginPassword | String | — | — | — | select:false |
| documents[] | embedded | — | — | — | file metadata + uploadedAt |
| signatureDataUrl | String | — | — | — | |
| + baseFields | | | | | |

---

### 3.11 TeacherClass

| Field | Type | Required | Default | Enum / Ref |
|-------|------|----------|---------|------------|
| teacherId | ObjectId | yes | — | User |
| className | String | yes | — | — |
| branch | String | — | Girls | Girls, Boys |
| section | String | — | A | — |
| subject | String | yes | — | — |
| roomNo / schedule | String | — | "" | — |
| + baseFields | | | | |

**Index:** `{ teacherId, className, section, subject, isDeleted }` (not unique).

---

### 3.12 TeacherSyllabus

Embedded row (`_id: false`): `subject` (req), `syllabus`, `covered`.

| Field | Type | Required | Default | Enum |
|-------|------|----------|---------|------|
| teacherId | ObjectId | yes | — | ref User |
| className | String | yes | — | |
| section | String | — | A | |
| branch | String | — | Girls | Girls, Boys |
| mode | String | — | MONTHLY | MONTHLY, ANNUALLY |
| month | Number | — | null | 0–11 |
| year | Number | yes | — | |
| bookTitle | String | — | BOOKS NAME | |
| monthTitle | String | — | "" | |
| rows | [embedded] | — | [] | |
| notes | String | — | "" | |
| + baseFields | | | | |

---

### 3.13 TeacherDutyAssignment

Embedded day: `day`, `teacherId`→User, `teacherName`, `duties[{key,label,assigned}]`.

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| weekCommencing | String | yes | indexed with isDeleted |
| rows | [embedded days] | — | |
| notes / signatureTeacherName / signatureDate | String | — | text signature, not data URL |
| + baseFields | | | |

---

### 3.14 TeacherDailyAttendance

| Field | Type | Required | Default | Enum / Ref |
|-------|------|----------|---------|------------|
| teacherId | ObjectId | yes | — | User |
| date | Date | yes | — | |
| status | String | — | PRESENT | PRESENT, ABSENT, LATE, LEAVE |
| remarks | String | — | "" | |
| markedBy | ObjectId | yes | — | User |
| source | String | — | ADMIN | ADMIN, TEACHER |
| + baseFields | | | | |

**Unique:** `{ teacherId, date }` (no isDeleted partial).

---

### 3.15 TeacherReport

| Field | Type | Required | Default | Enum |
|-------|------|----------|---------|------|
| teacherId | ObjectId | yes | — | ref User |
| title / summary | String | yes | — | |
| reportType | String | — | GENERAL | ATTENDANCE, ACADEMIC, CLASS, GENERAL |
| periodFrom / periodTo | Date | — | null | |
| + baseFields | | | | |

---

### 3.16 TeacherActivity

| Field | Type | Required | Default | Enum |
|-------|------|----------|---------|------|
| teacherId | ObjectId | yes | — | User |
| action / module | String | yes | — | free-text |
| details | String | — | "" | |
| status | String | — | SUCCESS | SUCCESS, PENDING, FAILED |
| performedAt | Date | — | Date.now | indexed |
| + baseFields | | | | |

---

### 3.17 AcademicDocument

| Field | Type | Required | Default | Enum / Ref | Notes |
|-------|------|----------|---------|------------|-------|
| documentType | String | yes | — | ROLL_SLIP, DATE_SHEET, RESULT_CARD | |
| teacherId | ObjectId | yes | — | User | |
| studentId | ObjectId | yes | — | Student | |
| className | String | yes | — | — | |
| section | String | — | A | — | |
| term | String | — | "" | — | part of uniqueness |
| releaseAt / releasedAt | Date | — | null | — | schedule vs actual |
| isReleased | Boolean | — | false | — | |
| batchKey | String | — | "" | — | |
| payload | Mixed | — | {} | — | **document body snapshot** |
| + baseFields | | | | | |

**Unique partial:** `{ documentType, studentId, className, section, term }` where `isDeleted:false`.

**Payload shapes (from services):**
- ROLL_SLIP: `{ rows, term, slipType, examYear }`
- DATE_SHEET: `{ rows, term, examTerm, examStartDate, paperTime, reportingTime }`
- RESULT_CARD: `{ marks, term }`

---

### 3.18 AcademicRecord

| Field | Type | Required | Default | Ref |
|-------|------|----------|---------|-----|
| teacherId | ObjectId | yes | — | User |
| studentId | ObjectId | yes | — | Student |
| className | String | yes | — | |
| section | String | — | A | |
| subject | String | yes | — | |
| examType | String | yes | — | free-text |
| marks | Number | yes | — | min 0 |
| maxMarks | Number | yes | — | min 1 |
| grade / remarks | String | — | "" | |
| + baseFields | | | | |

**Index:** `{ teacherId, studentId, subject, examType, isDeleted }` (not unique).

---

### 3.19 CampusTimeTable

| Field | Type | Required | Unique | Enum |
|-------|------|----------|--------|------|
| branch | String | yes | yes | Girls, Boys |
| breakTime | embedded | — | — | label/start/end/afterPeriod |
| classTeachers | Map\<String\> | — | — | column→teacher name |
| periods[] | embedded | — | — | number, start, end, assignments Map |
| + baseFields | | | | |

**Embedded timetable:** periods + Maps — **not** normalized period documents.

---

### 3.20 LeavingCertificate

| Field | Type | Required | Unique | Enum / Ref | Notes |
|-------|------|----------|--------|------------|-------|
| certificateNo | String | yes | yes | — | SLC-${Date.now()} |
| studentId | ObjectId | yes | — | Student | |
| studentName | String | yes | — | — | **snapshot** |
| certificateType | String | — | LEAVING | LEAVING, CHARACTER | |
| fatherName / className / section / rollNumber | String | className yes | — | — | snapshots |
| dateOfBirth / dateOfAdmission / dateOfLeaving / lastAttendanceDate / issueDate | Date | leaving req | — | — | |
| reasonForLeaving | String | yes | — | — | |
| conduct | String | — | Good | — | |
| academicPerformance / attendanceRemarks / feesStatus / promotionStatus / academicStream / remarks | String | — | "" | — | feesStatus snapshot from pending fees |
| + baseFields | | | | | |

---

### 3.21 SchoolPurchase

| Field | Type | Required | Default | Enum |
|-------|------|----------|---------|------|
| purchaseNo | String | yes | — | unique PUR-${Date.now()} |
| date | Date | yes | — | indexed |
| branch | String | — | Boys | Boys, Girls |
| className / section | String | — | "" | indexed |
| category | String | yes | — | ASSET_CATEGORIES (24 values) |
| purchaseType | String | — | NEW_EXTRA | BROKEN_REPLACEMENT, NEW_EXTRA |
| itemName / vendor / notes | String | — | "" | |
| quantity | Number | yes | — | min 1 |
| unitCost / totalAmount | Number | — | 0 | min 0 |
| status | String | — | APPROVED | **APPROVED only** |
| syncedToAssets | Boolean | — | false | indexed |
| + baseFields | | | | |

---

### 3.22 AssetInventory

| Field | Type | Required | Default | Enum / Ref |
|-------|------|----------|---------|------------|
| branch | String | — | Boys | Boys, Girls |
| className / section | String | — | "" | |
| category | String | yes | — | ASSET_CATEGORIES |
| itemName | String | — | "" | |
| working / broken / underMaintenance / missing / replaced / totalPurchased | Number | — | 0 | min 0 |
| lastPurchaseDate | Date | — | null | |
| lastPurchaseId | ObjectId | — | null | SchoolPurchase |
| remarks | String | — | "" | |
| + baseFields | | | | |

**Unique partial:** `{ branch, className, section, category, isDeleted }` where `isDeleted:false`.

**ASSET_CATEGORIES** (from `Backend/src/constants/assetCategories.js`):  
DESKS, TABLES, CHAIRS, BENCHES, BENCHES_CHAIRS, TEACHER_TABLES, TEACHER_CHAIRS, WHITE_BOARDS, BLACK_BOARDS, FANS, BULBS, TUBE_LIGHTS, AIR_CONDITIONERS, PROJECTORS, COMPUTERS, PRINTERS, WATER_COOLERS, CCTV_CAMERAS, UPS, GENERATORS, LAB_EQUIPMENT, LIBRARY_FURNITURE, OFFICE_FURNITURE, OTHER.

---

## 4. Entities without dedicated models

| Entity / structure | Where stored | Notes |
|--------------------|--------------|-------|
| Session (`userId`, `role`) | MemoryStore | not Mongo |
| Class / Section master | **none** — free strings on Student/TeacherClass/etc. | no Class collection |
| Subject master | **none** — strings / arrays | |
| AcademicSession | **none** — `academicYear` / `term` / `year` strings | |
| Campus master | **none** — enum/string fields | |
| Fee structure / fee plan | **none** — assignments created per student | |
| Parent/Guardian account | **none** — fields on Student only | |
| Timetable period rows | Embedded in CampusTimeTable | |
| Syllabus rows | Embedded in TeacherSyllabus | |
| Duty day rows | Embedded in TeacherDutyAssignment | |
| Academic document body | `AcademicDocument.payload` Mixed | snapshot |
| Dashboard aggregates | Computed at read time | not persisted |
| Attendance % / finance summaries | Computed in services | not persisted |
| Payroll displayStatus PARTIAL | Computed | not in schema enum |

---

## 5. Relationship map

| Source | Field | Target | Relationship | Required | Evidence |
|--------|-------|--------|--------------|----------|----------|
| Admission | studentId | Student | N:1 | yes | Admission.js |
| Attendance | teacherId | User | N:1 | yes | Attendance.js |
| Attendance | studentId | Student | N:1 | yes | Attendance.js |
| FeeAssignment | studentId | Student | N:1 | yes | FeeAssignment.js |
| FeePayment | studentId | Student | N:1 | yes | FeePayment.js |
| FeePayment | assignmentIds[] | FeeAssignment | N:N | no | FeePayment.js |
| FeePayment | fineIds[] | Fine | N:N | no | FeePayment.js |
| FeePayment | receivedBy | User | N:1 | yes | FeePayment.js |
| FeeRefund | studentId | Student | N:1 | yes | FeeRefund.js |
| FeeRefund | paymentId | FeePayment | N:1 | no | FeeRefund.js |
| FeeRefund | requestedBy | User | N:1 | yes | FeeRefund.js |
| Fine | studentId | Student | N:1 | yes | Fine.js |
| Fine | issuedBy | User | N:1 | yes | Fine.js |
| Payroll | staffId | User | N:1 | yes | Payroll.js |
| Payroll | processedBy | User | N:1 | yes | Payroll.js |
| TeacherProfile | teacherId | User | 1:1 | yes | unique teacherId |
| TeacherClass | teacherId | User | N:1 | yes | TeacherClass.js |
| TeacherSyllabus | teacherId | User | N:1 | yes | TeacherSyllabus.js |
| TeacherDutyAssignment.rows | teacherId | User | N:1 | no | embedded |
| TeacherDailyAttendance | teacherId / markedBy | User | N:1 | yes | TeacherDailyAttendance.js |
| TeacherReport | teacherId | User | N:1 | yes | TeacherReport.js |
| TeacherActivity | teacherId | User | N:1 | yes | TeacherActivity.js |
| AcademicDocument | teacherId | User | N:1 | yes | AcademicDocument.js |
| AcademicDocument | studentId | Student | N:1 | yes | AcademicDocument.js |
| AcademicRecord | teacherId / studentId | User / Student | N:1 | yes | AcademicRecord.js |
| LeavingCertificate | studentId | Student | N:1 | yes | LeavingCertificate.js |
| AssetInventory | lastPurchaseId | SchoolPurchase | N:1 | no | AssetInventory.js |
| CampusTimeTable | periods/assignments | — | Embedded | — | Maps of strings |
| Student | className/section | — | Snapshot/string | yes | no Class ref |
| LeavingCertificate | studentName/feesStatus… | — | Snapshot | — | copied at issue |

---

## 6. API → database flow (module mounts)

Base path: `/api/v1`

| Mount | Module |
|-------|--------|
| `/auth` | auth |
| `/dashboard` | dashboard |
| `/admissions` | admissions |
| `/teachers` | teachers |
| `/teacher-panel` | teacher-panel |
| `/students` | students |
| `/fees` | fees |
| `/fee-refunds` | fee-refunds |
| `/fines` | fines |
| `/payroll` | payroll |
| `/reports` | reports |
| `/teacher-attendance` | teacher-attendance |
| `/school-leaving` | school-leaving |
| `/timetables` | timetables |
| `/academic-documents` | academic-documents |
| `/purchases` | purchases |
| `/assets` | assets |
| `/uploads` | static disk files |

### Representative flows

**POST `/api/v1/auth/login`**  
→ `auth.controller` → `loginUser` → `User` or `Student` find + password check → set `req.session.userId/role` → response (no new Mongo session doc)

**POST `/api/v1/fees/payments`**  
→ protect/authorize → `receivePayment` → create `FeePayment` → update `FeeAssignment.paidAmount/status` and/or `Fine.status` → return payment + slip

**POST `/api/v1/teacher-panel/attendance`**  
→ TEACHER → verify TeacherClass ownership → create `Attendance` (unique teacher+student+date)

**POST `/api/v1/academic-documents/release/result-cards`**  
→ TEACHER → upsert `AcademicDocument` per student with `payload.marks` + release flags

**POST `/api/v1/purchases`**  
→ create `SchoolPurchase` → upsert/sync `AssetInventory` quantities → `syncedToAssets=true`

**POST `/api/v1/school-leaving`**  
→ create `LeavingCertificate` (snapshots) → if LEAVING: Student INACTIVE + TERMINATED + portal off

**GET `/api/v1/reports/*`**  
→ read aggregations over Student/User/Fee*/Fine/Payroll/Attendance/Admission as per report type

---

## 7. Module-by-module database map

### Authentication
- Mongo: `User`, `Student` (portal), `TeacherProfile.signatureDataUrl`, `User.signatureDataUrl`
- Session MemoryStore: `{ userId, role }`
- Student passwords: plaintext compare
- User passwords: bcrypt

### Admissions
- Creates/links `Student` + `Admission`
- History number `ADM-{yyyy}-{seq}` on Admission
- May seed fee assignments on admission path (service/repository)

### Students
- Master in `Student`
- Soft leave via status/enrollment (prefer not isDeleted)
- Promote updates `className`/`section` strings
- Finance summary aggregates FeeAssignment/Payment/Fine/FeeRefund

### Teachers
- `User` (role TEACHER) + `TeacherProfile` + `TeacherClass` + activity logs
- Documents on disk + metadata embedded

### Attendance
- Students: `Attendance` one doc per student/day/teacher
- Teachers: `TeacherDailyAttendance` one doc per teacher/day
- Summaries computed (counts / %)

### Fees / Refunds / Fines
- Assignment ledger + Payment receipts + Fine + Refund workflows
- Payment soft-delete **does not reverse** assignment/fine ledger (risk)

### Payroll
- Rows in `Payroll`; staff snapshots; campus free-text
- PARTIAL is display-only

### Academics
- Marks: `AcademicRecord`
- Released docs: `AcademicDocument.payload` Mixed
- Syllabus embedded rows
- No Subject/Exam master collections

### Timetable
- One `CampusTimeTable` doc per branch; embedded periods + Maps

### School leaving
- `LeavingCertificate` snapshots + Student status mutation for LEAVING type

### Purchases / Assets
- Purchase creates/updates inventory buckets (working/broken/…)
- Inventory unique per branch+class+section+category

### Reports / Dashboard
- Read-only queries across collections; mostly not cached

---

## 8. Business rules (selected, code-backed)

| RULE | LOCATION | TRIGGER | PROCESS | MODELS | EDGE CASES |
|------|----------|---------|---------|--------|------------|
| Hash staff password | User.js pre-save | User save | bcrypt 10 | User | only if modified |
| Student ID IGS sequence | students.service | create student | IGS-{yy}-{###} / alt BC-… | Student | scans incl. soft-deleted |
| Admission history number | admissions.service | create | ADM-{yyyy}-{000001} | Admission | separate from Student.admissionNo |
| Roll number next | students.service | next-roll | max numeric in class+section | Student | |
| Fee status sync | fees.service | payment/update | PAID/PARTIAL/PENDING from paidAmount | FeeAssignment | overpay → PAID |
| Receive payment | fees.service | POST payments | create FeePayment; settle assignments/fines | FeePayment, FeeAssignment, Fine | multi-ID full settle; delete does not unwind |
| Soft leave student | students.service delete | DELETE student | INACTIVE + LEFT_SCHOOL + portal off | Student | keeps isDeleted false |
| Promote student/class | students.service | promote endpoints | update className via CLASS_ORDER | Student | Graduation has no next |
| Mark student attendance | teacherPanel.service | POST attendance | create Attendance | Attendance, TeacherClass | unique conflict 409 |
| Release academic docs | academicDocuments.service | release routes | upsert + payload + release flags | AcademicDocument, Student | future releaseAt hides |
| Purchase→assets sync | purchases.service | POST purchase | upsert inventory qty | SchoolPurchase, AssetInventory | BROKEN_REPLACEMENT adjusts broken |
| Leaving certificate | schoolLeaving.service | POST school-leaving | certificate + optional TERMINATED | LeavingCertificate, Student | pending fees recorded not blocked |
| Deterministic student loginPassword | students/auth services | create/login | hash from name/DOB/admission + pools | Student | plaintext storage |
| Campus filter via gender | dashboard/reports/students | ?branch= | Boys→MALE, Girls→FEMALE | Student | no Student.branch field |

---

## 9. Enum / status consistency

| Area | Model values | Service/UI notes | Status |
|------|--------------|------------------|--------|
| FeeAssignment.status | PENDING, PARTIAL, PAID | UPPERCASE in services | ALIGNED |
| Fine.status | PENDING, PAID, WAIVED | ALIGNED | ALIGNED |
| FeeRefund.status | PENDING, APPROVED, REJECTED, PROCESSED | ALIGNED | ALIGNED |
| Payroll.status | PENDING, PAID | Service computes **PARTIAL**; filters accept CLEARED / PARTIAL_PAID | **INCONSISTENCY** |
| Attendance.status | PRESENT, ABSENT, LATE, LEAVE | Frontend may lower-case for display mapping | VERIFY FRONTEND |
| Student.status | ACTIVE, INACTIVE | UI Active/Inactive labels | display only |
| SchoolPurchase.status | APPROVED only | no draft/rejected in schema | LIMITED |
| Branch defaults | Girls (TeacherClass/Syllabus) vs Boys (Assets/Purchases) | **INCONSISTENCY** |
| FeePayment.feeType includes FINE | FeeAssignment does not | intentional divergence | NOTE |

---

## 10. Validation audit

| Layer | What exists |
|-------|-------------|
| Mongoose | required, enum, min, unique, trim, minlength (password) |
| Controllers/services | role authorize; ownership checks; amount math; CNIC normalize/unique for teachers |
| Multer | photo 2MB images; teacher docs 5MB image/PDF/Word |
| Signature | must start with `data:image/` if set |
| Express | JSON/urlencoded limit 20mb (for signatures) |
| Joi/Zod | **not found** |

Phone/CNIC/email formats: mostly trim/lowercase; strong format validators **not consistently centralized** — UNKNOWN — VERIFY PER ENDPOINT.

---

## 11. Index audit

### Existing (code)

- Unique: User.email, Student.admissionNo, FeePayment.receiptNo, FeeRefund.refundNo, LeavingCertificate.certificateNo, SchoolPurchase.purchaseNo, CampusTimeTable.branch, TeacherProfile.teacherId
- Unique compounds: Attendance (teacherId,studentId,date); TeacherDailyAttendance (teacherId,date); AcademicDocument partial; AssetInventory partial; TeacherProfile.cnicNormalized partial; Admission.admissionNo partial
- Soft-delete index via baseFields.isDeleted
- Various compound query indexes (syllabus, payroll, activity, student name/class, etc.)

### Recommended (NOT created — for future design)

| Candidate | Why |
|-----------|-----|
| FeeAssignment `{ studentId, status, isDeleted }` | pending fees / portfolio |
| FeePayment `{ studentId, paidAt }` | collection reports |
| Attendance `{ studentId, date }` / `{ className, section, date }` | calendars & class reports |
| Student `{ className, section, status, isDeleted }` | roster filters |
| AcademicDocument `{ studentId, documentType, isReleased }` | student portal “my” docs |
| Soft-delete-aware unique for attendance | avoid re-mark conflicts |
| Session store externalization | not an index — infra |

---

## 12. Query performance notes

| LOCATION | PROBLEM | IMPACT | PRIORITY |
|----------|---------|--------|----------|
| Dashboard super-admin | many parallel counts + overview reuse | load spikes | HIGH |
| Reports attendance/fees | large date ranges without always-visible pagination evidence | slow reports | HIGH |
| Fee receive multi-assignment | multiple updates per payment | OK small scale | MEDIUM |
| populate chains on lists | N+1-ish risk if not lean | MEDIUM | MEDIUM |
| AcademicDocument payload Mixed | large docs in student batches | storage/IO | MEDIUM |
| Signature data URLs in User/TeacherProfile | large strings in documents | bloat | MEDIUM |
| MemoryStore sessions | restart loss; no horizontal scale | CRITICAL for prod HA | CRITICAL |

Exact pagination coverage: UNKNOWN — VERIFY EACH LIST ENDPOINT.

---

## 13. Historical / snapshot analysis

| Domain | Live ref | Snapshot | Risk if source changes |
|--------|----------|----------|------------------------|
| FeePayment | studentId, assignmentIds | amounts, feeType, receipt | Assignment amount edits after pay → inconsistency |
| FeeRefund | paymentId optional | amount/reason | |
| LeavingCertificate | studentId | name, class, feesStatus, attendance remarks | Student rename OK (snapshot) |
| Payroll | staffId | staffName, role, campus, salaries | Profile salary change does not rewrite old payslips |
| AcademicDocument | student/teacher ids | full payload Mixed | Marks edited in AcademicRecord may diverge from released card |
| Attendance | live refs | status per day | OK as event log |
| Purchase→Asset | lastPurchaseId | qty counters | Counter model — history of movements limited |

**Payment soft-delete without ledger reverse = CRITICAL financial integrity risk.**

---

## 14. Multi-campus architecture (actual)

| Aspect | Implementation |
|--------|----------------|
| Dedicated Campus collection | **No** |
| Branch on TeacherClass/Syllabus/TimeTable/Assets/Purchases | Yes (Boys/Girls enums) |
| Branch on Student | **No** — gender proxy |
| Payroll campus | Free-text string |
| TeacherProfile.branch | Free-text string |
| Defaults | Girls (classes/syllabus) vs Boys (assets/purchases) |
| Reports/dashboard branch filter | Maps to Student.gender |

**Conclusion:** Multi-campus is **partial and inconsistent** — not a first-class shared dimension.

---

## 15. Academic session architecture (actual)

| Aspect | Implementation |
|--------|----------------|
| AcademicSession model | **No** |
| Fee academicYear | String (often calendar year) |
| Syllabus year/month | Number fields |
| Document term | String in uniqueness key |
| Timetable session | **None** — one live table per branch |
| Coexistence of multiple academic years | Partial via year/term strings; no enrollment-by-session |

---

## 16. Soft delete & audit

| Feature | Present? |
|---------|----------|
| isDeleted | Yes (baseFields) |
| createdAt/updatedAt | Yes (timestamps) |
| createdBy/updatedBy | String fields (often user id string) |
| deletedAt/deletedBy | **No** |
| Immutable audit log collection | **No** (TeacherActivity is operational activity, not full audit) |
| Student leave | Status flags preferred over isDeleted |

---

## 17. File storage

| Asset | Storage | DB field |
|-------|---------|----------|
| Student photo | disk `uploads/students` | `studentPhotoUrl` |
| Teacher documents | disk `uploads/teachers/documents` | `TeacherProfile.documents[]` |
| Student documents | disk / URLs | `Student.documents[]` |
| Signatures | **Mongo string** data URL | User / TeacherProfile |
| Static serve | `/api/v1/uploads` | |

**Evidence:** Student photo controller may return `/uploads/students/...` while static mount is `/api/v1/uploads` — path mismatch risk (VERIFY FRONTEND resolve helpers).

---

## 18. External integrations

From dependencies/code inspection:

| Integration | Present? |
|-------------|----------|
| SMS | **Not found** |
| Email gateway | **Not found** |
| Payment gateway | **Not found** (methods are enums only) |
| Cloud storage | **Not found** (local disk) |
| Third-party APIs | **Not found** beyond tooling |

---

## 19. Frontend database dependency (summary)

Frontend expects:

- Session cookie auth (`withCredentials`)
- Role-based shells
- Student lists with class/section/status filters
- Fee assignments with PENDING/PARTIAL/PAID
- Attendance calendar day map keyed by date
- Academic documents via `/academic-documents/my` with payload rows/marks
- Branch query params on admin dashboards
- IDs as Mongo ObjectId strings in URLs

Nested objects commonly returned: populated Student names, Teacher panels with classes, finance summaries with arrays of fees/fines/refunds.

---

## 20. Data flow diagrams (code-confirmed)

### Student lifecycle

```mermaid
flowchart TD
  A[Admission / Create Student] --> B[Student ACTIVE ENROLLED]
  B --> C[TeacherClass assignment context]
  B --> D[Attendance daily docs]
  B --> E[FeeAssignment + FeePayment + Fine]
  B --> F[AcademicRecord + AcademicDocument release]
  B --> G{Leave path}
  G -->|DELETE soft leave| H[INACTIVE + LEFT_SCHOOL]
  G -->|LeavingCertificate LEAVING| I[INACTIVE + TERMINATED]
  F --> J[Promotion updates className]
```

### Financial lifecycle

```mermaid
flowchart TD
  FA[FeeAssignment PENDING] --> PAY[FeePayment created]
  PAY --> FA2[Assignment PAID/PARTIAL]
  FN[Fine PENDING] --> PAY
  PAY --> FN2[Fine PAID]
  PAY --> RF[FeeRefund PENDING]
  RF --> RFS[APPROVED/REJECTED/PROCESSED]
  FA2 --> REP[Reports / Finance Summary]
```

### Academic lifecycle

```mermaid
flowchart TD
  S[Student in class/section] --> TC[TeacherClass]
  TC --> ATT[Attendance]
  TC --> SYL[TeacherSyllabus embedded rows]
  TC --> AR[AcademicRecord marks]
  AR --> AD[AcademicDocument RESULT_CARD payload]
  TC --> RS[ROLL_SLIP / DATE_SHEET payloads]
  TT[CampusTimeTable embedded periods]
```

---

## 21. ER diagram (major entities)

```mermaid
erDiagram
  User ||--o| TeacherProfile : has
  User ||--o{ TeacherClass : teaches
  User ||--o{ Attendance : marks
  User ||--o{ TeacherDailyAttendance : has
  User ||--o{ Payroll : staff
  User ||--o{ FeePayment : receivedBy
  User ||--o{ Fine : issuedBy
  User ||--o{ FeeRefund : requestedBy
  User ||--o{ AcademicDocument : teacher
  User ||--o{ AcademicRecord : teacher
  User ||--o{ TeacherSyllabus : owns
  User ||--o{ TeacherReport : owns
  User ||--o{ TeacherActivity : logs

  Student ||--o{ Admission : has
  Student ||--o{ Attendance : has
  Student ||--o{ FeeAssignment : has
  Student ||--o{ FeePayment : has
  Student ||--o{ Fine : has
  Student ||--o{ FeeRefund : has
  Student ||--o{ AcademicDocument : receives
  Student ||--o{ AcademicRecord : has
  Student ||--o{ LeavingCertificate : may_have

  FeePayment }o--o{ FeeAssignment : assignmentIds
  FeePayment }o--o{ Fine : fineIds
  FeeRefund }o--o| FeePayment : paymentId
  AssetInventory }o--o| SchoolPurchase : lastPurchaseId
  CampusTimeTable ||--|| CampusTimeTable : one_per_branch
```

---

## 22. Proposed collection candidates (preliminary)

| COLLECTION | PURPOSE | CURRENT MODEL | IMPORTANT FIELDS | REFERENCES | EMBEDDED | INDEX NEEDS | HISTORICAL | CONFIDENCE |
|------------|---------|---------------|------------------|------------|----------|-------------|------------|------------|
| users | Staff accounts | User | email, role, password, signature | — | — | email unique | medium | HIGH |
| students | Student master | Student | admissionNo, class, section, status, portal | — | docs, previousResults | admissionNo, class+section+status | high | HIGH |
| admissions | Admission history | Admission | admissionNo, status | studentId | — | admissionNo partial | high | HIGH |
| attendances | Student daily attendance | Attendance | date, status | teacherId, studentId | — | student+date, class+date | high | HIGH |
| teacher_daily_attendances | Teacher attendance | TeacherDailyAttendance | date, status | teacherId | — | teacher+date | high | HIGH |
| fee_assignments | Fee ledger | FeeAssignment | amount, paidAmount, status, month, academicYear | studentId | — | student+status | high | HIGH |
| fee_payments | Receipts | FeePayment | receiptNo, netAmount | student, assignments, fines, receivedBy | — | receipt unique, student+paidAt | critical | HIGH |
| fee_refunds | Refunds | FeeRefund | refundNo, status | student, payment | — | refund unique | critical | HIGH |
| fines | Fines | Fine | amount, status | student, issuedBy | — | student+status | high | HIGH |
| payrolls | Salary rows | Payroll | month, year, net, status | staff, processedBy | snapshots | staff+month+year | high | HIGH |
| teacher_profiles | Teacher extended | TeacherProfile | cnic, docs, signature | teacherId 1:1 | documents | teacherId, cnic | medium | HIGH |
| teacher_classes | Assignments | TeacherClass | class, section, subject, branch | teacherId | — | teacher+class+section+subject | medium | HIGH |
| teacher_syllabi | Syllabus | TeacherSyllabus | mode, month, year, rows | teacherId | rows | compound uniqueness candidate | medium | HIGH |
| teacher_duty_assignments | Duties | TeacherDutyAssignment | weekCommencing, rows | embedded teacherId | rows/duties | week | medium | HIGH |
| academic_documents | Released slips/results | AcademicDocument | type, term, payload, release flags | teacher, student | payload Mixed | unique type+student+term | critical | HIGH |
| academic_records | Marks | AcademicRecord | subject, examType, marks | teacher, student | — | student+exam+subject | high | HIGH |
| campus_timetables | Weekly grid | CampusTimeTable | branch, periods | — | periods Maps | branch unique | medium | HIGH |
| leaving_certificates | Certificates | LeavingCertificate | certificateNo, type | student | snapshots | certificate unique | critical | HIGH |
| school_purchases | Purchases | SchoolPurchase | purchaseNo, category, qty | — | — | purchase unique | high | HIGH |
| asset_inventories | Inventory counters | AssetInventory | qty buckets | lastPurchaseId | — | branch+class+section+category | medium | HIGH |
| teacher_activities | Activity monitor | TeacherActivity | action, module | teacherId | — | teacher+time | low | HIGH |
| teacher_reports | Teacher reports | TeacherReport | type, summary | teacherId | — | teacher+time | low | HIGH |
| *(candidate)* classes | Class master | **NONE** | name, sections, campus, session | — | — | unique name/campus/session | high | MEDIUM — needs decision |
| *(candidate)* academic_sessions | Year/term master | **NONE** | name, start, end | — | — | unique name | high | MEDIUM — needs decision |
| *(candidate)* sessions | Auth sessions | MemoryStore | — | userId | — | — | — | HIGH need for prod |

---

## 23. Schema risks

| ID | Severity | Risk |
|----|----------|------|
| R1 | CRITICAL | Session MemoryStore — not production-safe for multi-instance |
| R2 | CRITICAL | FeePayment soft-delete does not reverse FeeAssignment/Fine ledger |
| R3 | CRITICAL | Student portal passwords stored/compared in plaintext |
| R4 | HIGH | No AcademicSession model — historical year coexistence weak |
| R5 | HIGH | Campus/branch inconsistent (gender proxy vs enums vs free-text) |
| R6 | HIGH | Attendance unique indexes ignore isDeleted |
| R7 | HIGH | Timestamp-based business IDs (RCP/REF/SLC/PUR) collision under concurrency |
| R8 | HIGH | Released AcademicDocument payload can diverge from AcademicRecord |
| R9 | HIGH | No Class/Section master — string drift |
| R10 | MEDIUM | Payroll PARTIAL/CLEARED filter vs schema enum PENDING/PAID |
| R11 | MEDIUM | Branch default Girls vs Boys inconsistency |
| R12 | MEDIUM | Large signature data URLs in Mongo documents |
| R13 | MEDIUM | Asset inventory is counter-based — limited movement history |
| R14 | MEDIUM | Student photo URL path may omit `/api/v1` prefix |
| R15 | LOW | createdBy/updatedBy are Strings not ObjectId refs |
| R16 | LOW | SchoolPurchase status enum only APPROVED |

---

## 24. Schema decisions requiring human review

1. **Introduce AcademicSession collection?** Link fees, attendance, results, timetable, enrollment.
2. **Introduce Campus + Class/Section masters?** Replace free strings / gender proxy.
3. **Attendance storage keep 1-doc-per-day** vs class-day embedded matrix for scale.
4. **Fee architecture:** immutable payment ledger + event sourcing vs current mutable paidAmount.
5. **Payment void/reversal workflow** (required if soft-delete remains).
6. **Student auth:** hash portal passwords; optionally unify with User model.
7. **Session store:** Mongo/Redis for production.
8. **AcademicDocument payload:** keep snapshot (recommended for certificates) vs live join.
9. **Asset movement history collection** vs counters only.
10. **Payroll uniqueness:** one row per staff/month/year vs multiple partial payments.
11. **Soft delete policy:** unify Student leave (LEFT_SCHOOL vs TERMINATED) and attendance unique partial filters.
12. **ID generation:** replace Date.now business numbers with atomic counters.
13. **Signatures:** keep in Mongo vs store files on disk and save paths only.
14. **Multi-campus data isolation rules** (teachers/staff/fees/assets/students).

---

## 25. Discovery summary

| Metric | Count / value |
|--------|----------------|
| Total Models | **22** |
| Total Collections (default) | **22** (+ no session collection) |
| Total Entities incl. embedded/computed | **~35+** conceptual |
| Total Relationships (ref-based) | **~30** listed |
| Total API Modules mounted | **17** route mounts |
| Total Major Business Rules documented | **14+** core |
| Total Existing Indexes (field+compound) | **~35+** declarations |
| Total Recommended Indexes | **7+** candidates |
| Total Schema Risks | **16** |
| Total Human Decisions Required | **14** |

### DATABASE READINESS (evidence-based estimates)

| Area | Readiness | Rationale |
|------|-----------|-----------|
| Entity Discovery | **92%** | All model files inventoried; Mixed payloads still opaque in places |
| Relationship Discovery | **88%** | Explicit refs mapped; string-based class/campus links are implicit |
| Business Logic Discovery | **80%** | Core fee/attendance/leave/release/purchase rules captured; not every helper audited line-by-line |
| Validation Discovery | **70%** | Schema validators known; scattered controller rules incomplete |
| MongoDB Readiness (prod schema) | **55%** | Works as app DB; missing session/year/campus masters & financial immutability |
| Index Readiness | **60%** | Basics present; report/attendance/fee query patterns need hardening |
| Historical Data Readiness | **50%** | Some snapshots exist; fee void + session history gaps |
| **Overall Schema Readiness** | **62%** | Sufficient for discovery; **not** final production schema without decisions in §24 |

---

## 26. Bottom line

This ERP’s data layer is a **working Mongoose schema set of 22 models** centered on `User`/`Student`, fee ledger documents, daily attendance documents, embedded timetable/syllabus/duty structures, and Mixed academic document payloads.

Before designing a **client-delivery production MongoDB schema**, resolve multi-campus, academic session, class masters, fee ledger immutability, auth/session hardening, and ID generation — using this document as the evidence baseline rather than the README alone.

---

*End of DATABASE_SCHEMA_DISCOVERY.md*  
*Generated from read-only codebase audit. No application code was modified.*
