// 设置弹窗的纯视图模型：就绪度统计、跨页未保存检测、品牌样张回退、规则计数与保存补丁构造。
// 不依赖 React 或浏览器 DOM，供单测直接验证；默认值与清洗规则直接复用 src/ 共用模块。
import { COVER_PROVIDERS, modelsFor, providerMeta } from '../src/cover-options.js'
import { DEFAULT_PERSONA } from '../src/cover-persona.js'
import { cleanFixedLines, cleanPreflightWords, DEFAULT_BRAND, firstDisplayChar } from '../src/settings-shared.js'

export { firstDisplayChar }

export function coverProviderMode(providerId) {
  const meta = providerMeta(providerId)
  if (meta.authMode === 'subscription') return 'subscription'
  if (meta.freeModel) return 'custom'
  return 'api'
}

export function groupCoverProviders() {
  const api = []
  const subscription = []
  const custom = []
  for (const item of COVER_PROVIDERS) {
    const mode = coverProviderMode(item.id)
    if (mode === 'subscription') subscription.push(item)
    else if (mode === 'custom') custom.push(item)
    else api.push(item)
  }
  return { api, subscription, custom }
}

export function pickCoverProviderForMode(mode, { settings = null, lastByMode = {} } = {}) {
  const groups = groupCoverProviders()
  const list = groups[mode] ?? groups.api
  if (!list.length) return COVER_PROVIDERS[0]?.id ?? 'ark'
  const remembered = lastByMode?.[mode]
  if (remembered && list.some(item => item.id === remembered)) return remembered
  const saved = settings?.coverProvider
  if (saved && list.some(item => item.id === saved)) return saved
  const firstReady = list.find(item => Boolean(settings?.[providerMeta(item.id).keySetField]))
  return firstReady?.id ?? list[0].id
}

export function describeCoverSelectionStatus(settings, {
  providerId = null,
  modelId = null,
  draftKey = '',
  draftBaseUrl = '',
} = {}) {
  if (!settings) return { tone: 'muted', label: '' }
  const activeId = providerId ?? settings.coverProvider
  const meta = providerMeta(activeId)
  const rawSavedModel = String(settings[meta.modelField] ?? '').trim()
  const rawCurrentModel = String(modelId ?? settings[meta.modelField] ?? '').trim()
  const effectiveModel = meta.fixedModel ? rawSavedModel : rawCurrentModel

  const matchedModel = modelsFor(activeId).find(item => item.id === effectiveModel)
  let modelLabel = matchedModel?.name ?? effectiveModel
  if (modelLabel && !meta.freeModel && modelLabel.toLowerCase().startsWith(`${meta.name.toLowerCase()} `)) {
    modelLabel = modelLabel.slice(meta.name.length + 1).trim()
  }

  const providerLabel = meta.freeModel ? '自定义接口' : meta.name
  const target = modelLabel ? `${providerLabel} · ${modelLabel}` : providerLabel

  let willBeReady = Boolean(settings[meta.keySetField])
  if (!willBeReady) {
    if (meta.freeModel) {
      const hasUrl = Boolean(String(draftBaseUrl || settings.compatBaseUrl || '').trim())
      const hasKey = Boolean(String(draftKey || '').trim() || settings.compatKeySet)
      willBeReady = Boolean(hasUrl && hasKey && effectiveModel)
    } else if (meta.keyField) {
      willBeReady = Boolean(String(draftKey || '').trim())
    }
  }

  const missingLabel = meta.authMode === 'subscription'
    ? '未登录'
    : meta.freeModel
      ? '待完善'
      : '待填密钥'

  const selectionChanged = activeId !== settings.coverProvider
    || (!meta.fixedModel && effectiveModel !== rawSavedModel)

  if (selectionChanged) {
    return {
      tone: 'pending',
      label: willBeReady ? `保存后生效：${target}` : `保存后生效：${target}（${missingLabel}）`,
    }
  }
  if (willBeReady) {
    return { tone: 'ok', label: `当前生效：${target}` }
  }
  return { tone: 'muted', label: `当前选中：${target} · ${missingLabel}` }
}

const IMAGE_HOST_NAMES = { cloudinary: 'Cloudinary', r2: 'Cloudflare R2' }

/**
 * 图床页右上角状态：已保存且配齐为「当前生效」，切换未保存为「保存后生效」，否则提示待完善。
 * @param {object} settings - 公开设置。
 * @param {'cloudinary'|'r2'|null} hostId - 页面上选中的图床，null 表示未改动。
 */
