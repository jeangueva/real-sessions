import { useId, type ReactNode } from "react";

/**
 * Where each rehearsal happens, drawn.
 *
 * A row of identical amber tiles told nobody apart; a place does, before the
 * title is read: the jury's stage, the advisor's library, the kitchen table.
 * Vector rather than photographs, so every card is sharp at any size and the
 * whole catalogue adds no downloads.
 *
 * Each scene is 240 × 300 with its floor at 212. The middle is left clear for
 * Mocki and the bottom for the title.
 */

export type SceneId = keyof typeof SCENES;

interface Scene {
  /** Wall, top to bottom. */
  wall: [string, string, string];
  floor: string;
  /** The colour of the light behind Mocki. */
  glow: string;
  art: ReactNode;
}

const books = (y: number, colours: string[]) =>
  Array.from({ length: 22 }, (_, i) => {
    const height = 24 + ((i * 7) % 11);
    return <rect key={`${y}-${i}`} x={6 + i * 10.5} y={y - height} width={8} height={height} rx={1} fill={colours[(i * 5 + y) % colours.length]} />;
  });

/** A skyline whose windows are lit in a fixed, uneven pattern. */
const skyline = (fill: string, lit: string, base = 190) =>
  [34, 62, 46, 88, 54, 104, 70, 42, 80, 56].map((height, i) => (
    <g key={i}>
      <rect x={i * 24} y={base - height} width={23} height={height} fill={fill} />
      {Array.from({ length: Math.floor(height / 12) }, (_, row) =>
        (i + row * 3) % 4 < 2 ? <rect key={row} x={i * 24 + 4 + ((i + row) % 2) * 9} y={base - height + 6 + row * 12} width={5} height={5} fill={lit} /> : null,
      )}
    </g>
  ));

