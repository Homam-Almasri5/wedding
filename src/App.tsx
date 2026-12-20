import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { weddingData as W } from "./data";
import introVideo from "./assets/intro.mp4";
import doorsImg from "./assets/doors.jpg";
import satinImg from "./assets/satin.jpg";
import coupleImg from "./assets/couple.jpg";
import hallImg from "./assets/hall.jpg";
import rosesImg from "./assets/roses.jpg";
import musicFile from "./assets/wedding-music.mp3";

// gate: closed doors, waiting for a tap · film: the intro video plays · page: the invitation
type Phase = "gate" | "film" | "page";

// In the video the doors open, the camera walks into the hall, and at ~12.3s the
// picture flashes white onto the satin + ring box. The page takes over right there,
// on the same satin background, so the hand-off is seamless.
const FILM_END = 12.3;
const FILM_END_COARSE = 12.1; // for browsers without requestVideoFrameCallback (timeupdate lags)

const EASE = [0.16, 1, 0.3, 1] as const;

const stagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.16, delayChildren: 0.1 } },
};
const rise: Variants = {
  hidden: { opacity: 0, y: 18, filter: "blur(6px)" },
  visible: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 1, ease: EASE } },
};
const grow: Variants = {
  hidden: { scaleX: 0, opacity: 0 },
  visible: { scaleX: 1, opacity: 1, transition: { duration: 1.1, ease: EASE } },
};
const inView = { once: true, amount: 0.35 };

const calendarUrl =
  "https://calendar.google.com/calendar/render?action=TEMPLATE" +
  `&text=${encodeURIComponent(`حفل زفاف ${W.groom} و${W.bride}`)}` +
  `&dates=${W.calendar.start}/${W.calendar.end}` +
  `&location=${encodeURIComponent(`${W.venue.name} ${W.venue.note}`)}`;

// ══════════ ORNAMENTS & ICONS ══════════
function Flourish({ width = 200 }: { width?: number }) {
  return (
    <svg className="flourish" width={width} height="18" viewBox="0 0 200 18" fill="none" aria-hidden>
      <path d="M8 9 H82" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M118 9 H192" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
      <circle cx="88" cy="9" r="1.6" fill="currentColor" />
      <circle cx="112" cy="9" r="1.6" fill="currentColor" />
      <path d="M100 2 L106 9 L100 16 L94 9 Z" fill="currentColor" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11Z" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="2.4" />
      <path d="M8 21h8" strokeLinecap="round" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
    </svg>
  );
}

// ══════════ FALLING PETALS & GLINTS ══════════
const PETALS = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  delay: -((i * 2.3) % 20),
  duration: 14 + (i % 5) * 3,
  size: 7 + (i % 3) * 4,
  drift: ((i % 2 ? 1 : -1) * (20 + (i % 4) * 14)) + "px",
  opacity: 0.45 + (i % 3) * 0.18,
  glint: i % 4 === 0,
}));

