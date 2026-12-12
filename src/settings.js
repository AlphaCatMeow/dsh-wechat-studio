import { CHATGPT_SUB_MODEL, COMPAT_DEFAULT_SIZE, COVER_PROVIDER_META, COVER_PROVIDERS, modelsFor } from './cover-options.js'
import { readChatGPTSubStatus } from './chatgpt-sub.js'
import { normalizeCompatBaseUrl, normalizeGeminiBaseUrl, normalizeOpenAIBaseUrl } from './cover.js'
import { DEFAULT_PERSONA, normalizePersona, PERSONA_GENDERS, PERSONA_OUTFITS } from './cover-persona.js'
import { findBlocked, loadCoverBlocklist } from './cover-prompt.js'
import { writeJsonAtomic } from './fs-json.js'
import { STYLES, THEMES } from './layout.js'
import { MODEL_SLOT_IDS, normalizeModelSlots } from './model-slots.js'
import { cleanFixedLines, cleanPreflightWords, DEFAULT_BRAND, DEFAULT_FIXED_LINES } from './settings-shared.js'
import { withFileLock } from './store.js'
import { UI_PALETTES, UI_SKINS, normalizeUiPalette, normalizeUiSkin } from './ui-skin-shared.js'
// 设置：存在 <DSH_HOME>/wechat-studio/settings.json（权限 600）。
// 朱雀 API Key 只留在本机，接口从不把明文返回给页面，只说「有没有」和末四位。
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { checkEndpoint, DEFAULT_ENDPOINT } from './zhuque.js'

// 公众号 API 凭证：名称/草稿作者/AppID/AppSecret 与独立缓存头像，用来推送草稿箱与信息流预览。AppSecret 只留在本机。
const R2_FIELDS = ['accountId', 'accessKeyId', 'secretAccessKey', 'bucket', 'publicBaseUrl']
const DEFAULT_MP = { name: '', author: '', appId: '', appSecret: '', headImg: '' }

const SETTING_GROUPS = [
  { id: 'zhuque', fields: { key: 'zhuqueKey', endpoint: 'zhuqueEndpoint' } },
  { id: 'ark', fields: { key: 'arkKey', model: 'arkModel' } },
  { id: 'bailian', fields: { key: 'bailianKey', model: 'bailianModel' } },
  { id: 'minimax', fields: { key: 'minimaxKey', model: 'minimaxModel' } },
  { id: 'gemini', fields: { key: 'geminiKey', model: 'geminiModel', baseUrl: 'geminiBaseUrl' } },
  { id: 'openai', fields: { key: 'openaiKey', model: 'openaiModel', baseUrl: 'openaiBaseUrl' } },
  {
    id: 'openai-compat',
    fields: {
      key: 'compatKey',
      model: 'compatModel',
      baseUrl: 'compatBaseUrl',
      coverSize: 'compatCoverSize',
      inlineSize: 'compatInlineSize',
      edits: 'compatEdits',
      editModel: 'compatEditModel',
      extraBody: 'compatExtraBody',
    },
  },
]
const COMPAT_SIZE_PATTERN = /^\d{2,5}x\d{2,5}$/
const COMPAT_EXTRA_BODY_MAX_BYTES = 4096
const COMPAT_MODEL_MAX = 200

/**
 * 解析自定义生图接口的额外请求参数（JSON 对象文本）。空文本返回空对象，非法时抛 400。
 * @param {string} text
 */
export function parseCompatExtraBody(text) {
  const raw = typeof text === 'string' ? text.trim() : ''
  if (!raw) return {}
  const invalid = message => Object.assign(new Error(message), { status: 400 })
  if (Buffer.byteLength(raw, 'utf8') > COMPAT_EXTRA_BODY_MAX_BYTES) throw invalid('额外请求参数不能超过 4 KB。')
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw invalid('额外请求参数需要是合法的 JSON 对象。')
  }
  if (!isRecord(parsed)) throw invalid('额外请求参数需要是 JSON 对象，例如 {"watermark": false}。')
  if (Object.hasOwn(parsed, 'prompt')) throw invalid('额外请求参数里不能包含 prompt，提示词由工作台生成。')
  return parsed
}

