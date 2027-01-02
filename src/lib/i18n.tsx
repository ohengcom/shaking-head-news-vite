import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import type { Language } from '@/src/types/brief'

const MESSAGES = {
  zh: {
    brandName: '摇头新闻',
    brandSub: 'Desktop Neck Lab',
    navLabel: '主导航',
    mobileNavLabel: '移动端导航',
    skipToContent: '跳转到主要内容',
    openMenu: '打开导航菜单',
    closeMenu: '关闭导航菜单',
    navBreak: '开始放松',
    navGuide: '科学指南',
    navAbout: '关于',
    footerMadeWith: '由 oheng 用心构建 · Cloudflare Workers Desktop Neck Lab',
    footerGithub: 'GitHub',
    switchLang: '切换语言',
    switchTheme: '切换主题',
    themeLight: '浅色',
    themeDark: '深色',
    themeSystem: '跟随系统',
    nonMedicalNotice:
      '非医疗工具 · 基于公开权威健康指南的日常办公 3 分钟微休息参考，如有疼痛或头晕请立即停止。',
    aboutBadge: 'Cloudflare Workers · Desktop Neck Lab v2',
    aboutTitle: '关于摇头新闻（Cloudflare 边缘桌面微休息版）',
    aboutLead:
      '面向固定电脑显示器的 3 分钟循证微休息实验室：视觉靶点引头动、停稳后读每日 60s / BBC 简报、结合深层颈肌激活与 20 秒真离屏远眺。',
    aboutCard1Title: '循证设计与安全红线',
    aboutCard1Body:
      '动作与剂量溯源 Mayo Clinic、Cleveland Clinic、NHS、AOA、OSHA、Cochrane 与 JOSPT 公开指南；转场期一律隐藏正文、刻意排除 360° 甩头与仰头看天花板，并支持 ±45°（10°–45° 可调）侧倾同步与 0° 全程水平对比。',
    aboutCard2Title: 'Cloudflare Free Plan 极致高承载',
    aboutCard2Body:
      '前端页面与资源 100% 走 Workers Static Assets（0 Worker 请求、免费不限量）；双语 `/api/brief` 依托自托管 60s Service Binding、Edge Cache API 与浏览器三级缓存，免登录免数据库即可在免费额度下服务数万日活用户。',
    aboutCard3Title: '零插件零打扰隐私体验',
    aboutCard3Body:
      '零资源 Web Audio 合成提示音让 20 秒离屏远眺不必偷瞄倒计时；可选 Document Picture-in-Picture 悬浮微休小窗；无广告、无账号追踪，全部个人偏好与体感微投票均仅保存在本浏览器 localStorage。',
    aboutCompareTitle: '三版架构对比',
    aboutCompareDesc: '三个版本独立演进，均按各自云平台免费额度最佳实践设计。',
    aboutColDim: '维度',
    aboutColV1: 'Vercel 版',
    aboutColV2: 'Cloudflare 版（当前）',
    aboutColV3: 'Google Cloud 版',
    aboutRowFramework: '前端与运行框架',
    aboutRowHost: '托管平台',
    aboutRowData: '简报分发与缓存',
    aboutRowStorage: '用户状态存储',
    aboutStackTitle: '核心技术栈',
    errorTitle: '页面出现了一点小状况',
    errorDesc: '这可能是网络波动或应用刚刚更新导致的。你可以点击重试，或返回首页继续放松。',
    retry: '重新加载',
    backHome: '返回首页',
    notFoundTitle: '页面未找到',
    notFoundDesc: '你访问的链接不存在或已被移动。',
  },
  en: {
    brandName: 'Shaking Head News',
    brandSub: 'Desktop Neck Lab',
    navLabel: 'Primary navigation',
    mobileNavLabel: 'Mobile navigation',
    skipToContent: 'Skip to main content',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    navBreak: 'Start Break',
    navGuide: 'Science Guide',
    navAbout: 'About',
    footerMadeWith: 'Made with care by oheng · Cloudflare Workers Desktop Neck Lab',
    footerGithub: 'GitHub',
    switchLang: 'Switch language',
    switchTheme: 'Switch theme',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSystem: 'System',
    nonMedicalNotice:
      'Not a medical device — 3-minute evidence-based desk micro-break reference from public health guidelines; stop immediately on pain or dizziness.',
    aboutBadge: 'Cloudflare Workers · Desktop Neck Lab v2',
    aboutTitle: 'About Shaking Head News (Cloudflare Edge Edition)',
    aboutLead:
      'A 3-minute evidence-based micro-break lab for fixed desktop monitors: visual anchors guide slow neck turns & deep cervical activation, settled headlines keep eyes comfortable, closing with a true 20s eyes-off-screen far gaze.',
    aboutCard1Title: 'Evidence & Safety Red Lines',
    aboutCard1Body:
      'Every drill cites Mayo Clinic, Cleveland Clinic, NHS, AOA, OSHA, Cochrane, or JOSPT. Text is strictly hidden during transitions; fast 360° neck circles and ceiling hyperextension are excluded; ±45° (10°–45° adjustable) static tilt vs. 0° level can be compared side by side.',
    aboutCard2Title: 'Built for Cloudflare Free Plan Scale',
    aboutCard2Body:
      'All pages and assets serve directly from Workers Static Assets (0 Worker requests, free and unlimited). Bilingual `/api/brief` combines a self-hosted 60s Service Binding, Edge Cache API, and browser localStorage caching to serve tens of thousands of daily visitors on the Free plan.',
    aboutCard3Title: 'Zero-Bloat Privacy-First UX',
    aboutCard3Body:
      'Zero-asset Web Audio chimes enable eyes-off-screen 20s far gaze without peeking; opt-in Document Picture-in-Picture reminder pill; zero ads, zero forced accounts, and all preferences & comfort logs stay purely in your browser.',
    aboutCompareTitle: 'Three-Edition Architecture Comparison',
    aboutCompareDesc: 'Three independent editions tailored to each cloud platform free tier.',
    aboutColDim: 'Dimension',
    aboutColV1: 'Vercel Edition',
    aboutColV2: 'Cloudflare Edition (Current)',
    aboutColV3: 'Google Cloud Edition',
    aboutRowFramework: 'Framework',
    aboutRowHost: 'Hosting',
    aboutRowData: 'Brief Delivery & Cache',
    aboutRowStorage: 'User State',
    aboutStackTitle: 'Core Stack',
    errorTitle: 'Something went wrong',
    errorDesc:
      'This may be caused by a brief network hiccup or a fresh deployment. Try reloading or head back home.',
    retry: 'Reload',
    backHome: 'Back to Home',
    notFoundTitle: 'Page not found',
    notFoundDesc: 'The link you opened does not exist or has moved.',
  },
} as const

export type MessageKey = keyof (typeof MESSAGES)['zh']

interface I18nContextValue {
  language: Language
  t: (key: MessageKey) => string
}

const I18nContext = createContext<I18nContextValue>({
  language: 'zh',
  t: (key) => MESSAGES.zh[key],
})

export function I18nProvider({ language, children }: { language: Language; children: ReactNode }) {
  const t = useCallback(
    (key: MessageKey) => MESSAGES[language][key] ?? MESSAGES.zh[key],
    [language]
  )
  const value = useMemo(() => ({ language, t }), [language, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext)
}
