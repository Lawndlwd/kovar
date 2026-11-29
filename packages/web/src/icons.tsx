import type { CSSProperties, ReactNode } from 'react'

// Kovar's icons, drawn for the app on one 24px grid: rounded lines, a soft tint behind the main shape
// and a small orange (ember) detail where it means something. Classes in kovar.css ("Icons"): ic-t tint,
// ic-s solid, ic-e ember fill, ic-ep ember line. `sw` is the stroke as it reads at a 16px icon, so sizes
// and weights stay what each place asked for before.

type IconProps = {
  size?: number
  sw?: number
  className?: string
  style?: CSSProperties
  stroke?: string
}

/** `kind: 'dir'` marks an icon that points along the line (→): it mirrors in a right-to-left language. */
function drawn(parts: ReactNode, defSize: number, defSw: number, kind?: 'dir') {
  const base = kind === 'dir' ? 'ic ic-dir' : 'ic'
  return ({ size = defSize, sw = defSw, className, style, stroke = 'currentColor' }: IconProps) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={sw * 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `${base} ${className}` : base}
      style={style}
      aria-hidden="true"
    >
      {parts}
    </svg>
  )
}

/** What waits for you: a tray, the orange dot when something needs you. */
export const IconInbox = drawn(
  <>
    <path d="M4 13h4.5l1.5 2.5h4l1.5-2.5H20v4.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" className="ic-t" />
    <path d="M4 13l2.2-7a2 2 0 0 1 1.9-1.5h6.4" />
    <path d="M20 13v4.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V13" />
    <path d="M4 13h4.5l1.5 2.5h4l1.5-2.5H20l-1.4-4.5" />
    <path d="M10 15.5h4" className="ic-ep" />
    <circle cx="18.5" cy="5" r="2.2" className="ic-e" />
  </>,
  18,
  1.2,
)

/** The numbers: a gauge with an orange needle. */
export const IconDashboard = drawn(
  <>
    <path d="M4.5 17a7.5 7.5 0 0 1 15 0z" className="ic-t" />
    <path d="M4.5 17a7.5 7.5 0 1 1 15 0" />
    <path d="M12 9.5v1.3M7.5 11.6l.9.9M16.5 11.6l-.9.9" />
    <path d="M12 17l3.4-4.4" className="ic-ep" />
    <circle cx="12" cy="17" r="1.6" className="ic-e" />
    <path d="M3.5 20h17" />
  </>,
  18,
  1.2,
)

/** The board: stacked cards, the front one plays. */
export const IconPieces = drawn(
  <>
    <path d="M7.5 4.5h9" />
    <path d="M5.5 7.5h13" />
    <path d="M6 10.5h12a2 2 0 0 1 2 2v5.5a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-5.5a2 2 0 0 1 2 -2z" className="ic-t" />
    <path d="M6 10.5h12a2 2 0 0 1 2 2v5.5a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-5.5a2 2 0 0 1 2 -2z" />
    <path d="M10.6 13v4.5l3.8-2.25z" className="ic-e" />
  </>,
  18,
  1.2,
)

/** Days, today in orange. */
export const IconCalendar = drawn(
  <>
    <path d="M5.5 5.5h13a2 2 0 0 1 2 2V10h-17V7.5a2 2 0 0 1 2-2z" className="ic-t" />
    <path d="M5.5 5.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1 -2 2h-13a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2z" />
    <path d="M3.5 10h17" />
    <path d="M8 3.5v4M16 3.5v4" />
    <circle cx="8" cy="14.5" r="1" className="ic-s" />
    <circle cx="12" cy="14.5" r="1" className="ic-s" />
    <circle cx="8" cy="17.5" r="1" className="ic-s" />
    <path
      d="M15.1 13.2h1.8a0.9 0.9 0 0 1 0.9 0.9v1.8a0.9 0.9 0 0 1 -0.9 0.9h-1.8a0.9 0.9 0 0 1 -0.9 -0.9v-1.8a0.9 0.9 0 0 1 0.9 -0.9z"
      className="ic-e"
    />
  </>,
  14,
  1.4,
)

/** A flag and orange speed lines. */
export const IconSprint = drawn(
  <>
    <path d="M6 4.5h11l-2.2 3.5 2.2 3.5H6z" className="ic-t" />
    <path d="M6 4.5h11l-2.2 3.5 2.2 3.5H6" />
    <path d="M6 21V3.5" />
    <path d="M10 16h6M12.5 19.5h7" className="ic-ep" />
  </>,
  18,
  1.2,
)

