interface SummaryStatsResponse {
  success: boolean
  error?: string
  payload?: {
    today: { count: number; duration: number }
    week: { count: number; duration: number }
    month: { count: number; duration: number }
    dailyData: Array<{ date: string; count: number; duration: number }>
    monthlyData: Array<{ date: string; count: number; duration: number }>
    dailyGoal: number
    isPro: boolean
  }
}

interface HealthReminderResponse {
  shouldRemind: boolean
  lastRotationTime: number | null
}

export type RotationUploadOutcome = 'delivered' | 'drop' | 'retry'

async function parseJsonResponse<T>(response: Response): Promise<T> {
  return (await response.json()) as T
}

export function getLocalStatsDate(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export async function getSummaryStatsViaApi(): Promise<SummaryStatsResponse> {
  try {
    const response = await fetch(`/api/stats/summary?date=${getLocalStatsDate()}`, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    })

    return await parseJsonResponse<SummaryStatsResponse>(response)
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load summary stats',
    }
  }
}

/**
 * Upload a rotation batch.
 *
 * Distinguishes confirmed delivery (`delivered`), non-retryable client/auth
 * rejections such as 400/401 (`drop`), and transient server/network failures (`retry`).
 */
export async function recordRotationViaApi(
  angle: number,
  duration: number,
  count = 1
): Promise<RotationUploadOutcome> {
  try {
    const response = await fetch('/api/stats/rotation', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ angle, duration, count, date: getLocalStatsDate() }),
    })

    if (response.ok) {
      return 'delivered'
    }

    // 400/401/403 cannot succeed on retry; drop to avoid poisoning the queue.
    if (response.status >= 400 && response.status < 500 && response.status !== 429) {
      return 'drop'
    }

    return 'retry'
  } catch {
    return 'retry'
  }
}

export async function checkHealthReminderViaApi(): Promise<HealthReminderResponse> {
  try {
    const response = await fetch(`/api/stats/health-reminder?date=${getLocalStatsDate()}`, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    })

    return await parseJsonResponse<HealthReminderResponse>(response)
  } catch {
    return { shouldRemind: false, lastRotationTime: null }
  }
}
