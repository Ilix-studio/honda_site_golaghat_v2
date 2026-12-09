export type SaleFormStatus =
  | "DRAFT"
  | "PENDING_FINANCE"
  | "RETURNED"
  | "FINANCE_APPROVED";

export type MembershipKey = "ew" | "amc" | "joy_club" | "rsa";

export interface VasPlanChoice {
  key: MembershipKey;
  vasId: string;
  name: string;
  years: number;
  price: number;
}

export interface SaleFormData {
  application: { application_no: string; date: string };
  customer: {
    title: string;
    name: string;
    relation_type: string;
    relation_name: string;
    village_town: string;
    post_office: string;
    police_station: string;
    district: string;
    pin_code: string;
    mobile_no: string;
    date_of_birth: string;
  };
  vehicle: {
    model: string;
    type: string;
    colour: string;
    key_no: string;
    battery_no: string;
    booklet_no: string;
    ex_showroom_price: string;
    /** Engine capacity in cc — decides which warranty / AMC plans apply. */
    cc: string;
    frame_no: string;
    engine_no: string;
  };
  insurance: {
    insurance_1_plus_5_year: boolean;
    insurance_5_year: boolean;
    /** ₹, digits only (up to 7). */
    insurance_price: string;
  };
  registration: {
    registration: boolean;
    registration_no: string;
    application_no: string;
    /** ₹, digits only (up to 7). */
    registration_price: string;
  };
  membership: { ew: boolean; amc: boolean; joy_club: boolean; rsa: boolean };
  accessories: Record<(typeof ACCESSORY_KEYS)[number], boolean>;
  /** ₹ per ticked accessory (digits, up to 7). */
  accessory_prices: Record<(typeof ACCESSORY_KEYS)[number], string>;
  /** Accessories that aren't on the checklist. */
  extra_accessories: { name: string; price: string }[];
  /** The plan chosen for each ticked membership box (name and price as stored by the server). */
  vas_plans: VasPlanChoice[];
  finance: {
    financer_name: string;
    /** Typed-in total; empty = use the calculated one (see saleTotal). */
    total_price: string;
    finance_or_cash: string;
    mode_of_payment: string;
  };
  nominee: { name: string; relation: string };
  verification: {
    pdi: string;
    executive_name: string;
    rsa_consent: boolean;
    customer_signature: string;
    dse_signature: string;
  };
}

export const ACCESSORY_KEYS = [
  "side_stand",
  "foot_rest",
  "floor_mat",
  "seat_cover",
  "helmet",
  "grip_cover",
  "body_guard",
  "engine_plate",
  "paint_protection",
  "leg_guard",
  "buzzer",
  "guard",
  "hsrp",
] as const;

export const ACCESSORY_LABELS: Record<(typeof ACCESSORY_KEYS)[number], string> = {
  side_stand: "Side stand",
  foot_rest: "Foot rest",
  floor_mat: "Floor mat",
  seat_cover: "Seat cover",
  helmet: "Helmet",
  grip_cover: "Grip cover",
  body_guard: "Body guard",
  engine_plate: "Engine plate",
  paint_protection: "Paint protection",
  leg_guard: "Leg guard",
  buzzer: "Buzzer",
  guard: "Guard",
  hsrp: "HSRP",
};

export const emptySaleForm = (): SaleFormData => ({
  application: { application_no: "", date: new Date().toISOString().slice(0, 10) },
  customer: {
    title: "",
    name: "",
    relation_type: "",
    relation_name: "",
    village_town: "",
    post_office: "",
    police_station: "",
    district: "",
    pin_code: "",
    mobile_no: "",
    date_of_birth: "",
  },
  vehicle: {
    model: "",
    type: "",
    colour: "",
    key_no: "",
    battery_no: "",
    booklet_no: "",
    ex_showroom_price: "",
    cc: "",
    frame_no: "",
    engine_no: "",
  },
  insurance: { insurance_1_plus_5_year: false, insurance_5_year: false, insurance_price: "" },
  registration: { registration: false, registration_no: "", application_no: "", registration_price: "" },
  membership: { ew: false, amc: false, joy_club: false, rsa: false },
  accessories: Object.fromEntries(ACCESSORY_KEYS.map((k) => [k, false])) as SaleFormData["accessories"],
  accessory_prices: Object.fromEntries(ACCESSORY_KEYS.map((k) => [k, ""])) as SaleFormData["accessory_prices"],
  extra_accessories: [],
  vas_plans: [],
  finance: { financer_name: "", total_price: "", finance_or_cash: "", mode_of_payment: "" },
  nominee: { name: "", relation: "" },
  verification: {
    pdi: "",
    executive_name: "",
    rsa_consent: false,
    customer_signature: "",
    dse_signature: "",
  },
});

