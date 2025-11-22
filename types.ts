export interface Intervention {
  id: number;
  patientName: string;
  medicalCondition: string;
  patientClassification: string;
  aidAmount: number;
  date: string; // YYYY-MM-DD
  deliverer: string;
  recipient: string;
  notes: string;
}

export interface Permissions {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canImportExport: boolean;
  canViewReports: boolean;
  canManageWhatsapp: boolean;
  canManageUsers: boolean;
}

export interface Role {
  id: string;
  name: string;
  permissions: Permissions;
}

export interface User {
  id: string;
  username: string;
  password: string;
  roleId: string;
}
