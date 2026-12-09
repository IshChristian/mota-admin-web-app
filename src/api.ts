import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("mota_admin_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(
  (response) => {
    const method = response.config.method?.toLowerCase();
    if (
      method &&
      ["post", "put", "patch", "delete"].includes(method) &&
      !response.config.url?.startsWith("/auth/")
    ) {
      window.dispatchEvent(
        new CustomEvent("mota:operation", {
          detail: {
            kind: "success",
            message: response.data?.message || "Changes saved successfully.",
          },
        }),
      );
    }
    return response;
  },
  (error) => {
    if (
      ["post", "put", "patch", "delete"].includes(
        error.config?.method?.toLowerCase(),
      ) &&
      !error.config?.url?.startsWith("/auth/")
    ) {
      window.dispatchEvent(
        new CustomEvent("mota:operation", {
          detail: {
            kind: "error",
            message:
              error.response?.data?.message ||
              "Operation failed. Please try again.",
          },
        }),
      );
    }
    const status = error?.response?.status;
    // A failed request belongs to its page; it must not discard an editing session.
    if (status === 401 && error.config?.headers?.Authorization === `Bearer ${sessionStorage.getItem("mota_admin_token")}`) {
      window.dispatchEvent(new Event("mota:session-expired"));
    }
    return Promise.reject(error);
  },
);
export type RoleRecord = {
  _id: string;
  name: string;
  description?: string;
  permissions: string[];
};
export type UserRecord = {
  _id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  role: string;
  roleId?: RoleRecord | string | null;
  isActive: boolean;
  isVerified: boolean;
  isEmailVerified?: boolean;
  kycLevel: "basic" | "full";
  registrationStatus?: string;
  registrationPaid?: boolean;
  createdAt: string;
};
export type UserInput = Partial<UserRecord> & {
  firstName: string;
  lastName: string;
  phone: string;
  password?: string;
  role: string;
  roleId?: string;
};
export type PromoInput = {
  code: string; appliesTo: "ride" | "registration_fee"; discountType: "percent" | "fixed" | "free"; value: number;
  maxDiscount?: number | null; minAmount?: number | null; startsAt?: string | null; endsAt?: string | null;
  maxUsers?: number | null; perUserLimit: number; active: boolean; note?: string;
};
export type PromoRecord = PromoInput & {
  _id: string; status: "active" | "scheduled" | "expired" | "used_up" | "off" | "archived";
  usersCount: number; reservedCount: number; redeemedCount: number; totalDiscount: number; subsidyTotal: number;
  archivedAt?: string | null; createdAt: string;
};
export type PromoRedemptionRecord = {
  _id: string; status: "reserved" | "redeemed" | "released"; method: "momo" | "wallet" | "none"; appliesTo: string;
  originalAmount: number; discount: number; paidAmount: number; subsidy: number; reservedAt: string; redeemedAt?: string; rideId?: string;
  userId?: { _id: string; firstName: string; lastName: string; phone: string; role: string };
};

