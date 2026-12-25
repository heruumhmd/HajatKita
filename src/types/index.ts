export type RoleType = "GROOM" | "BRIDE" | "COLLABORATOR";

export type TaskStatus = "TODO" | "IN_PROGRESS" | "COMPLETED";

export type TaskCategory =
  | "ADMINISTRASI_KUA"
  | "VENUE_CATERING"
  | "DEKORASI"
  | "DOKUMENTASI"
  | "BUSANA_MUA"
  | "UNDANGAN_SOUVENIR"
  | "LAINNYA";

export type ItemPriority = "MUST_HAVE" | "NICE_TO_HAVE" | "DREAM_ITEM";

export type GuestSide = "GROOM" | "BRIDE" | "BOTH";

export type RSVPStatus = "PENDING" | "CONFIRMED_ATTENDING" | "DECLINED";

export interface User {
  id: string;
  name: string;
  nickname?: string;
  email: string;
  image?: string;
  avatarCardId?: string;
  phone?: string;
  bio?: string;
  role: RoleType;
  provider?: "google" | "credentials" | "guest";
}

export interface WeddingProject {
  id: string;
  title: string;
  groomName: string;
  brideName: string;
  weddingDate: string; // ISO string or YYYY-MM-DD
  city: string;
  targetBudget: number;
  currentSavings: number;
  inviteCode: string;
  slug?: string;
  venueName?: string;
  venueAddress?: string;
  maharDetails?: string;
  waliNikah?: string;
  penghulu?: string;
  saksiNikah?: string;
  isPartnerConnected: boolean;
  primaryUserEmail?: string;
  partnerUserEmail?: string;
  partnerInfo?: {
    name: string;
    role: RoleType;
    image?: string;
    email: string;
    avatarCardId?: string;
  };
  couple?: {
    user1: {
      name: string;
      role: RoleType;
      email: string;
      avatarCardId?: string;
    };
    user2: {
      name: string;
      role: RoleType;
      email: string;
      avatarCardId?: string;
    };
  };
  version?: number;
}

export interface SavingContribution {
  id?: string;
  label: string;
  amount: number;
  percentage: number;
  color: string;
  _updatedAt?: number;
}

export type LifeSavingsCategory =
  | "RUMAH_KPR"
  | "KENDARAAN"
  | "HARI_TUA"
  | "INVESTASI"
  | "PENDIDIKAN_ANAK"
  | "HAJI_UMROH"
  | "DANA_DARURAT"
  | "LAINNYA";

export interface LifeSavingsDeposit {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  contributor: "GROOM" | "BRIDE" | "BOTH";
  notes?: string;
  receiptNumber?: string;
  _updatedAt?: number;
}

