type Duration = { option: string; value: string; unit: number }

// WHY: Node runs a timer with a longer delay after 1 ms.
const LONGEST_TIMER = 2_147_483_647

export const MILLISECONDS_PER_SECOND = 1000
export const MILLISECONDS_PER_MINUTE = 60_000

export function readDuration({ option, value, unit }: Duration): number {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`--${option} takes a positive number, not "${value}".`)
  }
  const duration = amount * unit
  if (duration > LONGEST_TIMER) {
    throw new Error(
      `--${option} takes up to ${Math.floor(LONGEST_TIMER / unit)}, not "${value}".`
    )
  }
  return duration
}
