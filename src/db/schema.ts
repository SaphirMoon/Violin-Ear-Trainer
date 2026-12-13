import type { Timbre } from '../audio/timbres'
import type { IntervalName, Temperament } from '../theory/intervals'
import type { NoteNaming } from '../theory/notes'
import type { KeyId } from '../theory/keys'
import type { RegisterId } from '../theory/ranges'
import type { SessionBlock } from '../training/sessionPlan'
import type { Judgement } from '../training/judgement'
import type { StaircaseState } from '../training/staircase'

/** Bump when a stored shape changes; every record carries it (FR-ST-05). */
export const SCHEMA_VERSION = 1

/** Fields every stored record has, so data can move to a backend or native app later (FR-ST-05). */
export interface BaseRecord {
  id: string
  /** Epoch milliseconds. */
  createdAt: number
  updatedAt: number
  schemaVersion: number
}

export type ModuleId = 'assess' | 'discrim' | 'inton' | 'ident' | 'play'

/** Colour theme: follow the operating system, or force dark / light. */
export type ThemePreference = 'system' | 'dark' | 'light'

export interface SettingsRecord extends BaseRecord {
  id: 'settings'
  a4Hz: number
  temperament: Temperament
  noteNaming: NoteNaming
  /** ± cents counted as "in tune" in Play & Judge (FR-PL-03). */
  inTuneToleranceCents: number
  /** Headphone / Bluetooth delay subtracted from reaction times (FR-ST-01). */
  outputLatencyMs: number
  /** When navigator.storage.persist() was last requested (FR-ST-02). */
  persistRequestedAt?: number
  /** Last JSON export (FR-ST-04 backup reminder). */
  lastBackupAt?: number
  /** Colour theme; missing in records saved before the theme setting existed (= system). */
  theme?: ThemePreference
  /** Last time the user changed a setting (internal bookkeeping fields do not count). */
  editedAt?: number
  /** Last choices in "Chạy gam" (FR-SC-07); remembered without counting as a settings edit. */
  scalePrefs?: ScalePrefs
  /** Last choices in "Bài riêng" (FR-SC-12); the tempo is kept per piece. */
  piecePrefs?: PiecePrefs
  /** Score shown last in "Nghe bản nhạc" (FR-LS-03). */
  listenScoreId?: string
}

export interface PiecePrefs {
  /** Piece shown last. */
  pieceId?: string
  click: boolean
  along?: 'full' | 'click'
}

/** Remembered tempo and run choices of the "Chạy gam" section. */
export interface ScalePrefs {
  bpm: number
  notesPerBeat: 1 | 2
  /** Metronome click while the run plays. */
  click: boolean
  tonic?: string
  pattern?: string
  /** "Kéo cùng" plays the model ('full') or only the click ('click'). */
  along?: 'full' | 'click'
}

export interface SessionRecord extends BaseRecord {
  startedAt: number
  endedAt?: number
  plan: SessionBlock[]
  notes?: string
}

export interface TrialRecord extends BaseRecord {
  sessionId?: string
  module: ModuleId
  /** e.g. 'higher-lower', 'same-different', 'drone-P5', 'degree'. */
  exerciseType: string
  timbre?: Timbre
  referenceHz: number
  targetHz: number
  deviationCents: number
  interval?: IntervalName
  degree?: number
  correctAnswer: string
  userAnswer: string
  isCorrect: boolean
  reactionMs: number
  staircaseLevel: number
}

export interface AssessmentRecord extends BaseRecord {
  timbre: Timbre
  register: RegisterId
  thresholdCents: number
  reversals: number[]
  trialCount: number
}

export type { Judgement }

export interface PlayTakeRecord extends BaseRecord {
  sessionId?: string
  targetMidi: number
  targetHz: number
  /** Drone interval when played against a drone (just ratio reference). */
  droneInterval?: IntervalName
  measuredCentsMedian: number
  /** [seconds since onset, cents from target] pairs. */
  pitchTrace: [number, number][]
  selfJudgement: Judgement
  actualJudgement: Judgement
  matched: boolean
}

/** One played scale (FR-PL-05). */
export interface ScaleTakeRecord extends BaseRecord {
  sessionId?: string
  key: KeyId
  octaves: 1 | 2
  /** Every expected note with its deviation from equal temperament (null = not found). */
  notes: { midi: number; cents: number | null }[]
  found: number
  total: number
  meanAbsCents: number | null
}

/** One take of a run in "Chạy gam" (FR-SC-09) or of a piece in "Bài riêng" (FR-SC-12). */
export interface ScaleRunRecord extends BaseRecord {
  /** TonicId, e.g. 'G'; PIECE_TONIC for a piece. */
  tonic: string
  /** ScalePatternId, e.g. 'harmonicMinor'; the piece id for a piece. */
  pattern: string
  /** Kéo cùng (with the beat grid) or Tự kéo (free tempo). */
  mode: 'along' | 'self'
  /** Kéo cùng: the model was played ('full') or only the click ('click'). */
  accompaniment?: 'full' | 'click'
  bpm: number
  notesPerBeat: 1 | 2
  click: boolean
  a4Hz: number
  toleranceCents: number
  /** Every expected note with its result. */
  notes: {
    midi: number
    status: 'ok' | 'flat' | 'sharp' | 'wrong' | 'missed'
    cents: number | null
    playedMidi?: number
  }[]
  counts: Record<'ok' | 'flat' | 'sharp' | 'wrong' | 'missed', number>
  meanAbsCents: number | null
}

/** A piece typed by the player for "Bài riêng" (FR-SC-12). */
export interface PieceRecord extends BaseRecord {
  title: string
  /** The notes as typed (see theory/pieceText). */
  text: string
  /** Key signature in fifths, −7…7; it only changes how the notes are written. */
  keySignature: number
  /** Quarter-note beats per bar. */
  beats: 2 | 3 | 4
  /** Last tempo used for this piece. */
  bpm: number
}

/** A MusicXML score kept for "Nghe bản nhạc" (FR-LS-03). */
export interface ScoreFileRecord extends BaseRecord {
  title: string
  fileName: string
  /** The MusicXML text (an .mxl file is stored unpacked). */
  xml: string
  /** Tempo chosen for the first tempo mark; absent = as written. */
  bpm?: number
  /** Tracks (part staves) switched off. */
  muted?: number[]
}

/** `tonic` of the takes of a typed piece. */
export const PIECE_TONIC = 'piece'

export interface SkillStateRecord extends BaseRecord {
  /** Module plus variant, e.g. 'discrim:higher-lower:sine'. Also the record id. */
  key: string
  currentDeltaCents: number
  staircase?: StaircaseState
  ease?: number
  nextDueAt?: number
}

export const DEFAULT_SETTINGS: Omit<SettingsRecord, keyof BaseRecord> = {
  a4Hz: 440,
  temperament: 'equal',
  noteNaming: 'letter',
  inTuneToleranceCents: 10,
  outputLatencyMs: 0,
  theme: 'system',
}