const cleanCompatSize = value => {
  if (value === undefined || value === null) return COMPAT_DEFAULT_SIZE
  const text = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!text) return ''
  return COMPAT_SIZE_PATTERN.test(text) ? text : COMPAT_DEFAULT_SIZE
}
const IMAGE_PROVIDERS = SETTING_GROUPS.filter(group => group.id !== 'zhuque')
const LEGACY_FIELDS = new Map(SETTING_GROUPS.flatMap(group => Object.values(group.fields).map(field => [field, group])))
const isRecord = value => value && typeof value === 'object' && !Array.isArray(value)
const hasLegacySettings = saved => [...LEGACY_FIELDS.keys(), 'coverProvider', ...IMAGE_PROVIDERS.map(group => group.id)]
  .some(field => Object.hasOwn(saved, field))

function flattenSettings(raw) {
  const flattened = { ...raw }
  const image = isRecord(raw.image) ? raw.image : {}
  delete flattened.image
  for (const group of SETTING_GROUPS) {
    const previous = isRecord(raw[group.id]) ? raw[group.id] : {}
    const nested = isRecord(image[group.id]) ? image[group.id] : {}
    delete flattened[group.id]
    for (const [field, legacyField] of Object.entries(group.fields)) {
      flattened[legacyField] = nested[field] !== undefined
        ? nested[field]
        : previous[field] !== undefined ? previous[field] : raw[legacyField]
    }
  }
  flattened.coverProvider = image.provider !== undefined ? image.provider : raw.coverProvider
  return flattened
}

function groupedSettings(settings) {
  const grouped = {}
  for (const [key, value] of Object.entries(settings)) {
    if (key === 'chatgptSubModel') continue
    const group = LEGACY_FIELDS.get(key)
    if (key === 'coverProvider' || (group && group.id !== 'zhuque')) {
      if (Object.hasOwn(grouped, 'image')) continue
      grouped.image = { provider: settings.coverProvider }
      for (const provider of IMAGE_PROVIDERS) {
        grouped.image[provider.id] = Object.fromEntries(
          Object.entries(provider.fields).map(([field, legacyField]) => [field, settings[legacyField]]),
        )
      }
      continue
    }
    if (!group) {
      grouped[key] = value
      continue
    }
    if (Object.hasOwn(grouped, group.id)) continue
    grouped[group.id] = Object.fromEntries(
      Object.entries(group.fields).map(([field, legacyField]) => [field, settings[legacyField]]),
    )
  }
  return grouped
}

function safeAvatarUrl(value) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim().slice(0, 2000)
  if (!trimmed || !URL.canParse(trimmed)) return ''
  const parsed = new URL(trimmed)
  if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || parsed.username || parsed.password) return ''
  return trimmed
}

const DEFAULTS = { fixedLines: DEFAULT_FIXED_LINES, preflightWords: [], style: null, theme: null, zhuqueKey: '', zhuqueEndpoint: DEFAULT_ENDPOINT, model: { provider: '', model: '' }, modelSlots: {} }

// 旧版的默认参考图（插件作者本人）。旧版每次保存设置都会把它写进 settings.json，
// 所以不能只删默认值：保留它，但在页面上提醒不是作者本人的用户换掉。
export const AUTHOR_SAMPLE_PORTRAIT = 'https://r2.cloudnative101.net/assets/images/portrait.png'

const brandField = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : ''

async function parseSettingsFile(file) {
  let raw
  try {
    raw = await readFile(file, 'utf8')
  } catch (err) {
    if (err.code === 'ENOENT') return { status: 'missing' }
    throw err
  }
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { status: 'corrupt' }
    return { status: 'ok', value: parsed }
  } catch {
    return { status: 'corrupt' }
  }
}

