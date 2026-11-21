export default function PuzzleTile({ color, knobs = [], className = '', children }) {
  return (
    <div className={`tile ${className}`} style={{ '--tile': color }}>
      {knobs.map((knob) => (
        <span key={knob} className={`knob knob-${knob}`} aria-hidden="true" />
      ))}
      {children}
    </div>
  )
}
