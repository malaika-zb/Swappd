export function Ball() {
  return <div className="prop-ball" aria-hidden="true" />
}

export function Lollipops() {
  return (
    <div className="prop-lollies" aria-hidden="true">
      <span className="lolly yellow" />
      <span className="lolly pink" />
    </div>
  )
}

export function SpinBadge() {
  return (
    <div className="prop-spin" aria-hidden="true">
      <svg className="spin-ring" viewBox="0 0 200 200">
        <defs>
          <path
            id="spin-circle"
            d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0"
          />
        </defs>
        <text>
          <textPath href="#spin-circle" textLength="458" lengthAdjust="spacing">
            TRADE SKILLS ✦ NOT CASH ✦ SWAP IT ✦
          </textPath>
        </text>
      </svg>
      <span className="spin-core">⇄</span>
    </div>
  )
}

export function Character({ emoji, label }) {
  return (
    <span className="character" role="img" aria-label={label}>
      {emoji}
    </span>
  )
}
