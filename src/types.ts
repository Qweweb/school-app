export type UserRole =
  | 'SUPER_ADMIN'
  | 'SCHOOL_ADMIN'
  | 'ACCOUNTANT'
  | 'TEACHER'
  | 'LIBRARIAN'
  | 'RECEPTIONIST'
  | 'PARENT'
  | 'STUDENT';

export type Locale = 'en' | 'gu';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'LEAVE';

export type PaymentMethod = 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'RAZORPAY';

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  locale: Locale;
  schoolId: string | null;
}

export interface SchoolSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
  defaultLocale?: string;
  board?: string;
  code?: string;
  city?: string | null;
  state?: string | null;
  grPrefix?: string;
  receiptPrefix?: string;
  plan?: {
    name: string;
    maxStudents?: number;
    maxStaff?: number;
    priceMonthlyInr?: number;
  };
}

export interface AcademicYearSummary {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

export interface AuthMeResponse {
  user: AuthUser;
  school: SchoolSummary | null;
  isImpersonating: boolean;
  currentAcademicYear: AcademicYearSummary | null;
  featureFlags: Record<string, boolean>;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
  school: SchoolSummary | null;
  redirectTo: string;
}

export interface SchoolDashboardResponse {
  school: SchoolSummary | null;
  currentYear: AcademicYearSummary | null;
  kpis: {
    userCount: number;
    studentCount: number;
    staffCount: number;
    todayAttendancePct: number | null;
    enabledModules: number;
    totalModules: number;
    liveAdapters: number;
    deliveryLogs: number;
  };
  adapters: Array<{
    provider: string;
    mode: string;
    configuredLive: boolean;
  }>;
  recentAudits: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    actorUser?: { fullName: string } | null;
  }>;
  checklist: Array<{
    key: string;
    label: string;
    done: boolean;
  }>;
}

export interface SuperAdminOverviewResponse {
  kpis: {
    totalSchools: number;
    activeSchools: number;
    trialSchools: number;
    suspendedSchools: number;
    totalUsers: number;
    mrrInr: number;
    totalCollectedInr: number;
  };
  planBreakdown: Array<{
    name: string;
    schools: number;
    priceMonthlyInr: number;
  }>;
  growthSeries: Array<{
    month: string;
    schools: number;
    mrr: number;
    collected: number;
  }>;
  recentSchools: Array<{
    id: string;
    name: string;
    code: string;
    slug: string;
    status: string;
    board: string;
    city: string | null;
    createdAt: string;
    plan: { name: string; priceMonthlyInr: number };
    _count: { users: number };
  }>;
  recentLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    school: { name: string } | null;
    actorUser: { fullName: string } | null;
  }>;
}

export interface SuperAdminSchool {
  id: string;
  name: string;
  slug: string;
  code: string;
  board: string;
  status: string;
  city: string | null;
  state: string | null;
  email: string;
  phone: string | null;
  plan: { id: string; name: string; code: string; priceMonthlyInr: number };
  _count: { users: number; featureFlags: number };
  academicYears: Array<{ name: string }>;
}

export interface SectionItem {
  id: string;
  name: string;
  capacity?: number;
  room?: string | null;
  classTeacher?: { id?: string; fullName: string; phone?: string | null } | null;
  _count?: { students: number };
}

export interface SchoolClassItem {
  id: string;
  name: string;
  numericOrder: number;
  stream: string;
  sections: SectionItem[];
  _count?: { students: number; classSubjects: number };
}

export interface StudentRecord {
  id: string;
  grNo: string;
  rollNo: string | null;
  fullName: string;
  gender: string;
  dob: string;
  bloodGroup?: string | null;
  category?: string;
  stream?: string;
  house?: string | null;
  phone?: string | null;
  parentWhatsapp: string;
  address?: string | null;
  city?: string | null;
  status: string;
  schoolClass: { id: string; name: string; stream?: string };
  section: { id: string; name: string; classTeacher?: { fullName: string; phone?: string | null } | null };
  guardian?: { id: string; fullName: string; relation?: string | null; phone?: string | null; whatsappPhone: string; email?: string | null } | null;
  academicYear?: { name: string };
}

