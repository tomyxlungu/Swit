
import * as Crypto from 'expo-crypto';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';

import {
    applicantStageForPipelineStage,
    type PipelineStage,
} from '@/constants/recruitment';
import {
    COMPANY,
    SEED_APPLICANTS,
    SEED_VACANCIES,
    createActivePlanState,
    planById,
    type ActivePlanState,
    type Applicant,
    type ApplicantStage,
    type CompanyProfile,
    type Plan,
    type PlanId,
    type Vacancy,
    type VacancyDraft,
    type VacancyStatus,
} from '@/constants/workspace';
import { useAuth } from '@/context/auth';
import {
    getApplicationActivity as fetchApplicationActivity,
    getApplicationSubmission as fetchApplicationSubmission,
    getNotificationDestination as fetchNotificationDestination,
    getNotifications as fetchNotifications,
    getUnreadNotificationCount as fetchUnreadNotificationCount,
    getWorkspaceSnapshot,
    addApplicationNote as persistApplicationNote,
    updateApplicationStage as persistApplicationStage,
    updateApplicationStageById as persistApplicationStageById,
    archiveVacancy as persistArchiveVacancy,
    archiveVacancyPipelineStage as persistArchiveVacancyPipelineStage,
    updateCompanyProfile as persistCompanyProfile,
    createVacancyPipelineStage as persistCreateVacancyPipelineStage,
    deleteVacancy as persistDeleteVacancy,
    markAllNotificationsRead as persistMarkAllNotificationsRead,
    markNotificationRead as persistNotificationRead,
    reorderVacancyPipelineStages as persistReorderVacancyPipelineStages,
    insertVacancy as persistVacancy,
    saveActivePlan,
    updateVacancyRecord,
    updateVacancyStatus,
    type ApplicationActivity,
    type ApplicationSubmission,
    type InAppNotification,
    type NotificationDestination
} from '@/db';
import { DEMO_COMPANY_ID } from '@/db/constants';

