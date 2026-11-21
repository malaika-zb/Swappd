import { Link } from 'react-router-dom'
import Logo from '../components/Logo'
import PuzzleTile from '../components/PuzzleTile'
import { Ball, Character, Lollipops, SpinBadge } from '../components/Props'

const TICKER = [
  'guitar riffs',
  'figma',
  'python',
  'sourdough',
  'french',
  'video editing',
  'calculus',
  'tiktok growth',
  'crochet',
  'react',
  'photography',
  'skincare 101',
  'chess openings',
  'resume glow-ups',
]

const STEPS = [
  {
    color: 'var(--peri)',
    code: '01',
    emoji: '✍️',
    title: 'drop your skills',
    text: 'list what you can teach and what you’re dying to learn. no cv energy needed.',
  },
  {
    color: 'var(--pink)',
    code: '02',
    emoji: '🧩',
    title: 'find your swap',
    text: 'we line up people whose skills slot into yours like puzzle pieces. two-way fits come first.',
  },
  {
    color: 'var(--yellow)',
    code: '03',
    emoji: '🤝',
    title: 'swap & rate',
    text: 'send a request, haggle the terms, chat, swap, then leave a rating. that’s literally it.',
  },
]

const FEATURES = [
  {
    color: 'var(--lilac)',
    emoji: '🎯',
    title: 'smart pairing',
    text: 'two-way skill fits float to the top. no endless scrolling, just your people.',
    wide: true,
  },
  {
    color: 'var(--sky)',
    emoji: '💬',
    title: 'live chat',
    text: 'realtime dms inside every swap. slide in respectfully.',
  },
  {
    color: 'var(--orange)',
    emoji: '✅',
    title: 'verified humans',
    text: 'blue-tick energy. know who you’re swapping with.',
  },
  {
    color: 'var(--yellow)',
    emoji: '⭐',
    title: 'ratings that matter',
    text: 'only people who actually swapped can rate. no fake reviews.',
  },
  {
    color: 'var(--pink)',
    emoji: '🔁',
    title: 'counter offers',
    text: 'not feeling the terms? counter it. negotiate like a pro.',
    wide: true,
  },
  {
    color: 'var(--peri)',
    emoji: '🎁',
    title: 'refer the besties',
    text: 'invite friends with your code and stack perks together.',
  },
]

const CATEGORIES = [
  ['🎸', 'music'],
  ['💻', 'coding'],
  ['🎨', 'design'],
  ['📸', 'photo'],
  ['🗣️', 'languages'],
  ['🍳', 'cooking'],
  ['📈', 'finance'],
  ['🧘', 'wellness'],
  ['🎬', 'editing'],
  ['🧶', 'crafts'],
  ['♟️', 'games'],
  ['📚', 'tutoring'],
]

const TESTIMONIALS = [
  {
    color: 'var(--pink)',
    emoji: '👩🏽‍🎤',
    name: 'ayesha, 20',
    quote: 'taught someone canva, learned guitar. my roommates are suffering but i’m thriving 🎸',
  },
  {
    color: 'var(--sky)',
    emoji: '🧑🏾‍💻',
    name: 'hamza, 22',
    quote: 'swapped python lessons for spanish. now i debug en español. no cap.',
  },
  {
    color: 'var(--yellow)',
    emoji: '👩🏻‍🍳',
    name: 'zara, 19',
    quote: 'traded sourdough secrets for video editing. my food content finally slaps.',
  },
]

const FAQS = [
  [
    'is it actually free?',
    "free while we're in beta - 5 swap requests a month",
  ],
  [
    'what if i don’t think i have skills?',
    'bestie you do. making playlists, editing reels, acing chem — it all counts.',
  ],
  [
    'how do you find my people?',
    'we compare what you offer with what others want (and vice versa). when it goes both ways, that’s a two-way swap.',
  ],
  [
    'is it safe?',
    'verified profiles, ratings only from real swaps, and reporting built in. stay chill, stay safe.',
  ],
]

