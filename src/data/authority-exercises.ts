/**
 * Verified, fully bilingual (zh / en) evidence-based exercise library,
 * contraindications ("what we intentionally avoid"), red-flag warnings,
 * workstation ergonomics checklist, and deduplicated official bibliography.
 *
 * Derived from docs/research/authority-exercises.json + supplemental verification:
 * - Complete English translations for all fields
 * - Strict HTTPS-only official URLs
 * - Deduplicated bibliography entries (merged teichert2023 / jospt_prev_2023)
 * - Added Cleveland Clinic direct Tech Neck article URL
 */

export interface BilingualText {
  zh: string
  en: string
}

export interface AuthoritySource {
  id: string
  org: BilingualText
  shortOrg: BilingualText
  title: string
  url: string
  verifiedNote?: BilingualText
}

export type ExerciseId =
  | 'chin_tuck'
  | 'neck_rotation'
  | 'lateral_flexion'
  | 'gentle_flexion'
  | 'shoulder_shrug_drop'
  | 'scapular_retraction'
  | 'far_gaze_blink'

export type ExerciseCategory = 'stability_endurance' | 'mobility_stretch' | 'eye_relaxation'

export interface AuthorityExercise {
  id: ExerciseId
  name: BilingualText
  category: ExerciseCategory
  categoryLabel: BilingualText
  target: BilingualText
  start: BilingualText
  steps: { zh: string[]; en: string[] }
  guidelineHoldSeconds: [number, number]
  guidelineHoldDetail: BilingualText
  guidelineReps: BilingualText
  routineDoseNote: BilingualText
  breathing: BilingualText
  commonMistakes: { zh: string[]; en: string[] }
  stopIf: BilingualText
  sourceIds: string[]
}

export interface AvoidMovement {
  id: string
  name: BilingualText
  why: BilingualText
  sourceIds: string[]
}

export interface RedFlagsGuide {
  title: BilingualText
  lead: BilingualText
  items: { zh: string[]; en: string[] }
  sourceIds: string[]
}

export interface SciencePrinciple {
  id: string
  badge: BilingualText
  title: BilingualText
  body: BilingualText
  sourceIds: string[]
}

export interface ErgonomicCheckItem {
  id: string
  metric: BilingualText
  title: BilingualText
  detail: BilingualText
  sourceIds: string[]
}

export const DISCLAIMER: BilingualText = {
  zh: '本应用基于公开权威健康指南提供日常办公微休息与姿势活动参考，不构成医疗诊断或治疗方案。如有持续疼痛、外伤史、手麻无力或眩晕，请先咨询医生或物理治疗师。',
  en: 'This app offers general desk micro-break and mobility guidance based on public health resources and is not medical advice, diagnosis, or treatment. Consult a healthcare professional for persistent pain, injury history, numbness, weakness, or dizziness.',
}

export const SCREEN_TILT_EVIDENCE_NOTE: BilingualText = {
  zh: '关于倾斜文字的实验边界：Firth 等（2007, J AAPOS）发现头部与文字同角度轻倾时阅读速度无显著下降，但若文字旋转而头未同步跟随，或移动过程中强行读字，会诱发前庭-眼动反射（VOR）冲突与眼疲劳。因此本应用严守安全底线：任何转场/移动期间一律隐藏正文；第 4 步耳朵贴肩默认支持 10°–45°（默认 ±45°）静态同步旋转体验，同时提供 0° 全程水平阅读模式随时一键切换对比。',
  en: 'Evidence boundary on tilted text: Firth et al. (2007, J AAPOS) found reading speed did not significantly drop when head and text tilted together, whereas orientation mismatch or reading moving text triggers vestibulo-ocular reflex (VOR) conflict and eyestrain. Therefore body text is strictly hidden during all movement transitions; Stage 4 defaults to ±45° (adjustable 10°–45°) static synchronized tilt, with a one-click 0° Always Level comparison mode.',
}

