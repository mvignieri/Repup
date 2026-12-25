/**
 * Icone dell'app: un unico set (Phosphor, licenza MIT) con nomi per RUOLO.
 * Per cambiare un'icona o l'intero set si modifica solo questo file.
 * Stili: "bold" di default (impostato in main.tsx), "fill" per lo stato attivo, "duotone" per le icone decorative grandi.
 */
import {
  Barbell, Basketball, Boat, BoxingGlove, DotsThreeCircle, Flame, House, Lightning, MapPin, Medal, Path, PersonSimpleBike,
  PersonSimpleRun, PersonSimpleSwim, PersonSimpleTaiChi, PersonSimpleWalk, Racquet, SoccerBall, TennisBall, Tree, Volleyball, Waves,
  type Icon, type IconProps,
} from '@phosphor-icons/react';
import type { PlaceKind, RunPreset, SportId } from '../db/types';

export {
  House as IHome,
  Barbell as IWorkout,
  PersonSimpleRun as IRun,
  CalendarBlank as IJournal,
  UserCircle as IProfile,
  Timer as ITimer,
  Fire as IFire,
  Lightning as IFartlek,
  Scales as IWeight,
  NotePencil as INote,
  BookOpen as ILibrary,
  Trophy as ITrophy,
  MapPin as IGym,
  GearSix as ISettings,
  CheckCircle as IDone,
  Check as ICheck,
  ArrowsClockwise as ISync,
  CloudCheck as ICloud,
  WifiSlash as IOffline,
  Warning as IWarning,
  FlagCheckered as IFinish,
  Play as IPlay,
  Pause as IPause,
  SkipForward as ISkip,
  Stop as IStop,
  Tree as IOutdoor,
  Gauge as ITreadmill,
  Plus as IPlus,
  Minus as IMinus,
  X as IClose,
  CaretLeft as IBack,
  CaretRight as IChevron,
  ArrowUp as IUp,
  ArrowDown as IDown,
  TrendUp as IIncrease,
  ShareNetwork as IShare,
  Sparkle as ISparkle,
  DiceFive as IDice,
  ClipboardText as IClipboard,
  ClockCounterClockwise as IHistory,
  Bed as IRest,
  ArrowsLeftRight as ITransition,
  Confetti as IConfetti,
  ArrowCounterClockwise as IRepeat,
  HandFist as IFirstTime,
  DeviceMobile as IInstall,
  Export as IShareIOS,
  PlusSquare as IAddHome,
  DownloadSimple as IDownload,
  UploadSimple as IUpload,
  Trash as ITrash,
  CalendarDots as IPlan,
  ChartLineUp as IProgress,
  NotePencil as ILog,
  Pulse as ILoad,
  Lock as ILock,
  PencilSimple as IEdit,
  Flame as IWod,
} from '@phosphor-icons/react';

/** Icona del tipo di intervalli: fulmine per il fartlek, corridore / bici / barca per il continuo. */
export function RunTypeIcon({ preset, ...props }: { preset: Pick<RunPreset, 'type' | 'activity'> } & IconProps) {
  if (preset.type !== 'steady') return <Lightning {...props} />;
  if (preset.activity === 'bike') return <PersonSimpleBike {...props} />;
  if (preset.activity === 'row') return <Boat {...props} />;
  return <PersonSimpleRun {...props} />;
}

const SPORT_ICON: Record<SportId, Icon> = {
  gym: Barbell, run: PersonSimpleRun, crossfit: Flame, hyrox: Medal, football: SoccerBall, basketball: Basketball,
  volleyball: Volleyball, tennis: TennisBall, padel: Racquet, cycling: PersonSimpleBike, swimming: PersonSimpleSwim,
  martial: BoxingGlove, mobility: PersonSimpleTaiChi, walk: PersonSimpleWalk, other: DotsThreeCircle,
};
export function SportIcon({ sport, ...props }: { sport: SportId } & IconProps) {
  const C = SPORT_ICON[sport] ?? DotsThreeCircle;
  return <C {...props} />;
}

/** Colore di ogni gruppo di sport, coerente in tutta l'app (classi .ico.<colore>). */
export const SPORT_TONE: Record<SportId, 'lime' | 'orange' | 'blue' | 'violet'> = {
  gym: 'lime', crossfit: 'lime', hyrox: 'lime', martial: 'lime',
  run: 'orange', cycling: 'orange', walk: 'orange', swimming: 'blue',
  football: 'violet', basketball: 'violet', volleyball: 'violet', tennis: 'blue', padel: 'blue',
  mobility: 'blue', other: 'violet',
};

const PLACE_ICON: Record<PlaceKind, Icon> = {
  gym: Barbell, home: House, park: Tree, field: SoccerBall, court: Basketball, pool: Waves, road: Path, track: PersonSimpleRun, other: MapPin,
};
export function PlaceIcon({ kind, ...props }: { kind?: PlaceKind } & IconProps) {
  const C = PLACE_ICON[kind ?? 'gym'] ?? MapPin;
  return <C {...props} />;
}
