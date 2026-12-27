export type Role = 'ADMIN' | 'RECEPTION' | 'PERSONAL' | 'TRAINEE';
export type LinkStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'ENDED';
export type ExerciseStatus = 'IN_PROGRESS' | 'DONE' | 'SKIPPED' | 'REPLACED';
/** E10 — REPS = séries × repetições (+ carga) · TIME = duração (cardio, prancha). */
export type ExerciseMode = 'REPS' | 'TIME';
/** Status do treino de hoje (E9). */
export type StatusDoDia = 'nao_iniciado' | 'em_andamento' | 'concluido';

export interface AuthUser {
  userId: string;
  role: Role;
  name: string;
  username: string;
  mustChangePassword: boolean;
  isPlatformAdmin?: boolean;
}

export interface ProfileChoice {
  role: Role;
  name: string;
  username: string;
}

// O token vem em cookie httpOnly (não no corpo) — o front só recebe o usuário
// ou pede escolha de perfil quando o mesmo CPF possui PERSONAL e TRAINEE com a mesma senha.
export type LoginResponse =
  | {
      requiresProfileSelection?: false;
      user: {
        id: string;
        name: string;
        username: string;
        role: Role;
        mustChangePassword: boolean;
      };
    }
  | {
      requiresProfileSelection: true;
      profiles: ProfileChoice[];
    };

/** Usuário resumido (sem dados sensíveis) — GET /users */
export interface UserSummary {
  id: string;
  name: string;
  username: string;
  role: Role;
  active: boolean;
  mustChangePassword: boolean;
  cpfMasked: string | null;
}

export interface LinkPeer {
  id: string;
  name: string;
  username: string;
  active?: boolean;
}

export interface TrainerTraineeLink {
  id: string;
  trainerId: string;
  traineeId: string;
  status: LinkStatus;
  endedReason: string | null;
  createdAt: string;
  respondedAt: string | null;
  endedAt: string | null;
  trainer?: LinkPeer;
  trainee?: LinkPeer;
}

/**
 * E11 — opção do filtro de equipamento.
 * `valor` é o canônico em inglês (é o que vai pro backend); `rotulo` é o que
 * aparece na tela. Mandar o rótulo quebraria o filtro em silêncio.
 */
export interface EquipamentoOpcao {
  valor: string;
  rotulo: string;
}

export interface MuscleGroup {
  id: string;
  name: string;
  displayName: string;
  exerciseCount: number;
}

export interface Exercise {
  id: string;
  externalId?: string;
  name: string;
  /** E11 — pt-BR quando existe; o inglês continua em `name` (fallback e busca) */
  namePt?: string | null;
  target: string;
  targetPt?: string | null;
  bodyPart: string;
  equipment: string | null;
  equipmentPt?: string | null;
  gifUrl: string | null;
  thumbnailUrl: string | null;
  instructions: string | null;
  instructionsEn?: string | null;
  attribution?: string | null;
  createdById?: string | null;
  muscleGroupId?: string;
  /** Só em exercício próprio; `thumbnailUrl` guarda a capa. */
  videoUrl?: string | null;
}

/** O bastante para reconhecer um exercício numa lista. */
export type ExerciseSummary = Omit<Exercise, 'instructions' | 'instructionsEn'>;

/** O que o personal preenche num exercício próprio. Sem `photoPath`/`videoPath`, a mídia fica. */
export interface OwnExercisePayload {
  name: string;
  muscleGroupId: string;
  target: string;
  equipment?: string;
  instructions?: string;
  photoPath?: string | null;
  videoPath?: string | null;
}

/** Treino do personal que usa um exercício próprio. */
export interface ExerciseWorkout {
  id: string;
  name: string;
  active: boolean;
}

export interface ImportedTraineeEntry {
  line: number;
  user: UserSummary;
  temporaryPassword: string;
}

export interface ImportedTraineeError {
  line: number;
  name?: string;
  reason: string;
}

export interface ImportTraineesCsvResult {
  totalRows: number;
  createdCount: number;
  errorCount: number;
  created: ImportedTraineeEntry[];
  errors: ImportedTraineeError[];
}

export interface BroadcastNoteResult {
  sentCount: number;
  recipientIds: string[];
}

export interface AlternativeExercise {
  id: string;
  name: string;
  namePt?: string | null;
  equipment: string | null;
  equipmentPt?: string | null;
  gifUrl: string | null;
  thumbnailUrl: string | null;
}