export const BIBLIOGRAPHY: Record<string, AuthoritySource> = {
  mayo_neck: {
    id: 'mayo_neck',
    org: { zh: 'Mayo Clinic（梅奥诊所）', en: 'Mayo Clinic' },
    shortOrg: { zh: 'Mayo Clinic', en: 'Mayo Clinic' },
    title: 'Video: Neck stretches for the workplace',
    url: 'https://www.mayoclinic.org/healthy-lifestyle/adult-health/multimedia/neck-stretches/vid-20084697',
    verifiedNote: {
      zh: '官方职场颈部拉伸视频与图文指南',
      en: 'Official workplace neck stretching guide',
    },
  },
  nhs_plr: {
    id: 'nhs_plr',
    org: {
      zh: 'NHS Cheshire and Merseyside（英国国家医疗服务体系）',
      en: 'NHS Cheshire and Merseyside',
    },
    shortOrg: { zh: 'NHS 物理治疗指南', en: 'NHS Physio Guide' },
    title: 'Neck Pain Advice Leaflet (csph0144)',
    url: 'https://plr.cht.nhs.uk/uploads/1053/csph0144+v1+review+date+June+23+Neck+Pain+Advice+A4.pdf',
    verifiedNote: {
      zh: 'NHS 患者康复指导手册（含颈肩动作剂量与红旗提示）',
      en: 'NHS patient physiotherapy leaflet with exercise dosing & red flags',
    },
  },
  nhs_berks_2026: {
    id: 'nhs_berks_2026',
    org: {
      zh: 'Berkshire Healthcare NHS Foundation Trust',
      en: 'Berkshire Healthcare NHS Foundation Trust',
    },
    shortOrg: { zh: 'NHS Berkshire', en: 'NHS Berkshire' },
    title: 'Neck Pain Physiotherapy Information (bh1165o, Feb 2026)',
    url: 'https://www.berkshirehealthcare.nhs.uk/media/lobiivr4/bh1165o-neck-pain-v1-feb-2026.pdf',
    verifiedNote: {
      zh: '2026 年 2 月版 NHS 物理治疗与红旗警示资料',
      en: 'Feb 2026 NHS physiotherapy & red-flag guidance',
    },
  },
  cc_tech_neck: {
    id: 'cc_tech_neck',
    org: { zh: 'Cleveland Clinic（克利夫兰医学中心）', en: 'Cleveland Clinic' },
    shortOrg: { zh: 'Cleveland Clinic', en: 'Cleveland Clinic' },
    title: 'Are Your Screens a Pain in the Tech Neck?',
    url: 'https://health.clevelandclinic.org/are-your-screens-a-pain-in-the-tech-neck',
    verifiedNote: {
      zh: '克利夫兰医学中心“科技颈”成因与屏幕微休专项指南',
      en: 'Cleveland Clinic specialist guide on tech neck & screen breaks',
    },
  },
  cc_posture: {
    id: 'cc_posture',
    org: { zh: 'Cleveland Clinic（克利夫兰医学中心）', en: 'Cleveland Clinic' },
    shortOrg: { zh: 'Cleveland Clinic', en: 'Cleveland Clinic' },
    title: 'Posture & Stretching Guide (Chin Tucks & Neck Stretch)',
    url: 'https://health.clevelandclinic.org/does-stretching-make-you-taller',
    verifiedNote: {
      zh: '下巴水平后缩与颈侧拉伸官方分步说明',
      en: 'Official step-by-step chin tuck & neck stretch guidance',
    },
  },
  spine_chin: {
    id: 'spine_chin',
    org: { zh: 'Spine-health（医生审校脊柱健康平台）', en: 'Spine-health (Peer-Reviewed)' },
    shortOrg: { zh: 'Spine-health', en: 'Spine-health' },
    title: 'Stretches and Exercises for Neck Pain and Dizziness — Chin Tuck',
    url: 'https://www.spine-health.com/conditions/neck-pain/stretches-and-exercises-neck-pain-and-dizziness',
  },
  spine_circles: {
    id: 'spine_circles',
    org: { zh: 'Spine-health（医生审校脊柱健康平台）', en: 'Spine-health (Peer-Reviewed)' },
    shortOrg: { zh: 'Spine-health', en: 'Spine-health' },
    title: 'Neck Stretches — Common Neck Stretch to Avoid (Neck Circles)',
    url: 'https://www.spine-health.com/conditions/neck-pain/neck-stretches',
  },
  jospt_2017: {
    id: 'jospt_2017',
    org: {
      zh: 'JOSPT / APTA（美国物理治疗协会骨科分会指南）',
      en: 'JOSPT / APTA Clinical Practice Guidelines',
    },
    shortOrg: { zh: 'JOSPT / APTA', en: 'JOSPT / APTA' },
    title: 'Neck Pain: Revision 2017 Clinical Practice Guidelines (Blanpied et al.)',
    url: 'https://www.jospt.org/doi/full/10.2519/jospt.2017.0302',
  },
  cochrane: {
    id: 'cochrane',
    org: { zh: 'Cochrane Library（国际循证医学协作网）', en: 'Cochrane Library' },
    shortOrg: { zh: 'Cochrane', en: 'Cochrane' },
    title: 'Exercise for Neck Pain (Cochrane Review CD004250)',
    url: 'https://www.cochrane.org/evidence/CD004250_exercise-neck-pain',
  },
  aoa_cvs: {
    id: 'aoa_cvs',
    org: {
      zh: 'American Optometric Association（AOA 美国验光协会）',
      en: 'American Optometric Association (AOA)',
    },
    shortOrg: { zh: 'AOA 护眼指南', en: 'AOA 20-20-20' },
    title: 'Computer Vision Syndrome (CVS) & 20-20-20 Rule',
    url: 'https://www.aoa.org/healthy-eyes/eye-and-vision-conditions/computer-vision-syndrome',
  },
  osha_mon: {
    id: 'osha_mon',
    org: { zh: 'OSHA（美国职业安全与健康管理局）', en: 'OSHA (U.S. Dept. of Labor)' },
    shortOrg: { zh: 'OSHA 工效标准', en: 'OSHA Ergonomics' },
    title: 'Computer Workstations eTool — Monitors',
    url: 'https://www.osha.gov/etools/computer-workstations/components/monitors',
  },
  plos_micro: {
    id: 'plos_micro',
    org: { zh: 'PLOS ONE（系统综述与 Meta 分析）', en: 'PLOS ONE (Meta-analysis)' },
    shortOrg: { zh: 'PLOS ONE', en: 'PLOS ONE' },
    title:
      'Give me a break! Systematic review and meta-analysis on micro-breaks (Albulescu et al., 2022)',
    url: 'https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0272460',
  },
  radwan_micro: {
    id: 'radwan_micro',
    org: {
      zh: 'Cogent Engineering / Radwan et al. (2022)',
      en: 'Cogent Engineering (Radwan et al., 2022)',
    },
    shortOrg: { zh: 'Radwan 2022', en: 'Radwan 2022' },
    title: 'Effects of active microbreaks on the physical and mental well-being of office workers',
    url: 'https://www.tandfonline.com/doi/full/10.1080/23311916.2022.2026206',
  },
  plos_eor: {
    id: 'plos_eor',
    org: { zh: 'PLOS ONE（眼-头协同研究）', en: 'PLOS ONE (Eye-Head Coordination)' },
    shortOrg: { zh: 'PLOS ONE EOR', en: 'PLOS ONE EOR' },
    title: 'Eye-Head Coordination for Visual Cognitive Processing (Eye-Only Range)',
    url: 'https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0121035',
  },
  vision_rot: {
    id: 'vision_rot',
    org: { zh: 'Vision Research (Elsevier, 2018)', en: 'Vision Research (Elsevier, 2018)' },
    shortOrg: { zh: 'Vision Research', en: 'Vision Research' },
    title:
      'Reading sideways: Effects of egocentric and environmental orientation in a lexical decision task',
    url: 'https://www.sciencedirect.com/science/article/pii/S0042698918301998',
  },
  firth2007: {
    id: 'firth2007',
    org: { zh: 'Journal of AAPOS / PubMed PMID 17307684', en: 'Journal of AAPOS (PMID 17307684)' },
    shortOrg: { zh: 'Firth 2007', en: 'Firth 2007' },
    title: 'Tilt and reading speed (Firth, Machin & Watkins, 2007)',
    url: 'https://pubmed.ncbi.nlm.nih.gov/17307684/',
  },
  stahl1999: {
    id: 'stahl1999',
    org: {
      zh: 'Experimental Brain Research (PMID 10333006)',
      en: 'Experimental Brain Research (PMID 10333006)',
    },
    shortOrg: { zh: 'Stahl 1999', en: 'Stahl 1999' },
    title: 'Amplitude of human head movements associated with horizontal saccades (Stahl, 1999)',
    url: 'https://pubmed.ncbi.nlm.nih.gov/10333006/',
  },
  stahl2001: {
    id: 'stahl2001',
    org: {
      zh: 'Experimental Brain Research (PMID 11206282)',
      en: 'Experimental Brain Research (PMID 11206282)',
    },
    shortOrg: { zh: 'Stahl 2001', en: 'Stahl 2001' },
    title:
      'Eye-head coordination and the variation of eye-movement accuracy with orbital eccentricity (Stahl, 2001)',
    url: 'https://pubmed.ncbi.nlm.nih.gov/11206282/',
  },
  teichert2023: {
    id: 'teichert2023',
    org: { zh: 'JOSPT（Teichert 等 2023 系统综述）', en: 'JOSPT (Teichert et al., 2023)' },
    shortOrg: { zh: 'JOSPT 2023', en: 'JOSPT 2023' },
    title:
      'Effectiveness of Exercise Interventions for Preventing Neck Pain: A Systematic Review With Meta-analysis of RCTs',
    url: 'https://doi.org/10.2519/jospt.2023.12063',
    verifiedNote: {
      zh: '注：长期预防证据对应每周 2–5 次结构化训练，非单次 3 分钟微休息',
      en: 'Note: Long-term prevention reflects structured weekly exercise, not a single 3-minute break',
    },
  },
  jospt_prev_2020: {
    id: 'jospt_prev_2020',
    org: { zh: 'JOSPT（Wilhelm 等 2020 剂量分析）', en: 'JOSPT (Wilhelm et al., 2020)' },
    shortOrg: { zh: 'JOSPT 2020', en: 'JOSPT 2020' },
    title:
      'The Effects of Exercise Dosage on Neck-Related Pain and Disability: A Systematic Review With Meta-analysis',
    url: 'https://doi.org/10.2519/jospt.2020.9155',
  },
}