export interface LifeSavingsGoal {
  id: string;
  title: string;
  category: LifeSavingsCategory;
  targetAmount: number;
  currentAmount: number;
  targetDate?: string;
  monthlyCommitment?: number;
  instrument?: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  notes?: string;
  deposits: LifeSavingsDeposit[];
  _updatedAt?: number;
  kprDetails?: {
    propertyPrice?: number;
    downPaymentPercent?: number;
    tenorYears?: number;
    interestRatePercent?: number;
    estimatedMonthlyInstallment?: number;
  };
  educationDetails?: {
    childStage?: "PERSALINAN" | "TK" | "SD" | "SMP" | "SMA" | "KULIAH";
    yearsUntilNeeded?: number;
    estimatedFutureCost?: number;
  };
  hajjDetails?: {
    type?: "HAJI_REGULER" | "HAJI_PLUS" | "UMROH_DUO";
    personsCount?: number;
    targetPorsiCost?: number;
  };
  pensionDetails?: {
    retirementAge?: number;
    currentAge?: number;
    monthlyLivingCost?: number;
    inflationRatePercent?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  timelineTag: string; // e.g., 'H-12 Bulan', 'H-6 Bulan', 'H-3 Bulan', 'H-2 Bulan', 'H-1 Bulan'
  status: TaskStatus;
  assignedTo: string;
  dueDate?: string;
  attachmentUrl?: string;
  isOfficialKUA?: boolean;
  _updatedAt?: number;
}

export interface SeserahanItem {
  id: string;
  boxNumber: number;
  boxName: string;
  name: string;
  brand: string;
  category: string;
  estimatedPrice: number;
  actualPrice?: number;
  purchaseUrl: string;
  isPurchased: boolean;
  notes?: string;
  _updatedAt?: number;
}

export interface PostWeddingItem {
  id: string;
  name: string;
  roomCategory: string; // 'Kamar Tidur', 'Dapur', 'Ruang Keluarga', 'Elektronik'
  brand: string;
  price: number;
  purchaseUrl: string;
  priority: ItemPriority;
  isAcquired: boolean;
  isGiftClaimable: boolean;
  claimedBy?: string; // Nama teman/keluarga yang menghadiahkan
  _updatedAt?: number;
}

export interface GuestItem {
  id: string;
  name: string;
  side: GuestSide;
  category: string; // 'Keluarga Inti', 'Sahabat', 'Rekan Kantor', 'VIP'
  pax: number;
  phone: string;
  rsvpStatus: RSVPStatus;
  envelopeAmount?: number;
  giftDescription?: string;
  notes?: string;
  _updatedAt?: number;
}

export type ActivityActionType =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "LOGIN"
  | "LOGOUT"
  | "STATUS"
  | "PAYMENT"
  | "CLAIM"
  | "SYSTEM";

export type ActivityModule =
  | "AUTH"
  | "PROFILE"
  | "WEDDING"
  | "BUDGET"
  | "SAVINGS"
  | "LIFE_SAVINGS"
  | "CHECKLIST"
  | "SESERAHAN"
  | "POST_WEDDING"
  | "GUESTS"
  | "RUNDOWN"
  | "VENDORS"
  | "ADMINISTRATION"
  | "ALIGNMENT"
  | "WORKSPACE";

export interface ActivityLog {
  id: string;
  userName: string;
  userRole: RoleType;
  action: string;
  actionType?: ActivityActionType;
  module?: ActivityModule;
  details?: string;
  timeAgo: string;
  timestamp?: number;
  createdAt?: string;
}

export interface RundownItem {
  id: string;
  startTime: string;
  endTime: string;
  activity: string;
  picName: string;
  picPhone: string;
  location: string;
  phase: "Akad Nikah" | "Adat & Sungkeman" | "Resepsi Siang" | "Resepsi Malam";
  _updatedAt?: number;
}

export interface FamilyQuota {
  venueCapacity: number;
  groomQuota: number;
  brideQuota: number;
  groomParentsQuota: number;
  brideParentsQuota: number;
  costPerPax: number;
  _updatedAt?: number;
}

export interface BudgetCategory {
  id: string;
  name: string;
  allocated: number;
  spent: number;
  status: "LUNAS" | "DP_TERBAYAR" | "BELUM_BAYAR";
  vendor?: string;
  _updatedAt?: number;
}

export interface VendorStage {
  name: string;
  percentage: number;
  amount: number;
  isPaid: boolean;
  condition: string;
  _updatedAt?: number;
}

export interface VendorMilestone {
  id: string;
  vendorName: string;
  serviceType: string;
  totalContract: number;
  contactPerson?: string;
  contactPhone?: string;
  stages: VendorStage[];
  _updatedAt?: number;
}

export interface AlignmentTopic {
  id: string;
  category: "FINANCIAL" | "LIVING" | "PARENTS" | "CAREER";
  question: string;
  groomAnswer: string;
  brideAnswer: string;
  isAgreed: boolean;
  _updatedAt?: number;
  groomUpdatedAt?: number;
  brideUpdatedAt?: number;
}

export interface AdminRequirement {
  id: string;
  title: string;
  isDone: boolean;
  note?: string;
  _updatedAt?: number;
}

export interface AdminStep {
  id: string;
  stepNumber: number;
  stageName: string;
  agency: string;
  estimatedDays: string;
  cost: string;
  requirements: AdminRequirement[];
}
