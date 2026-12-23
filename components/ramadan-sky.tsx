import { RamadanSymbol } from '@/components/ramadan-symbol'

const stars = [
  { left: 8, top: 19, delay: 0, duration: 5.6 },
  { left: 18, top: 56, delay: 2.1, duration: 6.4 },
  { left: 34, top: 14, delay: 1.2, duration: 4.8 },
  { left: 46, top: 73, delay: 3.3, duration: 7.1 },
  { left: 58, top: 30, delay: 0.6, duration: 5.2 },
  { left: 72, top: 15, delay: 2.8, duration: 6.7 },
  { left: 83, top: 53, delay: 1.7, duration: 5.9 },
  { left: 93, top: 32, delay: 3.8, duration: 7.4 },
]

const motes = [
  { left: 12, top: 78, delay: 0, duration: 18 },
  { left: 28, top: 37, delay: 6, duration: 21 },
  { left: 52, top: 87, delay: 10, duration: 24 },
  { left: 68, top: 46, delay: 3, duration: 19 },
  { left: 88, top: 76, delay: 13, duration: 22 },
]

export default function RamadanSky() {
  return (
    <div className="ramadan-sky" aria-hidden="true">
      <span className="sky-glow sky-glow-one" />
      <span className="sky-glow sky-glow-two" />
      <span className="sky-cloud sky-cloud-one" />
      <span className="sky-cloud sky-cloud-two" />
      <span className="sky-symbol sky-lantern sky-lantern-one"><RamadanSymbol name="lantern" size={68} /></span>
      <span className="sky-symbol sky-lantern sky-lantern-two"><RamadanSymbol name="lantern" size={58} /></span>
      <span className="sky-symbol sky-dates"><RamadanSymbol name="dates" size={54} /></span>
      {stars.map((star, index) => (
        <span
          className={`sky-star sky-star-${index + 1}`}
          key={`star-${index}`}
          style={{ left: `${star.left}%`, top: `${star.top}%`, animationDelay: `-${star.delay}s`, animationDuration: `${star.duration}s` }}
        />
      ))}
      {motes.map((mote, index) => (
        <span
          className={`sky-mote sky-mote-${index + 1}`}
          key={`mote-${index}`}
          style={{ left: `${mote.left}%`, top: `${mote.top}%`, animationDelay: `-${mote.delay}s`, animationDuration: `${mote.duration}s` }}
        />
      ))}
    </div>
  )
}