export const AUTHORITY_EXERCISES: AuthorityExercise[] = [
  {
    id: 'chin_tuck',
    name: {
      zh: '下巴水平后缩（Chin Tuck）',
      en: 'Chin Tuck (Chin Retraction)',
    },
    category: 'stability_endurance',
    categoryLabel: {
      zh: '深层颈肌耐力与姿势控制',
      en: 'Deep Neck Stability & Posture',
    },
    target: {
      zh: '激活颈深屈肌、改善头前倾姿势（Forward Head Posture），减轻颈椎上段代偿压力',
      en: 'Activates deep cervical flexors and counteracts forward head posture to reduce upper cervical strain.',
    },
    start: {
      zh: '坐直或站直，双肩自然放松下沉，视线平视前方，双耳尽量对准肩膀正上方。',
      en: 'Sit upright with shoulders relaxed and down, gaze level ahead, and ears stacked gently over your shoulders.',
    },
    steps: {
      zh: [
        '保持下巴水平、眼睛平视前方不低头，将整个头部与下巴沿水平方向向后平移（像轻轻挤出“双下巴”）。',
        '感到后颈上段轻柔拉长时停住，伴随缓慢呼气保持 5 秒。',
        '吸气时缓慢放松回到自然中立位，重复 3 轮。',
      ],
      en: [
        'Keep your chin level and eyes forward (do not nod down). Glide your head and chin straight back horizontally.',
        'Pause when you feel a gentle lengthening at the upper back of your neck and hold for 5 seconds on a slow exhale.',
        'Release smoothly back to neutral on an inhale and repeat for 3 calm reps.',
      ],
    },
    guidelineHoldSeconds: [5, 10],
    guidelineHoldDetail: {
      zh: 'Cleveland Clinic 与 NHS 手册建议每次保持 5–10 秒，每天分多组轻松完成。',
      en: 'Cleveland Clinic and NHS leaflets recommend holding 5–10 seconds per rep across brief daily sets.',
    },
    guidelineReps: {
      zh: '每组 5–10 次（微休息中做 3 轮舒适节奏）',
      en: '5–10 reps per full set (3 calm reps per 3-min micro-break)',
    },
    routineDoseNote: {
      zh: '微休息配方：4 秒准备 +（5 秒呼气保持 + 4 秒放松）× 3 轮（共 31 秒），配合真人写实棚拍示范与耳肩对齐辅助线跟练。',
      en: 'Micro-break dose: 4s setup + (5s exhale hold + 4s release) × 3 reps (31s), guided by a breath-synced photorealistic studio demonstration.',
    },
    breathing: {
      zh: '保持时缓慢延长呼气（约 5 秒），切勿憋气，有助降低上斜方肌紧张。',
      en: 'Exhale slowly (~5s) during each hold; never hold your breath—extended exhalation helps calm upper-trapezius guarding.',
    },
    commonMistakes: {
      zh: [
        '做成低头点头（下巴往胸口掉）——正确动作眼睛始终平视前方',
        '整个上半身跟着往后仰倒——保持背部轻靠椅背不动',
        '用力过猛挤到酸痛或憋气',
      ],
      en: [
        'Nodding the chin downward toward the chest instead of gliding straight back',
        'Leaning the whole upper torso backward rather than isolating the neck',
        'Forcing the retraction hard enough to cause pain or holding your breath',
      ],
    },
    stopIf: {
      zh: '出现头晕、恶心、视线模糊、手臂放射性麻痛或明显疼痛时立即停止。',
      en: 'Stop immediately if you feel dizziness, nausea, blurred vision, radiating arm numbness, or sharp pain.',
    },
    sourceIds: ['cc_tech_neck', 'cc_posture', 'spine_chin', 'nhs_plr', 'cochrane'],
  },
  {
    id: 'neck_rotation',
    name: {
      zh: '颈部左右慢转头（旋转拉伸）',
      en: 'Gentle Neck Rotation',
    },
    category: 'mobility_stretch',
    categoryLabel: {
      zh: '活动度与肌肉舒缓',
      en: 'Mobility & Tension Relief',
    },
    target: {
      zh: '温和放松胸锁乳突肌与颈侧旋转肌群，打破长时间直视屏幕造成的单侧僵硬',
      en: 'Gently releases the sternocleidomastoid and cervical rotators after prolonged fixed forward gaze.',
    },
    start: {
      zh: '坐直、下巴微收，双肩保持水平并放松下沉（切勿跟着头一起转肩）。',
      en: 'Sit tall with chin softly tucked and both shoulders level and relaxed (keep shoulders facing forward).',
    },
    steps: {
      zh: [
        '在完全无痛的范围内，让鼻尖顺着屏幕外侧锚点缓慢向左转，双肩保持不动。',
        '停稳后自由呼吸，保持 10–11 秒轻松读完锚点处的水平新闻，切勿弹震或硬撑极限角度。',
        '缓慢转回正中停顿片刻，再换另一侧交替进行。',
      ],
      en: [
        'Within a pain-free range, slowly turn your nose toward the side anchor while keeping both shoulders still.',
        'Once settled, breathe freely and hold for 10–11 seconds to read the level headline—never bounce or force end range.',
        'Return gently to center before switching to the opposite side.',
      ],
    },
    guidelineHoldSeconds: [5, 30],
    guidelineHoldDetail: {
      zh: 'Mayo Clinic 建议保持 15–30 秒；NHS 物理治疗手册建议保持约 5 秒、重复 5–10 次。',
      en: 'Mayo Clinic suggests holding 15–30s; NHS physiotherapy leaflets recommend ~5s holds for 5–10 reps.',
    },
    guidelineReps: {
      zh: '左右各 2 轮（共读完 4 条短简报）',
      en: '2 rounds per side (4 concise brief headlines)',
    },
    routineDoseNote: {
      zh: '微休息配方：4 秒真人慢转引导（隐藏正文）→ 10 秒停稳 0° 水平读（伴随静止姿势参考）→ 3 秒回正，左右交替各 2 轮（共 68 秒）。',
      en: 'Micro-break dose: 4s guided studio turn (text hidden) → 10s settled 0° reading hold → 3s re-center, 2 rounds each side (68s).',
    },
    breathing: {
      zh: '保持时自由呼吸（Mayo 原话：Breathe freely as you hold each stretch），切勿憋气或弹震。',
      en: 'Breathe freely as you hold each stretch (Mayo Clinic) and never bounce.',
    },
    commonMistakes: {
      zh: [
        '肩膀跟着头一起转动借力',
        '为了看清文字只动眼球而不转头（尤其在 13–16 寸笔记本上）',
        '快速猛转头或硬掰到疼痛极限',
      ],
      en: [
        'Rotating your shoulders along with your head',
        'Moving only your eyes on compact laptop screens without gently turning your nose',
        'Snapping the head quickly or forcing into discomfort',
      ],
    },
    stopIf: {
      zh: '转头时若出现头晕、眼前发黑/模糊、或手臂刺痛发麻，请立即停止并缓慢回正。',
      en: 'Stop and return slowly to center if turning triggers dizziness, visual blurring, or tingling down an arm.',
    },
    sourceIds: ['mayo_neck', 'nhs_plr', 'stahl1999', 'osha_mon'],
  },
  {
    id: 'lateral_flexion',
    name: {
      zh: '耳朵轻靠肩膀（颈部侧倾拉伸）',
      en: 'Ear-to-Shoulder Lateral Tilt',
    },
    category: 'mobility_stretch',
    categoryLabel: {
      zh: '活动度与肌肉舒缓',
      en: 'Mobility & Tension Relief',
    },
    target: {
      zh: '温和拉伸上斜方肌与颈侧屈肌群，缓解长期单侧紧张与耸肩习惯',
      en: 'Gently stretches the upper trapezius and lateral neck flexors to ease desk-shoulder tension.',
    },
    start: {
      zh: '背部自然挺直，双肩放松下沉，面部始终正朝前方。',
      en: 'Sit upright with both shoulders dropped down and your face pointing straight ahead.',
    },
    steps: {
      zh: [
        '面部保持朝前不旋转，将一侧耳朵缓慢向同侧肩膀轻轻靠近。',
        '只让头倾动，双肩稳稳下沉不要耸起去迎耳朵（Mayo 强调：Don’t bring your shoulder up to your ear）。',
        '在对侧颈侧有轻微舒适牵拉感时停稳保持约 11 秒并自由呼吸，随后缓慢回正换边。',
      ],
      en: [
        'Keep your face looking forward and gently lower one ear toward the same-side shoulder.',
        'Move only your head—keep the shoulder relaxed and down (Mayo: do not bring your shoulder up to your ear).',
        'Hold calmly for ~11 seconds at a mild, comfortable stretch while breathing freely, then re-center and switch sides.',
      ],
    },
    guidelineHoldSeconds: [5, 30],
    guidelineHoldDetail: {
      zh: 'Mayo Clinic：15–30 秒；NHS 物理治疗手册：约 5 秒、重复 5–10 次（避免下巴前探）。',
      en: 'Mayo Clinic: 15–30s; NHS physio leaflet: ~5s holds for 5–10 reps while avoiding chin poke.',
    },
    guidelineReps: {
      zh: '左右各 1 轮（可在舞台中一键替换为肩胛后缩或耸肩沉肩）',
      en: '1 round per side (swappable via one-click Replace in the stage)',
    },
    routineDoseNote: {
      zh: '微休息配方：4 秒真人侧倾引导（隐藏正文）→ 10 秒停稳读（默认 ±45° 静态同步旋转，支持 10°–45° 调节或 0° 水平对比）→ 3 秒回正（共 34 秒）。',
      en: 'Micro-break dose: 4s guided studio tilt (text hidden) → 10s settled hold (±45° default static tilt, adjustable 10°–45° or 0° level) → 3s re-center (34s).',
    },
    breathing: {
      zh: '保持时平稳缓慢呼气，让对侧肩膀顺势更沉下来。',
      en: 'Exhale smoothly during the hold to let the opposite shoulder soften downward.',
    },
    commonMistakes: {
      zh: [
        '把肩膀耸起来凑向耳朵（会抵消拉伸效果）',
        '侧倾时下巴顺势往前探出（头前倾代偿）',
        '用手大力往下压头（办公室微休息无需手扳）',
      ],
      en: [
        'Hiking the shoulder up to meet the ear',
        'Letting the chin poke forward while tilting',
        'Pulling forcefully on the head with a hand (unnecessary for desk micro-breaks)',
      ],
    },
    stopIf: {
      zh: '若对侧或同侧颈肩出现锐痛、放射性疼痛或手臂麻木，立即停止并回正。',
      en: 'Stop immediately and return upright if you feel sharp pain, pinching, or radiating numbness.',
    },
    sourceIds: ['mayo_neck', 'nhs_plr', 'cc_posture', 'firth2007'],
  },
  {
    id: 'scapular_retraction',
    name: {
      zh: '肩胛骨后缩夹紧（扩胸收背）',
      en: 'Scapular Retraction (Shoulder Blade Squeeze)',
    },
    category: 'stability_endurance',
    categoryLabel: {
      zh: '肩胛稳定与姿势训练',
      en: 'Scapular Endurance & Support',
    },
    target: {
      zh: '激活中下斜方肌与菱形肌，对抗圆肩含胸、分担颈椎负荷（Cochrane / JOSPT 颈肩协同核心证据）',
      en: 'Activates mid/lower trapezius and rhomboids to counter rounded shoulders and offload the cervical spine (Cochrane / JOSPT core evidence).',
    },
    start: {
      zh: '坐直，双臂自然轻放桌面或身体两侧，颈部保持中立、下巴微收。',
      en: 'Sit upright with arms resting comfortably at your sides or desk, neck neutral and chin softly tucked.',
    },
    steps: {
      zh: [
        '将两侧肩胛骨温柔地向后、向下方脊柱中线靠拢（像背后轻轻夹住一支笔）。',
        '伴随 5 秒缓慢呼气保持夹紧感，同时保持颈部轻松、继续平视阅读。',
        '吸气时自然松开肩膀，重复 3 轮。',
      ],
      en: [
        'Gently draw both shoulder blades back and slightly down toward your spine (as if lightly holding a pencil between them).',
        'Hold the gentle squeeze for 5 seconds on a slow exhale while keeping your neck relaxed and reading ahead.',
        'Release smoothly on an inhale and repeat for 3 reps.',
      ],
    },
    guidelineHoldSeconds: [5, 10],
    guidelineHoldDetail: {
      zh: 'NHS 手册建议每次保持约 5 秒、重复 5–10 次；Cochrane / JOSPT 强调颈深肌与肩胛耐力联合训练。',
      en: 'NHS leaflet recommends ~5s holds for 5–10 reps; Cochrane & JOSPT highlight combined cervical-scapulothoracic endurance training.',
    },
    guidelineReps: {
      zh: '每组 5–10 次（微休息中做 3 轮舒适节奏）',
      en: '5–10 reps per full set (3 calm reps in micro-break)',
    },
    routineDoseNote: {
      zh: '微休息配方：4 秒准备 +（5 秒呼气夹紧 + 4 秒放松）× 3 轮（共 31 秒），配合真人写实背面棚拍示范与脊柱中线辅助提示。',
      en: 'Micro-break dose: 4s setup + (5s exhale squeeze + 4s release) × 3 reps (31s), guided by a breath-synced posterior studio demonstration.',
    },
    breathing: {
      zh: '呼气时轻轻向后下收肩胛，避免耸肩或憋气。',
      en: 'Exhale gently as you retract; avoid shrugging upward or holding your breath.',
    },
    commonMistakes: {
      zh: ['夹肩胛时顺势仰头或下巴前探（保持头部稳在原位）', '把肩膀向上耸起而非向后下方沉降'],
      en: [
        'Poking the chin forward or tilting the head back while squeezing',
        'Shrugging the shoulders upward toward the ears instead of gliding back and down',
      ],
    },
    stopIf: {
      zh: '肩背或上胸出现尖锐刺痛时立即停止。',
      en: 'Stop immediately if you feel sharp pain in the shoulder blades or upper back.',
    },
    sourceIds: ['nhs_plr', 'cochrane', 'jospt_2017'],
  },
  {
    id: 'shoulder_shrug_drop',
    name: {
      zh: '耸肩—后沉放松',
      en: 'Shoulder Shrug & Drop',
    },
    category: 'mobility_stretch',
    categoryLabel: {
      zh: '肩颈热身与放松',
      en: 'Shoulder Release & Warm-up',
    },
    target: {
      zh: '打破不自觉的耸肩护卫张力，放松上斜方肌上部并促进肩颈循环',
      en: 'Interrupts unconscious shoulder-guarding tension, releases the upper trapezius, and boosts local circulation.',
    },
    start: {
      zh: '坐直或站直，双臂自然垂于身体两侧。',
      en: 'Sit or stand comfortably with arms relaxed at your sides.',
    },
    steps: {
      zh: [
        '吸气时将双肩轻柔向上提起靠近耳朵（停留 1–2 秒）。',
        '缓慢呼气，有意识地把双肩向后、向下彻底压沉放松，体会肩颈松弛感。',
      ],
      en: [
        'Inhale as you gently lift both shoulders toward your ears for 1–2 seconds.',
        'Exhale slowly and consciously roll and drop your shoulders back and down, releasing residual tension.',
      ],
    },
    guidelineHoldSeconds: [1, 3],
    guidelineHoldDetail: {
      zh: 'NHS 手册原文建议轻轻上提再下压放松，重复 5–10 次。',
      en: 'NHS leaflet advises lifting shoulders gently, then pushing them down, repeating 5–10 times.',
    },
    guidelineReps: {
      zh: '5–10 次（替换模块中为 5 轮轻柔循环）',
      en: '5–10 reps (5 calm cycles when chosen as a swap)',
    },
    routineDoseNote: {
      zh: '极适合作为侧倾拉伸的一键替换动作（约 32 秒），尤其适合感觉颈侧偏敏感时使用。',
      en: 'Ideal one-click swap for lateral tilt (~32s), especially when your side neck feels sensitive.',
    },
    breathing: {
      zh: '耸肩时自然吸气，下沉时缓慢拉长呼气。',
      en: 'Inhale gently on the lift; lengthen your exhale as the shoulders drop.',
    },
    commonMistakes: {
      zh: ['只顾着耸高、忘了呼气后把双肩真正沉到底', '速度过快导致肩关节咔哒作响'],
      en: [
        'Forgetting the slow downward drop and release phase',
        'Rushing the motion instead of syncing with calm breathing',
      ],
    },
    stopIf: {
      zh: '肩关节出现剧痛或明显卡顿感时停止。',
      en: 'Stop if you feel sharp shoulder joint pain or catching.',
    },
    sourceIds: ['nhs_plr'],
  },
  {
    id: 'gentle_flexion',
    name: {
      zh: '下巴轻靠胸口（温和后颈拉伸）',
      en: 'Gentle Chin-to-Chest Flexion',
    },
    category: 'mobility_stretch',
    categoryLabel: {
      zh: '活动度与肌肉舒缓',
      en: 'Posterior Neck Relief',
    },
    target: {
      zh: '温和拉伸颈后伸肌群与枕下肌群，缓解后颈上端紧绷',
      en: 'Gently lengthens posterior neck extensors and suboccipital muscles.',
    },
    start: {
      zh: '坐直，保持双肩平直放松（keeping your shoulders nice and straight）。',
      en: 'Sit upright keeping your shoulders straight and relaxed.',
    },
    steps: {
      zh: [
        '缓慢将下巴轻柔向胸口方向微低，仅到后颈有轻微舒适拉伸感即可。',
        '停稳后自由呼吸保持约 10 秒，切勿大力下压或弹震。',
        '吸气时缓慢抬头回到平视位置。',
      ],
      en: [
        'Slowly lower your chin gently toward your chest only until a mild stretch appears at the back of your neck.',
        'Hold calmly for ~10 seconds while breathing freely—never pull or bounce.',
        'Lift your head smoothly back to level gaze on an inhale.',
      ],
    },
    guidelineHoldSeconds: [5, 30],
    guidelineHoldDetail: {
      zh: 'Mayo Clinic：15–30 秒；NHS 轻症指导：约 5 秒缓慢回正，避免长时间大角度低头。',
      en: 'Mayo Clinic: 15–30s; NHS guidance: ~5s gentle return, avoiding deep prolonged flexion.',
    },
    guidelineReps: {
      zh: '2 轮温和短保持（可作为第 3 块可选替换动作）',
      en: '2 gentle brief holds (available via one-click Replace)',
    },
    routineDoseNote: {
      zh: '作为可选舒缓替换动作，仅做短时温和低头（避免强化低头看手机习惯）；有眩晕史者建议换回肩胛后缩。',
      en: 'Optional swap kept brief and gentle to avoid reinforcing screen-slouch; skip if flexion causes lightheadedness.',
    },
    breathing: {
      zh: '保持时缓慢自然呼吸。',
      en: 'Breathe slowly and freely throughout.',
    },
    commonMistakes: {
      zh: [
        '把下巴后缩（Chin Tuck 水平后移）与本动作（向下微低）混为一谈',
        '整条脊柱弯腰驼背而非仅轻柔屈颈',
      ],
      en: [
        'Confusing vertical flexion with horizontal Chin Tuck retraction',
        'Slumping the entire upper back instead of gently flexing only the neck',
      ],
    },
    stopIf: {
      zh: '低头时若出现头晕、手麻或沿肩背向下放射的痛感，立即停止并抬头。',
      en: 'Stop and lift your head immediately if flexion triggers dizziness, hand tingling, or radiating upper-back pain.',
    },
    sourceIds: ['mayo_neck', 'nhs_plr'],
  },
  {
    id: 'far_gaze_blink',
    name: {
      zh: '20 秒真离屏远眺 + 自然眨眼',
      en: '20-Second Eyes-Off-Screen Far Gaze & Blink',
    },
    category: 'eye_relaxation',
    categoryLabel: {
      zh: '视觉疲劳缓解',
      en: 'Visual & Ocular Relief',
    },
    target: {
      zh: '真正放松眼调节肌（睫状肌）、恢复角膜泪膜湿润，打破电脑视觉综合征与颈肩紧张的恶性循环',
      en: 'Relaxes ocular accommodation (ciliary muscles) and restores tear film moisture, interrupting the Computer Vision Syndrome neck-eye strain loop.',
    },
    start: {
      zh: '头颈回到轻松中立位，彻底把目光从电脑屏幕上移开。',
      en: 'Return your head to a comfortable neutral posture and look completely away from your monitor.',
    },
    steps: {
      zh: [
        '望向 6 米（20 英尺）以外的真实远景（窗外树木、远处楼宇或走廊尽头）。',
        '屏幕此时已收起全部文字并配合柔和提示音计时 20 秒——无需偷瞄倒计时，期间自然多眨几次眼。',
        '听到结束的轻柔和弦声后，再把目光缓缓收回到桌面。',
      ],
      en: [
        'Look at a real distant object at least 6 meters (20 feet) away—out a window or across the room.',
        'All screen text clears and a gentle audio chime tracks the 20 seconds so you do not need to peek; blink naturally several times.',
        'Return your gaze smoothly to the screen when the soft closing chime sounds.',
      ],
    },
    guidelineHoldSeconds: [20, 20],
    guidelineHoldDetail: {
      zh: '美国验光协会（AOA）推荐每 20 分钟远眺 20 英尺外 20 秒；核心在于定期打断近距聚焦与恢复眨眼频率。',
      en: 'AOA recommends looking 20 feet away for 20 seconds every 20 minutes; the key benefit is interrupting sustained near focus and restoring blink rate.',
    },
    guidelineReps: {
      zh: '每轮微休息末尾 1 次完整 20 秒离屏远眺',
      en: '1 full 20-second eyes-off-screen reset at the end of every routine',
    },
    routineDoseNote: {
      zh: '收尾必选步骤（20 秒）：彻底隐藏正文 + 零资源柔和提示音，让你真正闭眼/望远不盯屏。',
      en: 'Always closes every routine (20s): hides all text and plays gentle Web Audio chimes so your eyes stay genuinely off-screen.',
    },
    breathing: {
      zh: '深而慢地自然呼吸 2–3 次，感受额头与眼周肌肉松开。',
      en: 'Take 2–3 slow, easy breaths and let your forehead and eye muscles soften.',
    },
    commonMistakes: {
      zh: [
        '只是切到另一个网页或盯着屏幕上的倒计时数字（依然是近距离聚焦）',
        '以为防蓝光眼镜可以替代远眺（2023 Cochrane 综述指出防蓝光镜片对电脑眼疲劳很可能无明显益处）',
      ],
      en: [
        'Looking at a different browser tab or watching a countdown timer on screen (still near-focus work)',
        'Relying on blue-light lenses instead of true distance breaks (2023 Cochrane review found little to no benefit for computer eyestrain)',
      ],
    },
    stopIf: {
      zh: '若远眺或切回视线时出现持续复视、眼痛或眩晕，请暂停看屏并闭目休息。',
      en: 'If shifting focus triggers persistent double vision, eye pain, or dizziness, rest with eyes closed and seek optometric advice.',
    },
    sourceIds: ['aoa_cvs', 'osha_mon'],
  },
]