/** Shelved media, one leaning in orange. */
export const IconLibrary = drawn(
  <>
    <path d="M4.8 4.5h1.9a0.8 0.8 0 0 1 0.8 0.8v13.4a0.8 0.8 0 0 1 -0.8 0.8h-1.9a0.8 0.8 0 0 1 -0.8 -0.8v-13.4a0.8 0.8 0 0 1 0.8 -0.8z" />
    <path
      d="M10.3 6.5h1.9a0.8 0.8 0 0 1 0.8 0.8v11.4a0.8 0.8 0 0 1 -0.8 0.8h-1.9a0.8 0.8 0 0 1 -0.8 -0.8v-11.4a0.8 0.8 0 0 1 0.8 -0.8z"
      className="ic-t"
    />
    <path d="M10.3 6.5h1.9a0.8 0.8 0 0 1 0.8 0.8v11.4a0.8 0.8 0 0 1 -0.8 0.8h-1.9a0.8 0.8 0 0 1 -0.8 -0.8v-11.4a0.8 0.8 0 0 1 0.8 -0.8z" />
    <path d="M15.2 7.3l3-.8 3.2 12.4-3 .8z" className="ic-ep" />
    <path d="M2.5 19.5h19" />
    <path d="M9.5 9.5h3.5" />
  </>,
  18,
  1.2,
)

/** The talk hammer's bubble with an orange spark. */
export const IconChat = drawn(
  <>
    <path
      d="M7 5h10a3.5 3.5 0 0 1 3.5 3.5v4.5a3.5 3.5 0 0 1-3.5 3.5h-5l-3.5 3v-3H7a3.5 3.5 0 0 1-3.5-3.5V8.5A3.5 3.5 0 0 1 7 5z"
      className="ic-t"
    />
    <path d="M7 5h10a3.5 3.5 0 0 1 3.5 3.5v4.5a3.5 3.5 0 0 1-3.5 3.5h-5l-3.5 3v-3H7a3.5 3.5 0 0 1-3.5-3.5V8.5A3.5 3.5 0 0 1 7 5z" />
    <path d="M12 7.35l1.09 2.31 2.31 1.09-2.31 1.09-1.09 2.31-1.09-2.31-2.31-1.09 2.31-1.09z" className="ic-e" />
  </>,
  18,
  1.2,
)

/** Scheduled work: a loop with a play mark. */
export const IconRuns = drawn(
  <>
    <path d="M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15z" className="ic-t" />
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
    <path d="M19.8 3.8v3.8H16" className="ic-ep" />
    <path d="M10.5 9.2v5.6l4.6-2.8z" className="ic-s" />
  </>,
  18,
  1.2,
)

/** A notebook with an orange ribbon. */
export const IconMemory = drawn(
  <>
    <path d="M6.5 3.5h2v17h-2a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z" className="ic-t" />
    <path d="M6.5 3.5h11a2 2 0 0 1 2 2v13a2 2 0 0 1 -2 2h-11a2 2 0 0 1 -2 -2v-13a2 2 0 0 1 2 -2z" />
    <path d="M8.5 3.5v17" />
    <path d="M11.5 11h5M11.5 14.5h3.5" />
    <path d="M13.5 3.5h4v5.5l-2-1.5-2 1.5z" className="ic-e" />
  </>,
  16,
  1.4,
)

/** An agent: a small bot with an orange antenna. */
export const IconAgents = drawn(
  <>
    <path
      d="M7.0 8.5h10.0a2.5 2.5 0 0 1 2.5 2.5v6.0a2.5 2.5 0 0 1 -2.5 2.5h-10.0a2.5 2.5 0 0 1 -2.5 -2.5v-6.0a2.5 2.5 0 0 1 2.5 -2.5z"
      className="ic-t"
    />
    <path d="M7.0 8.5h10.0a2.5 2.5 0 0 1 2.5 2.5v6.0a2.5 2.5 0 0 1 -2.5 2.5h-10.0a2.5 2.5 0 0 1 -2.5 -2.5v-6.0a2.5 2.5 0 0 1 2.5 -2.5z" />
    <path d="M12 8.5V6" />
    <path d="M2.5 13v2.5M21.5 13v2.5" />
    <circle cx="9.5" cy="13.5" r="1.25" className="ic-s" />
    <circle cx="14.5" cy="13.5" r="1.25" className="ic-s" />
    <path d="M10.2 16.6h3.6" />
    <circle cx="12" cy="4.3" r="1.7" className="ic-e" />
  </>,
  18,
  1.2,
)