/**
 * Página do catálogo. `total`/`totalPages` são calculados COM os filtros aplicados,
 * e `page` volta já ajustada ao intervalo válido — dá pra navegar por todos os
 * 1.324 exercícios sem perder nenhum.
 */
export interface PaginatedExercises {
  items: Exercise[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}

/**
 * E7 — montador em lote. A configuração vive como **string** enquanto o
 * exercício está selecionado no picker (é o que os inputs manipulam); só vira
 * número na hora de montar o payload.
 */
export interface ConfigExercicio {
  mode: ExerciseMode;
  sets: string;
  reps: string;
  /** E10 — minutos, quando `mode === 'TIME'` */
  minutes: string;
  rest: string;
}

export interface ExercicioSelecionado {
  exercise: Exercise;
  config: ConfigExercicio;
}

/** Um item do `POST /workouts/:id/exercises/batch`. Sem `order`: quem define é o servidor. */
export interface AddExerciseBatchItem {
  exerciseId: string;
  mode?: ExerciseMode;
  sets?: number;
  /** obrigatório no modo REPS */
  reps?: string;
  /** obrigatório no modo TIME */
  durationSeconds?: number;
  restSeconds?: number;
  notes?: string;
}

export interface TodayExercise {
  id: string; // workoutExerciseId
  order: number;
  mode: ExerciseMode;
  sets: number;
  reps: string | null; // null no modo TIME
  durationSeconds: number | null; // preenchido no modo TIME
  restSeconds: number | null;
  notes: string | null;
  exercise: Exercise;
  alternatives: AlternativeExercise[];
}

/** E4 — uma série executada. */
export interface SetLog {
  setNumber: number;
  weight: number | null;
  reps: number | null;
  /** E10 — duração executada do bloco, em segundos */
  durationSeconds?: number | null;
}

export interface WorkoutExerciseLog {
  id: string;
  workoutExerciseId: string;
  status: ExerciseStatus;
  actualExerciseId: string | null;
  loadUsed: number | null;
  setsCompleted: number | null;
  totalSeconds?: number | null;
  note: string | null;
  sets?: SetLog[];
}

export interface WorkoutLog {
  id: string;
  workoutId: string;
  userId: string;
  date: string;
  completed: boolean;
  exerciseLogs: WorkoutExerciseLog[];
}

export interface TodayResponse {
  /** E9 — vem preenchido mesmo quando a sessão já foi CONCLUÍDA. */
  workoutLog: WorkoutLog | null;
  /** true = não havia treino marcado pra hoje; este é um treino "sugerido" (E1.1) */
  isFallback?: boolean;
  /** E9 — estado da sessão de hoje. */
  status: StatusDoDia;
  /** E9 — ISO da conclusão, quando `status === 'concluido'`. */
  concluidoEm: string | null;
  /** E9 — 'YYYY-MM-DD' em que o treino volta a liberar. */
  proximaLiberacao: string | null;
  workout: {
    id: string;
    name: string;
    dayOfWeek: number | null;
    exercises: TodayExercise[];
  } | null;
}

export interface Assignee {
  id: string;
  name: string;
}

export interface Workout {
  id: string;
  name: string;
  dayOfWeek: number | null;
  active: boolean;
  clonedFromId?: string | null;
  createdAt: string;
  _count?: { exercises: number };
  assignees?: Assignee[];
  /** Programa (contínuo, mesociclo ou desafio) ao qual o treino pertence. */
  program?: ProgramReference | null;
}

/** Uma vez do treino que o aluno mudou de dia. Dias em 'YYYY-MM-DD'; a rotina não muda. */
export interface Reschedule {
  id: string;
  workoutId: string;
  originalDayKey: string;
  scheduledDayKey: string;
}

export interface RescheduleTargetDay {
  dayKey: string;
  /** Outros treinos do aluno que já caem neste dia. */
  otherWorkoutNames: string[];
}

/** Uma vez do treino que ainda pode mudar de dia. */
export interface RescheduleOccurrence {
  originalDayKey: string;
  /** Igual ao original quando ainda não foi remarcada. */
  scheduledDayKey: string;
  rescheduleId: string | null;
  targetDays: RescheduleTargetDay[];
}

export interface WorkoutExerciseItem {
  id: string;
  order: number;
  mode: ExerciseMode;
  sets: number;
  reps: string | null;
  durationSeconds: number | null;
  restSeconds: number | null;
  notes: string | null;
  exercise: Exercise;
}

export interface WorkoutDetail extends Workout {
  exercises: WorkoutExerciseItem[];
  assignees: Assignee[];
}

export interface SetLogInput {
  setNumber: number;
  weight?: number;
  reps?: number;
  /** E10 — duração do bloco, em segundos */
  durationSeconds?: number;
}

export interface PatchExercisePayload {
  status: ExerciseStatus;
  actualExerciseId?: string;
  loadUsed?: number;
  setsCompleted?: number;
  /** E10 — tempo total; derivado de `sets` quando elas vierem */
  totalSeconds?: number;
  note?: string;
  /** E4 — substitui todas as séries do exercício nesta sessão (idempotente) */
  sets?: SetLogInput[];
}

export interface ProgressSummary {
  sessions: { last30days: number; delta: number; target: number };
  thisWeek?: {
    completedSessions: number;
    activeTrainees: number;
    todaySessions: number;
  };
  adherence: {
    pct: number;
    completedExercises: number;
    totalExercises: number;
    deltaPp: number;
  };
  streak: { current: number; best: number };
  cargaTotal: { current: number; deltaPct: number };
  /** E10 — minutos de exercício por tempo (cardio) nos últimos 30 dias */
  cardio: { minutes: number; deltaPct: number };
  heatmap: { date: string; level: number }[];
  ranking: { name: string; type: 'skip' | 'swap'; count: number }[];
  recentNotes: { text: string; exercise: string; date: string }[];
  // mantidos (evolução)
  frequency: { last30days: number; byWeek: { week: string; count: number }[] };
  mostSkipped: { exercise: string; count: number }[];
  mostReplaced: { from: string; to: string; count: number }[];
  loadProgression: {
    exercise: string;
    points: { date: string; loadUsed: number }[];
  }[];
}

export interface HistoryEntry {
  id: string;
  /** Quando o aluno treinou de verdade, mesmo se o treino foi remarcado. */
  date: string;
  /** Dia da rotina de onde o treino foi remarcado. */
  rescheduledFromDayKey?: string | null;
  completed: boolean;
  workout: { id: string; name: string; program?: ProgramReference | null };
  user: { id: string; name: string };
  exerciseLogs: {
    id: string;
    status: ExerciseStatus;
    loadUsed: number | null;
    setsCompleted: number | null;
    totalSeconds?: number | null;
    note: string | null;
    sets?: SetLog[];
    workoutExercise: { exercise: { name: string; namePt?: string | null } };
    actualExercise: { id: string; name: string; namePt?: string | null } | null;
  }[];
}

/** E6 — recado do personal pra aluna */
export interface TrainerNote {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  readAt: string | null;
  trainerLinkId?: string | null;
  isCurrentTrainer?: boolean;
  createdAt: string;
  from: { id: string; name: string };
}

/** E6 — foto de progresso (URL assinada, expira em ~1h) */
export interface ProgressPhoto {
  id: string;
  userId: string;
  takenAt: string;
  note: string | null;
  url: string;
}

// ── Evolução do aluno ───────────────────────────────────────────────────────

export type EvolutionVerdict =
  'not-started' | 'paused' | 'starting' | 'improving' | 'slowing' | 'steady';

export interface TrainingRhythm {
  totalSessions: number;
  firstDayKey: string | null;
  lastDayKey: string | null;
  daysSinceLastTraining: number | null;
  /** Semanas seguidas com pelo menos um treino. */
  streakInWeeks: number;
  bestStreakInWeeks: number;
  month: {
    /** 'AAAA-MM' */
    monthKey: string;
    sessions: number;
    previousMonthKey: string;
    previousMonthSessions: number;
    /** O mês anterior só até o mesmo dia. */
    previousSamePeriodSessions: number;
    comparison: 'first-month' | 'too-early' | 'ready';
  };
  /** As últimas 8 semanas, a atual por último. */
  weeks: { weekStartKey: string; trainedDays: number }[];
}

export interface ExerciseLoadProgress {
  exerciseId: string;
  name: string;
  namePt: string | null;
  points: { dayKey: string; load: number }[];
  hasRecentRecord: boolean;
}

export type TraineeGoal =
  'LOSE_WEIGHT' | 'GAIN_MUSCLE' | 'GAIN_STRENGTH' | 'CONDITIONING' | 'HEALTH';

/** O que o aluno conta sobre si. O peso atual é a última medida de peso. */
export interface TraineeProfileSummary {
  goal: TraineeGoal | null;
  goalDetails: string | null;
  heightInCentimeters: number | null;
  targetWeight: number | null;
}

export type TraineeProfileChanges = Partial<TraineeProfileSummary> & { currentWeight?: number };

export type BodyMeasurementType =
  'WEIGHT' | 'WAIST' | 'HIP' | 'CHEST' | 'ARM' | 'THIGH' | 'CALF';

export interface BodyMeasurement {
  id: string;
  type: BodyMeasurementType;
  value: number;
  dayKey: string;
  recordedByTrainer: boolean;
  canDelete: boolean;
}

export interface MeasurementsPayload {
  dayKey: string;
  values: { type: BodyMeasurementType; value: number }[];
}

export interface Evolution {
  todayKey: string;
  verdict: EvolutionVerdict;
  rhythm: TrainingRhythm;
  loads: ExerciseLoadProgress[];
  profile: TraineeProfileSummary;
  /** Da mais antiga para a mais nova. */
  measurements: BodyMeasurement[];
}

// ── Programas: treino contínuo, mesociclo e desafio ─────────────────────────

/** CONTINUOUS = treino normal constante · MESOCYCLE = fase em semanas · CHALLENGE = desafio em dias. */
export type ProgramType = 'CONTINUOUS' | 'MESOCYCLE' | 'CHALLENGE';
export type ProgramStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface ProgramReference {
  id: string;
  name: string;
  type: ProgramType;
}

export interface ProgramWorkoutSummary {
  id: string;
  name: string;
  dayOfWeek: number | null;
  active: boolean;
  _count?: { exercises: number };
}

export interface ProgramProgress {
  currentDayNumber: number;
  totalDays: number;
  completedWorkoutsCount: number;
  trainedDaysCount: number;
  progressPercentage: number;
  isLastDayReached: boolean;
}

export interface ProgramReport {
  programName: string;
  programType: ProgramType;
  totalDays: number;
  trainedDaysCount: number;
  completedWorkoutsCount: number;
  loadEvolutionPercentage: number | null;
  completedAt: string;
}

export interface ProgramAssignmentDetail {
  id: string;
  userId: string;
  user: { id: string; name: string };
  status: ProgramStatus;
  startDayKey: string;
  startDate: string;
  endDate: string | null;
  reportData: ProgramReport | null;
  progress?: ProgramProgress | null;
}

export interface TrainingProgram {
  id: string;
  name: string;
  description: string | null;
  type: ProgramType;
  targetWeeks: number | null;
  targetDays: number | null;
  clonedFromId?: string | null;
  createdAt: string;
  workouts: ProgramWorkoutSummary[];
  assignments: ProgramAssignmentDetail[];
}

export interface CreateProgramPayload {
  name: string;
  description?: string;
  type: ProgramType;
  targetWeeks?: number;
  targetDays?: number;
  workoutIds: string[];
  userIds: string[];
}

export interface UpdateProgramPayload {
  name?: string;
  description?: string | null;
  workoutIds?: string[];
}

/** GET /programs/current — programa em que o aluno está agora. */
export interface CurrentProgram {
  assignmentId: string;
  status: ProgramStatus;
  startDate: string;
  endDate: string | null;
  hasDeadline: boolean;
  report: ProgramReport | null;
  progress: ProgramProgress | null;
  program: {
    id: string;
    name: string;
    description: string | null;
    type: ProgramType;
    targetWeeks: number | null;
    targetDays: number | null;
    workouts: ProgramWorkoutSummary[];
  };
}

/** GET /programs/achievements — medalha de um programa com prazo concluído. */
export interface ProgramAchievement {
  assignmentId: string;
  programId: string;
  programName: string;
  programType: ProgramType;
  completedAt: string | null;
  report: ProgramReport;
}

/** Resposta de PATCH /workout-logs/:id/complete. */
export interface CompletedWorkoutLog extends WorkoutLog {
  programCompletion: { programCompleted: boolean; report: ProgramReport | null } | null;
}

// ── Redesign: dados novos da API ────────────────────────────────────────────

/** GET /workout-logs/last-performance — como o aluno fez cada exercício da última vez. */
export interface LastPerformance {
  performedAt: string;
  loadUsed: number | null;
  totalSeconds: number | null;
  sets: { setNumber: number; weight: number | null; reps: number | null; durationSeconds: number | null }[];
  /** Carga sugerida para hoje (kg). */
  suggestedWeight: number | null;
  /** increase = subir a carga · keep = repetir. */
  suggestionKind: 'increase' | 'keep' | null;
}

/** Indexado pelo id do exercício no treino (workoutExerciseId). */
export type LastPerformanceByWorkoutExerciseId = Record<string, LastPerformance>;

/** GET /workout-logs/exercise-stats/:exerciseId */
export interface ExerciseStats {
  timesPerformed: number;
  bestWeight: number | null;
  evolutionLast30DaysPercentage: number | null;
  lastPerformedAt: string | null;
}

/** GET /workout-logs/attention — bloco "Precisa de atenção" do dashboard. */
export interface AttentionItem {
  userId: string;
  userName: string;
  kind: 'inactive' | 'skipping';
  description: string;
  daysWithoutTraining: number | null;
}

// ── Observabilidade & Auditoria (/admin — v2.1) ─────────────────────────────

export interface RouteMetricSummary {
  method: string;
  route: string;
  count: number;
  errorCount: number;
  errorRatePct: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
}

export interface HourlyTrafficBucket {
  hour: string;
  total: number;
  errors4xx: number;
  errors5xx: number;
  p95Ms: number;
}

export interface HttpMetricsSnapshot {
  windowMinutes: number;
  uptimeSeconds: number;
  startedAt: string;
  nodeVersion: string;
  memory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    externalMb: number;
  };
  requests: {
    total: number;
    lifetimeTotal: number;
    perMinute: number;
    status2xx: number;
    status3xx: number;
    status4xx: number;
    status5xx: number;
    errorRatePct: number;
    clientErrorRatePct: number;
  };
  latencyMs: {
    avg: number;
    p50: number;
    p95: number;
    p99: number;
    max: number;
  };
  timeline: HourlyTrafficBucket[];
  topRoutes: RouteMetricSummary[];
  slowestRoutes: RouteMetricSummary[];
}