function normalizeSettings(raw) {
  const saved = flattenSettings(raw)
  const savedAuthor = brandField(saved.brand?.author, 32)
  return {
    ...DEFAULTS, ...saved,
    style: STYLES.includes(saved.style) ? saved.style : null,
    theme: THEMES.includes(saved.theme) ? saved.theme : null,
    uiSkin: normalizeUiSkin(saved.uiSkin),
    uiPalette: normalizeUiPalette(saved.uiPalette),
    // 旧版保存设置时也会写入默认品牌名，无法据此推断用户曾主动配置。
    brandAuthorCustom: Boolean(savedAuthor) && (typeof saved.brandAuthorCustom === 'boolean'
      ? saved.brandAuthorCustom
      : savedAuthor !== DEFAULT_BRAND.author),
    brand: {
      author: savedAuthor || DEFAULT_BRAND.author,
      slogan: brandField(saved.brand?.slogan, 80) || DEFAULT_BRAND.slogan,
    },
    arkModel: modelsFor('ark').find(model => model.id === saved.arkModel)?.id ?? modelsFor('ark')[0].id,
    arkKey: typeof saved.arkKey === 'string' ? saved.arkKey : '',
    coverProvider: COVER_PROVIDERS.some(provider => provider.id === saved.coverProvider) ? saved.coverProvider : 'ark',
    bailianModel: modelsFor('bailian').find(model => model.id === saved.bailianModel)?.id ?? modelsFor('bailian')[0].id,
    bailianKey: typeof saved.bailianKey === 'string' ? saved.bailianKey : '',
    minimaxModel: modelsFor('minimax').find(model => model.id === saved.minimaxModel)?.id ?? modelsFor('minimax')[0].id,
    minimaxKey: typeof saved.minimaxKey === 'string' ? saved.minimaxKey : '',
    geminiModel: modelsFor('gemini').find(model => model.id === saved.geminiModel)?.id ?? modelsFor('gemini')[0].id,
    geminiKey: typeof saved.geminiKey === 'string' ? saved.geminiKey : '',
    geminiBaseUrl: (() => {
      if (typeof saved.geminiBaseUrl !== 'string' || !saved.geminiBaseUrl.trim()) return ''
      try { return normalizeGeminiBaseUrl(saved.geminiBaseUrl) } catch { return '' }
    })(),
    openaiModel: modelsFor('openai').find(model => model.id === saved.openaiModel)?.id ?? modelsFor('openai')[0].id,
    openaiKey: typeof saved.openaiKey === 'string' ? saved.openaiKey : '',
    openaiBaseUrl: (() => {
      if (typeof saved.openaiBaseUrl !== 'string' || !saved.openaiBaseUrl.trim()) return ''
      try { return normalizeOpenAIBaseUrl(saved.openaiBaseUrl) } catch { return '' }
    })(),
    chatgptSubModel: CHATGPT_SUB_MODEL,
    compatKey: typeof saved.compatKey === 'string' ? saved.compatKey : '',
    compatModel: typeof saved.compatModel === 'string' ? saved.compatModel.trim().slice(0, COMPAT_MODEL_MAX) : '',
    compatBaseUrl: (() => {
      if (typeof saved.compatBaseUrl !== 'string' || !saved.compatBaseUrl.trim()) return ''
      try { return normalizeCompatBaseUrl(saved.compatBaseUrl) } catch { return '' }
    })(),
    compatCoverSize: cleanCompatSize(saved.compatCoverSize),
    compatInlineSize: cleanCompatSize(saved.compatInlineSize),
    compatEdits: saved.compatEdits === true,
    compatEditModel: typeof saved.compatEditModel === 'string' ? saved.compatEditModel.trim().slice(0, COMPAT_MODEL_MAX) : '',
    compatExtraBody: (() => {
      if (typeof saved.compatExtraBody !== 'string' || !saved.compatExtraBody.trim()) return ''
      try { parseCompatExtraBody(saved.compatExtraBody); return saved.compatExtraBody.trim() } catch { return '' }
    })(),
    portraitUrl: typeof saved.portraitUrl === 'string' ? saved.portraitUrl : '',
    persona: normalizePersona(saved.persona),
    cloudinary: {
      cloudName: typeof saved.cloudinary?.cloudName === 'string' ? saved.cloudinary.cloudName : '',
      apiKey: typeof saved.cloudinary?.apiKey === 'string' ? saved.cloudinary.apiKey : '',
      apiSecret: typeof saved.cloudinary?.apiSecret === 'string' ? saved.cloudinary.apiSecret : '',
    },
    imageHost: saved.imageHost === 'r2' ? 'r2' : 'cloudinary',
    r2: Object.fromEntries(R2_FIELDS.map(field => [field, typeof saved.r2?.[field] === 'string' ? saved.r2[field] : ''])),
    fixedLines: cleanFixedLines(saved.fixedLines) ?? DEFAULTS.fixedLines,
    preflightWords: cleanPreflightWords(saved.preflightWords) ?? DEFAULTS.preflightWords,
    zhuqueKey: typeof saved.zhuqueKey === 'string' ? saved.zhuqueKey : '',
    zhuqueEndpoint: typeof saved.zhuqueEndpoint === 'string' && saved.zhuqueEndpoint ? saved.zhuqueEndpoint : DEFAULT_ENDPOINT,
    mp: {
      name: typeof saved.mp?.name === 'string' ? saved.mp.name : '',
      author: typeof saved.mp?.author === 'string'
        ? brandField(saved.mp.author, 32)
        : brandField(saved.brand?.author, 32) || DEFAULT_BRAND.author,
      appId: typeof saved.mp?.appId === 'string' ? saved.mp.appId : '',
      appSecret: typeof saved.mp?.appSecret === 'string' ? saved.mp.appSecret : '',
      headImg: safeAvatarUrl(saved.mp?.headImg),
    },
    model: saved.model?.provider && saved.model?.model ? { provider: String(saved.model.provider), model: String(saved.model.model) } : { provider: '', model: '' },
    modelSlots: normalizeModelSlots(saved.modelSlots),
  }
}

