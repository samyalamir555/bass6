'use client'

import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'

const chartConfig = {
  pages: { label: 'Pages read', color: 'var(--chart-1)' },
} satisfies ChartConfig

export default function QuranActivityChart({ data }: { data: { day: string; pages: number }[] }) {
  return (
    <ChartContainer config={chartConfig} className="quran-chart" aria-label="Pages read each day this week">
      <BarChart accessibilityLayer data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="4 4" />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={10} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
        <Bar dataKey="pages" fill="var(--color-pages)" radius={[7, 7, 2, 2]} maxBarSize={38} />
      </BarChart>
    </ChartContainer>
  )
}
