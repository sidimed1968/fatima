import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Intervention, User, Role, Permissions } from './types';
import { initialInterventionsAR } from './data/initialData.ar';
import { initialInterventionsFR } from './data/initialData.fr';
import { useLocalStorage } from './hooks/useLocalStorage';
import Header from './components/Header';
import InterventionTable from './components/InterventionTable';
import InterventionForm from './components/InterventionForm';
import ReportModal from './components/ReportModal';
import ConfirmationModal from './components/ConfirmationModal';
import WhatsappModal from './components/WhatsappModal';
import DashboardStats from './components/DashboardStats';
import Pagination from './components/Pagination';
import LoginScreen from './components/LoginScreen';
import SettingsModal from './components/SettingsModal';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { exportToJson, exportToXls, exportToCsv, parseCsv, parseJson } from './utils/exportHelper';

const ITEMS_PER_PAGE = 10;

const useCustomT = (t: any, customLabels: any) => {
  return (key: string, options?: any) => customLabels[key] || t(key, options);
};

const AppContent: React.FC = () => {
  const { t: originalT, i18n } = useTranslation();
  
  const [isDataPristine, setIsDataPristine] = useLocalStorage('isDataPristine', true);

  const [customLabels, setCustomLabels] = useLocalStorage('customLabels', {});
  const t = useCustomT(originalT, customLabels[i18n.language] || {});

  // --- User and Role Management State ---
  const [users, setUsers] = useLocalStorage<User[]>('app_users', () => [
    { id: '1', username: 'admin', password: 'admin123', roleId: '1' }
  ]);
  const [roles, setRoles] = useLocalStorage<Role[]>('app_roles', () => [
    { id: '1', name: 'Super Admin', permissions: { canCreate: true, canEdit: true, canDelete: true, canImportExport: true, canViewReports: true, canManageWhatsapp: true, canManageUsers: true } },
    { id: '2', name: 'Éditeur', permissions: { canCreate: true, canEdit: true, canDelete: false, canImportExport: true, canViewReports: true, canManageWhatsapp: false, canManageUsers: false } },
    { id: '3', name: 'Lecteur', permissions: { canCreate: false, canEdit: false, canDelete: false, canImportExport: false, canViewReports: true, canManageWhatsapp: false, canManageUsers: false } },
  ]);
  const [currentUser, setCurrentUser] = useLocalStorage<User | null>('currentUser', null);

  const currentUserPermissions = useMemo<Permissions>(() => {
    if (!currentUser) {
      // Default to no permissions if not logged in
      return { canCreate: false, canEdit: false, canDelete: false, canImportExport: false, canViewReports: false, canManageWhatsapp: false, canManageUsers: false };
    }
    const userRole = roles.find(role => role.id === currentUser.roleId);
    return userRole?.permissions || { canCreate: false, canEdit: false, canDelete: false, canImportExport: false, canViewReports: false, canManageWhatsapp: false, canManageUsers: false };
  }, [currentUser, roles]);

  const getInitialData = useCallback(() => {
    return i18n.language === 'fr' ? initialInterventionsFR : initialInterventionsAR;
  }, [i18n.language]);

  const [interventions, setStoredInterventions] = useLocalStorage<Intervention[]>('interventions', getInitialData);

  useEffect(() => {
    if (isDataPristine) {
      setStoredInterventions(getInitialData());
    }
  }, [i18n.language, isDataPristine, setStoredInterventions, getInitialData]);

  const setInterventions = useCallback((value: React.SetStateAction<Intervention[]>) => {
    if (isDataPristine) setIsDataPristine(false);
    setStoredInterventions(value);
  }, [isDataPristine, setIsDataPristine, setStoredInterventions]);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isWhatsappOpen, setIsWhatsappOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [interventionToEdit, setInterventionToEdit] = useState<Intervention | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const { addToast } = useToast();

  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void }>({
    isOpen: false, title: '', message: '', onConfirm: () => {},
  });
  
  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
  };
  
  const handleLogout = () => {
    setCurrentUser(null);
  };

  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.documentElement.dir = i18n.dir(i18n.language);
    document.title = t('appTitle');
  }, [i18n.language, i18n, t]);

  const handleAdd = () => {
    setInterventionToEdit(undefined);
    setIsFormOpen(true);
  };

  const handleEdit = (intervention: Intervention) => {
    setInterventionToEdit(intervention);
    setIsFormOpen(true);
  };

  const handleDelete = (id: number) => {
    setConfirmModal({
      isOpen: true,
      title: t('deleteConfirmationTitle'),
      message: t('deleteConfirmationMessage'),
      onConfirm: () => {
        setInterventions(prev => prev.filter(inv => inv.id !== id));
        addToast(t('deleteSuccess'), 'success');
        setConfirmModal({ ...confirmModal, isOpen: false });
      },
    });
  };

  const handleSave = (intervention: Intervention) => {
    if (intervention.id === 0) {
      const newId = interventions.length > 0 ? Math.max(...interventions.map(i => i.id)) + 1 : 1;
      setInterventions(prev => [...prev, { ...intervention, id: newId }]);
      addToast(t('addSuccess'), 'success');
    } else {
      setInterventions(prev => prev.map(inv => inv.id === intervention.id ? intervention : inv));
      addToast(t('editSuccess'), 'success');
    }
    setIsFormOpen(false);
  };

  const handleAddInterventionFromWhatsapp = (data: Pick<Intervention, 'patientName' | 'medicalCondition' | 'aidAmount'> & Partial<Pick<Intervention, 'patientClassification' | 'deliverer' | 'recipient' | 'notes'>>): Intervention => {
      const newId = interventions.length > 0 ? Math.max(...interventions.map(i => i.id)) + 1 : 1;
      const newIntervention: Intervention = {
        id: newId,
        date: new Date().toISOString().split('T')[0],
        patientName: data.patientName,
        medicalCondition: data.medicalCondition,
        aidAmount: data.aidAmount,
        patientClassification: data.patientClassification || t('unclassified'),
        deliverer: data.deliverer || 'WhatsApp',
        recipient: data.recipient || '',
        notes: data.notes || t('addedViaWhatsapp'),
      };
      setInterventions(prev => [...prev, newIntervention]);
      addToast(t('addSuccess'), 'success');
      return newIntervention;
  };

  const handleExport = (format: 'csv' | 'json' | 'xls') => {
    const filename = `interventions-${new Date().toISOString().split('T')[0]}.${format}`;
    switch (format) {
      case 'json':
        exportToJson(interventions, filename);
        break;
      case 'xls':
        exportToXls(interventions, filename, t);
        break;
      case 'csv':
        exportToCsv(interventions, filename, t);
        break;
      default:
         addToast(t('featureNotImplemented'), 'error');
         return;
    }
    addToast(t('exportSuccess'), 'success');
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const content = event.target?.result as string;
          let newInterventions: (Omit<Intervention, 'id'> & { id?: number | undefined })[] = [];

          if (file.name.endsWith('.csv')) {
            newInterventions = parseCsv(content, originalT);
          } else if (file.name.endsWith('.json')) {
            newInterventions = parseJson(content);
          } else {
            addToast(t('unsupportedFileType'), 'error');
            return;
          }

          const existingMaxId = interventions.length > 0 ? Math.max(...interventions.map(i => i.id)) : 0;
          let nextId = existingMaxId + 1;

          const interventionsToAdd: Intervention[] = newInterventions.map(item => ({
            ...{
                patientName: '',
                medicalCondition: '',
                patientClassification: '',
                aidAmount: 0,
                date: new Date().toISOString().split('T')[0],
                deliverer: '',
                recipient: '',
                notes: '',
                ...item
            },
            id: item.id && !isNaN(item.id) ? item.id : nextId++,
          }));

          setInterventions(prev => [...prev, ...interventionsToAdd]);
          addToast(t('importSuccess', { count: interventionsToAdd.length }), 'success');
        } catch (error) {
          console.error("Import error:", error);
          addToast(t('importError'), 'error');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };


  const filteredInterventions = useMemo(() => {
    if (!searchTerm) return interventions;
    return interventions.filter(inv =>
      Object.values(inv).some(value =>
        String(value).toLowerCase().includes(searchTerm.toLowerCase())
      )
    );
  }, [interventions, searchTerm]);

  const paginatedInterventions = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredInterventions.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredInterventions, currentPage]);

  if (!currentUser) {
    return <LoginScreen users={users} onLoginSuccess={handleLoginSuccess} setUsers={setUsers} setRoles={setRoles} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans">
      <div className="container mx-auto p-4 sm:p-6 lg:p-8">
        <Header
          onAdd={handleAdd}
          onImport={handleImport}
          onExport={handleExport}
          onShowReport={() => setIsReportOpen(true)}
          onShowWhatsapp={() => setIsWhatsappOpen(true)}
          onShowSettings={() => setIsSettingsOpen(true)}
          onLogout={handleLogout}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          t={t}
          permissions={currentUserPermissions}
        />
        <main className="mt-6">
          <DashboardStats data={interventions} />
          <InterventionTable
            interventions={paginatedInterventions}
            onEdit={handleEdit}
            onDelete={handleDelete}
            permissions={currentUserPermissions}
          />
          {filteredInterventions.length > ITEMS_PER_PAGE && (
             <Pagination
                currentPage={currentPage}
                totalItems={filteredInterventions.length}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setCurrentPage}
              />
          )}
        </main>
      </div>
      {isFormOpen && (
        <InterventionForm
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          onSave={handleSave}
          intervention={interventionToEdit}
        />
      )}
      {isReportOpen && (
        <ReportModal
          isOpen={isReportOpen}
          onClose={() => setIsReportOpen(false)}
          data={interventions}
        />
      )}
      {isWhatsappOpen && (
        <WhatsappModal
          isOpen={isWhatsappOpen}
          onClose={() => setIsWhatsappOpen(false)}
          onAddIntervention={handleAddInterventionFromWhatsapp}
        />
      )}
      {isSettingsOpen && (
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          customLabels={customLabels}
          setCustomLabels={setCustomLabels}
          users={users}
          setUsers={setUsers}
          roles={roles}
          setRoles={setRoles}
          currentUser={currentUser}
          setCurrentUser={setCurrentUser}
        />
      )}
      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
      />
    </div>
  );
};

const App: React.FC = () => (
  <ToastProvider>
    <AppContent />
  </ToastProvider>
);


export default App;