export default function Home({ session }) {
  const ctaTo = session ? '/matches' : '/login?mode=signup'
  const ctaLabel = session ? 'open my swaps →' : 'start swapping →'

  return (
    <div className="home">
      <header className="home-nav">
        <Logo />
        <nav className="home-links">
          <a href="#how">how it works</a>
          <a href="#features">the vibe</a>
          <a href="#faq">faq</a>
        </nav>
        <div className="home-nav-cta">
          {session ? (
            <Link className="btn btn-ink" to="/matches">
              my swaps
            </Link>
          ) : (
            <>
              <Link className="btn btn-ghost" to="/login">
                log in
              </Link>
              <Link className="btn btn-ink" to="/login?mode=signup">
                join free
              </Link>
            </>
          )}
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="sticker sticker-pink">✦ skill swapping for the group chat gen</span>
          <h1 className="hero-title">
            trade <span className="hl hl-yellow">skills</span>,
            <br />
            not <span className="strike">cash</span>.
          </h1>
          <p className="hero-sub">
            you’re good at something. someone else is good at what you wanna
            learn. swappd snaps you together like the last puzzle piece. 🧩
          </p>
          <p className="hero-beta">
            free while we're in beta - 5 swap requests a month
          </p>
          <div className="hero-actions">
            <Link className="btn btn-ink btn-lg" to={ctaTo}>
              {ctaLabel}
            </Link>
            <a className="btn btn-ghost btn-lg" href="#how">
              how it works
            </a>
          </div>
          <div className="hero-proof">
            <div className="avatar-stack" aria-hidden="true">
              <span style={{ background: 'var(--peri)' }}>😎</span>
              <span style={{ background: 'var(--pink)' }}>🤩</span>
              <span style={{ background: 'var(--yellow)' }}>🥳</span>
              <span style={{ background: 'var(--sky)' }}>🤓</span>
            </div>
            <p>
              <strong>12k+</strong> swappers already finding their missing piece
            </p>
          </div>
        </div>

        <div className="puzzle-grid" aria-hidden="true">
          <PuzzleTile color="var(--peri)" knobs={['right-out']}>
            <Character emoji="🧑🏽‍🎤" label="" />
          </PuzzleTile>
          <PuzzleTile color="var(--lilac)" knobs={['right-out']}>
            <Ball />
          </PuzzleTile>
          <PuzzleTile color="var(--pink)">
            <Character emoji="😎" label="" />
          </PuzzleTile>

          <PuzzleTile color="var(--cream-2)" className="tile-soft">
            <Character emoji="💃🏽" label="" />
          </PuzzleTile>
          <PuzzleTile color="var(--yellow)" knobs={['top-out', 'left-out', 'bottom-out']}>
            <SpinBadge />
          </PuzzleTile>
          <PuzzleTile color="var(--sky)" knobs={['bottom-out']}>
            <Lollipops />
          </PuzzleTile>

          <PuzzleTile color="var(--orange)" knobs={['right-out']}>
            <Character emoji="😄" label="" />
          </PuzzleTile>
          <PuzzleTile color="var(--pink)">
            <span className="tile-big-emoji">🎀</span>
          </PuzzleTile>
          <PuzzleTile color="var(--cream-2)" className="tile-soft">
            <Character emoji="🤓" label="" />
          </PuzzleTile>
        </div>
      </section>

      <div className="ticker" aria-label="popular skills">
        <div className="ticker-track">
          {[...TICKER, ...TICKER].map((item, i) => (
            <span key={`${item}-${i}`}>
              {item} <b>✦</b>
            </span>
          ))}
        </div>
      </div>

      <section id="how" className="home-section">
        <div className="section-head">
          <span className="sticker sticker-yellow">how it works</span>
          <h2>three steps. zero cringe.</h2>
        </div>
        <div className="steps">
          {STEPS.map((step, i) => (
            <PuzzleTile
              key={step.code}
              color={step.color}
              knobs={i < STEPS.length - 1 ? ['right-out'] : []}
              className="step-tile"
            >
              <span className="step-emoji">{step.emoji}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </PuzzleTile>
          ))}
        </div>
      </section>

      <section id="features" className="home-section">
        <div className="section-head">
          <span className="sticker sticker-sky">the vibe</span>
          <h2>
            everything you need to <span className="hl hl-pink">swap smart</span>
          </h2>
        </div>
        <div className="bento">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className={`bento-card ${feature.wide ? 'wide' : ''}`}
              style={{ background: feature.color }}
            >
              <span className="bento-emoji">{feature.emoji}</span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-section">
        <div className="section-head">
          <span className="sticker sticker-orange">trending rn</span>
          <h2>what’s getting swapped</h2>
        </div>
        <div className="chips">
          {CATEGORIES.map(([emoji, name], i) => (
            <span key={name} className={`chip chip-${i % 6}`}>
              {emoji} {name}
            </span>
          ))}
        </div>
      </section>

      <section className="stats">
        <div>
          <strong>12k+</strong>
          <span>swappers</span>
        </div>
        <div>
          <strong>340+</strong>
          <span>skills</span>
        </div>
        <div>
          <strong>4.9★</strong>
          <span>avg rating</span>
        </div>
        <div>
          <strong>5</strong>
          <span>requests / month</span>
        </div>
      </section>

      <section className="home-section">
        <div className="section-head">
          <span className="sticker sticker-pink">real ones</span>
          <h2>the group chat is talking</h2>
        </div>
        <div className="testimonials">
          {TESTIMONIALS.map((t, i) => (
            <figure
              key={t.name}
              className="testimonial"
              style={{ background: t.color, '--tilt': `${(i - 1) * 2.5}deg` }}
            >
              <blockquote>“{t.quote}”</blockquote>
              <figcaption>
                <span className="t-avatar">{t.emoji}</span>
                {t.name}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section id="faq" className="home-section faq-section">
        <div className="section-head">
          <span className="sticker sticker-yellow">faq</span>
          <h2>questions? we got u.</h2>
        </div>
        <div className="faq">
          {FAQS.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="final-cta">
        <PuzzleTile color="var(--yellow)" knobs={['top-out']} className="cta-tile">
          <h2>
            your missing piece
            <br />
            is out there. 🧩
          </h2>
          <p>join swappd in like 30 seconds. bring your skills, leave with new ones.</p>
          <Link className="btn btn-ink btn-lg" to={ctaTo}>
            {ctaLabel}
          </Link>
        </PuzzleTile>
      </section>

      <footer className="home-footer">
        <Logo />
        <p>© 2026 swappd</p>
        <nav>
          <a href="#how">how it works</a>
          <a href="#features">features</a>
          <a href="#faq">faq</a>
        </nav>
      </footer>
    </div>
  )
}