export function describeImageHostStatus(settings, hostId = null) {
  if (!settings) return { tone: 'muted', label: '' }
  const saved = settings.imageHost === 'r2' ? 'r2' : 'cloudinary'
  const active = hostId ?? saved
  const name = IMAGE_HOST_NAMES[active]
  if (active !== saved) return { tone: 'pending', label: `保存后生效：${name}` }
  if (computeReadinessSummary(settings).byPage.storage) return { tone: 'ok', label: `当前生效：${name}` }
  return { tone: 'muted', label: `当前选中：${name} · 待完善` }
}

export function parsePreflightTerms(text) {
  return cleanPreflightWords(String(text || '').split('\n')) ?? []
}

export function countFixedLines(text) {
  return (cleanFixedLines(String(text || '').split('\n')) ?? []).length
}

export function resolveBrandPreview({ author = '', slogan = '' } = {}) {
  const cleanAuthor = String(author || '').trim()
  const cleanSlogan = String(slogan || '').trim()
  const resolvedAuthor = cleanAuthor || DEFAULT_BRAND.author
  const resolvedSlogan = cleanSlogan || DEFAULT_BRAND.slogan
  return {
    author: resolvedAuthor,
    slogan: resolvedSlogan,
    monogram: firstDisplayChar(resolvedAuthor, '公'),
    isDefaultAuthor: !cleanAuthor,
    isDefaultSlogan: !cleanSlogan,
  }
}

export function computeReadinessSummary(settings, { coverProvider = null, portraitUrl = null } = {}) {
  if (!settings) {
    return { readyCount: 0, totalCount: 4, byPage: {} }
  }
  const providerValue = coverProvider ?? settings.coverProvider
  const pMeta = providerMeta(providerValue)
  const external = {
    cover: Boolean(settings[pMeta.keySetField]),
    storage: settings.imageHost === 'r2'
      ? Boolean(settings.r2?.accountId && settings.r2?.accessKeyId && settings.r2?.bucket && settings.r2?.publicBaseUrl && settings.r2?.secretAccessKeySet)
      : Boolean(settings.cloudinary?.cloudName && settings.cloudinary?.apiKey && settings.cloudinary?.apiSecretSet),
    quality: Boolean(settings.zhuqueKeySet),
    mp: Boolean(settings.mp?.appSecretSet),
  }
  const values = Object.values(external)
  return {
    readyCount: values.filter(Boolean).length,
    totalCount: values.length,
    byPage: {
      ...external,
      // 参考图可选（「随机人物」也是合法配置），不计入外部能力就绪分母
      persona: Boolean((portraitUrl ?? settings.portraitUrl ?? '').trim()),
    },
  }
}

const COMPAT_DRAFT_FIELDS = [
  ['coverSize', 'compatCoverSize'],
  ['inlineSize', 'compatInlineSize'],
  ['edits', 'compatEdits'],
  ['editModel', 'compatEditModel'],
  ['extraBody', 'compatExtraBody'],
]
const cleanCompatValue = value => (typeof value === 'string' ? value.trim() : value)

function draftModel(meta, draft, providerId) {
  const value = draft.coverModels?.[providerId]
  return meta.freeModel && typeof value === 'string' ? value.trim() : value
}