export interface StudentDetailResponse {
  data: StudentRecord;
  siblings: Array<{
    id: string;
    grNo: string;
    fullName: string;
    schoolClass: { name: string };
    section: { name: string };
  }>;
  attendanceSummary: {
    totalDays: number;
    presentDays: number;
    absentDays: number;
    percentage: number | null;
  };
}

export interface AttendanceRosterItem {
  id: string;
  grNo: string;
  rollNo: string | null;
  fullName: string;
  parentWhatsapp: string;
  status: AttendanceStatus;
  remarks: string;
  marked: boolean;
}

export interface StudentLeaveRecord {
  id: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  reviewNote: string | null;
  createdAt: string;
  student: {
    id: string;
    fullName: string;
    grNo: string;
    schoolClass?: { name: string };
    section?: { name: string };
  };
  requestedBy?: { fullName: string; role: string } | null;
  reviewedBy?: { fullName: string } | null;
}

export interface FeePaymentSummary {
  id: string;
  receiptNo: string;
  amountInr?: number;
  method: PaymentMethod;
  paidAt: string;
  isVoided?: boolean;
  voidReason?: string | null;
}

export interface FeeInvoiceRecord {
  id: string;
  invoiceNo: string;
  title: string;
  dueDate: string;
  subtotalInr?: number;
  discountInr?: number;
  fineInr?: number;
  gstInr?: number;
  totalInr: number;
  paidInr: number;
  status: 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  notes?: string | null;
  student?: {
    id: string;
    grNo: string;
    fullName: string;
    parentWhatsapp: string;
    schoolClass: { name: string };
    section: { name: string };
  };
  payments: FeePaymentSummary[];
}

export interface FeeInvoicesResponse {
  data: FeeInvoiceRecord[];
  summary: {
    totalCollectedInr: number;
    totalPendingInr: number;
    overdueCount: number;
    aging: {
      bucket0_30: number;
      bucket31_60: number;
      bucket60Plus: number;
    };
  };
}

export interface StaffRecord {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  roleTitle: string;
  department: string;
  qualification: string | null;
  isTeacher: boolean;
  status: string;
  joiningDate: string;
  user?: { email: string; role: string; isActive: boolean } | null;
  _count?: { homeroomSections: number; classSubjects: number };
}

export interface LeaveTypeRecord {
  id: string;
  name: string;
  code: string;
  isPaid: boolean;
  maxDaysPerYear: number;
  isActive: boolean;
}

export interface StaffLeaveRecord {
  id: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  reviewNote: string | null;
  staff: {
    id: string;
    fullName: string;
    employeeCode: string;
    department?: string;
    roleTitle?: string;
  };
  leaveType: {
    id: string;
    name: string;
    code: string;
    isPaid: boolean;
  };
  reviewedBy?: { fullName: string } | null;
}

export interface StaffLeavesResponse {
  data: StaffLeaveRecord[];
  balances: Array<{
    leaveTypeId: string;
    code: string;
    name: string;
    isPaid: boolean;
    maxDaysPerYear: number;
    usedDays: number;
    remainingDays: number;
  }>;
  myStaff: { id: string; fullName: string; employeeCode: string } | null;
  isManager: boolean;
}

export interface ExamScheduleItem {
  id?: string;
  examDate: string;
  startTime: string;
  endTime: string;
  room: string | null;
  maxMarks: number;
  passingMarks?: number;
  schoolClass?: { id: string; name: string; stream?: string };
  subject: { id?: string; name: string; code: string } | string;
  _count?: { marks: number };
}

export interface ExamRecord {
  id: string;
  name: string;
  term: string;
  boardFormat: string;
  status: string;
  startDate: string;
  endDate: string;
  academicYear: { name: string };
  schedules: ExamScheduleItem[];
}