/** Where it goes out: waves around an orange dot. */
export const IconChannels = drawn(
  <>
    <path d="M8.6 15.4a4.8 4.8 0 0 1 0-6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8" className="ic-ep" />
    <path d="M5.7 18.3a8.9 8.9 0 0 1 0-12.6M18.3 5.7a8.9 8.9 0 0 1 0 12.6" />
    <circle cx="12" cy="12" r="3.2" className="ic-t" />
    <circle cx="12" cy="12" r="1.8" className="ic-e" />
  </>,
  18,
  1.2,
)

/** Shapes: square, circle, orange triangle. */
export const IconFormats = drawn(
  <>
    <path d="M5.4 4h3.7a1.4 1.4 0 0 1 1.4 1.4v3.7a1.4 1.4 0 0 1 -1.4 1.4h-3.7a1.4 1.4 0 0 1 -1.4 -1.4v-3.7a1.4 1.4 0 0 1 1.4 -1.4z" />
    <circle cx="17.25" cy="7.25" r="3.25" className="ic-t" />
    <circle cx="17.25" cy="7.25" r="3.25" />
    <path d="M7.25 13.5l3.6 6.3H3.65z" className="ic-ep" />
    <path d="M15.4 14h3.7a1.4 1.4 0 0 1 1.4 1.4v3.7a1.4 1.4 0 0 1 -1.4 1.4h-3.7a1.4 1.4 0 0 1 -1.4 -1.4v-3.7a1.4 1.4 0 0 1 1.4 -1.4z" />
  </>,
  18,
  1.2,
)

/** Sliders, one orange knob. */
export const IconSettings = drawn(
  <>
    <path d="M4 6h9M18.5 6h1.5M4 12h3M11.5 12h8.5M4 18h7M15.5 18h4.5" />
    <circle cx="15.75" cy="6" r="2.25" className="ic-t" />
    <circle cx="15.75" cy="6" r="2.25" />
    <circle cx="9.25" cy="12" r="2.25" className="ic-e" />
    <circle cx="13.25" cy="18" r="2.25" className="ic-t" />
    <circle cx="13.25" cy="18" r="2.25" />
  </>,
  16,
  1.4,
)

/** The talk hammer itself, sparks in orange. */
export const IconStudio = drawn(
  <>
    <path d="M9.5 4h8a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3h-3.2l-2 2v-2H9.5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" className="ic-t" />
    <path d="M9.5 4h8a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3h-3.2l-2 2v-2H9.5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" />
    <path d="M14 13.5l3.6 7" />
    <path d="M3.9 4.2L2.3 3.2M3.4 7.5H1.6M3.9 10.8l-1.6 1" className="ic-ep" />
  </>,
  18,
  1.2,
)

/** The day rising, orange rays. */
export const IconToday = drawn(
  <>
    <path d="M7.5 17.5a4.5 4.5 0 0 1 9 0z" className="ic-t" />
    <path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" />
    <path d="M3.5 17.5h17M7.5 20.5h9" />
    <path d="M12 6.5v2M6.3 9.3l1.4 1.4M17.7 9.3l-1.4 1.4M3.8 14h1.6M18.6 14h1.6" className="ic-ep" />
    <circle cx="12" cy="15.3" r="1.2" className="ic-e" />
  </>,
  18,
  1.2,
)

/** More: lines with an orange dot. */
export const IconMenu = drawn(
  <>
    <path d="M4.5 7h15M4.5 12h15M4.5 17h9" />
    <circle cx="18" cy="17" r="1.8" className="ic-e" />
  </>,
  18,
  1.2,
)

/** Three dots, the middle one orange. */
export const IconMore = drawn(
  <>
    <circle cx="6" cy="12" r="1.6" className="ic-s" />
    <circle cx="12" cy="12" r="1.6" className="ic-e" />
    <circle cx="18" cy="12" r="1.6" className="ic-s" />
  </>,
  16,
  1.2,
)