export function computeDirtyPages(settings, draft) {
  if (!settings || !draft) return []
  const dirty = []

  const brandAuthor = draft.brand?.author ?? settings.brand?.author ?? ''
  const brandSlogan = draft.brand?.slogan ?? settings.brand?.slogan ?? ''
  if (brandAuthor !== (settings.brand?.author ?? '') || brandSlogan !== (settings.brand?.slogan ?? '')) {
    dirty.push('brand')
  }
  if ((draft.uiSkin != null && draft.uiSkin !== settings.uiSkin)
    || (draft.uiPalette != null && draft.uiPalette !== settings.uiPalette)) {
    dirty.push('appearance')
  }

  const savedPersona = settings.persona ?? DEFAULT_PERSONA
  const nextPersona = { ...savedPersona, ...(draft.persona ?? {}) }
  const portraitChanged = draft.portraitUrl !== null && draft.portraitUrl !== (settings.portraitUrl ?? '')
  const personaChanged = nextPersona.gender !== savedPersona.gender
    || nextPersona.outfit !== savedPersona.outfit
    || nextPersona.outfitText !== savedPersona.outfitText
    || nextPersona.appearance !== savedPersona.appearance
  if (portraitChanged || personaChanged) {
    dirty.push('persona')
  }

  const providerValue = draft.coverProvider ?? settings.coverProvider
  let coverChanged = providerValue !== settings.coverProvider
  if (!coverChanged) {
    for (const item of COVER_PROVIDERS) {
      const meta = providerMeta(item.id)
      if (!meta.fixedModel && (draftModel(meta, draft, item.id) ?? settings[meta.modelField]) !== settings[meta.modelField]) {
        coverChanged = true
        break
      }
      if (meta.keyField && (draft.coverKeys?.[item.id] ?? '').trim()) {
        coverChanged = true
        break
      }
      if (meta.baseUrlField && draft.coverBaseUrls?.[item.id] !== undefined) {
        if (draft.coverBaseUrls[item.id].trim() !== (settings[meta.baseUrlField] ?? '')) {
          coverChanged = true
          break
        }
      }
    }
  }
  if (!coverChanged) {
    coverChanged = COMPAT_DRAFT_FIELDS.some(([field, settingField]) => (
      draft.compat?.[field] !== undefined && cleanCompatValue(draft.compat[field]) !== (settings[settingField] ?? (field === 'edits' ? false : ''))
    ))
  }
  if (coverChanged) dirty.push('cover')

  const cloud = draft.cloudinary ?? {}
  const storageChanged = (cloud.cloudName !== undefined && cloud.cloudName !== (settings.cloudinary?.cloudName ?? ''))
    || (cloud.apiKey !== undefined && cloud.apiKey !== (settings.cloudinary?.apiKey ?? ''))
    || Boolean((cloud.apiSecret ?? '').trim())
    || (draft.imageHost != null && draft.imageHost !== (settings.imageHost ?? 'cloudinary'))
    || Object.entries(draft.r2 ?? {}).some(([field, value]) => (field === 'secretAccessKey' ? Boolean(value.trim()) : value !== (settings.r2?.[field] ?? '')))
  if (storageChanged) dirty.push('storage')

  const savedEndpoint = settings.zhuqueEndpointDefault ? '' : (settings.zhuqueEndpoint ?? '')
  const savedFixed = (settings.fixedLines ?? []).join('\n')
  const qualityChanged = Boolean((draft.key ?? '').trim())
    || (draft.endpoint !== null && draft.endpoint !== savedEndpoint)
    || (draft.fixed !== null && draft.fixed !== savedFixed)
  if (qualityChanged) dirty.push('quality')

  const savedPreflight = (settings.preflightWords ?? []).join('\n')
  if (draft.preflightWords !== null && draft.preflightWords !== savedPreflight) {
    dirty.push('preflight')
  }

  if (draft.mp) {
    const mpChanged = (draft.mp.name !== undefined && draft.mp.name !== (settings.mp?.name ?? ''))
      || (draft.mp.author !== undefined && draft.mp.author !== (settings.mp?.author ?? ''))
      || (draft.mp.appId !== undefined && draft.mp.appId !== (settings.mp?.appId ?? ''))
      || Boolean((draft.mp.appSecret ?? '').trim())
    if (mpChanged) dirty.push('mp')
  }

  return dirty
}

