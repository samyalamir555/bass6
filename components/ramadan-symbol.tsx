import Image from 'next/image'

export type RamadanSymbolName = 'lantern' | 'dates'

const symbolSources: Record<RamadanSymbolName, string> = {
  lantern: '/images/ramadan-lantern.png',
  dates: '/images/ramadan-dates.png',
}

export function RamadanSymbol({ name, size = 32, className = '' }: { name: RamadanSymbolName; size?: number; className?: string }) {
  return (
    <span className={`ramadan-symbol ${className}`} aria-hidden="true" style={{ width: size, height: size }}>
      <Image src={symbolSources[name]} alt="" width={size} height={size} />
    </span>
  )
}