export const EXERCISE_BY_ID: Record<ExerciseId, AuthorityExercise> = Object.fromEntries(
  AUTHORITY_EXERCISES.map((item) => [item.id, item])
) as Record<ExerciseId, AuthorityExercise>

export const REPLACEABLE_BLOCK3_EXERCISES: ExerciseId[] = [
  'lateral_flexion',
  'shoulder_shrug_drop',
  'scapular_retraction',
  'gentle_flexion',
]

export const AVOID_MOVEMENTS: AvoidMovement[] = [
  {
    id: 'fast_neck_circles',
    name: {
      zh: '快速 / 大幅度 360° 甩头画圈（Neck Circles）',
      en: 'Fast or Full 360° Neck Circles',
    },
    why: {
      zh: 'Spine-health 明确指出：头部后仰（伸展）叠加旋转会对颈椎小关节施加过大剪力，并增加椎动脉受压风险；现代物理治疗共识提倡分方向、受控慢速单平面活动。',
      en: 'Spine-health cautions that combining neck hyperextension with rotation places excessive stress on cervical joints and vessels; physical therapy guidelines favor slow, controlled single-plane movements instead.',
    },
    sourceIds: ['spine_circles'],
  },
  {
    id: 'bouncing_force_pain',
    name: {
      zh: '弹震式拉伸、憋气硬扳、强忍疼痛',
      en: 'Bouncing Stretches, Breath-Holding, or Pushing Through Pain',
    },
    why: {
      zh: 'Mayo Clinic 强调：保持拉伸时要自由呼吸、切勿弹震；轻微牵拉是正常的，一旦感到疼痛（pain）说明已经做过头了（you have gone too far）。',
      en: 'Mayo Clinic advises breathing freely and never bouncing: mild tension is normal, while pain means you have gone too far.',
    },
    sourceIds: ['mayo_neck'],
  },
  {
    id: 'ceiling_hyperextension',
    name: {
      zh: '大幅度仰头看天花板（Cervical Hyperextension）',
      en: 'Deep Ceiling-Gaze Hyperextension',
    },
    why: {
      zh: '高角度后仰易诱发眩晕或后柱挤压，尤其对久坐颈椎退变人群风险更高；本应用所有视觉目标严格控制在平视至视线下方安全带内。',
      en: 'Extreme backward tilting can provoke dizziness or posterior cervical compression; every visual target in this app stays within comfortable eye-level to downward-gaze zones.',
    },
    sourceIds: ['spine_circles', 'osha_mon'],
  },
  {
    id: 'prolonged_sideways_turn',
    name: {
      zh: '长时间固定歪头或锁死单一姿势不动',
      en: 'Prolonged Sideways Turning (>35°) or Static Posture Lock',
    },
    why: {
      zh: 'OSHA 警示持续侧转超过 35° 会造成颈部肌群受力失衡与疲劳；NHS 核心建议是“little and often（少量多次）”，每 15–30 分钟主动变换姿势。',
      en: 'OSHA warns that prolonged sideways viewing beyond 35° creates asymmetric muscle fatigue; NHS emphasizes "little and often" posture changes every 15–30 minutes.',
    },
    sourceIds: ['osha_mon', 'nhs_plr', 'jospt_2017'],
  },
]