const SCENES = {
  stage: {
    wall: ["#3B0A12", "#8E1B2A", "#C2352F"],
    floor: "#4A1A12",
    glow: "#FFD9A0",
    art: (
      <>
        {Array.from({ length: 12 }, (_, i) => <rect key={i} x={i * 20} y={0} width={9} height={212} fill="#2A060C" opacity={0.35} />)}
        <path d="M0 0h240v26q-20 22-40 0-20 22-40 0-20 22-40 0-20 22-40 0-20 22-40 0-20 22-40 0z" fill="#5E0F1B" />
        <path d="M120-10 40 212h160z" fill="#FFE7BF" opacity={0.22} />
        <path d="M0 212h240v12H0z" fill="#6E2A1A" />
      </>
    ),
  },
  board: {
    wall: ["#123A33", "#1D5A4C", "#2B7561"],
    floor: "#5B3B22",
    glow: "#E9FFD8",
    art: (
      <>
        <rect x={14} y={30} width={212} height={132} rx={4} fill="#0F3A30" stroke="#A8733F" strokeWidth={6} />
        <g stroke="#EAF6EC" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.8}>
          <path d="M34 58h44M34 70h30M34 82h38" />
          <path d="M160 62v48h50M160 108q16-2 22-22t26-22" />
          <circle cx={54} cy={122} r={17} />
          <path d="M54 105v34M37 122h34M100 54l9 9 15-18" />
        </g>
        <rect x={24} y={164} width={192} height={6} fill="#8A5A2E" />
      </>
    ),
  },
  library: {
    wall: ["#2B1A12", "#5A3420", "#8A5430"],
    floor: "#3A2114",
    glow: "#FFCB7A",
    art: (
      <>
        {[56, 104, 152, 200].map((y) => (
          <g key={y}>
            {books(y, ["#B5472F", "#D99A3A", "#2F6B62", "#E6D3AE", "#34507A", "#7B2E3A"])}
            <rect x={0} y={y} width={240} height={6} fill="#24140D" />
          </g>
        ))}
        <path d="M120 0v28" stroke="#1A0E09" strokeWidth={2} />
        <path d="M98 46q22-38 44 0z" fill="#F4B942" />
      </>
    ),
  },
  campus: {
    wall: ["#5FB3D9", "#A9D9E3", "#F6E7B8"],
    floor: "#5C9A4B",
    glow: "#FFF6D6",
    art: (
      <>
        <circle cx={192} cy={48} r={20} fill="#FFE28A" />
        <path d="M60 110 120 66l60 44z" fill="#C75B39" />
        <rect x={68} y={110} width={104} height={86} fill="#F2DDBB" />
        {[78, 100, 130, 152].map((x) => <rect key={x} x={x} y={116} width={10} height={80} fill="#D9B98C" />)}
        <g fill="#2E7046">
          <circle cx={22} cy={138} r={34} />
          <circle cx={222} cy={146} r={32} />
        </g>
        <path d="M22 150v60M222 158v52" stroke="#5B3B22" strokeWidth={6} />
        <path d="M0 196h240v16H0z" fill="#4A8640" />
      </>
    ),
  },
  lab: {
    wall: ["#0B2B4A", "#15557A", "#2C8FA6"],
    floor: "#0D2C40",
    glow: "#BDF7FF",
    art: (
      <>
        <rect x={0} y={70} width={240} height={5} fill="#083049" />
        <g opacity={0.95}>
          <path d="M28 70V40h16v30l0 0z" fill="#7CE0D3" />
          <path d="M62 70 74 44V30h12v14l12 26z" fill="#F6B733" />
          <circle cx={150} cy={54} r={16} fill="#E9689A" />
          <rect x={145} y={24} width={10} height={20} fill="#F4A9C4" />
          <rect x={186} y={34} width={10} height={36} rx={5} fill="#9BE36B" />
          <rect x={204} y={26} width={10} height={44} rx={5} fill="#F58A4B" />
        </g>
        <path d="M8 178 46 150l32 16 34-46 32 30 34-58 54 34" fill="none" stroke="#7CE0D3" strokeWidth={3} opacity={0.6} strokeLinejoin="round" />
      </>
    ),
  },
  desk: {
    wall: ["#F0A46B", "#F3BF88", "#F8DDB0"],
    floor: "#B5623C",
    glow: "#FFF4DC",
    art: (
      <>
        <rect x={22} y={34} width={76} height={94} rx={4} fill="#FFF6E4" />
        <g stroke="#C9825A" strokeWidth={3} strokeLinecap="round">
          <path d="M34 52h52M34 66h40M34 80h48M34 94h30" />
        </g>
        <circle cx={180} cy={66} r={28} fill="#FFF6E4" stroke="#8C3F25" strokeWidth={5} />
        <path d="M180 48v18l12 8" stroke="#8C3F25" strokeWidth={4} fill="none" strokeLinecap="round" />
        <path d="M204 212v-34h26v34zM217 178q-20-24-14-44 16 16 14 44 2-32 16-40 4 24-16 40" fill="#3C7A55" />
      </>
    ),
  },
  window: {
    wall: ["#F27B50", "#F8A95B", "#FCD98C"],
    floor: "#6B3242",
    glow: "#FFF0C2",
    art: (
      <>
        <circle cx={120} cy={122} r={46} fill="#FFEBB0" />
        {skyline("#8C3B4E", "#FFD27A", 212)}
        <g fill="#4A1F33">
          <rect x={0} y={0} width={240} height={10} />
          <rect x={76} y={0} width={5} height={212} />
          <rect x={159} y={0} width={5} height={212} />
        </g>
      </>
    ),
  },
  night: {
    wall: ["#0B1038", "#27266B", "#6B3F8F"],
    floor: "#120F33",
    glow: "#C9B8FF",
    art: (
      <>
        {[[24, 30], [66, 18], [98, 48], [150, 22], [222, 64], [46, 70], [132, 74]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.6} fill="#fff" />)}
        <path d="M196 26a20 20 0 1 0 14 34 24 24 0 0 1-14-34" fill="#FFE9A8" />
        {skyline("#171545", "#F6B733", 212)}
      </>
    ),
  },
  studio: {
    wall: ["#F7D9E3", "#F5C2D3", "#EFA3BE"],
    floor: "#A23E68",
    glow: "#FFFFFF",
    art: (
      <>
        <rect x={16} y={26} width={58} height={76} rx={3} fill="#2F5DD0" />
        <circle cx={45} cy={64} r={18} fill="#F6B733" />
        <rect x={88} y={18} width={64} height={50} rx={3} fill="#FFFFFF" />
        <path d="M96 60 114 34l14 18 8-8 8 16z" fill="#1F8A70" />
        <rect x={166} y={30} width={58} height={80} rx={3} fill="#E4472F" />
        <path d="M166 110 224 30v80z" fill="#F9E2C6" />
        <rect x={20} y={118} width={46} height={46} rx={3} fill="#1F8A70" />
        <rect x={182} y={126} width={40} height={40} rx={20} fill="#2F5DD0" />
      </>
    ),
  },
  meeting: {
    wall: ["#0E4A55", "#17707A", "#3A9E9B"],
    floor: "#0B343C",
    glow: "#E2FFF4",
    art: (
      <>
        <rect x={42} y={46} width={156} height={92} rx={6} fill="#F7F4EA" />
        <path d="M66 122v-22h18v22zM96 122V82h18v40zM126 122V92h18v30zM156 122V64h18v58z" fill="#F6B733" />
        {[60, 180].map((x) => (
          <g key={x}>
            <path d={`M${x} 0v18`} stroke="#072A31" strokeWidth={2} />
            <path d={`M${x - 16} 32q16-28 32 0z`} fill="#F58A4B" />
          </g>
        ))}
        <path d="M0 192h240v20H0z" fill="#8A4B2A" />
      </>
    ),
  },
  chart: {
    wall: ["#1B2A6B", "#3448A8", "#6F7FE0"],
    floor: "#141D4D",
    glow: "#E4E8FF",
    art: (
      <>
        {[50, 84, 118, 152].map((y) => <path key={y} d={`M0 ${y}h240`} stroke="#fff" opacity={0.14} />)}
        <path d="M0 170 40 144l34 14 40-56 36 26 40-70 50 12v142H0z" fill="#F6B733" opacity={0.28} />
        <path d="M0 170 40 144l34 14 40-56 36 26 40-70 50 12" fill="none" stroke="#F6B733" strokeWidth={5} strokeLinejoin="round" />
        {[[40, 144], [114, 102], [190, 58]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={7} fill="#fff" />)}
      </>
    ),
  },
  kitchen: {
    wall: ["#1F6F6B", "#3E9C8E", "#9AD0B4"],
    floor: "#C9814A",
    glow: "#FFF0C4",
    art: (
      <>
        <rect x={18} y={48} width={74} height={74} rx={3} fill="#BCE6F2" stroke="#FFF6E4" strokeWidth={6} />
        <path d="M55 48v74M18 85h74" stroke="#FFF6E4" strokeWidth={4} />
        <rect x={146} y={76} width={94} height={6} fill="#8A4B2A" />
        <g>
          <rect x={156} y={52} width={18} height={24} rx={3} fill="#E4472F" />
          <rect x={180} y={44} width={14} height={32} rx={3} fill="#F9E2C6" />
          <path d="M202 76q-2-20 12-20t12 20z" fill="#F6B733" />
        </g>
        <path d="M120 0v20" stroke="#0F3F3D" strokeWidth={2} />
        <path d="M92 44q28-48 56 0z" fill="#E4472F" />
        <path d="M0 176h240v36H0z" fill="#F4E3C3" />
        <path d="M0 176h240v6H0z" fill="#A4602F" />
      </>
    ),
  },
  living: {
    wall: ["#C6573A", "#DD7A4E", "#F0A873"],
    floor: "#6B2C22",
    glow: "#FFE9C7",
    art: (
      <>
        <rect x={76} y={24} width={88} height={60} rx={2} fill="#F9E2C6" stroke="#7A2E20" strokeWidth={5} />
        <path d="M80 80 104 50l18 20 12-12 26 22z" fill="#2F6B62" />
        <path d="M206 212V96M186 96q4-34 20-34t20 34z" stroke="#4A1A12" strokeWidth={4} fill="#FFE28A" />
        <path d="M14 212v-58q0-16 18-16h176q18 0 18 16v58z" fill="#2F6B62" />
        <path d="M34 212v-34q0-10 12-10h66v44zM126 212v-44h68q12 0 12 10v34z" fill="#3E8A7C" />
      </>
    ),
  },
  house: {
    wall: ["#F4A36C", "#F7C98B", "#FBE9C0"],
    floor: "#7FA650",
    glow: "#FFFBE8",
    art: (
      <>
        <path d="M0 160q60-44 120-12t120-20v84H0z" fill="#A7BE68" />
        <path d="M44 110 120 50l76 60z" fill="#7A2E3A" />
        <rect x={60} y={108} width={120} height={104} fill="#FFF3DC" />
        <rect x={158} y={56} width={14} height={34} fill="#7A2E3A" />
        {[72, 144].map((x) => <rect key={x} x={x} y={124} width={24} height={28} fill="#6FB7D0" stroke="#7A2E3A" strokeWidth={3} />)}
      </>
    ),
  },
  rain: {
    wall: ["#22364F", "#3D5F80", "#7C9DB3"],
    floor: "#2A2433",
    glow: "#DCEFFF",
    art: (
      <>
        <g stroke="#DCEFFF" strokeWidth={2} strokeLinecap="round" opacity={0.55}>
          {Array.from({ length: 34 }, (_, i) => <path key={i} d={`M${(i * 37) % 240} ${(i * 53) % 190}l-5 15`} />)}
        </g>
        <path d="M0 0h34q10 110-16 212H0zM240 0h-34q-10 110 16 212h18z" fill="#B8452F" />
        <path d="M0 0h16q4 110-8 212H0zM240 0h-16q-4 110 8 212h8z" fill="#8C2F22" />
        <path d="M120 0v212M0 100h240" stroke="#EDE3D0" strokeWidth={5} opacity={0.85} />
        <path d="M0 200h240v12H0z" fill="#EDE3D0" />
      </>
    ),
  },
  call: {
    wall: ["#3A1C71", "#7A3FA0", "#D76D77"],
    floor: "#2A1450",
    glow: "#FFE3F1",
    art: (
      <>
        <rect x={22} y={34} width={196} height={136} rx={10} fill="#1B0D38" />
        {[
          [30, 42, "#F6B733"],
          [124, 42, "#4FB3BF"],
          [30, 105, "#9BE36B"],
          [124, 105, "#E9689A"],
        ].map(([x, y, fill]) => (
          <g key={`${x}-${y}`}>
            <rect x={x as number} y={y as number} width={86} height={57} rx={6} fill={fill as string} />
            <circle cx={(x as number) + 43} cy={(y as number) + 24} r={10} fill="#1B0D38" opacity={0.55} />
            <path d={`M${(x as number) + 22} ${(y as number) + 57}q21-32 42 0z`} fill="#1B0D38" opacity={0.55} />
          </g>
        ))}
        <path d="M6 212h228l-16-30H22z" fill="#4B2A86" />
      </>
    ),
  },
} satisfies Record<string, Scene>;