export interface SaleForm extends SaleFormData {
  _id: string;
  branch: { _id: string; branchName: string } | string;
  createdBy: string;
  createdByName: string;
  status: SaleFormStatus;
  submittedAt?: string;
  financeReview?: {
    downPaymentAmount?: number;
    remarks?: string;
    reviewedByName?: string;
    reviewedAt?: string;
  };
  customerOtp?: {
    verifiedAt?: string;
    verifiedPhone?: string;
    /** The signature stays usable for approval until then (12 h). */
    expiresAt?: string;
  };
  stockSync?: {
    outcome: "SOLD" | "NOT_FOUND" | "ALREADY_SOLD" | "OTHER_BRANCH" | "NO_FRAME_NO";
    at: string;
  };
  deleteRequest?: {
    status: "NONE" | "REQUESTED" | "REJECTED";
    reason?: string;
    requestedByName?: string;
    requestedAt?: string;
    reviewNote?: string;
  };
  isActive?: boolean;
  /** Set when deleted; the server purges the form 30 days later. */
  deletedAt?: string;
  deletedByName?: string;
  createdAt: string;
  updatedAt: string;
}

/** Days a deleted form stays readable to admins before it is purged. */
export const DELETED_RETENTION_DAYS = 30;

export const STOCK_OUTCOME_LABEL: Record<NonNullable<SaleForm["stockSync"]>["outcome"], string> = {
  SOLD: "Marked Sold in stock",
  NOT_FOUND: "Frame no. not found in stock",
  ALREADY_SOLD: "Stock row was already sold to someone else",
  OTHER_BRANCH: "Stock row belongs to another branch",
  NO_FRAME_NO: "No frame/engine no. on the form",
};

export const STATUS_LABEL: Record<SaleFormStatus, string> = {
  DRAFT: "Draft",
  PENDING_FINANCE: "With Finance",
  RETURNED: "Returned by Finance",
  FINANCE_APPROVED: "Approved",
};

/** Sales sees an approved form as finished; everyone else sees Finance's "Approved". */
export const statusLabel = (
  status: SaleFormStatus,
  role?: string | null,
): string =>
  status === "FINANCE_APPROVED" && role === "Sales"
    ? "Complete"
    : STATUS_LABEL[status];

/** Where each role's sale-form pages live. */
export const saleFormBasePath = (role?: string | null): string => {
  switch (role) {
    case "Finance":
      return "/finance-team/sale-forms";
    case "Branch-Admin":
      return "/manager/sale-forms";
    case "Super-Admin":
      return "/admin/sale-forms";
    default:
      return "/sales/sale-forms";
  }
};

/** Ticked checklist items plus the extras, each with its name and price. */
export const accessoryLines = (
  f: Pick<SaleFormData, "accessories" | "accessory_prices" | "extra_accessories">,
): { name: string; price: string }[] => [
  ...ACCESSORY_KEYS.filter((k) => f.accessories?.[k]).map((k) => ({
    name: ACCESSORY_LABELS[k],
    price: f.accessory_prices?.[k] ?? "",
  })),
  ...(f.extra_accessories ?? []).filter((a) => a.name || a.price),
];

export const accessoryTotal = (lines: { price: string }[]): number =>
  lines.reduce((sum, a) => sum + (Number(a.price) || 0), 0);

export const formatRupees = (n: number): string => `₹${n.toLocaleString("en-IN")}`;

/** Ex-showroom price + insurance + registration + the plan of each ticked
 *  warranty / membership box + priced accessories. */
export const calculatedTotal = (f: SaleFormData): number =>
  (Number(f.vehicle.ex_showroom_price) || 0) +
  (Number(f.insurance?.insurance_price) || 0) +
  (Number(f.registration?.registration_price) || 0) +
  (f.vas_plans ?? []).filter((p) => f.membership?.[p.key]).reduce((sum, p) => sum + (p.price || 0), 0) +
  accessoryTotal(accessoryLines(f));

/** What the form is worth: Sales' own figure when they typed one, else the calculated one. */
export const saleTotal = (f: SaleFormData): number =>
  f.finance?.total_price ? Number(f.finance.total_price) || 0 : calculatedTotal(f);