export const RED_FLAGS: RedFlagsGuide = {
  title: {
    zh: '出现以下红旗信号请立即停止并就医（Red Flags）',
    en: 'Stop Immediately & Seek Medical Advice (Red Flags)',
  },
  lead: {
    zh: '以下情况不适合自行跟练任何桌面拉伸或姿势训练，请优先咨询医生或物理治疗师：',
    en: 'Do not self-treat with desk mobility drills if any of the following apply—consult a doctor or physical therapist first:',
  },
  items: {
    zh: [
      '手臂或手掌出现进行性麻木、无力加重，握力下降或手指精细动作变笨拙',
      '走路发飘不稳、踩棉花感，或伴大小便控制异常（需立即急诊排查脊髓受压）',
      '转头或收下巴时出现明显头晕、天旋地转、复视/视物模糊、恶心或突发剧烈头痛',
      '近期有颈部外伤、摔倒或碰撞史；或伴不明原因发热、夜间痛醒、体重骤降',
      '颈部疼痛持续加重超过 2–4 周不缓解，或静止休息时疼痛依然剧烈',
    ],
    en: [
      'Progressive numbness, tingling, or weakness in your arms or hands, or loss of grip/fine dexterity',
      'Unsteady walking, balance loss, or changes in bladder/bowel control (seek urgent care to rule out spinal cord compression)',
      'Marked dizziness, vertigo, double/blurred vision, nausea, or sudden severe headache during gentle neck movement',
      'Recent neck trauma, fall, or collision, or pain accompanied by unexplained fever, night pain, or weight loss',
      'Neck pain steadily worsening over 2–4 weeks or severe pain even while resting',
    ],
  },
  sourceIds: ['nhs_plr', 'nhs_berks_2026'],
}