async function loadSettings(root) {
  const file = join(root, 'settings.json')
  let saved = {}
  const main = await parseSettingsFile(file)
  if (main.status === 'ok') {
    saved = main.value
  } else {
    const backup = await parseSettingsFile(`${file}.bak`)
    if (backup.status === 'ok') {
      saved = backup.value
    } else if (main.status === 'corrupt') {
      throw Object.assign(
        new Error('settings.json 已损坏，无法解析；为避免覆盖原有配置与凭证，已中止操作，请检查或修复该文件。'),
        { status: 500, code: 'SETTINGS_CORRUPT' },
      )
    }
  }
  return { settings: normalizeSettings(saved), needsMigration: main.status === 'ok' && hasLegacySettings(saved) }
}

export async function readSettings(root) {
  const file = join(root, 'settings.json')
  const loaded = await loadSettings(root)
  if (!loaded.needsMigration) return loaded.settings
  return withFileLock(`${file}.lock`, async () => {
    const latest = await loadSettings(root)
    if (latest.needsMigration) await writeJsonAtomic(file, groupedSettings(latest.settings))
    return latest.settings
  })
}

/**
 * 按白名单更新设置。服务配置支持分组字段并兼容旧扁平字段；密钥传空字符串表示清除。
 * @param {string} root - 数据目录。
 * @param {object} body - 页面发来的修改。
 */