/** The place each known rehearsal happens in: catalogue ids, then home topics. */
const PLACE: Record<string, SceneId> = {
  defense: "stage", pm: "window", founder: "night", exam: "board", advisor: "library", designer: "studio", family: "kitchen", checkout: "chart",
  internship: "window",
  "group-project": "campus", "grade-review": "desk", "research-uncertainty": "lab", "advisor-scope": "library", "oral-exam-question": "board",
  "founder-no": "night", "engineering-scope": "call", "designer-feedback": "studio", stakeholder: "meeting", "incomplete-data": "chart",
  "family-money": "kitchen", "in-laws": "living", inheritance: "house", "conflict-avoidance": "rain",
  "academic:thesis": "stage", "academic:oral-exam": "board", "academic:group": "campus", "academic:advisor": "library", "academic:presentation": "lab",
  "work:feedback": "studio", "work:raise": "window", "work:say-no": "night", "work:stakeholders": "meeting", "work:pitch": "chart",
  "interviews:first-job": "window", "interviews:behavioural": "desk", "interviews:english": "call", "interviews:salary": "meeting",
  "personal:family": "kitchen", "personal:money": "house", "personal:boundaries": "living",
};

/** For cards built on the fly, such as one interview per company. */
const ROTATION: SceneId[] = ["window", "call", "meeting", "night", "desk", "chart"];

