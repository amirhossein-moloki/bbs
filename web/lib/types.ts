export type UserStatus = "pending_profile" | "active" | "suspended" | "deactivated";

export type BookCondition = "new" | "good" | "fair" | "damaged";

export type BookStatus = "active" | "paused" | "removed" | "hidden";

export type Availability =
  | "available"
  | "awaiting_payment"
  | "on_loan"
  | "paused"
  | "removed";

export type RequestStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "expired"
  | "cancelled";

export type LoanStatus =
  | "awaiting_payment"
  | "awaiting_handover"
  | "active"
  | "completed"
  | "cancelled"
  | "expired";

export type PaymentStatus = "pending" | "paid" | "refunded" | "failed";

export type RefundStatus = "none" | "processing" | "refunded" | "failed";

export type DisputeType = "damage" | "loss" | "other";

export type DisputeStatus =
  | "open"
  | "under_review"
  | "resolved_no_action"
  | "resolved_compensated"
  | "closed";

export type AdminRole = "support" | "dispute_reviewer" | "admin";

export type LoanActionKey =
  | "pay"
  | "cancel"
  | "start_handover"
  | "confirm_handover"
  | "start_return"
  | "confirm_return"
  | "renew"
  | "renew_approve"
  | "renew_reject"
  | "share_phone"
  | "rate"
  | "dispute";

export interface City {
  id: number;
  name_fa: string;
}

export interface Category {
  id: number;
  name_fa: string;
}

export interface UserStats {
  completed_loans: number;
  on_time_returns: number;
  late_returns: number;
  damages: number;
  lost: number;
  avg_rating: number | null;
  rating_count: number;
}

export interface UserPublic {
  id: string;
  display_name: string;
  avatar_url: string | null;
  city: City;
  joined_at: string;
  stats: UserStats;
}

export interface UserMe extends UserPublic {
  phone: string;
  bio: string | null;
  status: UserStatus;
}

export interface AdminUser {
  id: string;
  name: string;
  phone: string;
  role: AdminRole;
}

export interface BookImage {
  id: string;
  url: string;
  is_cover: boolean;
  sort_order: number;
}

export interface BookOwnerSummary {
  id: string;
  display_name: string;
  avg_rating: number | null;
  avatar_url: string | null;
}

export interface BookCardItem {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
  condition: BookCondition;
  city: City;
  category: { id: number; name_fa: string } | null;
  duration_days: number;
  owner: BookOwnerSummary;
  availability: Availability;
  created_at: string;
}

export interface SimilarBook {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
  availability: Availability;
}

export interface BookDetail extends BookCardItem {
  description: string | null;
  translator: string | null;
  publisher: string | null;
  isbn: string | null;
  images: BookImage[];
  category_id: number | null;
  city_id: number;
  owner_public: UserPublic;
  is_owner: boolean;
  my_pending_request: { id: string; status: RequestStatus } | null;
  similar: SimilarBook[];
  status: BookStatus;
  estimated_value_irr: number | null;
  active_loan_id: string | null;
}

export interface NameSuggestion {
  id: string;
  name: string;
}

export interface WorkSuggestion {
  id: string;
  title: string;
  author: string;
  translator: string | null;
  publisher: string | null;
  isbn: string | null;
}

export interface RequestBookSummary {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
}

export interface CounterpartySummary {
  id: string;
  display_name: string;
  avatar_url: string | null;
  avg_rating: number | null;
  city: City;
}

export interface RequestItem {
  id: string;
  book: RequestBookSummary;
  counterparty: CounterpartySummary;
  status: RequestStatus;
  created_at: string;
  expires_at: string;
  loan_id: string | null;
  conversation_id: string;
  role: "owner" | "borrower";
}

export interface RequestDetail extends RequestItem {
  counterparty_stats: UserStats;
  can_accept: boolean;
  can_reject: boolean;
  can_cancel: boolean;
}

export interface LoanListItem {
  id: string;
  book: RequestBookSummary;
  counterparty: CounterpartySummary;
  role: "owner" | "borrower";
  status: LoanStatus;
  due_date: string | null;
  overdue_days: number;
  next_action: string | null;
  created_at: string;
}