export type AdminAuditScope = 'academy' | 'platform';

export interface AdminOverview {
  scope?: AdminAuditScope;
  generatedAt: string;
  externalGrafanaUrl: string | null;
  database: {
    status: 'ok' | 'degraded';
    latencyMs: number;
    tableCount: number;
    migrationsApplied: number;
    migrationsPendingOrFailed: number;
  };
  cache: {
    enabled: boolean;
    entradas: number;
    hits: number;
    misses: number;
    taxaAcerto: number;
    emVoo: number;
  };
  /** Fotos e vídeos enviados pelo app; ausente enquanto a API não for atualizada. */
  storage?: {
    exerciseMedia: { fileCount: number; sizeInBytes: number };
    progressPhotos: { fileCount: number; sizeInBytes: number };
    disk: {
      totalInBytes: number;
      freeInBytes: number;
      usedPercent: number;
      alertPercent: number;
      isAboveAlert: boolean;
    } | null;
  } | null;
  http: HttpMetricsSnapshot;
  academy: {
    users: {
      total: number;
      active: number;
      inactive: number;
      byRole: Record<Role, number>;
      activeByRole: Record<Role, number>;
    };
    links: {
      active: number;
      pending: number;
      traineesWithoutTrainer: number;
    };
    sessions: {
      today: number;
      thisWeek?: number;
      completedThisWeek?: number;
      activeTraineesThisWeek?: number;
      last7Days: number;
      last30Days: number;
      completedLast30Days: number;
    };
  };
  security: {
    last24h: {
      totalEvents: number;
      loginSuccess: number;
      loginFailure: number;
      loginLocked: number;
      authzDenied: number;
      rateLimitExceeded: number;
      profileSwitched: number;
      passwordResets: number;
    };
    loginDaily7d: {
      day: string;
      success: number;
      failure: number;
      locked: number;
    }[];
    topSuspiciousIps24h: {
      ip: string;
      count: number;
    }[];
  };
}

export interface AdminAccessLogUser {
  id: string;
  name: string;
  username: string;
  role: Role;
}

export interface AdminAccessLogItem {
  id: string;
  event: string;
  eventLabel?: string;
  category?: 'acesso' | 'contas' | 'vinculos' | 'seguranca';
  summary?: string;
  detail?: string | null;
  userId?: string | null;
  actorUserId?: string | null;
  identifierMasked: string | null;
  ip?: string;
  userAgent?: string | null;
  method?: string | null;
  path?: string | null;
  statusCode?: number | null;
  reason?: string | null;
  requestId?: string | null;
  durationMs?: number | null;
  createdAt: string;
  user: AdminAccessLogUser | null;
  actor: AdminAccessLogUser | null;
}

export interface AdminAccessLogPage {
  scope?: AdminAuditScope;
  items: AdminAccessLogItem[];
  total: number;
  limit: number;
  offset: number;
}

