/**
 * Icone dell'app: un unico set (Phosphor, licenza MIT) con nomi per RUOLO.
 * Per cambiare un'icona o l'intero set si modifica solo questo file.
 * Stili: "bold" di default (impostato in main.tsx), "fill" per lo stato attivo, "duotone" per le icone decorative grandi.
 */
import { Lightning, PersonSimpleRun, type IconProps } from '@phosphor-icons/react';
import type { RunPreset } from '../db/types';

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
} from '@phosphor-icons/react';

/** Icona del tipo di corsa: fulmine per il fartlek, corridore per la corsa continua. */
export function RunTypeIcon({ preset, ...props }: { preset: Pick<RunPreset, 'type'> } & IconProps) {
  return preset.type === 'steady' ? <PersonSimpleRun {...props} /> : <Lightning {...props} />;
}