export function buildSettingsPatch(settings, draft) {
  const providerValue = draft.coverProvider ?? settings.coverProvider
  const endpointValue = draft.endpoint ?? (settings.zhuqueEndpointDefault ? '' : settings.zhuqueEndpoint)
  const fixedValue = draft.fixed ?? settings.fixedLines.join('\n')

  const out = { zhuqueEndpoint: endpointValue, fixedLines: fixedValue.split('\n') }
  if (draft.preflightWords !== null) out.preflightWords = draft.preflightWords.split('\n')
  out.brand = draft.brand ?? {}
  if (draft.uiSkin != null && draft.uiSkin !== settings.uiSkin) out.uiSkin = draft.uiSkin
  if (draft.uiPalette != null && draft.uiPalette !== settings.uiPalette) out.uiPalette = draft.uiPalette
  out.coverProvider = providerValue
  for (const item of COVER_PROVIDERS) {
    const meta = providerMeta(item.id)
    if (meta.freeModel) {
      // 自定义接口的模型名是自由文本，只在改过时提交，避免把未配置的空值回写成校验错误。
      const value = draftModel(meta, draft, item.id)
      if (value !== undefined) out[meta.modelField] = value
    } else if (!meta.fixedModel) {
      out[meta.modelField] = draft.coverModels?.[item.id] ?? settings[meta.modelField]
    }
    if (meta.keyField) {
      const trimmedKey = (draft.coverKeys?.[item.id] ?? '').trim()
      if (trimmedKey) out[meta.keyField] = trimmedKey
    }
    if (meta.baseUrlField && draft.coverBaseUrls?.[item.id] !== undefined) {
      out[meta.baseUrlField] = draft.coverBaseUrls[item.id].trim()
    }
  }
  for (const [field, settingField] of COMPAT_DRAFT_FIELDS) {
    if (draft.compat?.[field] !== undefined) out[settingField] = cleanCompatValue(draft.compat[field])
  }
  out.persona = { ...settings.persona, ...(draft.persona ?? {}) }
  // 只有改过才提交，避免把读到的旧值（可能是作者示例照片）再写一遍
  if (draft.portraitUrl !== null) out.portraitUrl = draft.portraitUrl
  if ((draft.key ?? '').trim()) out.zhuqueKey = draft.key.trim()
  out.cloudinary = { ...(draft.cloudinary ?? {}) }
  if (out.cloudinary.apiSecret === '') delete out.cloudinary.apiSecret
  if (draft.imageHost != null) out.imageHost = draft.imageHost
  out.r2 = { ...(draft.r2 ?? {}) }
  if (out.r2.secretAccessKey === '') delete out.r2.secretAccessKey
  out.mp = { ...(draft.mp ?? {}) }
  if (out.mp.appSecret === '') delete out.mp.appSecret
  return out
}

const COMPAT_IMAGE_MODEL_HINT = /image|img|flux|seedream|qwen-image|wan|kolors|sd|dall|kontext|imagen|cogview|hidream/i
const COMPAT_OPENAI_MODEL_HINT = /^(?:openai\/|gpt-image|dall-e)/i
const COMPAT_GEMINI_MODEL_HINT = /(?:^|\/)gemini\b/i

export function isCompatImageModel(id) {
  return COMPAT_IMAGE_MODEL_HINT.test(String(id ?? ''))
}

export function parseCompatModelId(rawId) {
  const id = String(rawId ?? '').trim()
  const slash = id.indexOf('/')
  const vendor = slash > 0 ? id.slice(0, slash) : ''
  const name = slash > 0 ? id.slice(slash + 1) : id
  const monogramSource = vendor || name
  const alpha = monogramSource.match(/[A-Za-z0-9]/)
  const monogram = alpha ? alpha[0].toUpperCase() : firstDisplayChar(monogramSource, 'M').toUpperCase()
  const isImage = isCompatImageModel(id)
  const isOpenAI = COMPAT_OPENAI_MODEL_HINT.test(id)
  const isGemini = COMPAT_GEMINI_MODEL_HINT.test(id)
  // 排序优先级：OpenAI 原生生图(0) > 其他 OpenAI 兼容生图(1) > Gemini 生图(2，易不兼容 /images/edits) > 非生图模型(3)
  const compatTier = isImage
    ? (isOpenAI ? 'openai-image' : isGemini ? 'gemini-image' : 'compat-image')
    : 'other'
  const compatRank = compatTier === 'openai-image' ? 0 : compatTier === 'compat-image' ? 1 : compatTier === 'gemini-image' ? 2 : 3
  return {
    id,
    vendor,
    name: name || id,
    monogram,
    isImage,
    compatTier,
    compatRank,
  }
}

