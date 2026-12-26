import { type CSSProperties, type JSX, useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import { isMotionOn } from "../motion";
import { FIRST_NEIGHBOURS, helloTo, PHRASES } from "../neighbours";
import { useLanguages } from "./LanguageChoice";
import { widestWord } from "./Title";

/** One pane of light with a frame. "late" windows are dark until the visitor has a name. */
function Pane({ x, y, w = 40, h = 56, late = false }: { x: number; y: number; w?: number; h?: number; late?: boolean }) {
  return (
    <g className={late ? "pane pane-late" : "pane"}>
      <rect className="pane-frame" x={x - 5} y={y - 5} width={w + 10} height={h + 10} />
      <rect className="pane-light" x={x} y={y} width={w} height={h} />
      <path className="pane-bar" d={`M${x + w / 2} ${y}v${h}M${x} ${y + h * 0.38}h${w}`} />
    </g>
  );
}

/** Somebody at the window. The place is the middle of the window sill. */
function Person({ x, y, skin, hair, shirt, long }: { x: number; y: number; skin: string; hair: string; shirt: string; long?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {long && <path d="M-17 0v-36a17 17 0 0 1 34 0v36z" fill={hair} />}
      <path d="M-23 0v-6a14 14 0 0 1 14-13h18a14 14 0 0 1 14 13v6z" fill={shirt} />
      <path d="M-5-26h10v9a5 5 0 0 1-10 0z" fill={skin} />
      <circle cy="-35" r="13" fill={skin} />
      <path d="M-14-35a14 14 0 0 1 28 0c-8 0-15-3-19-8-2 5-5 8-9 8z" fill={hair} />
      <path d="M-5-31q5 5 10 0" fill="none" stroke="#0c4634" strokeWidth="2" strokeLinecap="round" />
      <g className="wave">
        <path d="M18-6l13-22" fill="none" stroke={shirt} strokeWidth="9" strokeLinecap="round" />
        <circle cx="33" cy="-32" r="6" fill={skin} />
      </g>
    </g>
  );
}

function PolishHouse() {
  return (
    <g>
      <path fill="#e4523b" d="M10 440V196h32v-30h30v-28h30v-26h76v26h30v28h30v30h32v244z" />
      <path
        fill="#fff"
        d="M6 190h40v8H6zM38 160h38v8H38zM68 132h38v8H68zM98 106h84v8H98zM174 132h38v8h-38zM204 160h38v8h-38zM234 190h40v8h-40z"
      />
      <path fill="#fff" d="M106 212v-46a34 34 0 0 1 68 0v46z" />
      <path className="pane-light" d="M112 206v-40a28 28 0 0 1 56 0v40z" />
      <Person x={140} y={206} skin="#ffd9c2" hair="#7a3b1d" shirt="#0f6b4e" long />
      <path fill="#fff" d="M98 206h84v9H98z" />
      <Pane x={34} y={234} late />
      <Pane x={120} y={234} />
      <Pane x={206} y={234} late />
      <path fill="#b93a27" d="M10 312h260v8H10z" />
      <path fill="#fff" d="M22 324h236v32H22z" />
      <text className="shop-sign" x="140" y="349" textLength="190" lengthAdjust="spacingAndGlyphs">PIEKARNIA</text>
      <path className="pane-light" d="M28 374h124v52H28z" />
      {/* Bread in the shop window. */}
      <path fill="#b8651b" d="M38 426a17 13 0 0 1 34 0zM76 426a17 17 0 0 1 34 0zM114 426a16 12 0 0 1 32 0z" />
      <path fill="#0c4634" d="M178 366h56v74h-56z" />
      <path className="pane-light" d="M186 374h40v30h-40z" />
      {Array.from({ length: 9 }, (_, index) => (
        <path key={index} fill={index % 2 ? "#fff" : "#ffb0d0"} d={`M${22 + index * 16} 356h16v14a8 7 0 0 1-16 0z`} />
      ))}
    </g>
  );
}

function GermanHouse() {
  return (
    <g transform="translate(-285 0)">
      <path fill="#1c7a5b" d="M278 214L425 78l147 136z" />
      <path fill="#1c7a5b" d="M486 100h28v60h-28z" />
      <path fill="#cfe5dc" d="M308 206L425 98l117 108z" />
      <path fill="#cfe5dc" d="M294 206h262v234H294z" />
      <g fill="none" stroke="#0c4634" strokeWidth="9">
        <path d="M294 210h262M294 318h262M298.5 206v234M551.5 206v234M384 210v108M466 210v108" />
        <path d="M302 314l78-100M548 314l-78-100M368 160v46M482 160v46M352 164h146M330 206l26-40M520 206l-26-40" />
      </g>
      <path fill="#fff" d="M391 134h68v72h-68z" />
      <path className="pane-light" d="M397 140h56v66h-56z" />
      <Person x={425} y={206} skin="#f3c6a5" hair="#f2c14e" shirt="#e4523b" />
      <path fill="#0c4634" d="M383 202h84v9h-84z" />
      <Pane x={405} y={238} />
      <path fill="#e4523b" d="M306 326h238v32H306z" />
      <text className="shop-sign shop-sign-light" x="425" y="351" textLength="110" lengthAdjust="spacingAndGlyphs">BÜCHER</text>
      <path className="pane-light" d="M392 372h142v54H392z" />
      {/* Books. */}
      <path fill="#e4523b" d="M402 388h9v38h-9zM446 392h10v34h-10zM500 386h9v40h-9z" />
      <path fill="#0f6b4e" d="M412 382h11v44h-11zM457 384h8v42h-8zM510 394h12v32h-12z" />
      <path fill="#ff7fb2" d="M424 394h8v32h-8zM466 390h12v36h-12z" />
      <path fill="#0c4634" d="M320 368h54v72h-54z" />
      <path className="pane-light" d="M328 376h38v28h-38z" />
    </g>
  );
}

function SpanishHouse() {
  return (
    <g transform="translate(-566 0)">
      <path fill="#ffb629" d="M582 440V160h248v280z" />
      <path fill="#c8452f" d="M572 146h268v16H572z" />
      {Array.from({ length: 16 }, (_, index) => (
        <path key={index} fill={index % 2 ? "#e4523b" : "#f0745c"} d={`M${572 + index * 16.75} 158h16.75v6a8.4 8.4 0 0 1-16.75 0z`} />
      ))}
      <path fill="#fff" d="M612 300v-74a32 32 0 0 1 64 0v74zM736 300v-74a32 32 0 0 1 64 0v74z" />
      <path className="pane-light" d="M618 300v-73a26 26 0 0 1 52 0v73z" />
      <g className="pane pane-late">
        <path className="pane-light" d="M742 300v-73a26 26 0 0 1 52 0v73z" />
        <path className="pane-bar" d="M768 200v100" />
      </g>
      <path fill="#0f6b4e" d="M592 212h18v88h-18zM678 212h18v88h-18zM716 212h18v88h-18zM802 212h18v88h-18z" />
      <Person x={644} y={288} skin="#c98a5e" hair="#2b1a14" shirt="#fff" long />
      {/* Balconies. */}
      <path fill="none" stroke="#08382a" strokeWidth="4" d="M594 270h100M718 270h100M598 270v32M612 270v32M626 270v32M640 270v32M654 270v32M668 270v32M682 270v32M692 270v32M722 270v32M736 270v32M750 270v32M764 270v32M778 270v32M792 270v32M806 270v32M816 270v32" />
      <path fill="#fff" d="M588 300h112v9H588zM712 300h112v9H712z" />
      <g fill="#0f6b4e">
        <circle cx="730" cy="262" r="9" /><circle cx="744" cy="258" r="10" /><circle cx="758" cy="262" r="9" />
      </g>
      <g fill="#ff7fb2">
        <circle cx="727" cy="256" r="5" /><circle cx="742" cy="251" r="5" /><circle cx="757" cy="256" r="5" /><circle cx="750" cy="263" r="4" />
      </g>
      <path fill="#fff" d="M604 326h204v32H604z" />
      <text className="shop-sign" x="706" y="351" textLength="140" lengthAdjust="spacingAndGlyphs">HELADOS</text>
      <path className="pane-light" d="M602 440v-40a32 32 0 0 1 64 0v40zM746 440v-40a32 32 0 0 1 64 0v40z" />
      <path fill="#c8452f" d="M674 440v-38a32 32 0 0 1 64 0v38z" />
      {/* An ice cream. */}
      <path fill="#b8651b" d="M624 412h20l-10 26z" />
      <circle cx="628" cy="406" r="8" fill="#ff7fb2" /><circle cx="640" cy="406" r="8" fill="#fff" /><circle cx="634" cy="396" r="8" fill="#e4523b" />
      <path fill="#0f6b4e" d="M764 440v-22h28v22zM778 420c-20-6-18-24-10-28 2 8 8 12 10 20 2-8 8-12 10-20 8 4 10 22-10 28z" />
    </g>
  );
}

/** The roof of the fourth house, which is the form, with the cat of the street on it. */
export function Roof() {
  return (
    <>
      <svg className="house-roof" viewBox="0 0 430 84" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 84V62h66c14 0 16-14 32-14h22c8-28 44-48 95-48s87 20 95 48h22c16 0 18 14 32 14h66v22z" />
        <circle className="pane-light" cx="215" cy="44" r="19" />
        <path className="pane-cross" d="M215 25v38M196 44h38" />
      </svg>
      <svg className="house-cat" viewBox="0 0 60 60" aria-hidden="true">
        <path className="cat-tail" d="M42 55c14 0 14-10 9-20" />
        <path d="M14 60c-2-14 2-24 6-28-6-3-9-8-9-14V3l9 6h9l9-6v15c0 5-2 9-5 12 9 4 13 14 12 30z" />
        <path className="cat-face" d="M18 19v3M30 19v3M22 26l2 2 2-2" />
      </svg>
    </>
  );
}

/** Roofs far behind, as wide as the window. */
export function FarRoofs() {
  return (
    <svg className="far-roofs" aria-hidden="true">
      <defs>
        <pattern id="far-roofs" width="900" height="300" patternUnits="userSpaceOnUse">
          <path d="M0 300V120h70V90l50-50 50 50v60h60V70h30V40h24v30h56v110h50l60-56 60 56h30V60l24-50 24 50v100h70v-40h90v50l55-52 55 52V90h42v210z" />
        </pattern>
      </defs>
      <rect width="100%" height="300" fill="url(#far-roofs)" />
    </svg>
  );
}

interface Build {
  wall: string;
  trim: string;
  roof: JSX.Element;
  hair: string;
  skin: string;
  shirt: string;
}

/** Houses for the languages that have no drawing of their own. */
const BUILDS: Build[] = [
  {
    wall: "#7fc4e8",
    trim: "#fff",
    roof: (
      <>
        <path fill="#24506e" d="M10 196l22-70h216l22 70z" />
        <path fill="#fff" d="M4 192h272v9H4zM28 120h224v8H28z" />
        <path fill="#24506e" d="M196 92h26v30h-26z" />
      </>
    ),
    hair: "#2b1a14",
    skin: "#ffd9c2",
    shirt: "#e4523b",
  },
  {
    wall: "#b5503c",
    trim: "#fff",
    roof: (
      <>
        <path fill="#6d2a20" d="M34 96h32v80H34zM214 96h32v80h-32z" />
        <path fill="#ffb629" d="M38 84h9v14h-9zM53 84h9v14h-9zM218 84h9v14h-9zM233 84h9v14h-9z" />
        <path fill="#8c3a2b" d="M4 200L140 104l136 96z" />
        <path fill="#b5503c" d="M44 200l96-70 96 70z" />
      </>
    ),
    hair: "#c8452f",
    skin: "#ffd9c2",
    shirt: "#ffb629",
  },
  {
    wall: "#fff",
    trim: "#e4523b",
    roof: (
      <>
        <path fill="#08382a" d="M-4 184c34-4 60-24 74-62h140c14 38 40 58 74 62v16H-4z" />
        <path fill="#e4523b" d="M62 110h156v14H62zM10 200h260v9H10z" />
      </>
    ),
    hair: "#17110f",
    skin: "#f5d0ae",
    shirt: "#ff7fb2",
  },
];

/** Any other house: a roof, a wall, somebody at the window, and the name of the language over the shop. */
function PlainHouse({ name, build }: { name: string; build: Build }) {
  const { wall, trim, roof, hair, skin, shirt } = build;
  return (
    <g>
      <path fill={wall} d="M14 196h252v244H14z" />
      {roof}
      <path fill={trim} d="M106 134h68v72h-68z" />
      <path className="pane-light" d="M112 140h56v66h-56z" />
      <Person x={140} y={206} skin={skin} hair={hair} shirt={shirt} long={hair !== "#c8452f"} />
      <path fill={trim} d="M98 206h84v9H98z" />
      <Pane x={34} y={234} late />
      <Pane x={120} y={234} />
      <Pane x={206} y={234} late />
      <path fill="#0c4634" d="M26 322h228v36H26z" />
      <text
        className="shop-sign shop-sign-light"
        x="140"
        y="350"
        {...(name.length > 9 && { textLength: 212, lengthAdjust: "spacingAndGlyphs" })}
      >
        {name.toUpperCase()}
      </text>
      <path className="pane-light" d="M28 374h124v52H28z" />
      <path fill={wall} d="M40 426a14 14 0 0 1 28 0zM76 426a14 14 0 0 1 28 0zM112 426a14 14 0 0 1 28 0z" />
      <path fill="#0c4634" d="M182 368h56v72h-56z" />
      <path className="pane-light" d="M190 376h40v28h-40z" />
    </g>
  );
}

/** The drawn houses, and how high the head of the speaking bubble is, in percent of the picture. */
const DRAWN: Partial<Record<string, { House: () => JSX.Element; height: number }>> = {
  pl: { House: PolishHouse, height: 78 },
  de: { House: GermanHouse, height: 85 },
  es: { House: SpanishHouse, height: 70 },
};
const PLAIN_HEIGHT = 82;
/** So many houses stand side by side. With more the street can be walked along. */
const IN_VIEW = 3;
const PACE = 3600;

/** A house for every language of the server. A pressed house says its next phrase, and all greet a visitor by name. */
export function Street({ name }: { name: string }) {
  const { t, language } = useI18n();
  const loaded = useLanguages().data;
  const houses = loaded?.length ? loaded : FIRST_NEIGHBOURS;
  const isLong = houses.length > IN_VIEW;
  const [spoken, setSpoken] = useState<Record<string, number>>({});
  const [isTouched, setIsTouched] = useState(false);
  const walk = useRef<HTMLDivElement>(null);

  // A new name is a reason to say hello again.
  const [greeted, setGreeted] = useState(name);
  if (greeted !== name) {
    setGreeted(name);
    setSpoken({});
  }

  const next = (code: string) =>
    setSpoken((all) => ({ ...all, [code]: ((all[code] ?? 0) + 1) % (1 + (PHRASES[code]?.length ?? 0)) }));

  const goOn = () => {
    const street = walk.current;
    if (!street) return;
    const step = street.scrollWidth / houses.length;
    const isEnd = street.scrollLeft + street.clientWidth > street.scrollWidth - step / 2;
    street.scrollTo({ left: isEnd ? 0 : street.scrollLeft + step, behavior: isMotionOn() ? "smooth" : "auto" });
  };

  // Nobody has to press anything to see the street: once, the houses speak or pass by. Then it is quiet.
  const codes = houses.map(({ code }) => code).join(" ");
  useEffect(() => {
    if (name || isTouched || !isMotionOn()) return;
    const all = codes.split(" ");
    const isWalk = all.length > IN_VIEW;
    const turns = Array.from({ length: isWalk ? all.length - IN_VIEW + 1 : all.length * 3 }, (_, turn) =>
      setTimeout(isWalk ? goOn : () => next(all[turn % all.length]!), PACE + turn * PACE * 0.7),
    );
    return () => turns.forEach(clearTimeout);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- goOn reads the street when it is called
  }, [name, isTouched, codes]);

  const touch = () => setIsTouched(true);
  return (
    <div
      className="street"
      data-long={isLong}
      data-named={Boolean(name)}
      data-fresh={!name && Object.keys(spoken).length === 0}
      role="group"
      aria-label={t("street")}
      onFocus={touch}
      onPointerDown={touch}
      onWheel={touch}
    >
      <div ref={walk} className="walk">
        {houses.map((house, index) => {
          const { code } = house;
          const phrase = PHRASES[code]?.[(spoken[code] ?? 0) - 1];
          const text = phrase?.text ?? helloTo(house, name);
          const drawn = DRAWN[code];
          return (
            <button
              key={code}
              type="button"
              className="neighbour"
              style={{ "--place": index, "--top": `${drawn?.height ?? PLAIN_HEIGHT}%` } as CSSProperties}
              onClick={() => next(code)}
            >
              <svg viewBox="0 0 280 440" aria-hidden="true">
                <g className="rise">
                  {drawn ? <drawn.House /> : <PlainHouse name={house.name} build={BUILDS[index % BUILDS.length]!} />}
                </g>
              </svg>
              <span className="bubble">
                {/* A new key: the bubble jumps when it says something else, but not on every typed letter. */}
                <span key={spoken[code] ?? 0} className="bubble-text">
                  <b lang={code} style={widestWord(text)}>
                    {text}
                  </b>
                  <span>{phrase?.meaning[language] ?? house.title?.[language] ?? "\u00a0"}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {isLong && (
        <button type="button" className="walk-on" aria-label={t("streetOn")} onClick={goOn}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12h15M13 5l7 7-7 7" />
          </svg>
        </button>
      )}
    </div>
  );
}