export const IconUpload = drawn(
  <>
    <path d="M12 15V4.5M7.5 9l4.5-4.5L16.5 9" className="ic-ep" />
    <path d="M4.5 14.5v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3.5" />
  </>,
  14,
  1.5,
)

export const IconArrowUp = drawn(<path d="M12 19V5M6.5 10.5L12 5l5.5 5.5" />, 14, 1.5)

export const IconArrowDown = drawn(<path d="M12 5v14M6.5 13.5L12 19l5.5-5.5" />, 14, 1.5)

export const IconRetry = drawn(
  <>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
    <path d="M19.8 3.8v3.8H16" className="ic-ep" />
  </>,
  14,
  1.5,
)

export const IconAlert = drawn(
  <>
    <path d="M12 6.5v7" />
    <circle cx="12" cy="17.3" r="1.3" className="ic-s" />
  </>,
  14,
  1.6,
)

export const IconInfo = drawn(
  <>
    <path d="M12 10.5v7" />
    <circle cx="12" cy="6.8" r="1.3" className="ic-s" />
  </>,
  14,
  1.6,
)

export const IconChevDown = drawn(<path d="M6.5 9.5L12 15l5.5-5.5" />, 12, 1.6)

export const IconChevRight = drawn(<path d="M9.5 6.5L15 12l-5.5 5.5" />, 12, 1.6, 'dir')

export const IconUpDown = drawn(<path d="M8 9.5l4-4 4 4M8 14.5l4 4 4-4" />, 14, 1.5)

export const IconSearch = drawn(
  <>
    <circle cx="10.8" cy="10.8" r="6.3" />
    <path d="M15.6 15.6l4.4 4.4" />
    <path d="M7.6 9.6a3.4 3.4 0 0 1 2.4-2.5" className="ic-ep" />
  </>,
  15,
  1.5,
)

export const IconBell = drawn(
  <>
    <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4z" className="ic-t" />
    <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4z" />
    <path d="M10 21.2h4" className="ic-ep" />
  </>,
  17,
  1.4,
)

export const IconGrid = drawn(
  <>
    <path d="M5.5 4h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1 -1.5 1.5h-3.5a1.5 1.5 0 0 1 -1.5 -1.5v-3.5a1.5 1.5 0 0 1 1.5 -1.5z" />
    <path
      d="M15.0 4h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1 -1.5 1.5h-3.5a1.5 1.5 0 0 1 -1.5 -1.5v-3.5a1.5 1.5 0 0 1 1.5 -1.5z"
      className="ic-t"
    />
    <path
      d="M15.0 4h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1 -1.5 1.5h-3.5a1.5 1.5 0 0 1 -1.5 -1.5v-3.5a1.5 1.5 0 0 1 1.5 -1.5z"
      className="ic-ep"
    />
    <path d="M5.5 13.5h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1 -1.5 1.5h-3.5a1.5 1.5 0 0 1 -1.5 -1.5v-3.5a1.5 1.5 0 0 1 1.5 -1.5z" />
    <path d="M15.0 13.5h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1 -1.5 1.5h-3.5a1.5 1.5 0 0 1 -1.5 -1.5v-3.5a1.5 1.5 0 0 1 1.5 -1.5z" />
  </>,
  16,
  1.4,
)

export const IconFile = drawn(
  <>
    <path d="M13.5 3.5v5h5z" className="ic-t" />
    <path d="M7 3.5h6.5l5 5V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z" />
    <path d="M13.5 3.5v5h5" className="ic-ep" />
    <path d="M8.5 13h7M8.5 16.5h4.5" />
  </>,
  16,
  1.4,
)

export const IconClock = drawn(
  <>
    <circle cx="12" cy="12" r="8" className="ic-t" />
    <circle cx="12" cy="12" r="8" />
    <path d="M12 7.5V12l3 2" className="ic-ep" />
  </>,
  16,
  1.4,
)

export const IconTrash = drawn(
  <>
    <path d="M4.5 7h15M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" />
    <path d="M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12" />
    <path d="M10.3 11v5.5M13.7 11v5.5" />
  </>,
  14,
  1.4,
)

export const IconPin = drawn(
  <>
    <path d="M10 3.5h4v6l3.5 4h-11l3.5-4z" className="ic-t" />
    <path d="M9 3.5h6M10 3.5v6L6.5 13.5h11L14 9.5v-6" />
    <path d="M12 13.5v7" className="ic-ep" />
  </>,
  12,
  1.5,
)