function Petals() {
  return (
    <div className="petals fixed-col" aria-hidden>
      {PETALS.map((p, i) => (
        <span
          key={i}
          className="petal"
          style={
            {
              left: `${p.left}%`,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              "--dx": p.drift,
              "--o": p.opacity,
            } as CSSProperties
          }
        >
          {p.glint ? (
            <svg width={p.size} height={p.size} viewBox="0 0 24 24">
              <path d="M12 1 L14.2 9.8 L23 12 L14.2 14.2 L12 23 L9.8 14.2 L1 12 L9.8 9.8 Z" fill="#d9c597" />
            </svg>
          ) : (
            <svg width={p.size} height={p.size * 1.3} viewBox="0 0 20 26">
              <path d="M10 1 C17 7 18 17 10 25 C2 17 3 7 10 1 Z" fill="url(#petal-fill)" />
            </svg>
          )}
        </span>
      ))}
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <linearGradient id="petal-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#f1e4d3" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

// ══════════ GATE: THE CLOSED DOORS ══════════
function Gate({ onOpen }: { onOpen: () => void }) {
  return (
    <motion.div
      className="gate"
      role="button"
      tabIndex={0}
      aria-label="افتح الدعوة"
      onClick={onOpen}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onOpen()}
      exit={{ opacity: 0, transition: { duration: 0.6, ease: "easeOut" } }}
    >
      <motion.p
        className="gate__kicker"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 0.3, ease: EASE }}
      >
        دعوة حفل زفاف
      </motion.p>

      <motion.div
        className="seal"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.1, delay: 0.6, ease: EASE }}
      >
        <span className="seal__halo" />
        <span className="seal__letters">
          {W.monogram.groom}
          <span className="seal__amp">&amp;</span>
          {W.monogram.bride}
        </span>
      </motion.div>

      <motion.div
        className="gate__bottom"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 0.9, ease: EASE }}
      >
        <p className="gate__names gold-text">
          {W.groom} <span className="amp-inline">&amp;</span> {W.bride}
        </p>
        <p className="gate__date">
          {W.dateParts.day} . {W.dateParts.month} . {W.dateParts.year}
        </p>
        <span className="cta">اضغط لفتح الباب</span>
      </motion.div>
    </motion.div>
  );
}

// ══════════ SLIDE 1: FAMILIES & NAMES (the first card of the video) ══════════
function NamesSlide() {
  return (
    <section className="slide slide--satin" style={{ backgroundImage: `url(${satinImg})` }}>
      <motion.div
        className="card"
        variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.2, delayChildren: 0.5 } } }}
        initial="hidden"
        animate="visible"
      >
        <motion.p className="verse" variants={rise}>
          {W.openingVerse}
        </motion.p>

        <motion.div className="families" variants={rise}>
          <p className="family">
            {W.groomFamily.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
          <span className="families__rule" />
          <p className="family">
            {W.brideFamily.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
        </motion.div>

        <motion.p className="invite-line" variants={rise}>
          {W.inviteLine}
        </motion.p>

        <motion.div className="names" variants={rise}>
          <div className="person">
            <span className="person__title">{W.groomTitle}</span>
            <span className="person__name gold-text">{W.groom}</span>
          </div>
          <span className="amp">&amp;</span>
          <div className="person">
            <span className="person__title">{W.brideTitle}</span>
            <span className="person__name gold-text">{W.bride}</span>
          </div>
        </motion.div>
      </motion.div>

      <motion.div
        className="scroll-cue"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.6, duration: 1 }}
      >
        <span>مرّر للأسفل</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </motion.div>
    </section>
  );
}

// ══════════ SLIDE 2: THE COUPLE ══════════
function CoupleSlide() {
  return (
    <section className="slide slide--photo">
      <motion.img
        className="slide__photo"
        src={coupleImg}
        alt=""
        initial={{ scale: 1.12 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 7, ease: "easeOut" }}
      />
      <div className="slide__veil slide__veil--bottom" />
      <motion.div className="caption" variants={stagger} initial="hidden" whileInView="visible" viewport={inView}>
        <motion.p className="caption__line" variants={rise}>
          {W.dayQuote}
        </motion.p>
        <motion.div className="caption__rule" variants={grow}>
          <Flourish width={170} />
        </motion.div>
        <motion.p className="caption__line caption__line--gold" variants={rise}>
          {W.dayQuote2}
        </motion.p>
      </motion.div>
    </section>
  );
}