export interface ReportCardResponse {
  school: { name: string; board: string; city: string | null };
  exam: { id: string; name: string; term: string; boardFormat: string; academicYear: string };
  student: { id: string; fullName: string; grNo: string; schoolClass: { name: string }; section: { name: string } };
  subjects: Array<{
    subjectName: string;
    subjectCode: string;
    maxMarks: number;
    passingMarks: number;
    marksObtained: number;
    isAbsent: boolean;
    percentage: number | null;
    grade: string;
    remark: string;
    teacherRemarks: string | null;
  }>;
  summary: {
    totalObtained: number;
    totalMax: number;
    percentage: number | null;
    grade: string;
    remark: string;
    rank: number | null;
    classSize: number;
  };
}

export interface BookRecord {
  id: string;
  title: string;
  author: string;
  isbn: string | null;
  publisher: string | null;
  shelfNo: string | null;
  totalCopies: number;
  availableCopies: number;
  priceInr: number;
  category?: { id: string; name: string } | null;
}

export interface BookIssueRecord {
  id: string;
  borrowerType: 'STUDENT' | 'STAFF';
  issuedAt: string;
  dueDate: string;
  returnedAt: string | null;
  status: string;
  displayStatus?: string;
  overdueDays?: number;
  estimatedFineInr?: number;
  fineInr: number;
  finePerDayInr?: number;
  book: { id?: string; title: string; author: string; isbn?: string | null; shelfNo?: string | null };
  student?: { id: string; fullName: string; grNo: string; schoolClass?: { name: string }; section?: { name: string } } | null;
  staff?: { id: string; fullName: string; employeeCode: string } | null;
}

export interface TransportRouteRecord {
  id: string;
  name: string;
  startPoint: string;
  endPoint: string;
  morningTime: string;
  afternoonTime: string;
  monthlyFeeInr: number;
  vehicle: { id: string; vehicleNo: string; driverName: string; driverPhone: string; capacity: number; status: string } | null;
  stops: Array<{ id: string; name: string; pickupTime: string; dropTime: string; sequence: number }>;
  _count?: { assignments: number };
}

export interface TransportVehicleRecord {
  id: string;
  vehicleNo: string;
  type: string;
  capacity: number;
  driverName: string;
  driverPhone: string;
  licenseNo: string | null;
  insuranceExpiry: string | null;
  status: string;
  _count?: { routes: number };
}

export interface HostelBuildingRecord {
  id: string;
  name: string;
  type: string;
  wardenName: string;
  wardenPhone: string;
  address: string | null;
  totalRooms: number;
  createdRooms: number;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
}

export interface HostelMealsResponse {
  plans: Array<{
    id: string;
    dayOfWeek: string;
    mealType: 'BREAKFAST' | 'LUNCH' | 'SNACKS' | 'DINNER';
    menuText: string;
  }>;
  date: string;
  mealType: string;
  roster: Array<{
    allocationId: string;
    studentName: string;
    grNo: string;
    building: string;
    roomNo: string;
    bedNo: string;
    served: boolean;
    notes: string;
    marked: boolean;
  }>;
}

export interface NoticeRecord {
  id: string;
  title: string;
  body: string;
  category: string;
  audience: string;
  pinned: boolean;
  publishedAt: string;
  expiresAt: string | null;
  schoolClass?: { id: string; name: string } | null;
  createdBy?: { fullName: string } | null;
}

export interface EventRecord {
  id: string;
  title: string;
  description: string | null;
  eventType: string;
  startDate: string;
  endDate: string | null;
  allDay: boolean;
  location: string | null;
}

export interface HomeworkItem {
  id: string;
  title: string;
  lessonType: string;
  description?: string | null;
  contentUrl?: string | null;
  dueDate: string | null;
  subject: { name: string; code: string };
  progress: {
    status: string;
    completed: boolean;
    grade: string | null;
    feedback: string | null;
    submissionText: string | null;
    submissionFileUrl?: string | null;
    submissionFileName?: string | null;
    submissionFile?: { id: string; originalName: string; url: string } | null;
    completedAt?: string | null;
  } | null;
}