export const IconMic = drawn(
  <>
    <path d="M12 3.5h0a3 3 0 0 1 3 3v5a3 3 0 0 1 -3 3h-0a3 3 0 0 1 -3 -3v-5a3 3 0 0 1 3 -3z" className="ic-t" />
    <path d="M12 3.5h0a3 3 0 0 1 3 3v5a3 3 0 0 1 -3 3h-0a3 3 0 0 1 -3 -3v-5a3 3 0 0 1 3 -3z" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" />
    <path d="M10.5 7.5h3" className="ic-ep" />
  </>,
  15,
  1.4,
)

export const IconStudioMic = drawn(
  <>
    <path d="M12 3h0a3 3 0 0 1 3 3v4a3 3 0 0 1 -3 3h-0a3 3 0 0 1 -3 -3v-4a3 3 0 0 1 3 -3z" className="ic-t" />
    <path d="M12 3h0a3 3 0 0 1 3 3v4a3 3 0 0 1 -3 3h-0a3 3 0 0 1 -3 -3v-4a3 3 0 0 1 3 -3z" />
    <path d="M9 6.5h2.5M9 9.5h2.5" />
    <path d="M6 10.5a6 6 0 0 0 12 0M12 16.5v4M8.5 20.5h7" />
  </>,
  96,
  0.9,
)

export const IconPlus = drawn(<path d="M12 5v14M5 12h14" />, 14, 1.5)

export const IconFolder = drawn(
  <>
    <path d="M3.5 9.5h17V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" className="ic-t" />
    <path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
    <path d="M5.5 5h4l2 2.5" className="ic-ep" />
  </>,
  15,
  1.3,
)

export const IconCheck = drawn(<path d="M5 12.5l4.5 4.5L19 7.5" />, 11, 2.2)

export const IconCross = drawn(<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />, 11, 2.2)

export const IconTimeout = drawn(
  <>
    <path d="M9.2 19.5c.5-2 2.8-3 2.8-4.7 0 1.7 2.3 2.7 2.8 4.7z" className="ic-e" />
    <path d="M7 3.5h10M7 20.5h10" />
    <path d="M8 3.5c0 4.3 4 5 4 8.5s-4 4.2-4 8.5M16 3.5c0 4.3-4 5-4 8.5s4 4.2 4 8.5" />
  </>,
  11,
  1.8,
)

export const IconSkip = drawn(
  <>
    <path d="M6 6l7.5 6L6 18z" />
    <path d="M18 6v12" />
  </>,
  11,
  1.8,
)

export const IconExpand = drawn(<path d="M4.5 9.5v-5h5M14.5 4.5h5v5M19.5 14.5v5h-5M9.5 19.5h-5v-5" />, 14, 1.5)

export const IconPopout = drawn(
  <>
    <path d="M13.5 4.5h6v6M19.5 4.5L11 13" className="ic-ep" />
    <path d="M17.5 14v4a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V8A1.5 1.5 0 0 1 6 6.5h4" />
  </>,
  14,
  1.5,
)

export const IconCollapseDock = drawn(
  <>
    <path d="M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1 -2 2h-13a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2z" />
    <path d="M14.5 4.5h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-4z" className="ic-t" />
    <path d="M14.5 4.5v15" />
    <path d="M8 9.5l2.5 2.5L8 14.5" className="ic-ep" />
  </>,
  14,
  1.5,
)

export const IconText = drawn(
  <>
    <path d="M5.5 6h13M12 6v13" />
    <path d="M9.5 19h5" className="ic-ep" />
  </>,
  16,
  1.4,
)

export const IconHeading = drawn(
  <>
    <path d="M6 5v14M16 5v14M6 12h10" />
    <path d="M19.5 10.5l1.5-1v8" className="ic-ep" />
  </>,
  16,
  1.4,
)

export const IconBulletList = drawn(
  <>
    <circle cx="5.5" cy="7" r="1.4" className="ic-e" />
    <circle cx="5.5" cy="12" r="1.4" className="ic-s" />
    <circle cx="5.5" cy="17" r="1.4" className="ic-s" />
    <path d="M9.5 7h10M9.5 12h10M9.5 17h10" />
  </>,
  16,
  1.4,
)