// ══════════ SLIDE 3: DATE, TIME & VENUE (the second card of the video) ══════════
function DateSlide() {
  return (
    <section className="slide slide--satin" style={{ backgroundImage: `url(${satinImg})` }}>
      <motion.div className="card card--date" variants={stagger} initial="hidden" whileInView="visible" viewport={inView}>
        <motion.p className="eyebrow" variants={rise}>
          {W.eventLine}
        </motion.p>

        <motion.div className="date-row" dir="ltr" variants={rise}>
          <span>{W.dateParts.day}</span>
          <i />
          <span>{W.dateParts.month}</span>
          <i />
          <span>{W.dateParts.year}</span>
        </motion.div>

        <motion.ul className="details" variants={rise}>
          <li>
            <ClockIcon />
            <span>{W.time}</span>
          </li>
          <li>
            <PinIcon />
            <span>
              {W.venue.name}
              <small>{W.venue.note}</small>
            </span>
          </li>
        </motion.ul>

        <motion.p className="attend gold-text" variants={rise}>
          {W.attendanceText}
        </motion.p>
        <motion.p className="rsvp" variants={rise}>
          {W.rsvpNote} <bdi dir="ltr">{W.rsvpDate}</bdi>
        </motion.p>

        <motion.div className="actions" variants={rise}>
          <a className="btn" href={calendarUrl} target="_blank" rel="noopener noreferrer">
            <CalendarIcon />
            أضف إلى التقويم
          </a>
          {W.venue.mapUrl && (
            <a className="btn btn--ghost" href={W.venue.mapUrl} target="_blank" rel="noopener noreferrer">
              <PinIcon />
              الموقع على الخريطة
            </a>
          )}
        </motion.div>
      </motion.div>
    </section>
  );
}

// ══════════ SLIDE 4: THE HALL + COUNTDOWN ══════════
function getTimeLeft(target: number) {
  const diff = Math.max(0, target - Date.now());
  return {
    done: diff === 0,
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor(diff / 3_600_000) % 24,
    minutes: Math.floor(diff / 60_000) % 60,
    seconds: Math.floor(diff / 1000) % 60,
  };
}

const TARGET = new Date(W.date).getTime();