export function buildCompatModelCatalog(models = [], { query = '', scope = 'auto', vendor = 'all', selectedValue = '' } = {}) {
  const selectedNorm = String(selectedValue ?? '').trim().toLowerCase()
  const unique = []
  const seen = new Set()
  for (const raw of models ?? []) {
    const id = String(raw ?? '').trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    const parsed = parseCompatModelId(id)
    unique.push({
      ...parsed,
      isSelected: Boolean(selectedNorm && id.toLowerCase() === selectedNorm),
    })
  }

  // 稳定按兼容层级排序，同层级内保持服务端原始顺序
  unique.sort((a, b) => a.compatRank - b.compatRank)

  const totalCount = unique.length
  const imageModels = unique.filter(item => item.isImage)
  const imageCount = imageModels.length
  const tokens = String(query ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matchesQuery = item => {
    if (!tokens.length) return true
    const hay = item.id.toLowerCase()
    return tokens.every(token => hay.includes(token))
  }

  const requestedScope = scope === 'auto'
    ? (imageCount > 0 ? 'image' : 'all')
    : (scope === 'image' && imageCount === 0 ? 'all' : scope)

  let effectiveScope = requestedScope
  let autoExpandedToAll = false
  let scopePool = effectiveScope === 'image' ? imageModels : unique

  if (tokens.length && effectiveScope === 'image') {
    const inImageHits = scopePool.filter(matchesQuery)
    if (!inImageHits.length && unique.some(matchesQuery)) {
      effectiveScope = 'all'
      autoExpandedToAll = true
      scopePool = unique
    }
  }

  const vendorMap = new Map()
  for (const item of scopePool) {
    if (!item.vendor) continue
    const entry = vendorMap.get(item.vendor) ?? { id: item.vendor, count: 0, preferredImageCount: 0, imageCount: 0 }
    entry.count += 1
    if (item.isImage) entry.imageCount += 1
    if (item.compatRank <= 1) entry.preferredImageCount += 1
    vendorMap.set(item.vendor, entry)
  }
  const vendorList = [...vendorMap.values()].sort((a, b) => (
    (b.preferredImageCount > 0) - (a.preferredImageCount > 0)
    || (b.imageCount > 0) - (a.imageCount > 0)
    || b.count - a.count
    || a.id.localeCompare(b.id)
  ))
  const vendors = vendorList.length >= 2 ? vendorList : []
  const effectiveVendor = vendor !== 'all' && vendors.some(v => v.id === vendor) ? vendor : 'all'

  const filtered = scopePool.filter(item => (
    (effectiveVendor === 'all' || item.vendor === effectiveVendor)
    && matchesQuery(item)
  ))

  const sections = []
  if (effectiveScope === 'all' && effectiveVendor === 'all') {
    const imgItems = filtered.filter(item => item.isImage)
    const otherItems = filtered.filter(item => !item.isImage)
    if (imgItems.length && otherItems.length) {
      sections.push({ id: 'image', label: '推荐生图模型', items: imgItems })
      sections.push({ id: 'other', label: '其他可用模型', items: otherItems })
    } else if (filtered.length) {
      sections.push({ id: 'flat', label: '', items: filtered })
    }
  } else if (filtered.length) {
    sections.push({ id: 'flat', label: '', items: filtered })
  }

  const trimmedQuery = String(query ?? '').trim()
  const hasExactMatch = Boolean(trimmedQuery && unique.some(item => item.id.toLowerCase() === trimmedQuery.toLowerCase()))

  return {
    totalCount,
    imageCount,
    matchedCount: filtered.length,
    effectiveScope,
    autoExpandedToAll,
    vendors,
    effectiveVendor,
    sections,
    flatItems: sections.flatMap(sec => sec.items),
    tokens,
    showCustomOption: Boolean(trimmedQuery && !hasExactMatch),
    customValue: trimmedQuery,
  }
}

export function highlightModelText(text, tokens = []) {
  const raw = String(text ?? '')
  const cleanTokens = [...new Set((tokens ?? []).map(t => String(t ?? '').trim().toLowerCase()).filter(Boolean))]
  if (!raw || !cleanTokens.length) return [{ text: raw, hit: false }]
  const lower = raw.toLowerCase()
  const ranges = []
  for (const token of cleanTokens) {
    let idx = 0
    while ((idx = lower.indexOf(token, idx)) !== -1) {
      ranges.push([idx, idx + token.length])
      idx += token.length
    }
  }
  if (!ranges.length) return [{ text: raw, hit: false }]
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  const merged = []
  for (const [start, end] of ranges) {
    if (!merged.length || start > merged[merged.length - 1][1]) {
      merged.push([start, end])
    } else if (end > merged[merged.length - 1][1]) {
      merged[merged.length - 1][1] = end
    }
  }
  const parts = []
  let cursor = 0
  for (const [start, end] of merged) {
    if (start > cursor) parts.push({ text: raw.slice(cursor, start), hit: false })
    parts.push({ text: raw.slice(start, end), hit: true })
    cursor = end
  }
  if (cursor < raw.length) parts.push({ text: raw.slice(cursor), hit: false })
  return parts
}