export const SCIENCE_PRINCIPLES: SciencePrinciple[] = [
  {
    id: 'active_microbreaks',
    badge: { zh: '原则 01', en: 'Principle 01' },
    title: {
      zh: '每 20–30 分钟一次 2–3 分钟主动微休息',
      en: '2–3 Minute Active Micro-Breaks Every 20–30 Minutes',
    },
    body: {
      zh: '系统综述（Radwan 2022；PLOS ONE 2022 Meta 分析）表明，短时主动微休息能在不打断工作产出的前提下，显著减轻久坐带来的主观疲劳与颈肩不适。我们把完整流程压缩在 3 分钟内，零配置一键开始。',
      en: 'Systematic reviews (Radwan 2022; PLOS ONE 2022) show brief active micro-breaks reduce fatigue and musculoskeletal discomfort without hurting productivity. Our full routine finishes in under 3 minutes with zero setup.',
    },
    sourceIds: ['radwan_micro', 'plos_micro'],
  },
  {
    id: 'deep_flexors_first',
    badge: { zh: '原则 02', en: 'Principle 02' },
    title: {
      zh: '深层颈肌 + 肩胛耐力，胜过盲目甩头',
      en: 'Deep Cervical & Scapular Endurance Over Passive Neck Rolling',
    },
    body: {
      zh: 'Cochrane 综述（CD004250）与 JOSPT 临床指南一致指出，颈深屈肌（Chin Tuck）结合肩胛耐力训练具有最稳固的循证支持。二者无需转头，正好与平视读短新闻完美融合，并配合延长呼气降低上斜方肌张力。',
      en: 'Cochrane (CD004250) and JOSPT guidelines place strongest evidence on deep cervical flexor (Chin Tuck) and scapular endurance training—both work straight-ahead while reading, paired with extended exhalation to relax upper-trapezius tension.',
    },
    sourceIds: ['cochrane', 'jospt_2017', 'cc_tech_neck'],
  },
  {
    id: 'static_reading_eor',
    badge: { zh: '原则 03', en: 'Principle 03' },
    title: {
      zh: '视觉靶点引头动，停稳后再读静止正文',
      en: 'Visual Anchors Guide the Head; Read Only When Settled',
    },
    body: {
      zh: '眼动研究表明 ±15°–18° 内人往往只动眼球不动头（EOR，Stahl 1999/2001），而阅读移动文字会诱发 VOR 眩晕冲突。因此我们在显示器两侧远端引导慢转头、转场期严格隐藏正文并播放真人跟练示范，头停稳后才呈现清晰静止正文（第 4 步支持 10°–45° 静态同步侧倾与 0° 水平对比）。',
      en: 'Eye-head studies (Stahl 1999/2001) show targets within ±15°–18° trigger eye-only shifts, while reading moving text creates VOR conflict. We place anchors toward monitor edges, hide text during all transitions behind photorealistic form guides, and present crisp settled headlines (Stage 4 supports 10°–45° static tilt or 0° level).',
    },
    sourceIds: ['stahl1999', 'stahl2001', 'plos_eor', 'vision_rot', 'firth2007'],
  },
  {
    id: 'true_far_gaze',
    badge: { zh: '原则 04', en: 'Principle 04' },
    title: {
      zh: '真正的离屏 20 秒远眺 + 轻柔提示音闭环',
      en: 'True 20-Second Eyes-Off-Screen Far Gaze + Gentle Audio Chime',
    },
    body: {
      zh: 'AOA 指出电脑视觉综合征与颈肩紧张相互叠加。收尾 20 秒彻底清屏并配以零资源柔和钵音提示，让你无需偷瞄屏幕倒计时，真正把焦距放到 6 米以外并自然眨眼。',
      en: 'AOA notes Computer Vision Syndrome and neck tension reinforce each other. Our final 20 seconds clear all text and use soft synthesized chimes so you can genuinely look 6m away and blink naturally without peeking at a timer.',
    },
    sourceIds: ['aoa_cvs', 'osha_mon'],
  },
]

