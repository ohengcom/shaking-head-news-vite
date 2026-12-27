/**
 * useUserTier Hook
 * Resolves the active user tier (guest / member / pro) and feature flags.
 */

import { useSession } from '@/lib/auth-client'
import { useEffect, useState } from 'react'
import {
  UserTier,
  FeatureConfig,
  getFeaturesForTier,
  isFeatureEnabled,
} from '@/lib/config/features'
import { toggleProViaApi } from '@/lib/api/settings-client'
import { getCachedSettings, invalidateSettingsCache } from '@/lib/api/settings-cache'

export interface UseUserTierReturn {
  /** Current user tier */
  tier: UserTier
  /** Feature flags for the current tier */
  features: FeatureConfig
  /** True while session or authenticated entitlement state is still resolving */
  isLoading: boolean
  /** True when the user has an active session */
  isAuthenticated: boolean
  /** True when tier === 'guest' */
  isGuest: boolean
  /** True when tier === 'member' */
  isMember: boolean
  /** True when tier === 'pro' */
  isPro: boolean
  /** Signed-in user profile */
  user: {
    id?: string
    name?: string | null
    email?: string | null
    image?: string | null
  } | null
  /** Check whether a specific feature is enabled for the active tier */
  hasFeature: (feature: keyof FeatureConfig) => boolean
  /** Toggle self-hosted Pro preview status */
  togglePro: () => Promise<{ success: boolean; error?: string; isPro?: boolean }>
  /** True while a Pro status mutation is in flight */
  isTogglingPro: boolean
}

interface UseUserTierProps {
  /** Optional preloaded Pro status (skips initial settings lookup) */
  initialIsPro?: boolean
}

export function useUserTier(props?: UseUserTierProps): UseUserTierReturn {
  const { data: session, status } = useSession()
  const hasExplicitInitialPro = typeof props?.initialIsPro === 'boolean'
  const [isProEnabled, setIsProEnabled] = useState(props?.initialIsPro ?? false)
  const [resolvedForUserId, setResolvedForUserId] = useState<string | null>(() =>
    hasExplicitInitialPro && session?.user?.id ? session.user.id : null
  )
  const [isTogglingPro, setIsTogglingPro] = useState(false)

  useEffect(() => {
    let isCancelled = false

    if (typeof props?.initialIsPro === 'boolean') {
      setIsProEnabled(props.initialIsPro)
      setResolvedForUserId(session?.user?.id ?? null)
      return () => {
        isCancelled = true
      }
    }

    const userId = session?.user?.id
    if (!userId) {
      setIsProEnabled(false)
      setResolvedForUserId(null)
      return () => {
        isCancelled = true
      }
    }

    void (async () => {
      const result = await getCachedSettings()
      if (!isCancelled) {
        setIsProEnabled(Boolean(result?.success && result.settings?.isPro))
        setResolvedForUserId(userId)
      }
    })()

    return () => {
      isCancelled = true
    }
  }, [props?.initialIsPro, session?.user?.id])

  const togglePro = async () => {
    if (isTogglingPro) {
      return { success: false, error: 'Pro update is already in progress' }
    }

    setIsTogglingPro(true)
    try {
      const result = await toggleProViaApi()
      invalidateSettingsCache()
      if (result.success && result.isPro !== undefined) {
        setIsProEnabled(result.isPro)
        if (session?.user?.id) {
          setResolvedForUserId(session.user.id)
        }
      }
      return result
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update Pro status',
      }
    } finally {
      setIsTogglingPro(false)
    }
  }

  let tier: UserTier = 'guest'
  if (session) {
    tier = isProEnabled ? 'pro' : 'member'
  }

  const isEntitlementPending =
    !hasExplicitInitialPro &&
    status === 'authenticated' &&
    Boolean(session?.user?.id) &&
    resolvedForUserId !== session?.user?.id

  const features = getFeaturesForTier(tier)
  const isLoading = status === 'loading' || isEntitlementPending
  const isAuthenticated = !!session
  const isGuest = tier === 'guest'
  const isMember = tier === 'member'
  const isPro = tier === 'pro'

  const user = session?.user
    ? {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      }
    : null

  const hasFeature = (feature: keyof FeatureConfig): boolean => {
    return isFeatureEnabled(tier, feature)
  }

  return {
    tier,
    features,
    isLoading,
    isAuthenticated,
    isGuest,
    isMember,
    isPro,
    user,
    hasFeature,
    togglePro,
    isTogglingPro,
  }
}