export const adminApi = {
  stats: () => api.get("/admin/stats"),
  operationsInsights: () => api.get("/admin/operations-insights"),
  runBackup: () => api.post("/admin/backups/run"),
  users: (params?: Record<string, unknown>) =>
    api.get("/admin/users", { params }),
  user: (id: string) => api.get(`/admin/users/${id}`),
  createUser: (data: UserInput) => api.post("/admin/users", data),
  updateUser: (id: string, data: Partial<UserInput>) =>
    api.patch(`/admin/users/${id}`, data),
  userOverview: (id: string) => api.get(`/admin/users/${id}/overview`),
  updateDriverProfile: (id: string, data: Record<string, unknown>) =>
    api.patch(`/admin/drivers/${id}/profile`, data),
  adjustUserWallet: (
    id: string,
    amount: number,
    reason: string,
    idempotencyKey: string,
  ) =>
    api.post(
      `/admin/users/${id}/wallet-adjust`,
      { amount, reason },
      { headers: { "Idempotency-Key": idempotencyKey } },
    ),
  assignUserRole: (id: string, role: string, roleId?: string) =>
    api.patch(`/admin/users/${id}/role`, { role, roleId }),
  deleteUser: (id: string) => api.delete(`/admin/users/${id}`),
  setUserActive: (id: string, isActive: boolean) =>
    api.put(`/admin/users/${id}/status`, { isActive }),
  verifyUser: (id: string) => api.put(`/admin/users/${id}/verify`),
  setKyc: (id: string, kycLevel: "basic" | "full") =>
    api.put(`/admin/users/${id}/kyc`, { kycLevel }),
  drivers: (params?: Record<string, unknown>) =>
    api.get("/admin/drivers", { params }),
  registrations: (params?: Record<string, unknown>) =>
    api.get("/admin/registrations", { params }),
  reviewRegistration: (id: string, status: string, remarks: string) =>
    api.put(`/admin/registrations/${id}/status`, { status, remarks }),
  transactions: (params?: Record<string, unknown>) =>
    api.get("/admin/paypack/transactions", { params }),
  withdrawals: (status?: string) =>
    api.get("/admin/withdrawals", { params: status ? { status } : {} }),
  reviewWithdrawal: (id: string, reviewStatus: string, reviewNote: string) =>
    api.patch(`/admin/withdrawals/${id}/review`, { reviewStatus, reviewNote }),
  manualPaidWithdrawal: (id: string, reference: string, note: string) =>
    api.post(`/admin/withdrawals/${id}/manual-paid`, { reference, note }),
  returnWithdrawal: (id: string, note: string) =>
    api.post(`/admin/withdrawals/${id}/return`, { note }),
  retryWithdrawal: (id: string) => api.post(`/admin/withdrawals/${id}/retry`),
  accessRequests: (mine?: boolean, status?: string) =>
    api.get("/access-requests", { params: { ...(mine ? { mine: 1 } : {}), ...(status ? { status } : {}) } }),
  createAccessRequest: (data: { permission: string; targetType?: string; targetId?: string; reason: string }) =>
    api.post("/access-requests", data),
  decideAccessRequest: (id: string, decision: "approve" | "decline", note?: string) =>
    api.post(`/access-requests/${id}/${decision}`, { note }),
  updateStaffPermissions: (id: string, grants: string[], revokes: string[]) =>
    api.put(`/reports/access/users/${id}/permissions`, { grants, revokes }),
  syncTransactions: (ref?: string) =>
    api.post("/admin/paypack/sync", ref ? { ref } : {}),
  permissionCatalog: () => api.get("/roles/permissions"),
  assignableRoles: () => api.get("/roles/assignable"),
  roles: () => api.get("/roles"),
  audits: (params?: Record<string, unknown>) =>
    api.get("/audit-logs", { params }),
  createRole: (data: {
    name: string;
    description: string;
    permissions: string[];
  }) => api.post("/roles", data),
  updateRole: (id: string, permissions: string[]) =>
    api.put(`/roles/${id}/permissions`, { permissions }),
  deleteRole: (id: string) => api.delete(`/roles/${id}`),
  configs: () => api.get("/admin/configs"),
  updateConfig: (key: string, value: unknown, description?: string) =>
    api.post("/admin/configs", { key, value, description }),
  rides: (params?: Record<string, unknown>) =>
    api.get("/admin/rides", { params }),
  cancelRide: (id: string, reason: string) =>
    api.patch(`/admin/rides/${id}/cancel`, { reason }),
  loans: (status?: string) => api.get("/loans/admin/all", { params: { limit: 100, ...(status ? { status } : {}) } }),
  decideLoan: (loanId: string, action: "approve" | "reject") =>
    api.post("/loans/admin/approve", { loanId, action }),
  fines: (status?: string) => api.get("/fine-requests/all", { params: { limit: 100, ...(status ? { status } : {}) } }),
  approveFine: (id: string, notes?: string) =>
    api.put(`/fine-requests/${id}/approve`, { notes }),
  rejectFine: (id: string, reason: string) =>
    api.put(`/fine-requests/${id}/reject`, { reason }),
  reviewFine: (id: string) => api.put(`/fine-requests/${id}/review`),
  supportCaseDetails: (id: string) => api.get(`/admin/support-cases/${id}`),
  replySupportCase: (
    id: string,
    data: { text: string; internal: boolean; status?: string },
  ) => api.post(`/admin/support-cases/${id}/messages`, data),
  supportCases: (params?: Record<string, unknown>) =>
    api.get("/admin/support-cases", { params }),
  supportSummary: () => api.get("/admin/support-summary"),
  createSupportCase: (data: Record<string, unknown>) =>
    api.post("/admin/support-cases", data),
  updateSupportCase: (id: string, data: Record<string, unknown>) =>
    api.patch(`/admin/support-cases/${id}`, data),
  deleteSupportCase: (id: string) => api.delete(`/admin/support-cases/${id}`),
  supportOperations: () => api.get("/admin/support-operations"),
  /** Places, streets and street codes in Rwanda, nearest to `near` first. */
  searchPlaces: (q: string, near: { latitude: number; longitude: number }) =>
    api.get("/maps/search", { params: { q, lat: near.latitude, lng: near.longitude } }),
  smsDriver: (id: string, message: string) => api.post(`/admin/drivers/${id}/sms`, { message }),
  logSupportContact: (id: string, data: Record<string, unknown>) =>
    api.post(`/admin/support-cases/${id}/contact`, data),
  notifySupportPassenger: (id: string) =>
    api.post(`/admin/support-cases/${id}/notify-passenger`),
  assignSupportRide: (
    rideId: string,
    driverId: string,
    supportCaseId?: string,
  ) =>
    api.post(`/admin/support-rides/${rideId}/assign-driver`, {
      driverId,
      supportCaseId,
    }),
  createSupportRide: (data: Record<string, unknown>) =>
    api.post("/admin/support-rides", data),
  updateSupportRide: (rideId: string, data: Record<string, unknown>) =>
    api.patch(`/admin/support-rides/${rideId}`, data),
  kycRecords: (type: "driver" | "passenger", status?: string, page = 1) =>
    api.get("/admin/kyc", { params: { type, status, page, limit: 25 } }),
  kycDetail: (type: "driver" | "passenger", id: string) => api.get(`/admin/kyc/${type}/${id}`),
  reviewKyc: (
    type: "driver" | "passenger",
    id: string,
    status: "approved" | "correction" | "rejected",
    remarks?: string,
    review?: { fieldReviews: {key:string;status:string;reason:string}[]; expectedUpdatedAt:string },
  ) => api.patch(`/admin/kyc/${type}/${id}/review`, { status, remarks, ...review }),
  setRegistrationPayment: (id: string, paid: boolean, reason: string) =>
    api.patch(`/admin/users/${id}/registration-payment`, { paid, reason }),
  setRidePayment: (rideId: string, paymentStatus: "pending" | "successful" | "failed", reason: string) =>
    api.patch(`/admin/rides/${rideId}/payment`, { paymentStatus, reason }),
  // Promo codes (create, edit, switch off, delete/archive, monitor uses).
  moves: {
    list: (params: { status?: string; q?: string; channel?: string; page?: number } = {}) => api.get("/admin/moves", { params }),
    get: (id: string) => api.get(`/admin/moves/${id}`),
    update: (id: string, data: Record<string, unknown>) => api.patch(`/admin/moves/${id}`, data),
    trucks: () => api.get("/admin/moves/trucks"),
    updateTruck: (key: string, data: Record<string, unknown>) => api.patch(`/admin/moves/trucks/${key}`, data),
  },
  promos: {
    list: (params: { status?: string; appliesTo?: string; q?: string } = {}) => api.get("/admin/promos", { params }),
    get: (id: string, page = 1) => api.get(`/admin/promos/${id}`, { params: { page } }),
    create: (data: PromoInput) => api.post("/admin/promos", data),
    update: (id: string, data: Partial<PromoInput>) => api.patch(`/admin/promos/${id}`, data),
    remove: (id: string) => api.delete(`/admin/promos/${id}`),
  },
  fuelVouchers: (status?: string) =>
    api.get("/admin/fuel-vouchers", { params: status ? { status } : {} }),
  redeemFuelVoucher: (code: string, station: string) =>
    api.post("/admin/fuel-vouchers/redeem", { code, station }),
  /** Uploads a file straight to Cloudinary with a server-signed request; returns the secure URL. */
  uploadSignedFile: async (file: File): Promise<string> => {
    if (file.size > 20 * 1024 * 1024) throw new Error("Choose a file smaller than 20 MB.");
    if (!/^image\/|^application\/pdf$/.test(file.type)) throw new Error("Upload a photo or a PDF.");
    const auth = (await api.post("/uploads/signature")).data?.data;
    if (!auth?.cloudName || !auth?.signature) throw new Error("The server did not authorize the upload.");
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", auth.apiKey);
    form.append("signature", auth.signature);
    for (const [key, value] of Object.entries(auth.params)) form.append(key, String(value));
    const response = await fetch(`https://api.cloudinary.com/v1_1/${auth.cloudName}/auto/upload`, { method: "POST", body: form });
    const body = await response.json().catch(() => null);
    if (!response.ok || !/^https:\/\//.test(body?.secure_url || "")) throw new Error(body?.error?.message || `Upload failed (${response.status}).`);
    return body.secure_url;
  },
  updateKycFields: (type: "driver" | "passenger", id: string, updates: Record<string, string>, reason: string, expectedUpdatedAt?: string) =>
    api.patch(`/admin/kyc/${type}/${id}/fields`, { updates, reason, expectedUpdatedAt }),
  safetyEvents: (status?: string) =>
    api.get("/production/admin/safety-events", { params: { status } }),
  updateSafetyEvent: (id: string, data: Record<string, unknown>) =>
    api.patch(`/production/admin/safety-events/${id}`, data),
  rideDisputes: (status?: string) =>
    api.get("/production/admin/disputes", { params: { status } }),
  updateRideDispute: (id: string, data: Record<string, unknown>) =>
    api.patch(`/production/admin/disputes/${id}`, data),
};
export const authApi = {
  login: (identifier: string, password: string) =>
    api.post("/auth/login", { identifier, password }),
  me: () => api.get("/users/me"),
  updateMe: (data: Record<string, unknown>) => api.put("/users/me", data),
};

export const notificationsApi = {
  list: (page = 1, unread = false) =>
    api.get(unread ? "/notifications/unread" : "/notifications", {
      params: { page, limit: 20 },
    }),
  unread: (signal?: AbortSignal) =>
    api.get("/notifications/unread", { params: { limit: 1 }, signal }),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
};

/** Admin → Email delivery: ready-made templates sent to one or many users. */
export type EmailTemplate = { id: string; name: string; icon: string; audience: string; subject: string; heading: string; body: string; ctaLabel: string; ctaUrl: string };
export type EmailDraft = { templateId: string; subject: string; heading: string; body: string; ctaLabel: string; ctaUrl: string };
export type RecipientFilter = { search?: string; role?: string; status?: string; kyc?: string };
export const emailApi = {
  templates: () => api.get<{ data: EmailTemplate[] }>("/admin/email/templates"),
  recipients: (params: RecipientFilter & { page?: number; limit?: number }) => api.get("/admin/email/recipients", { params }),
  campaigns: () => api.get("/admin/email/campaigns"),
  status: () => api.get("/admin/email/status"),
  preview: (draft: EmailDraft) => api.post<{ data: { subject: string; html: string } }>("/admin/email/preview", draft),
  send: (draft: EmailDraft & { userIds?: string[]; filter?: RecipientFilter; testEmail?: string }) => api.post("/admin/email/send", draft, { timeout: 120000 }),
};