export const ERGONOMIC_CHECKLIST: ErgonomicCheckItem[] = [
  {
    id: 'distance',
    metric: { zh: '50–70 cm', en: '50–70 cm' },
    title: { zh: '约一臂视距', en: 'Arm’s-Length Distance' },
    detail: {
      zh: '显示器屏幕距离眼睛约 50–70 厘米（约一臂长），避免身体不自觉前倾探头。',
      en: 'Keep your screen roughly 20–28 inches (50–70 cm) away so you do not crane forward.',
    },
    sourceIds: ['osha_mon', 'aoa_cvs'],
  },
  {
    id: 'height',
    metric: { zh: '视线下方 15°–20°', en: '15°–20° Below Eye Level' },
    title: { zh: '屏幕顶部略低于平视线', en: 'Top of Screen at or Below Eye Level' },
    detail: {
      zh: '屏幕中心位于平视线下方约 15°–20°（约 10–13 cm），减轻颈后伸肌与眼表暴露面积。',
      en: 'Position the monitor center 15°–20° below horizontal eye level to reduce neck extension and dry eyes.',
    },
    sourceIds: ['aoa_cvs', 'osha_mon'],
  },
  {
    id: 'alignment',
    metric: { zh: '正前方 < 35°', en: 'Centered (< 35°)' },
    title: { zh: '主屏幕放在正前方', en: 'Primary Display Directly Ahead' },
    detail: {
      zh: '避免长期歪头看副屏；OSHA 建议常规侧视转角不超过 35°。',
      en: 'Keep your main display directly in front of you; OSHA advises avoiding sustained sideways turns over 35°.',
    },
    sourceIds: ['osha_mon'],
  },
  {
    id: 'posture_change',
    metric: { zh: '每 20–30 分钟', en: 'Every 20–30 min' },
    title: { zh: '最好的姿势是“下一个姿势”', en: 'Your Next Posture Is Your Best Posture' },
    detail: {
      zh: '不必僵硬挺直不动——放松双肩、双脚平放，每隔 20–30 分钟起身或做 3 分钟微休息即可。',
      en: 'No single rigid posture is magical—drop your shoulders, uncross legs, and shift or take a 3-minute break every 20–30 minutes.',
    },
    sourceIds: ['nhs_plr', 'radwan_micro'],
  },
]

export function getSourcesByIds(ids: string[]): AuthoritySource[] {
  return ids.map((id) => BIBLIOGRAPHY[id]).filter((item): item is AuthoritySource => Boolean(item))
}

export function getAllBibliographyList(): AuthoritySource[] {
  return Object.values(BIBLIOGRAPHY)
}
