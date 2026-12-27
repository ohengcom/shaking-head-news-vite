/**
 * Authentication data access helpers for Worker-side actions.
 */

import { auth } from '@/lib/auth'
import { readUserDoc } from '@/lib/server/user-doc'
import { StorageKeys } from '@/lib/storage'

export interface CurrentUser {
  id: string
  name?: string | null
  email?: string | null
  image?: string | null
  subscription?: 'free' | 'pro'
}

/**
 * 获取当前用户。
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  try {
    const session = await auth()
    if (!session?.user) {
      return null
    }

    return {
      id: session.user.id || session.user.email || '',
      name: session.user.name,
      email: session.user.email,
      image: session.user.image,
      subscription: 'free',
    }
  } catch (error) {
    console.error('Failed to get current user:', error)
    return null
  }
}

/**
 * 检查用户是否有 Pro 订阅
 * 从权威用户文档存储（DO / KV 回退）中读取 isPro 状态，避免跨节点最终一致性分裂。
 */
export async function hasProSubscription(): Promise<boolean> {
  const user = await getCurrentUser()
  if (!user) return false

  const settings = await readUserDoc<{ isPro?: boolean }>(StorageKeys.userSettings(user.id))

  return settings?.isPro === true
}