export interface LoanEvent {
  id: string;
  type: string;
  title: string;
  actor: "me" | "counterparty" | "system";
  created_at: string;
}

export interface PaymentSummary {
  amount_irr: number;
  fund_share_irr: number;
  platform_share_irr: number;
  status: PaymentStatus;
  deadline_at: string | null;
  paid_at: string | null;
  reference: string | null;
}

export interface CodeState {
  kind: "handover" | "return";
  sent: boolean;
  sent_at: string | null;
  expires_at: string | null;
  attempts_left: number;
  locked: boolean;
  sent_to: "borrower" | "owner" | null;
  cooldown_ends_at: string | null;
  resends_used: number;
}

export interface LoanDisputeRef {
  id: string;
  status: DisputeStatus;
  type: DisputeType;
}

export interface LoanDetail {
  id: string;
  status: LoanStatus;
  role: "owner" | "borrower";
  book: RequestBookSummary;
  counterparty: CounterpartySummary;
  counterparty_phone: string | null;
  my_phone_shared: boolean;
  payment: PaymentSummary;
  refund_status: RefundStatus;
  due_date: string | null;
  overdue_days: number;
  handover_at: string | null;
  returned_at: string | null;
  renewal_status: "none" | "requested" | "approved" | "rejected";
  renewal_count: number;
  can_request_renewal: boolean;
  code: CodeState | null;
  events: LoanEvent[];
  actions: LoanActionKey[];
  my_rating_submitted: boolean;
  can_rate: boolean;
  dispute: LoanDisputeRef | null;
  can_create_dispute: boolean;
  conversation_id?: string | null;
  next_action: string | null;
  created_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
  hidden: boolean;
  created_at: string;
  mine: boolean;
}

export interface ConversationListItem {
  id: string;
  counterparty: CounterpartySummary;
  book_title: string;
  request_id: string;
  loan_id: string | null;
  last_message: string;
  unread_count: number;
  updated_at: string;
  writable: boolean;
}

export interface ConversationDetail {
  id: string;
  counterparty: CounterpartySummary;
  book_title: string;
  request_id: string;
  loan_id: string | null;
  writable: boolean;
  closed_reason: string | null;
  messages: Message[];
  has_more: boolean;
}

export type NotificationType =
  | "request"
  | "payment"
  | "handover"
  | "return"
  | "renewal"
  | "rating"
  | "dispute"
  | "refund"
  | "system";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  created_at: string;
  read: boolean;
  target: string | null;
}

export interface Rating {
  id: string;
  stars: number;
  comment: string | null;
  rater_name: string;
  created_at: string;
}

export interface DisputeEvidence {
  id: string;
  url: string;
  created_at: string;
}

export interface DisputeListItem {
  id: string;
  book_title: string;
  loan_id: string;
  type: DisputeType;
  status: DisputeStatus;
  created_at: string;
  decided_at: string | null;
  counterparty_name: string;
}

export interface DisputeDetail {
  id: string;
  loan_id: string;
  book_title: string;
  role: "owner" | "borrower" | "reviewer";
  type: DisputeType;
  description: string;
  status: DisputeStatus;
  created_at: string;
  updated_at: string;
  decided_at: string | null;
  decision: {
    outcome: "no_action" | "compensate";
    note: string;
    compensation_amount_irr: number | null;
  } | null;
  evidence: DisputeEvidence[];
  can_upload_evidence: boolean;
  timeline: { id: string; title: string; created_at: string }[];
}

export interface SettingsValues {
  participation_amount_irr: number;
  fund_share_percent: number;
  compensation_cap_irr: number;
  payment_deadline_hours: number;
  request_expiry_hours: number;
  active_loans_limit: number;
  renewal_days: number;
  renewal_max_count: number;
  dispute_window_days: number;
  rating_window_days: number;
  max_book_images: number;
  max_active_listings: number;
}

export type LedgerType =
  | "contribution_in"
  | "commission_in"
  | "compensation_out"
  | "refund_reversal"
  | "adjustment";

export interface LedgerEntry {
  id: string;
  ledger: "fund" | "platform";
  type: LedgerType;
  amount_irr: number;
  balance_after_irr: number;
  reference: string | null;
  note: string | null;
  actor: string;
  created_at: string;
}

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  before: string | null;
  after: string | null;
  request_id: string;
  created_at: string;
}