function CountdownSlide() {
  const [left, setLeft] = useState(() => getTimeLeft(TARGET));

  useEffect(() => {
    const id = window.setInterval(() => setLeft(getTimeLeft(TARGET)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const units = [
    { value: left.days, label: "يوم" },
    { value: left.hours, label: "ساعة" },
    { value: left.minutes, label: "دقيقة" },
    { value: left.seconds, label: "ثانية" },
  ];

  return (
    <section className="slide slide--photo">
      <motion.img
        className="slide__photo"
        src={hallImg}
        alt=""
        initial={{ scale: 1.1 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 7, ease: "easeOut" }}
      />
      <div className="slide__veil slide__veil--bottom slide__veil--tall" />
      <motion.div className="countdown" variants={stagger} initial="hidden" whileInView="visible" viewport={inView}>
        <motion.h2 className="countdown__title" variants={rise}>
          {left.done ? "حان موعد الفرح" : "العدّ التنازلي لليلة العمر"}
        </motion.h2>
        {!left.done && (
          <motion.div className="countdown__grid" variants={rise}>
            {units.map((u) => (
              <div className="arch" key={u.label}>
                <span className="arch__num">{String(u.value).padStart(2, "0")}</span>
                <span className="arch__label">{u.label}</span>
              </div>
            ))}
          </motion.div>
        )}
      </motion.div>
    </section>
  );
}

// ══════════ SLIDE 5: CLOSING ══════════
function ClosingSlide() {
  return (
    <section className="slide slide--photo slide--closing">
      <motion.img
        className="slide__photo"
        src={rosesImg}
        alt=""
        initial={{ scale: 1.1 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 7, ease: "easeOut" }}
      />
      <div className="slide__veil slide__veil--top" />
      <motion.div className="closing" variants={stagger} initial="hidden" whileInView="visible" viewport={inView}>
        <motion.p className="dua" variants={rise}>
          {W.dua}
        </motion.p>
        <motion.div className="closing__rule" variants={grow}>
          <Flourish width={180} />
        </motion.div>
        <motion.h2 className="closing__names gold-text" variants={rise}>
          {W.groom} <span className="amp-inline">&amp;</span> {W.bride}
        </motion.h2>
        <motion.p className="closing__msg" variants={rise}>
          {W.closingMessage}
        </motion.p>
        <motion.p className="closing__date" variants={rise}>
          {W.dateParts.day} . {W.dateParts.month} . {W.dateParts.year}
        </motion.p>
      </motion.div>
      <p className="signature">
        صُمّم بكل <span>♥</span>
      </p>
    </section>
  );
}

// ══════════ MUSIC BUTTON ══════════
function MusicButton({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  return (
    <motion.button
      className={`music ${playing ? "is-playing" : ""}`}
      onClick={onToggle}
      aria-label={playing ? "إيقاف الموسيقى" : "تشغيل الموسيقى"}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6, ease: EASE }}
    >
      <span className="music__bars" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
    </motion.button>
  );
}

// ══════════ APP ══════════
type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

export default function App() {
  const [phase, setPhase] = useState<Phase>("gate");
  const [filmStarted, setFilmStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Background music + warm up the images used after the intro.
  useEffect(() => {
    const audio = new Audio(musicFile);
    audio.loop = true;
    audio.volume = 0.55;
    audioRef.current = audio;
    [satinImg, coupleImg, hallImg, rosesImg].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
    return () => audio.pause();
  }, []);

  // No page scrolling until the invitation itself is showing.
  useEffect(() => {
    document.documentElement.classList.toggle("locked", phase !== "page");
    if (phase === "page") window.scrollTo(0, 0);
  }, [phase]);

  const finishFilm = useCallback(() => {
    videoRef.current?.pause();
    setPhase("page");
  }, []);

  const openDoors = () => {
    if (phase !== "gate") return;
    setPhase("film");
    audioRef.current
      ?.play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
    const video = videoRef.current;
    if (!video) return finishFilm();
    video.currentTime = 0;
    video.play().catch(() => finishFilm());
  };

  // Hand over to the page at the white flash, or if the video can't play.
  useEffect(() => {
    if (phase !== "film") return;
    const video = videoRef.current as FrameVideo | null;
    if (!video) return;
    let stopped = false;
    let handle = 0;
    const precise = typeof video.requestVideoFrameCallback === "function";

    const stop = () => {
      if (stopped) return;
      stopped = true;
      finishFilm();
    };
    const onFrame = (_now: number, meta: { mediaTime: number }) => {
      if (meta.mediaTime >= FILM_END) return stop();
      if (!stopped) handle = video.requestVideoFrameCallback!(onFrame);
    };
    const onTime = () => {
      if (video.currentTime >= (precise ? FILM_END : FILM_END_COARSE)) stop();
    };
    const onPlaying = () => setFilmStarted(true);

    if (precise) handle = video.requestVideoFrameCallback!(onFrame);
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("ended", stop);
    video.addEventListener("error", stop);
    // Very slow connection: don't keep guests staring at closed doors.
    const stall = window.setTimeout(() => {
      if (video.currentTime < 0.3) stop();
    }, 9000);

    return () => {
      stopped = true;
      if (precise) video.cancelVideoFrameCallback?.(handle);
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("ended", stop);
      video.removeEventListener("error", stop);
      window.clearTimeout(stall);
    };
  }, [phase, finishFilm]);

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  };

  return (
    <>
      <div className="backdrop" aria-hidden>
        <img src={hallImg} alt="" />
      </div>

      <Petals />

      {phase !== "gate" && <MusicButton playing={playing} onToggle={toggleMusic} />}

      <AnimatePresence>
        {phase !== "page" && (
          <motion.div
            key="film"
            className="film fixed-col"
            exit={{ opacity: 0, transition: { duration: 0.9, ease: "easeInOut" } }}
          >
            <video ref={videoRef} src={introVideo} muted playsInline preload="auto" />
            <img className={`film__poster ${filmStarted ? "is-hidden" : ""}`} src={doorsImg} alt="" />

            <AnimatePresence>{phase === "gate" && <Gate key="gate" onOpen={openDoors} />}</AnimatePresence>

            {phase === "film" && (
              <motion.button
                className="skip"
                onClick={finishFilm}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.5, duration: 0.8 }}
              >
                تخطّي المقدّمة
              </motion.button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {phase === "page" && (
        <main className="story">
          <NamesSlide />
          <CoupleSlide />
          <DateSlide />
          <CountdownSlide />
          <ClosingSlide />
        </main>
      )}
    </>
  );
}
