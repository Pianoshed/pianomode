export type Plan = {
  code: string;
  name: string;
  kind: "individual" | "institution";
  seats: number | null;
  monthly_kobo: number;
  /** Null when the plan is not sold by the day / week (institution plans). */
  daily_kobo?: number | null;
  weekly_kobo?: number | null;
  /** Prices in the other enabled currencies, in that currency's minor unit: { USD: { month: 1000, week: 350 } }.
   *  A period missing here is not sold in that currency. */
  prices?: Record<string, Partial<Record<Period, number>>>;
};
export type Period = "day" | "week" | "month";
export type PlansResponse = {
  /** The home currency (NGN). The *_kobo fields on each plan are in it. */
  currency: string;
  /** Everything a person may pay in, home currency first. */
  currencies?: string[];
  max_months: number;
  max_units?: Partial<Record<Period, number>>;
  plans: Plan[];
};

export type Entitlement = {
  has_access: boolean;
  source: "staff" | "individual" | "trial" | "institution" | "none";
  plan_code: string | null;
  ends_at: string | null;
  days_left: number | null;
  institution_name: string | null;
  reason: string;
  /** "free": no plan or trial, so only a taste of the app opens. */
  tier?: "full" | "free";
};
export type BillingStatus = {
  entitlement: Entitlement;
  can_purchase: boolean;
  institution_role: "owner" | "seat" | null;
};

export type Payment = {
  reference: string;
  plan_code: string;
  /** How many `period`s were bought (the name is historical). */
  months: number;
  period?: Period;
  amount_kobo: number;
  currency: string;
  status: string;
  kind?: "purchase" | "upgrade" | "renewal";
  refunded_kobo?: number;
  created_at: string;
  paid_at: string | null;
};

export type Seat = {
  id: string;
  login_id: string;
  name: string;
  active: boolean;
  last_login_at: string | null;
};
export type InstitutionOverview = {
  name: string;
  code: string;
  plan_code: string | null;
  seats_allowed: number;
  seats_used: number;
  ends_at: string | null;
  subscription_live: boolean;
  seats: Seat[];
};
export type Credential = { id: string; login_id: string; name: string; password: string };

export type AdminLookup = {
  found: boolean;
  user: { name: string; email: string; roles: string[]; is_active: boolean } | null;
  entitlement: Entitlement | null;
  institution: {
    name: string;
    code: string;
    plan_code: string | null;
    seats_allowed: number;
    seats_used: number;
    ends_at: string | null;
  } | null;
};
export type AdminPayment = Payment & { email: string | null; name: string };

export type CardStatus = {
  available: boolean;
  has_card: boolean;
  brand: string | null;
  last4: string | null;
  exp_month: string | null;
  exp_year: string | null;
  auto_renew: boolean;
  failures: number;
};