export interface SmsLogEntry {
  id: string;
  type: "otp" | "handover" | "return" | "other";
  status: "sent" | "failed";
  phone_masked: string;
  provider_ref: string;
  error_category: string | null;
  created_at: string;
}

export interface AdminDashboard {
  users: number;
  active_listings: number;
  requests_today: number;
  loans_by_status: Record<LoanStatus, number>;
  payments_today: number;
  refunds_pending: number;
  disputes_open: number;
  fund_balance_irr: number | null;
  platform_balance_irr: number | null;
}

export interface AdminAccountSummary {
  id: string;
  name?: string;
  role: AdminRole;
  is_active: boolean;
}

export interface AdminAccount {
  id: string;
  name: string;
  phone_masked: string;
  role: AdminRole;
  is_active: boolean;
  is_self: boolean;
  created_at: string;
}

export interface AdminUserRow {
  id: string;
  display_name: string;
  phone_masked: string;
  city: City;
  status: UserStatus;
  joined_at: string;
  loans_count: number;
  admin_account?: AdminAccountSummary | null;
}

export interface AdminUserDetail extends AdminUserRow {
  phone: string;
  bio: string | null;
  suspended_reason?: string | null;
  stats: UserStats;
  loans: { id: string; status: LoanStatus; book_title: string; created_at: string }[];
  disputes: { id: string; status: DisputeStatus; type: DisputeType; created_at: string }[];
}

export interface AdminBookRow {
  id: string;
  title: string;
  author: string;
  owner_name: string;
  owner_id: string;
  city: City;
  condition: BookCondition;
  status: BookStatus;
  created_at: string;
}

export interface AdminLoanRow {
  id: string;
  book_title: string;
  owner_name: string;
  borrower_name: string;
  status: LoanStatus;
  overdue_days: number;
  due_date: string | null;
  created_at: string;
}

export interface AdminDisputeRow {
  id: string;
  book_title: string;
  type: DisputeType;
  status: DisputeStatus;
  created_at: string;
  age_days: number;
  assignee: string | null;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; has_next: boolean };
}

export interface PublicProfile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  city: City;
  joined_at: string;
  stats: UserStats;
  ratings: Rating[];
  listings: BookCardItem[];
}

export interface AdminLoanDetail {
  id: string;
  status: LoanStatus;
  book: { id: string; title: string; author: string; cover_url: string | null; status: BookStatus };
  owner: { id: string; display_name: string; phone: string };
  borrower: { id: string; display_name: string; phone: string };
  payment: PaymentSummary;
  refund_status: RefundStatus;
  refunded_at: string | null;
  renewal_status: "none" | "requested" | "approved" | "rejected";
  renewal_count: number;
  due_date: string | null;
  overdue_days: number;
  handover_at: string | null;
  returned_at: string | null;
  created_at: string;
  cancel_reason: string | null;
  events: LoanEvent[];
  disputes: { id: string; status: DisputeStatus; type: DisputeType }[];
  code_state: {
    handover_sent: boolean;
    handover_locked: boolean;
    return_sent: boolean;
    return_locked: boolean;
  };
  can_force_cancel: boolean;
  next_action: string | null;
}

export interface AdminDisputeDetail {
  id: string;
  loan_id: string;
  book_title: string;
  loan_status: LoanStatus;
  type: DisputeType;
  description: string;
  status: DisputeStatus;
  created_at: string;
  updated_at: string;
  decided_at: string | null;
  opened_by_name: string;
  claimed_by_name: string | null;
  decision: {
    outcome: "no_action" | "compensate";
    note: string;
    compensation_amount_irr: number | null;
    payout_ref: string | null;
    payout_at: string | null;
  } | null;
  evidence: DisputeEvidence[];
  timeline: { id: string; title: string; created_at: string }[];
  owner: { id: string; display_name: string; phone: string };
  borrower: { id: string; display_name: string; phone: string };
  compensation_cap_irr: number;
  can_claim: boolean;
  can_decide: boolean;
  can_payout: boolean;
}