export async function updateSettings(root, body) {
  const file = join(root, 'settings.json')
  return withFileLock(`${file}.lock`, async () => {
    const next = (await loadSettings(root)).settings
    body = flattenSettings(body)
    if (body.uiSkin !== undefined) {
      if (!UI_SKINS.includes(body.uiSkin)) {
        throw Object.assign(new Error('不支持的界面风格。'), { status: 400 })
      }
      next.uiSkin = body.uiSkin
    }
    if (body.uiPalette !== undefined) {
      if (!UI_PALETTES.includes(body.uiPalette)) {
        throw Object.assign(new Error('不支持的界面配色。'), { status: 400 })
      }
      next.uiPalette = body.uiPalette
    }
    if (body.style !== undefined) {
      if (body.style === null || body.style === '') next.style = null
      else if (typeof body.style === 'string' && STYLES.includes(body.style)) next.style = body.style
      else throw Object.assign(new Error(`不支持的排版风格：${body.style}（可选：${STYLES.join(', ')}）`), { status: 400 })
    }
    if (body.theme !== undefined) {
      if (body.theme === null || body.theme === '') next.theme = null
      else if (typeof body.theme === 'string' && THEMES.includes(body.theme)) next.theme = body.theme
      else throw Object.assign(new Error(`不支持的配色主题：${body.theme}（可选：${THEMES.join(', ')}）`), { status: 400 })
    }
  if (cleanFixedLines(body.fixedLines)) next.fixedLines = cleanFixedLines(body.fixedLines)
  if (cleanPreflightWords(body.preflightWords) !== null) next.preflightWords = cleanPreflightWords(body.preflightWords)
  if (typeof body.zhuqueKey === 'string') next.zhuqueKey = body.zhuqueKey.trim().slice(0, 400)
  if (typeof body.zhuqueEndpoint === 'string') next.zhuqueEndpoint = body.zhuqueEndpoint.trim() ? checkEndpoint(body.zhuqueEndpoint.trim()) : DEFAULT_ENDPOINT
  if (body.brand && typeof body.brand === 'object') {
    if (typeof body.brand.author === 'string') {
      const author = brandField(body.brand.author, 32)
      next.brandAuthorCustom = Boolean(author)
      next.brand.author = author || DEFAULT_BRAND.author
    }
    if (typeof body.brand.slogan === 'string') next.brand.slogan = brandField(body.brand.slogan, 80) || DEFAULT_BRAND.slogan
  }
  if (body.arkModel !== undefined) {
    if (!modelsFor('ark').some(model => model.id === body.arkModel)) {
      throw Object.assign(new Error('请选择支持的封面模型。'), { status: 400 })
    }
    next.arkModel = body.arkModel
  }
  if (typeof body.arkKey === 'string') next.arkKey = body.arkKey.trim().slice(0, 400)
  if (body.coverProvider !== undefined) {
    if (!COVER_PROVIDERS.some(provider => provider.id === body.coverProvider)) {
      throw Object.assign(new Error('请选择支持的封面提供方。'), { status: 400 })
    }
    next.coverProvider = body.coverProvider
  }
  if (body.bailianModel !== undefined) {
    if (!modelsFor('bailian').some(model => model.id === body.bailianModel)) {
      throw Object.assign(new Error('请选择支持的百炼封面模型。'), { status: 400 })
    }
    next.bailianModel = body.bailianModel
  }
  if (typeof body.bailianKey === 'string') next.bailianKey = body.bailianKey.trim().slice(0, 400)
  if (body.minimaxModel !== undefined) {
    if (!modelsFor('minimax').some(model => model.id === body.minimaxModel)) {
      throw Object.assign(new Error('请选择支持的 MiniMax 封面模型。'), { status: 400 })
    }
    next.minimaxModel = body.minimaxModel
  }
  if (typeof body.minimaxKey === 'string') next.minimaxKey = body.minimaxKey.trim().slice(0, 400)
  if (body.geminiModel !== undefined) {
    if (!modelsFor('gemini').some(model => model.id === body.geminiModel)) {
      throw Object.assign(new Error('请选择支持的 Google Gemini 封面模型。'), { status: 400 })
    }
    next.geminiModel = body.geminiModel
  }
  if (typeof body.geminiKey === 'string') next.geminiKey = body.geminiKey.trim().slice(0, 400)
  if (typeof body.geminiBaseUrl === 'string') {
    next.geminiBaseUrl = body.geminiBaseUrl.trim() ? normalizeGeminiBaseUrl(body.geminiBaseUrl) : ''
  }
  if (body.openaiModel !== undefined) {
    if (!modelsFor('openai').some(model => model.id === body.openaiModel)) {
      throw Object.assign(new Error('请选择支持的 OpenAI 封面模型。'), { status: 400 })
    }
    next.openaiModel = body.openaiModel
  }
  if (typeof body.openaiKey === 'string') next.openaiKey = body.openaiKey.trim().slice(0, 400)
  if (typeof body.openaiBaseUrl === 'string') {
    next.openaiBaseUrl = body.openaiBaseUrl.trim() ? normalizeOpenAIBaseUrl(body.openaiBaseUrl) : ''
  }
  if (typeof body.compatKey === 'string') next.compatKey = body.compatKey.trim().slice(0, 400)
  for (const field of ['compatModel', 'compatEditModel']) {
    if (typeof body[field] !== 'string') continue
    const model = body[field].trim()
    if (model.length > COMPAT_MODEL_MAX) throw Object.assign(new Error('自定义生图模型名不能超过 200 个字符。'), { status: 400 })
    next[field] = model
  }
  if (typeof body.compatBaseUrl === 'string') {
    next.compatBaseUrl = body.compatBaseUrl.trim() ? normalizeCompatBaseUrl(body.compatBaseUrl) : ''
  }
  for (const [field, label] of [['compatCoverSize', '封面尺寸'], ['compatInlineSize', '插图尺寸']]) {
    if (typeof body[field] !== 'string') continue
    const size = body[field].trim().toLowerCase()
    if (size && !COMPAT_SIZE_PATTERN.test(size)) {
      throw Object.assign(new Error(`自定义生图的${label}需要写成 宽x高（例如 1536x1024），留空表示不传尺寸。`), { status: 400 })
    }
    next[field] = size
  }
  if (body.compatEdits !== undefined) {
    if (typeof body.compatEdits !== 'boolean') throw Object.assign(new Error('图生图开关只能是开或关。'), { status: 400 })
    next.compatEdits = body.compatEdits
  }
  if (typeof body.compatExtraBody === 'string') {
    parseCompatExtraBody(body.compatExtraBody)
    next.compatExtraBody = body.compatExtraBody.trim()
  }
  if (typeof body.portraitUrl === 'string') {
    const value = body.portraitUrl.trim().slice(0, 2000)
    const url = value ? (URL.canParse(value) ? new URL(value) : null) : null
    if (value && (url?.protocol !== 'https:' || url.username || url.password)) {
      throw Object.assign(new Error('IP 人物参考图需要是不带账号密码的 https 图片地址。'), { status: 400 })
    }
    next.portraitUrl = value
  }
  if (body.persona && typeof body.persona === 'object') {
    const merged = { ...next.persona, ...body.persona }
    if (!PERSONA_GENDERS.includes(merged.gender)) throw Object.assign(new Error('请选择有效的人物性别。'), { status: 400 })
    if (!PERSONA_OUTFITS.includes(merged.outfit)) throw Object.assign(new Error('请选择有效的服装来源。'), { status: 400 })
    const persona = normalizePersona(merged)
    if (persona.outfit === 'custom' && !persona.outfitText) throw Object.assign(new Error('选了自定义服装时，请填写服装描述。'), { status: 400 })
    const terms = await loadCoverBlocklist()
    const fields = persona.outfit === 'custom' ? [['outfitText', '服装描述'], ['appearance', '外貌补充']] : [['appearance', '外貌补充']]
    for (const [field, label] of fields) {
      const blocked = findBlocked(terms, persona[field])
      if (blocked) throw Object.assign(new Error(`${label}里有封面禁用词「${blocked}」，请换成克制的说法。`), { status: 400 })
    }
    next.persona = persona
  }
  if (body.cloudinary && typeof body.cloudinary === 'object') {
    for (const field of ['cloudName', 'apiKey', 'apiSecret']) {
      if (typeof body.cloudinary[field] === 'string') next.cloudinary[field] = body.cloudinary[field].trim().slice(0, 400)
    }
    if (next.cloudinary.cloudName && !/^[a-zA-Z0-9_-]+$/.test(next.cloudinary.cloudName)) {
      throw Object.assign(new Error('Cloudinary Cloud Name 只能包含字母、数字、下划线和短横线。'), { status: 400 })
    }
  }
  if (body.imageHost === 'r2' || body.imageHost === 'cloudinary') next.imageHost = body.imageHost
  if (body.r2 && typeof body.r2 === 'object') {
    next.r2 = { ...next.r2 }
    for (const field of R2_FIELDS) {
      if (typeof body.r2[field] === 'string') next.r2[field] = body.r2[field].trim().slice(0, 400)
    }
    if (next.r2.accountId && !/^[a-f0-9]{32}$/i.test(next.r2.accountId)) {
      throw Object.assign(new Error('R2 Account ID 应为 32 位十六进制字符。'), { status: 400 })
    }
    if (next.r2.bucket && !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(next.r2.bucket)) {
      throw Object.assign(new Error('R2 Bucket 名称只能包含小写字母、数字和短横线。'), { status: 400 })
    }
    if (next.r2.publicBaseUrl) {
      let url
      try { url = new URL(next.r2.publicBaseUrl) } catch {}
      if (url?.protocol !== 'https:' || url.search || url.hash || url.username) {
        throw Object.assign(new Error('R2 公开访问地址需为 https:// 开头的域名，例如 https://img.example.com。'), { status: 400 })
      }
      next.r2.publicBaseUrl = url.href.replace(/\/+$/, '')
    }
  }
  if (body.model && typeof body.model === 'object') {
    const provider = typeof body.model.provider === 'string' ? body.model.provider.trim().slice(0, 200) : ''
    const model = typeof body.model.model === 'string' ? body.model.model.trim().slice(0, 200) : ''
    // 要么都填（指定模型），要么都空（跟随 DSH 默认）
    if (Boolean(provider) !== Boolean(model)) throw Object.assign(new Error('模型的提供方和名称要一起填'), { status: 400 })
    next.model = { provider, model }
  }
  if (body.modelSlots && typeof body.modelSlots === 'object' && !Array.isArray(body.modelSlots)) {
    const merged = { ...normalizeModelSlots(next.modelSlots) }
    for (const [slotId, entry] of Object.entries(body.modelSlots)) {
      if (!MODEL_SLOT_IDS.includes(slotId)) {
        throw Object.assign(new Error(`不支持的模型场景：${slotId}`), { status: 400 })
      }
      if (entry === null) {
        delete merged[slotId]
        continue
      }
      if (typeof entry !== 'object' || Array.isArray(entry)) {
        throw Object.assign(new Error('模型场景配置格式不正确'), { status: 400 })
      }
      const provider = typeof entry.provider === 'string' ? entry.provider.trim().slice(0, 200) : ''
      const model = typeof entry.model === 'string' ? entry.model.trim().slice(0, 200) : ''
      if (Boolean(provider) !== Boolean(model)) throw Object.assign(new Error('模型的提供方和名称要一起填'), { status: 400 })
      if (provider && model) merged[slotId] = { provider, model }
      else delete merged[slotId]
    }
    next.modelSlots = merged
  }
  if (body.mp && typeof body.mp === 'object') {
    const prevAppId = next.mp.appId
    // appSecret 传空字符串表示清除；不传（undefined）表示保持不变
    for (const field of ['name', 'appId', 'appSecret']) {
      if (typeof body.mp[field] === 'string') next.mp[field] = body.mp[field].trim().slice(0, 400)
    }
    if (typeof body.mp.author === 'string') next.mp.author = brandField(body.mp.author, 32)
    if (typeof body.mp.headImg === 'string') {
      next.mp.headImg = safeAvatarUrl(body.mp.headImg)
    } else if (next.mp.appId !== prevAppId) {
      next.mp.headImg = ''
    }
    if (next.mp.appSecret && !/^[a-f0-9]{32}$/i.test(next.mp.appSecret)) {
      throw Object.assign(new Error('AppSecret 是 32 位十六进制字符串，请到微信开发者平台「我的业务 → 公众号/服务号 → 基础信息 → 开发密钥」复制完整的一串。'), { status: 400 })
    }
  }
    await mkdir(root, { recursive: true })
    await writeJsonAtomic(file, groupedSettings(next))
    return next
  })
}

