export type RepairStatus =
  | 'received'
  | 'diagnosis'
  | 'waiting_authorization'
  | 'in_repair'
  | 'waiting_part'
  | 'ready_for_pickup'
  | 'delivered'
  | 'cancelled';

export const REPAIR_STATUSES: RepairStatus[] = [
  'received',
  'diagnosis',
  'waiting_authorization',
  'in_repair',
  'waiting_part',
  'ready_for_pickup',
  'delivered',
  'cancelled',
];

export type AuthorizationStatus = 'pending' | 'approved' | 'rejected' | 'not_applicable';

export const STATUS_LABELS: Record<RepairStatus, string> = {
  received: 'Recibido',
  diagnosis: 'En diagnóstico',
  waiting_authorization: 'Esperando autorización',
  in_repair: 'En reparación',
  waiting_part: 'Esperando refacción',
  ready_for_pickup: 'Listo para entrega',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

export const AUTH_LABELS: Record<AuthorizationStatus, string> = {
  pending: 'Pendiente',
  approved: 'Aprobado',
  rejected: 'Rechazado',
  not_applicable: 'No aplica',
};

// ---------- Autenticación ----------

export interface AuthUser {
  id: string;
  workshopCode: string | null;
  displayName: string;
  role: 'repairer' | 'admin';
}

export interface LoginRequest {
  workshopCode: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface TimelineEntry {
  status: RepairStatus;
  note?: string;
  createdAt: string;
}

export interface BudgetChange {
  reason: string;
  amount: number;
  authorizationStatus: AuthorizationStatus;
  authorizationNote?: string;
  createdAt: string;
}

export interface Repair {
  id?: string;
  folio: string;
  clientAlias?: string | null;
  deviceType: string;
  reportedIssue: string;
  diagnosis?: string | null;
  initialBudget?: number | null;
  estimatedDate?: string | null;
  status: RepairStatus;
  timeline: TimelineEntry[];
  budgetChanges: BudgetChange[];
  publicToken?: string;
  publicUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRepairRequest {
  folio: string;
  deviceType: string;
  reportedIssue: string;
  status: RepairStatus;
  clientAlias?: string;
  diagnosis?: string;
  initialBudget?: number;
  estimatedDate?: string;
}

export interface UpdateRepairRequest {
  status?: RepairStatus;
  diagnosis?: string | null;
  initialBudget?: number | null;
  estimatedDate?: string | null;
}

export interface BudgetChangeRequest {
  reason: string;
  amount: number;
  authorizationStatus: AuthorizationStatus;
  authorizationNote?: string;
}

/** Vista pública de solo lectura para el dueño del equipo (sin datos privados). */
export interface PublicRepair {
  folio: string;
  deviceType: string;
  deviceModel?: string | null;
  reportedIssue: string;
  diagnosis: string | null;
  status: RepairStatus;
  statusLabel?: string;
  estimatedAmount: number | null;
  budgetAuthorizationStatus: AuthorizationStatus | null;
  createdAt: string;
  updatedAt: string;
  timeline: Array<{ status: RepairStatus; label?: string; createdAt: string }>;
}

export interface HealthStatus {
  status: string;
  backend: string;
  mongodb: string;
  database?: string;
  timestamp?: string;
}