export interface SyllabusItem {
  id: string;
  term: string;
  title: string;
  description: string | null;
  targetDate: string | null;
  status: string;
  subject: { name: string; code: string };
}

export interface TimetableSlot {
  id: string;
  dayOfWeek: string;
  periodNo: number;
  startTime: string;
  endTime: string;
  room?: string | null;
  roomNo?: string | null;
  subject: { name: string; code: string };
  teacher?: { fullName: string } | null;
}

export interface ParentChild {
  id: string;
  grNo: string;
  rollNo: string | null;
  fullName: string;
  bloodGroup: string | null;
  photoUrl: string | null;
  schoolClass: { id: string; name: string; stream: string };
  section: {
    id: string;
    name: string;
    classTeacher: { fullName: string; phone: string | null } | null;
    timetableSlots: TimetableSlot[];
  };
  attendances: Array<{ id: string; date: string; status: AttendanceStatus; remarks: string | null }>;
  attendanceSummary: { total: number; present: number; absent: number; percentage: number | null };
  leaveRequests: StudentLeaveRecord[];
  bookIssues: BookIssueRecord[];
  transport: {
    route: {
      name: string;
      morningTime: string;
      afternoonTime: string;
      vehicle: { vehicleNo: string; driverName: string; driverPhone: string } | null;
    };
    stop: { name: string; pickupTime: string; dropTime: string } | null;
  } | null;
  hostelAllocations: Array<{
    building: { name: string; wardenName: string; wardenPhone: string };
    room: { roomNo: string; floor: string | null };
  }>;
  feeInvoices: FeeInvoiceRecord[];
  reportCards: Array<{
    examId: string;
    examName: string;
    term: string;
    boardFormat: string;
    academicYear: string;
    subjectsCount: number;
    obtained: number;
    max: number;
    percentage: number | null;
    grade: string;
    remark: string;
  }>;
  homework: HomeworkItem[];
  syllabus: SyllabusItem[];
}

export interface ParentChildrenResponse {
  guardian: { id: string; fullName: string; whatsappPhone: string } | null;
  children: ParentChild[];
  isPreview: boolean;
}

export interface StudentPortalResponse {
  isPreview: boolean;
  today: string;
  message?: string;
  student: {
    id: string;
    grNo: string;
    rollNo: string | null;
    fullName: string;
    bloodGroup: string | null;
    photoUrl: string | null;
    className: string;
    stream: string;
    sectionName: string;
    academicYear: string;
    classTeacher: { fullName: string; phone: string | null } | null;
    guardian: { fullName: string; phone: string | null; whatsappPhone: string } | null;
  } | null;
  attendance: {
    totalDays: number;
    presentDays: number;
    absentDays: number;
    percentage: number | null;
    recent: Array<{ id: string; date: string; status: AttendanceStatus }>;
  };
  todayTimetable: TimetableSlot[];
  weeklyTimetable: TimetableSlot[];
  assignments: HomeworkItem[];
  syllabus: SyllabusItem[];
  exams: Array<{
    examId: string;
    name: string;
    term: string;
    boardFormat: string;
    academicYear: string;
    startDate: string;
    hasMarks: boolean;
    obtained: number;
    max: number;
    percentage: number | null;
    grade: string;
    schedules: Array<{
      subject: string;
      examDate: string;
      startTime: string;
      endTime: string;
      room: string | null;
      maxMarks: number;
    }>;
  }>;
  library: BookIssueRecord[];
  transport: ParentChild['transport'];
  hostel: {
    building: { name: string; wardenName: string; wardenPhone: string };
    room: { roomNo: string; floor: string | null };
  } | null;
  hostelMealsToday: Array<{
    id: string;
    dayOfWeek: string;
    mealType: string;
    menuText: string;
  }>;
  notices: NoticeRecord[];
  events: EventRecord[];
  leaveRequests: StudentLeaveRecord[];
}