/**
 * 在文件锁内按期望 appId 条件缓存公众号头像，避免并发切换账号时延迟返回的验证结果覆盖新账号。
 * @param {string} root
 * @param {string} expectedAppId
 * @param {string} headImg
 */
export async function cacheMpHeadImg(root, expectedAppId, headImg) {
  const cleanId = typeof expectedAppId === 'string' ? expectedAppId.trim() : ''
  const cleanUrl = safeAvatarUrl(headImg)
  if (!cleanId || !cleanUrl) return null
  const file = join(root, 'settings.json')
  return withFileLock(`${file}.lock`, async () => {
    const next = (await loadSettings(root)).settings
    if (next.mp.appId !== cleanId) return next
    if (next.mp.headImg === cleanUrl) return next
    next.mp.headImg = cleanUrl
    await mkdir(root, { recursive: true })
    await writeJsonAtomic(file, groupedSettings(next))
    return next
  })
}

/** 给页面看的设置：不含密钥明文。 */
export function publicSettings(settings, chatgptSub = null) {
  const key = settings.zhuqueKey
  return {
    style: settings.style ?? null,
    theme: settings.theme ?? null,
    uiSkin: settings.uiSkin,
    uiPalette: settings.uiPalette,
    fixedLines: settings.fixedLines,
    preflightWords: settings.preflightWords ?? [],
    brand: settings.brand,
    arkModel: settings.arkModel,
    arkKeySet: Boolean(settings.arkKey),
    coverProvider: settings.coverProvider,
    bailianModel: settings.bailianModel,
    bailianKeySet: Boolean(settings.bailianKey),
    minimaxModel: settings.minimaxModel,
    minimaxKeySet: Boolean(settings.minimaxKey),
    geminiModel: settings.geminiModel,
    geminiKeySet: Boolean(settings.geminiKey),
    geminiBaseUrl: settings.geminiBaseUrl,
    openaiModel: settings.openaiModel,
    openaiKeySet: Boolean(settings.openaiKey),
    openaiBaseUrl: settings.openaiBaseUrl,
    chatgptSubModel: settings.chatgptSubModel ?? CHATGPT_SUB_MODEL,
    chatgptSubLoggedIn: Boolean(chatgptSub?.loggedIn),
    chatgptSubEmail: typeof chatgptSub?.email === 'string' ? chatgptSub.email : '',
    compatBaseUrl: settings.compatBaseUrl ?? '',
    compatModel: settings.compatModel ?? '',
    compatCoverSize: settings.compatCoverSize ?? COMPAT_DEFAULT_SIZE,
    compatInlineSize: settings.compatInlineSize ?? COMPAT_DEFAULT_SIZE,
    compatEdits: settings.compatEdits === true,
    compatEditModel: settings.compatEditModel ?? '',
    compatExtraBody: settings.compatExtraBody ?? '',
    compatKeySet: Boolean(settings.compatKey),
    compatReady: Boolean(settings.compatKey && settings.compatModel && settings.compatBaseUrl),
    portraitUrl: settings.portraitUrl,
    persona: settings.persona ?? DEFAULT_PERSONA,
    portraitIsAuthorSample: settings.portraitUrl === AUTHOR_SAMPLE_PORTRAIT,
    cloudinary: {
      cloudName: settings.cloudinary?.cloudName ?? '',
      apiKey: settings.cloudinary?.apiKey ?? '',
      apiSecretSet: Boolean(settings.cloudinary?.apiSecret),
    },
    imageHost: settings.imageHost === 'r2' ? 'r2' : 'cloudinary',
    r2: {
      accountId: settings.r2?.accountId ?? '',
      accessKeyId: settings.r2?.accessKeyId ?? '',
      bucket: settings.r2?.bucket ?? '',
      publicBaseUrl: settings.r2?.publicBaseUrl ?? '',
      secretAccessKeySet: Boolean(settings.r2?.secretAccessKey),
    },
    mp: {
      name: settings.mp?.name ?? DEFAULT_MP.name,
      author: settings.mp?.author ?? DEFAULT_MP.author,
      appId: settings.mp?.appId ?? DEFAULT_MP.appId,
      appSecretSet: Boolean(settings.mp?.appSecret),
      headImg: settings.mp?.headImg ?? DEFAULT_MP.headImg,
    },
    zhuqueKeySet: Boolean(key),
    zhuqueKeyTail: key ? key.slice(-4) : '',
    zhuqueEndpoint: settings.zhuqueEndpoint,
    zhuqueEndpointDefault: settings.zhuqueEndpoint === DEFAULT_ENDPOINT,
    model: settings.model,
    modelSlots: settings.modelSlots ?? {},
  }
}