export function sceneFor(id: string, index: number): SceneId {
  return PLACE[id.replace(/^career-/, "")] ?? ROTATION[index % ROTATION.length]!;
}

export function ScenarioScene({ scene, avatar }: { scene: SceneId; avatar: string }) {
  const id = useId();
  const { wall, floor, glow, art } = SCENES[scene];
  return (
    <span aria-hidden className="absolute inset-0 block">
      <svg viewBox="0 0 240 300" preserveAspectRatio="xMidYMid slice" className="h-full w-full transition-transform duration-500 ease-press motion-safe:group-hover/card:scale-[1.06]">
        <defs>
          <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
            {wall.map((colour, i) => <stop key={colour} offset={i / 2} stopColor={colour} />)}
          </linearGradient>
          <radialGradient id={`${id}g`}>
            <stop offset="0" stopColor={glow} stopOpacity={0.75} />
            <stop offset="1" stopColor={glow} stopOpacity={0} />
          </radialGradient>
        </defs>
        <rect width={240} height={214} fill={`url(#${id}w)`} />
        {/* Lifted so a two-line title and subtitle stay clear of Mocki's feet. */}
        <g transform="translate(0 -12)">{art}</g>
        <rect y={200} width={240} height={100} fill={floor} />
        <circle cx={120} cy={132} r={104} fill={`url(#${id}g)`} />
        <ellipse cx={120} cy={203} rx={44} ry={6} fill="#000" opacity={0.35} />
      </svg>
      <img src={avatar} alt="" loading="lazy" className="absolute bottom-[28%] left-1/2 h-[46%] w-auto -translate-x-1/2 object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-press motion-safe:group-hover/card:-translate-y-1.5" />
      <span className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/90 via-black/55 to-transparent" />
    </span>
  );
}