export const IconNumberList = drawn(
  <>
    <path d="M4.5 5.5l1.5-1v5" className="ic-ep" />
    <path d="M4.5 14.5a1.5 1.5 0 0 1 3 0c0 1.5-3 2.5-3 4h3" />
    <path d="M10.5 7h9M10.5 17h9" />
  </>,
  16,
  1.4,
)

export const IconTodo = drawn(
  <>
    <path d="M5.5 4.5h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1 -1.5 1.5h-3.5a1.5 1.5 0 0 1 -1.5 -1.5v-3.5a1.5 1.5 0 0 1 1.5 -1.5z" />
    <path d="M5.5 7.8l1.3 1.3 2.4-2.6" className="ic-ep" />
    <path d="M5.5 13h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1 -1.5 1.5h-3.5a1.5 1.5 0 0 1 -1.5 -1.5v-3.5a1.5 1.5 0 0 1 1.5 -1.5z" />
    <path d="M13.5 7.8h6.5M13.5 16.3h6.5" />
  </>,
  16,
  1.4,
)

export const IconQuote = drawn(
  <>
    <path d="M5 5.5v13" className="ic-ep" />
    <path d="M9 8h10M9 12h10M9 16h6" />
  </>,
  16,
  1.4,
)

export const IconCode = drawn(
  <>
    <path d="M8.5 7L4 12l4.5 5M15.5 7l4.5 5-4.5 5" />
    <path d="M13.5 5l-3 14" className="ic-ep" />
  </>,
  16,
  1.4,
)

export const IconDivider = drawn(
  <>
    <path d="M6 7h12M6 17h12" />
    <path d="M3.5 12h17" className="ic-ep" />
  </>,
  16,
  1.4,
)

export const IconSidebar = drawn(
  <>
    <path d="M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1 -2 2h-13a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2z" />
    <path d="M5.5 4.5h4v15h-4a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z" className="ic-t" />
    <path d="M9.5 4.5v15" className="ic-ep" />
    <path d="M16 9.5L13.5 12l2.5 2.5" />
  </>,
  16,
  1.4,
)

export const IconSplit = drawn(
  <>
    <path d="M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1 -2 2h-13a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2z" />
    <path d="M12 4.5h6.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H12z" className="ic-t" />
    <path d="M12 4.5v15" className="ic-ep" />
  </>,
  14,
  1.4,
)

export const IconVolume = drawn(
  <>
    <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" className="ic-t" />
    <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" />
    <path d="M15.5 9a4.2 4.2 0 0 1 0 6" className="ic-ep" />
    <path d="M18 6.5a7.8 7.8 0 0 1 0 11" />
  </>,
  14,
  1.5,
)

export const IconMuted = drawn(
  <>
    <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" className="ic-t" />
    <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" />
    <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
  </>,
  14,
  1.5,
)

export const IconPlay = drawn(
  <path d="M7.5 5.2v13.6a1 1 0 0 0 1.5.9l10.6-6.8a1 1 0 0 0 0-1.7L9 4.3a1 1 0 0 0-1.5.9z" className="ic-s" />,
  14,
  1.5,
)

export const IconPause = drawn(
  <>
    <path
      d="M7.3 4.5h1.8a1.3 1.3 0 0 1 1.3 1.3v12.4a1.3 1.3 0 0 1 -1.3 1.3h-1.8a1.3 1.3 0 0 1 -1.3 -1.3v-12.4a1.3 1.3 0 0 1 1.3 -1.3z"
      className="ic-s"
    />
    <path
      d="M14.9 4.5h1.8a1.3 1.3 0 0 1 1.3 1.3v12.4a1.3 1.3 0 0 1 -1.3 1.3h-1.8a1.3 1.3 0 0 1 -1.3 -1.3v-12.4a1.3 1.3 0 0 1 1.3 -1.3z"
      className="ic-s"
    />
  </>,
  14,
  1.5,
)

export const IconSpark = drawn(
  <path d="M12 3l2.88 6.12 6.12 2.88-6.12 2.88-2.88 6.12-2.88-6.12-6.12-2.88 6.12-2.88z" className="ic-s" />,
  14,
  1.5,
)

export function IconSpin({ size = 12, sw = 2, className = 'spin', style }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      style={style}
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6" strokeDasharray="4 3" />
    </svg>
  )
}