type WorkspaceContextValue = {
  company: CompanyProfile;
  vacancies: Vacancy[];
  applicants: Applicant[];
  plan: Plan;
  activePlan: ActivePlanState;
  activeVacancyCount: number;
  remainingVacancies: number;
  canCreateVacancy: boolean;
  isLoading: boolean;
  notifications: InAppNotification[];
  unreadNotificationCount: number;
  notificationsLoading: boolean;
  notificationsError: string | null;
  refreshWorkspace: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationAsRead: (notificationId: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  getNotificationDestination: (
    notificationId: string,
  ) => Promise<NotificationDestination | null>;
  createVacancy: (draft: VacancyDraft, publish?: boolean) => void;
  updateVacancy: (id: string, draft: VacancyDraft) => void;
  updateCompanyProfile: (profile: CompanyProfile) => Promise<void>;
  setVacancyStatus: (id: string, status: VacancyStatus) => void;
  archiveVacancy: (id: string) => Promise<void>;
  deleteVacancy: (id: string) => Promise<void>;
  setApplicantStage: (id: string, stage: ApplicantStage) => Promise<void>;
  setApplicantPipelineStage: (
    id: string,
    stage: PipelineStage,
  ) => Promise<void>;
  getApplicationActivity: (
    applicationId: string,
  ) => Promise<ApplicationActivity[]>;
  getApplicationSubmission: (
    applicationId: string,
  ) => Promise<ApplicationSubmission | null>;
  addApplicationNote: (
    applicationId: string,
    note: string,
  ) => Promise<ApplicationActivity>;
  archivePipelineStage: (
    vacancyId: string,
    stageId: string,
  ) => Promise<void>;
  createPipelineStage: (
    vacancyId: string,
    name: string,
  ) => Promise<PipelineStage>;
  reorderPipelineStages: (
    vacancyId: string,
    orderedStageIds: string[],
  ) => Promise<void>;
  activatePlan: (id: PlanId) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const recipientProfileId = user?.id ?? '';
  const [company, setCompany] = useState<CompanyProfile>(COMPANY);
  const [vacancies, setVacancies] = useState<Vacancy[]>(SEED_VACANCIES);
  const [applicants, setApplicants] = useState<Applicant[]>(SEED_APPLICANTS);
  const [activePlan, setActivePlan] = useState<ActivePlanState>(() =>
    createActivePlanState(planById('team')),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;

    async function hydrate() {
      if (user) {
        setIsLoading(false);
        return;
      }

      try {
        const snapshot = await getWorkspaceSnapshot(DEMO_COMPANY_ID);

        if (!active) return;

        setCompany(snapshot.company);
        setVacancies(snapshot.vacancies);
        setApplicants(snapshot.applicants);
        setActivePlan(snapshot.activePlan);
      } catch (error) {
        console.warn(
          'Could not load the local workspace database. Using demo data.',
          error,
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void hydrate();

    return () => {
      active = false;
    };
  }, [user]);

  const refreshWorkspace = useCallback(async () => {
    if (user) {
      return;
    }

    const snapshot = await getWorkspaceSnapshot(DEMO_COMPANY_ID);
    setCompany(snapshot.company);
    setVacancies(snapshot.vacancies);
    setApplicants(snapshot.applicants);
    setActivePlan(snapshot.activePlan);
  }, [user]);

  const refreshNotifications = useCallback(async () => {
    if (user) {
      setNotifications([]);
      setUnreadNotificationCount(0);
      setNotificationsError(null);
      setNotificationsLoading(false);
      return;
    }

    if (!recipientProfileId) {
      setNotifications([]);
      setUnreadNotificationCount(0);
      setNotificationsError(null);
      setNotificationsLoading(false);
      return;
    }

    try {
      const [nextNotifications, unreadCount] = await Promise.all([
        fetchNotifications(DEMO_COMPANY_ID, recipientProfileId),
        fetchUnreadNotificationCount(DEMO_COMPANY_ID, recipientProfileId),
      ]);
      setNotifications(nextNotifications);
      setUnreadNotificationCount(unreadCount);
      setNotificationsError(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not load notifications.';
      setNotificationsError(message);
      throw error;
    } finally {
      setNotificationsLoading(false);
    }
  }, [recipientProfileId, user]);

  useEffect(() => {
    let active = true;

    void Promise.resolve().then(() => {
      if (!active) return;

      setNotificationsLoading(true);
      void refreshNotifications().catch(() => undefined);
    });

    return () => {
      active = false;
    };
  }, [refreshNotifications]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshNotifications().catch(() => undefined);
      }
    });

    return () => subscription.remove();
  }, [refreshNotifications]);

  const markNotificationAsRead = useCallback(
    async (notificationId: string) => {
      if (!recipientProfileId) return;

      const notification = notifications.find(
        (item) => item.id === notificationId,
      );
      if (!notification || notification.readAt) return;

      const readAt = new Date().toISOString();
      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId ? { ...item, readAt } : item,
        ),
      );
      setUnreadNotificationCount((current) => Math.max(0, current - 1));

      try {
        const updated = await persistNotificationRead(
          notificationId,
          DEMO_COMPANY_ID,
          recipientProfileId,
        );
        if (!updated) throw new Error('This notification is no longer available.');
      } catch (error) {
        await refreshNotifications().catch(() => undefined);
        throw error;
      }
    },
    [notifications, recipientProfileId, refreshNotifications],
  );

  const markAllNotificationsAsRead = useCallback(async () => {
    if (!recipientProfileId) return;

    const readAt = new Date().toISOString();
    setNotifications((current) =>
      current.map((item) => (item.readAt ? item : { ...item, readAt })),
    );
    setUnreadNotificationCount(0);

    try {
      await persistMarkAllNotificationsRead(
        DEMO_COMPANY_ID,
        recipientProfileId,
      );
    } catch (error) {
      await refreshNotifications().catch(() => undefined);
      throw error;
    }
  }, [recipientProfileId, refreshNotifications]);

  const getNotificationDestination = useCallback(
    (notificationId: string) => {
      if (!recipientProfileId) return Promise.resolve(null);
      return fetchNotificationDestination(
        notificationId,
        DEMO_COMPANY_ID,
        recipientProfileId,
      );
    },
    [recipientProfileId],
  );

  const plan = planById(activePlan.id);
  const activeVacancyCount = vacancies.filter(
    (vacancy) => vacancy.status === 'open',
  ).length;
  const remainingVacancies = Math.max(
    0,
    plan.activeVacancyLimit - activeVacancyCount,
  );
  const canCreateVacancy = remainingVacancies > 0;

  const createVacancy = useCallback((draft: VacancyDraft, publish = true) => {
    const id = Crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const optimistic: Vacancy = {
      ...draft,
      id,
      status: publish ? 'open' : 'draft',
      createdAt,
      companyId: DEMO_COMPANY_ID,
    };

    setVacancies((current) => [optimistic, ...current]);

    void persistVacancy({
      id,
      companyId: DEMO_COMPANY_ID,
      draft,
      publish,
    })
      .then((saved) => {
        setVacancies((current) =>
          current.map((vacancy) =>
            vacancy.id === saved.id ? saved : vacancy,
          ),
        );
      })
      .catch((error) => {
        console.warn('Could not save the vacancy to the local database.', error);
      });
  }, []);

  const updateVacancy = useCallback((id: string, draft: VacancyDraft) => {
    setVacancies((current) =>
      current.map((vacancy) =>
        vacancy.id === id ? { ...vacancy, ...draft } : vacancy,
      ),
    );

    void updateVacancyRecord(id, draft).catch((error) => {
      console.warn('Could not update the vacancy in the local database.', error);
    });
  }, []);

  const updateCompanyProfile = useCallback(async (profile: CompanyProfile) => {
    const saved = await persistCompanyProfile(DEMO_COMPANY_ID, profile);
    setCompany(saved);
  }, []);

  const setVacancyStatus = useCallback(
    (id: string, status: VacancyStatus) => {
      setVacancies((current) =>
        current.map((vacancy) =>
          vacancy.id === id ? { ...vacancy, status } : vacancy,
        ),
      );

      void updateVacancyStatus(id, status)
        .then(() => {
          void refreshNotifications().catch(() => undefined);
        })
        .catch((error) => {
          console.warn(
            'Could not update the vacancy status in the local database.',
            error,
          );
        });
    },
    [refreshNotifications],
  );

  const archiveVacancy = useCallback(async (id: string) => {
    await persistArchiveVacancy(id, DEMO_COMPANY_ID);
    setVacancies((current) =>
      current.map((vacancy) =>
        vacancy.id === id ? { ...vacancy, status: 'closed' } : vacancy,
      ),
    );
    await refreshWorkspace();
    await refreshNotifications();
  }, [refreshNotifications, refreshWorkspace]);

  const deleteVacancy = useCallback(async (id: string) => {
    await persistDeleteVacancy(id, DEMO_COMPANY_ID);
    setVacancies((current) =>
      current.filter((vacancy) => vacancy.id !== id),
    );
    setApplicants((current) =>
      current.filter((applicant) => applicant.vacancyId !== id),
    );
    await refreshWorkspace();
    await refreshNotifications();
  }, [refreshNotifications, refreshWorkspace]);

  const setApplicantStage = useCallback(
    (id: string, stage: ApplicantStage) => {
      setApplicants((current) =>
        current.map((applicant) =>
          applicant.id === id ? { ...applicant, stage } : applicant,
        ),
      );

      return persistApplicationStage(id, stage).catch((error) => {
        console.warn(
          'Could not update the application stage in the local database.',
          error,
        );
      });
    },
    [],
  );

  const setApplicantPipelineStage = useCallback(
    (id: string, stage: PipelineStage) => {
      setApplicants((current) =>
        current.map((applicant) =>
          applicant.id === id
            ? {
                ...applicant,
                stage: applicantStageForPipelineStage(stage.name, stage.kind),
                pipelineStageId: stage.id,
                pipelineStageName: stage.name,
              }
            : applicant,
        ),
      );

      return persistApplicationStageById(id, stage.id).catch((error) => {
        console.warn(
          'Could not update the application stage in the local database.',
          error,
        );
      });
    },
    [],
  );

  const archivePipelineStage = useCallback(
    async (vacancyId: string, stageId: string) => {
      await persistArchiveVacancyPipelineStage(vacancyId, stageId);
    },
    [],
  );

  const createPipelineStage = useCallback(
    async (vacancyId: string, name: string): Promise<PipelineStage> => {
      return persistCreateVacancyPipelineStage(vacancyId, name);
    },
    [],
  );

  const reorderPipelineStages = useCallback(
    async (vacancyId: string, orderedStageIds: string[]) => {
      await persistReorderVacancyPipelineStages(vacancyId, orderedStageIds);
    },
    [],
  );

  const getApplicationActivity = useCallback(
    (applicationId: string) => fetchApplicationActivity(applicationId),
    [],
  );

  const getApplicationSubmission = useCallback(
    (applicationId: string) => fetchApplicationSubmission(applicationId),
    [],
  );

  const addApplicationNote = useCallback(
    (applicationId: string, note: string) =>
      persistApplicationNote(applicationId, note),
    [],
  );

  const activatePlan = useCallback((id: PlanId) => {
    const nextPlan = planById(id);

    setActivePlan(createActivePlanState(nextPlan));

    void saveActivePlan(DEMO_COMPANY_ID, nextPlan)
      .then((next) => {
        setActivePlan(next);
      })
      .catch((error) => {
        console.warn('Could not save the plan to the local database.', error);
      });
  }, []);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      company,
      vacancies,
      applicants,
      plan,
      activePlan,
      activeVacancyCount,
      remainingVacancies,
      canCreateVacancy,
      isLoading,
      notifications,
      unreadNotificationCount,
      notificationsLoading,
      notificationsError,
      refreshWorkspace,
      refreshNotifications,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      getNotificationDestination,
      createVacancy,
      updateVacancy,
      updateCompanyProfile,
      setVacancyStatus,
      archiveVacancy,
      deleteVacancy,
      setApplicantStage,
      setApplicantPipelineStage,
      archivePipelineStage,
      createPipelineStage,
      reorderPipelineStages,
      getApplicationActivity,
      getApplicationSubmission,
      addApplicationNote,
      activatePlan,
    }),
    [
      company,
      vacancies,
      applicants,
      plan,
      activePlan,
      activeVacancyCount,
      remainingVacancies,
      canCreateVacancy,
      isLoading,
      notifications,
      unreadNotificationCount,
      notificationsLoading,
      notificationsError,
      refreshWorkspace,
      refreshNotifications,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      getNotificationDestination,
      createVacancy,
      updateVacancy,
      updateCompanyProfile,
      setVacancyStatus,
      archiveVacancy,
      deleteVacancy,
      setApplicantStage,
      setApplicantPipelineStage,
      archivePipelineStage,
      createPipelineStage,
      reorderPipelineStages,
      getApplicationActivity,
      getApplicationSubmission,
      addApplicationNote,
      activatePlan,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new Error('useWorkspace must be used inside a <WorkspaceProvider>.');
  }

  return context;
}
