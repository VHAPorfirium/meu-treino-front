import { api } from './client';
import { TTL_CATALOGO, lembrar, limpar } from './cache-modulo';
import type {
  AttentionItem,
  ExerciseStats,
  LastPerformanceByWorkoutExerciseId,
  AddExerciseBatchItem,
  AlternativeExercise,
  AuthUser,
  CompletedWorkoutLog,
  CreateProgramPayload,
  CurrentProgram,
  EquipamentoOpcao,
  Evolution,
  ExerciseMode,
  Exercise,
  ExerciseSummary,
  ExerciseWorkout,
  HistoryEntry,
  LoginResponse,
  MeasurementsPayload,
  MuscleGroup,
  OwnExercisePayload,
  PaginatedExercises,
  PatchExercisePayload,
  ProfileChoice,
  ProgramAchievement,
  ProgressPhoto,
  ProgressSummary,
  Reschedule,
  RescheduleOccurrence,
  Role,
  TodayResponse,
  TraineeProfileChanges,
  TrainerNote,
  TrainerTraineeLink,
  TrainingProgram,
  UpdateProgramPayload,
  UserSummary,
  Workout,
  WorkoutDetail,
  WorkoutLog,
} from '../types';

const TTL_USUARIOS = 60 * 1000;

export const authApi = {
  // Login O(1) por CPF ou apelido + senha forte (+ role opcional p/ CPF duplo).
  login: (identifier: string, password: string, role?: Role) =>
    api.post<LoginResponse>('/auth/login', {
      identifier,
      password,
      ...(role ? { role } : {}),
    }),
  linkedProfiles: () => api.get<ProfileChoice[]>('/auth/linked-profiles'),
  switchProfile: (role: Role) =>
    api.post<{
      user: {
        id: string;
        name: string;
        username: string;
        role: Role;
        mustChangePassword: boolean;
      };
    }>('/auth/switch-profile', { role }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<{ ok: boolean; mustChangePassword: boolean }>('/auth/change-password', {
      currentPassword,
      newPassword,
    }),
  logout: () => api.post<{ ok: boolean }>('/auth/logout'),
  me: () => api.get<AuthUser>('/auth/me'),
};

export const usersApi = {
  // ADMIN | RECEPTION | PERSONAL (escopo isolado no backend)
  list: (params: { role?: Role; active?: boolean } = {}) => {
    const q = new URLSearchParams();
    if (params.role) q.set('role', params.role);
    if (params.active !== undefined) q.set('active', String(params.active));
    const qs = q.toString();
    return lembrar(`users:${qs || 'all'}`, TTL_USUARIOS, () =>
      api.get<UserSummary[]>(`/users${qs ? `?${qs}` : ''}`),
    );
  },
  suggestUsername: (name: string) =>
    api.get<{ username: string }>(
      `/users/suggest-username?name=${encodeURIComponent(name)}`,
    ),
  /** ADMIN | RECEPTION | PERSONAL — cadastra usuário com CPF validado, senha forte e username automático. */
  createUser: async (payload: {
    name: string;
    cpf: string;
    password: string;
    username?: string;
    role?: Role;
  }) => {
    const created = await api.post<UserSummary>('/users', payload);
    limpar('users:');
    return created;
  },
  /** ADMIN | RECEPTION | PERSONAL — importa alunos em lote via CSV (`nome;cpf;apelido?;senha?`). */
  importCsv: async (csv: string) => {
    const result = await api.post<import('../types').ImportTraineesCsvResult>(
      '/users/import-csv',
      { csv },
    );
    limpar('users:');
    return result;
  },
  /** ADMIN | RECEPTION | PERSONAL — exporta alunos do escopo do ator em CSV. */
  exportCsv: () => api.downloadFile('/users/export', 'ritmo-alunos.csv'),
  update: async (
    id: string,
    payload: { name?: string; username?: string; cpf?: string },
  ) => {
    const updated = await api.patch<UserSummary>(`/users/${id}`, payload);
    limpar('users:');
    return updated;
  },
  setActive: async (id: string, active: boolean) => {
    const updated = await api.patch<UserSummary>(`/users/${id}/status`, { active });
    limpar('users:');
    return updated;
  },
  resetPassword: async (id: string, newPassword: string) => {
    const result = await api.post<{ ok: boolean; user: UserSummary }>(
      `/users/${id}/reset-password`,
      { newPassword },
    );
    limpar('users:');
    return result;
  },
};

export const linksApi = {
  request: async (username: string) => {
    const created = await api.post<TrainerTraineeLink>('/links/request', { username });
    limpar('users:');
    return created;
  },
  sent: () => api.get<TrainerTraineeLink[]>('/links/sent'),
  pending: () => api.get<TrainerTraineeLink[]>('/links/pending'),
  current: () => api.get<{ link: TrainerTraineeLink | null }>('/links/current'),
  accept: async (id: string) => {
    const res = await api.post<{
      link: TrainerTraineeLink;
      portedWorkoutsCount: number;
      portedProgram: boolean;
    }>(`/links/${id}/accept`);
    limpar('users:');
    return res;
  },
  reject: (id: string) => api.post<TrainerTraineeLink>(`/links/${id}/reject`),
  end: async (id: string) => {
    const res = await api.post<TrainerTraineeLink>(`/links/${id}/end`);
    limpar('users:');
    return res;
  },
};

export const exercisesApi = {
  list: (
    params: {
      muscleGroup?: string;
      equipment?: string;
      search?: string;
      onlyOwn?: boolean;
      page?: number;
      pageSize?: number;
    } = {},
  ) => {
    const q = new URLSearchParams();
    if (params.muscleGroup) q.set('muscleGroup', params.muscleGroup);
    if (params.equipment) q.set('equipment', params.equipment);
    if (params.search) q.set('search', params.search);
    if (params.onlyOwn) q.set('onlyOwn', 'true');
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    const qs = q.toString();
    return api.get<PaginatedExercises>(`/exercises${qs ? `?${qs}` : ''}`);
  },
  /** PERSONAL | ADMIN — cria exercício próprio no catálogo do personal. */
  create: async (payload: OwnExercisePayload) => {
    const created = await api.post<Exercise>('/exercises', payload);
    limpar('ex:equip');
    return created;
  },
  update: async (exerciseId: string, payload: OwnExercisePayload) => {
    const updated = await api.put<Exercise>(`/exercises/${exerciseId}`, payload);
    limpar('ex:equip');
    return updated;
  },
  remove: async (exerciseId: string) => {
    await api.delete<{ ok: boolean }>(`/exercises/${exerciseId}`);
    limpar('ex:equip');
  },
  /** Treinos do personal em que o exercício próprio está. */
  workoutsUsing: (exerciseId: string) =>
    api.get<ExerciseWorkout[]>(`/exercises/${exerciseId}/workouts`),
  /** Parecidos do catálogo, para não criar o que já existe. */
  similar: (name: string) =>
    api.get<ExerciseSummary[]>(`/exercises/similar?name=${encodeURIComponent(name)}`),
  /** Guarda a foto ou o vídeo; o `path` vai em `photoPath` ou `videoPath` ao salvar. */
  sendMedia: (file: Blob) => api.upload<{ path: string }>('/exercises/media', file),
  /**
   * Equipamentos distintos do catálogo (alimenta o filtro) — cacheado no módulo.
   * E11: `valor` (inglês) é o que vai no filtro, `rotulo` é o que aparece.
   */
  equipment: () =>
    lembrar('ex:equip', TTL_CATALOGO, () =>
      api.get<EquipamentoOpcao[]>('/exercises/equipment'),
    ),
  get: (id: string) => api.get<Exercise>(`/exercises/${id}`),
  favorites: () => api.get<Exercise[]>('/exercises/favorites'),
  favorite: (exerciseId: string) => api.put<{ favorite: boolean }>(`/exercises/${exerciseId}/favorite`),
  unfavorite: (exerciseId: string) => api.delete<{ favorite: boolean }>(`/exercises/${exerciseId}/favorite`),
  alternatives: (id: string) =>
    api.get<AlternativeExercise[]>(`/exercises/${id}/alternatives`),
};

export const muscleGroupsApi = {
  // cacheado no módulo: era refeito a cada montagem do ExerciseBrowser
  list: () =>
    lembrar('mg:list', TTL_CATALOGO, () => api.get<MuscleGroup[]>('/muscle-groups')),
};

export const workoutsApi = {
  // leitura da aluna
  today: (dayOfWeek?: number) =>
    api.get<TodayResponse>(
      `/workouts/today${dayOfWeek !== undefined ? `?dayOfWeek=${dayOfWeek}` : ''}`,
    ),
  mine: () => api.get<Workout[]>('/workouts/mine'),
  /** Treino escolhido pelo aluno + sessão do dia (mesmo formato do `today`). */
  session: (workoutId: string) => api.get<TodayResponse>(`/workouts/${workoutId}/session`),

  // gestão (admin)
  list: () => api.get<Workout[]>('/workouts'),
  get: (id: string) => api.get<WorkoutDetail>(`/workouts/${id}`),
  create: (data: { name: string; dayOfWeek?: number; active?: boolean }) =>
    api.post<Workout>('/workouts', data),
  update: (
    id: string,
    data: { name?: string; dayOfWeek?: number | null; active?: boolean },
  ) => api.patch<Workout>(`/workouts/${id}`, data),
  remove: (id: string) => api.delete<{ ok: boolean }>(`/workouts/${id}`),
  duplicate: (id: string, data: { name?: string; copyAssignees?: boolean } = {}) =>
    api.post<Workout>(`/workouts/${id}/duplicate`, data),
  setAssignees: (id: string, userIds: string[]) =>
    api.put<{ assignees: { id: string; name: string }[] }>(
      `/workouts/${id}/assignees`,
      { userIds },
    ),

  addExercise: (
    workoutId: string,
    data: {
      exerciseId: string;
      order: number;
      sets: number;
      reps: string;
      restSeconds?: number;
      notes?: string;
    },
  ) => api.post(`/workouts/${workoutId}/exercises`, data),
  /** E7 — N exercícios numa transação; `order` é atribuído pelo servidor. */
  addExercisesBatch: (workoutId: string, items: AddExerciseBatchItem[]) =>
    api.post<{ id: string; order: number }[]>(
      `/workouts/${workoutId}/exercises/batch`,
      { items },
    ),
  updateExercise: (
    workoutId: string,
    weId: string,
    data: {
      mode?: ExerciseMode;
      sets?: number;
      reps?: string | null;
      durationSeconds?: number | null;
      restSeconds?: number | null;
      notes?: string | null;
    },
  ) => api.patch(`/workouts/${workoutId}/exercises/${weId}`, data),
  /** Põe outro exercício no lugar, com a mesma prescrição e posição. */
  swapExercise: (workoutId: string, weId: string, exerciseId: string) =>
    api.put(`/workouts/${workoutId}/exercises/${weId}/exercise`, { exerciseId }),
  removeExercise: (workoutId: string, weId: string) =>
    api.delete<{ ok: boolean }>(`/workouts/${workoutId}/exercises/${weId}`),
  reorder: (workoutId: string, items: { workoutExerciseId: string; order: number }[]) =>
    api.patch<{ ok: boolean }>(`/workouts/${workoutId}/exercises/reorder`, { items }),
};

export const reschedulesApi = {
  /** Remarcações recentes e futuras do próprio aluno. */
  mine: () => api.get<Reschedule[]>('/workout-reschedules'),
  /** PERSONAL — de um aluno com vínculo ativo. */
  ofTrainee: (traineeId: string) =>
    api.get<Reschedule[]>(`/workout-reschedules/trainee/${traineeId}`),
  /** O que dá para remarcar do treino e para quais dias. */
  options: (workoutId: string) =>
    api.get<{ occurrences: RescheduleOccurrence[] }>(`/workout-reschedules/options/${workoutId}`),
  /** Remarca; se a mesma vez já estava remarcada, só troca o dia. */
  save: (reschedule: Omit<Reschedule, 'id'>) =>
    api.post<Reschedule>('/workout-reschedules', reschedule),
  undo: (rescheduleId: string) => api.delete<{ ok: boolean }>(`/workout-reschedules/${rescheduleId}`),
};

function historyQueryString(opts?: {
  limit?: number;
  offset?: number;
  userId?: string;
}): string {
  const params = new URLSearchParams();
  if (opts?.limit !== undefined) params.set('limit', String(opts.limit));
  if (opts?.offset !== undefined) params.set('offset', String(opts.offset));
  if (opts?.userId) params.set('userId', opts.userId);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const workoutLogsApi = {
  open: (workoutId: string) =>
    api.post<WorkoutLog>('/workout-logs', { workoutId }),
  patchExercise: (
    logId: string,
    weId: string,
    payload: PatchExercisePayload,
  ) => api.patch(`/workout-logs/${logId}/exercises/${weId}`, payload),
  complete: (logId: string) =>
    api.patch<CompletedWorkoutLog>(`/workout-logs/${logId}/complete`),
  history: (opts?: { limit?: number; offset?: number }) =>
    api.get<HistoryEntry[]>(`/workout-logs/history${historyQueryString(opts)}`),
  /** Sem `userId` = sessões de todos os alunos; com `userId` = só daquele aluno. */
  historyPage: async (opts?: { limit?: number; offset?: number; userId?: string }) => {
    const { data, total } = await api.getWithTotal<HistoryEntry[]>(
      `/workout-logs/history${historyQueryString(opts)}`,
    );
    return { items: data, total };
  },
  lastPerformance: (workoutId: string) =>
    api.get<LastPerformanceByWorkoutExerciseId>(
      `/workout-logs/last-performance?workoutId=${encodeURIComponent(workoutId)}`,
    ),
  exerciseStats: (exerciseId: string) =>
    api.get<ExerciseStats>(`/workout-logs/exercise-stats/${exerciseId}`),
  attention: () => api.get<AttentionItem[]>('/workout-logs/attention'),
  myHistory: (opts?: { limit?: number; offset?: number }) =>
    api.get<HistoryEntry[]>(`/workout-logs/my-history${historyQueryString(opts)}`),
  myHistoryPage: async (opts?: { limit?: number; offset?: number }) => {
    const { data, total } = await api.getWithTotal<HistoryEntry[]>(
      `/workout-logs/my-history${historyQueryString(opts)}`,
    );
    return { items: data, total };
  },
  /** Sem `userId` = agregado de todos os alunos; com `userId` = só aquele aluno. */
  progress: (userId?: string) =>
    api.get<ProgressSummary>(
      `/workout-logs/progress-summary${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`,
    ),
};

// E6 — recados do personal
export const notesApi = {
  mine: () => api.get<{ items: TrainerNote[]; unread: number }>('/notes/mine'),
  markRead: (id: string) => api.patch<TrainerNote>(`/notes/${id}/read`),
  // personal
  send: (toId: string, text: string) => api.post<TrainerNote>('/notes', { toId, text }),
  broadcast: (payload: { text: string; toIds?: string[] }) =>
    api.post<import('../types').BroadcastNoteResult>('/notes/broadcast', payload),
  forUser: (userId: string) => api.get<TrainerNote[]>(`/notes/user/${userId}`),
};

// E6 — fotos de progresso
export const evolutionApi = {
  mine: () => api.get<Evolution>('/evolution'),
  ofTrainee: (traineeId: string) => api.get<Evolution>(`/evolution/trainee/${traineeId}`),
  updateProfile: (changes: TraineeProfileChanges) =>
    api.patch<void>('/evolution/profile', changes),
  recordMeasurements: (payload: MeasurementsPayload) =>
    api.post<void>('/evolution/measurements', payload),
  recordMeasurementsOf: (traineeId: string, payload: MeasurementsPayload) =>
    api.post<void>(`/evolution/trainee/${traineeId}/measurements`, payload),
  removeMeasurement: (measurementId: string) =>
    api.delete<void>(`/evolution/measurements/${measurementId}`),
};

export const photosApi = {
  send: (photo: Blob, note?: string) =>
    api.upload<ProgressPhoto>('/progress-photos', photo, note ? { note } : {}),
  mine: () => api.get<ProgressPhoto[]>('/progress-photos'),
  ofUser: (userId: string) => api.get<ProgressPhoto[]>(`/progress-photos/user/${userId}`),
  remove: (id: string) => api.delete<{ ok: boolean }>(`/progress-photos/${id}`),
};

// E6 — push
export const pushApi = {
  publicKey: () => api.get<{ publicKey: string | null; enabled: boolean }>('/push/public-key'),
  subscribe: (sub: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
    api.post<{ ok: boolean }>('/push/subscribe', sub),
  unsubscribe: (endpoint: string) => api.delete<{ ok: boolean }>('/push/subscribe', { endpoint }),
};

// Programas — treino contínuo, mesociclo ou desafio com prazo
export const programsApi = {
  // leitura do aluno
  current: () =>
    api
      .get<{ currentProgram: CurrentProgram | null }>('/programs/current')
      .then((response) => response.currentProgram),
  achievements: () => api.get<ProgramAchievement[]>('/programs/achievements'),

  // gestão (admin)
  list: () => api.get<TrainingProgram[]>('/programs'),
  get: (programId: string) => api.get<TrainingProgram>(`/programs/${programId}`),
  create: (payload: CreateProgramPayload) => api.post<TrainingProgram>('/programs', payload),
  update: (programId: string, payload: UpdateProgramPayload) =>
    api.patch<TrainingProgram>(`/programs/${programId}`, payload),
  remove: (programId: string) => api.delete<{ ok: boolean }>(`/programs/${programId}`),
  assign: (programId: string, userIds: string[]) =>
    api.post<TrainingProgram>(`/programs/${programId}/assignments`, { userIds }),
  currentOfUser: (userId: string) =>
    api
      .get<{ currentProgram: CurrentProgram | null }>(`/programs/users/${userId}/current`)
      .then((response) => response.currentProgram),
  achievementsOfUser: (userId: string) =>
    api.get<ProgramAchievement[]>(`/programs/users/${userId}/achievements`),
  archiveAssignment: (assignmentId: string) =>
    api.patch<{ ok: boolean }>(`/programs/assignments/${assignmentId}/archive`),
};

export interface HealthDbSummary {
  status: 'ok' | 'degraded';
  ts: string;
  tableCount?: number;
  missingTables?: string[];
  missingColumns?: string[];
  migrations?: { name: string; applied: boolean; rolledBack: boolean }[];
}

export interface HealthCacheSummary {
  enabled: boolean;
  entradas: number;
  hits: number;
  misses: number;
  taxaAcerto: number;
  emVoo: number;
}

export const healthApi = {
  db: () => api.get<HealthDbSummary>('/health/db'),
  cache: () => api.get<HealthCacheSummary>('/health/cache'),
};

export interface AdminAccessLogsParams {
  event?: string;
  userId?: string;
  ip?: string;
  search?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export function buildAccessLogsQueryString(params: AdminAccessLogsParams = {}): string {
  const q = new URLSearchParams();
  if (params.event) q.set('event', params.event);
  if (params.userId) q.set('userId', params.userId);
  if (params.ip) q.set('ip', params.ip.trim());
  if (params.search) q.set('search', params.search.trim());
  if (params.from) q.set('from', params.from);
  if (params.to) q.set('to', params.to);
  if (params.limit !== undefined) q.set('limit', String(params.limit));
  if (params.offset !== undefined) q.set('offset', String(params.offset));
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export const adminApi = {
  overview: (windowMinutes = 1440) =>
    api.get<import('../types').AdminOverview>(
      `/admin/overview?windowMinutes=${encodeURIComponent(String(windowMinutes))}`,
    ),
  accessLogs: (params: AdminAccessLogsParams = {}) =>
    api.get<import('../types').AdminAccessLogPage>(
      `/admin/access-logs${buildAccessLogsQueryString(params)}`,
    ),
  downloadAccessLogsCsv: (params: Omit<AdminAccessLogsParams, 'limit' | 'offset'> = {}) =>
    api.downloadFile(
      `/admin/access-logs/export${buildAccessLogsQueryString(params)}`,
      'ritmo-access-logs.csv',
    ),
};