export async function readPublicSettings(root, settings = null) {
  const [resolved, chatgptSub] = await Promise.all([
    settings ? Promise.resolve(settings) : readSettings(root),
    readChatGPTSubStatus(root),
  ])
  return publicSettings(resolved, chatgptSub)
}

export async function hasImageProviderAuth(root, settings, provider = settings?.coverProvider, env = null) {
  const meta = Object.hasOwn(COVER_PROVIDER_META, provider) ? COVER_PROVIDER_META[provider] : null
  if (!meta) return false
  if (meta.authMode === 'subscription') {
    const status = await readChatGPTSubStatus(root)
    return Boolean(status.loggedIn)
  }
  const config = imageProviderConfig(settings, provider, env)
  if (!config.apiKey.trim()) return false
  if (provider === 'openai-compat') return Boolean(config.model.trim() && config.baseUrl.trim())
  return true
}

/**
 * 取出某个生图提供方的调用参数；环境变量优先于设置里的 Key 与地址。
 * compat 只在自定义接口时返回尺寸、额外参数与图生图开关，其他提供方为 null。
 */
export function imageProviderConfig(settings, provider = settings?.coverProvider, env = null) {
  const meta = Object.hasOwn(COVER_PROVIDER_META, provider) ? COVER_PROVIDER_META[provider] : null
  const envKey = env && meta?.envKey ? env[meta.envKey] : undefined
  const envBaseUrl = env && meta?.baseUrlEnvKey ? env[meta.baseUrlEnvKey] : undefined
  const apiKey = String(envKey ?? (meta?.keyField ? settings?.[meta.keyField] : '') ?? '')
  const model = String((meta?.modelField ? settings?.[meta.modelField] : '') ?? '')
  const baseUrl = String((typeof envBaseUrl === 'string' && envBaseUrl.trim() ? envBaseUrl.trim() : (meta?.baseUrlField ? settings?.[meta.baseUrlField] : '')) ?? '')
  if (provider !== 'openai-compat') return { apiKey, model, baseUrl, compat: null }
  let extraBody = {}
  try { extraBody = parseCompatExtraBody(settings?.compatExtraBody) } catch {}
  return {
    apiKey,
    model,
    baseUrl,
    compat: {
      coverSize: cleanCompatSize(settings?.compatCoverSize),
      inlineSize: cleanCompatSize(settings?.compatInlineSize),
      extraBody,
      edits: settings?.compatEdits === true,
      ...(settings?.compatEditModel ? { editModel: settings.compatEditModel } : {}),
    },
  }
}
