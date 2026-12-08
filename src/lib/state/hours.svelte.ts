const STORAGE_KEY = 'schedule-helper:hours-plan'

export function planStorageKey(
  teacher: string,
  startYear: number,
  disciplineKey: string,
): string {
  return `${teacher}\u0001${startYear}\u0001${disciplineKey}`
}

function readPlanMap(): Record<string, number> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}

    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }

    const result: Record<string, number> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        result[key] = Math.floor(value)
      }
    }
    return result
  } catch {
    return {}
  }
}

function writePlanMap(values: Record<string, number>): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(values))
  } catch {
    // Storage can be unavailable in private mode; the screen still works.
  }
}

class HoursPlanStore {
  values = $state<Record<string, number>>(readPlanMap())

  get(
    teacher: string,
    startYear: number,
    disciplineKey: string,
  ): number | null {
    if (!teacher) return null
    const value = this.values[planStorageKey(teacher, startYear, disciplineKey)]
    return typeof value === 'number' && Number.isFinite(value) ? value : null
  }

  set(
    teacher: string,
    startYear: number,
    disciplineKey: string,
    value: number | null,
  ): void {
    if (!teacher) return

    const key = planStorageKey(teacher, startYear, disciplineKey)
    const next = { ...this.values }
    if (value === null || !Number.isFinite(value)) {
      delete next[key]
    } else {
      next[key] = Math.max(0, Math.floor(value))
    }
    this.values = next
    writePlanMap(next)
  }

  reload(): void {
    this.values = readPlanMap()
  }
}

export const hoursPlans = new HoursPlanStore()
