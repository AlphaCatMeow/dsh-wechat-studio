import React from 'react'
import { COMPAT_DEFAULT_SIZE, modelsFor, providerMeta } from '../src/cover-options.js'
import { AppearancePane } from './appearance-pane.jsx'
import { DEFAULT_UI_PALETTE, DEFAULT_UI_SKIN } from '../src/ui-skin-shared.js'
import { CompatModelPicker } from './compat-model-picker.jsx'
import { DialogIcon, RadioMark } from './model-dialog.jsx'
import { SlidingTabs, useDialogClose, useSlidingIndicator } from './motion.jsx'
import { BackupCard } from './backup-card.jsx'
import { SponsorCard } from './sponsor-dialog.jsx'
import { settingsEndpointUrls } from './chrome-model-dialog-model.js'
import { getHostBridge, getHostKind } from './runtime.js'
import {
  buildSettingsPatch,
  computeDirtyPages,
  computeReadinessSummary,
  countFixedLines,
  coverProviderMode,
  describeCoverSelectionStatus,
  describeImageHostStatus,
  firstDisplayChar,
  groupCoverProviders,
  parsePreflightTerms,
  pickCoverProviderForMode,
  resolveBrandPreview,
} from './settings-dialog-model.js'
import {
  beginChatGPTSubLogin,
  confirmAction,
  getState,
  copyText,
  getChatGPTSubStatus,
  listImageCompatModels,
  loadSettings,
  logoutChatGPTSub,
  saveSettings,
  setState,
  testChatGPTSub,
  testImageCompat,
  testWechat,
  testZhuque,
  toast,
  uploadPortrait,
  useStudio,
} from './state.js'

const COMPAT_SIZE_PATTERN = /^\d{2,5}x\d{2,5}$/

function validateExtraBody(text) {
  const raw = String(text ?? '').trim()
  if (!raw) return ''
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return '额外请求参数不是合法的 JSON。'
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return '额外请求参数需要是 JSON 对象，例如 {"watermark": false}。'
  if (Object.hasOwn(parsed, 'prompt')) return '额外请求参数里不能包含 prompt。'
  if (new TextEncoder().encode(raw).length > 4096) return '额外请求参数不能超过 4 KB。'
  return ''
}

function compatTestSummary(result) {
  if (result.unsupported) return '连接可用 · 该服务不提供模型列表'
  return `连接可用 · 返回 ${result.count} 个模型`
}

function SecretInput({ value, placeholder, onChange, disabled }) {
  const [revealed, setRevealed] = React.useState(false)
  const canToggle = Boolean(value)
  return (
    <div className="ws-st-secret">
      <input
        type={revealed && canToggle ? 'text' : 'password'}
        autoComplete="off"
        spellCheck={false}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={onChange}
      />
      {canToggle ? (
        <button
          type="button"
          className="ws-st-secret-toggle"
          disabled={disabled}
          aria-label={revealed ? '隐藏内容' : '显示内容'}
          title={revealed ? '隐藏' : '显示'}
          onClick={() => setRevealed(v => !v)}
        >
          <DialogIcon name={revealed ? 'eyeOff' : 'eye'} size={14} />
        </button>
      ) : null}
    </div>
  )
}

// 订阅生图提供方适配器注册表：新增订阅提供方时在此注册状态字段、登录/退出/测试方法与文案即可，
// 避免订阅详情面板与轮询逻辑硬编码绑定单一提供方。
const SUBSCRIPTION_ADAPTERS = {
  'chatgpt-sub': {
    loggedInField: 'chatgptSubLoggedIn',
    emailField: 'chatgptSubEmail',
    defaultModel: 'gpt-image-2.6-flare',
    sealFallback: 'C',
    accountFallback: 'ChatGPT 订阅账号',
    emptyTitle: '尚未登录 ChatGPT 账号',
    readyDesc: 'ChatGPT 订阅通道 · 独立于已有 API Key 配置',
    emptyDesc: '授权登录后即可直接生图，不修改任何 API Key',
    capabilityText: '文生图 · 人物与风格参考图',
    loginLabel: '登录 ChatGPT 账号',
    copyLinkToast: '已复制 ChatGPT 授权链接',
    loginFailText: '发起 ChatGPT 订阅登录失败，请重试。',
    authOpenedText: '已在浏览器中打开 ChatGPT 授权页，请完成登录后返回此窗口…',
    authManualText: '浏览器未能自动弹出授权页，请点击下方「打开授权页」或复制链接到浏览器完成登录。',
    timeoutText: '登录等待已超时，请重新点击「登录 ChatGPT 账号」。',
    logoutOkText: '已退出 ChatGPT 订阅账号。',
    formatLoggedInNotice: email => `已登录 ChatGPT 订阅账号${email ? `（${email}）` : ''}。`,
    riskText: '复用订阅登录通道，仅供个人低频交互使用，存在接口变更或账号风控风险；如需 100% 官方合规稳定，可',
    fallbackProvider: 'openai',
    fallbackLabel: '切换至 OpenAI API Key',
    proxyTitle: '代理环境说明（TUN 虚拟网卡模式）',
    proxyNote: '需要代理时，请在登录前开启代理软件的 TUN（虚拟网卡）模式。普通系统代理可能无法覆盖后端请求，导致网页授权后登录失败。',
    beginLogin: beginChatGPTSubLogin,
    getStatus: getChatGPTSubStatus,
    logout: logoutChatGPTSub,
    test: testChatGPTSub,
  },
}

const clearAppearancePreview = () => setState({ uiSkinPreview: null, uiPalettePreview: null })

export function SettingsDialog({ onOpenPlugin }) {
  const settings = useStudio(s => s.settings)
  const settingsError = useStudio(s => s.settingsError)
  const update = useStudio(s => s.update)
  const settingsPage = useStudio(s => s.settingsPage)
  const [page, setPage] = React.useState(settingsPage ?? 'appearance')
  const [cloudinary, setCloudinary] = React.useState({})
  const [imageHost, setImageHost] = React.useState(null)
  const [r2, setR2] = React.useState({})
  const [brand, setBrand] = React.useState({})
  const uiSkin = useStudio(s => s.uiSkinPreview ?? null)
  const uiPalette = useStudio(s => s.uiPalettePreview ?? null)
  React.useLayoutEffect(() => clearAppearancePreview, [])
  const [coverProvider, setCoverProvider] = React.useState(null)
  const [coverModels, setCoverModels] = React.useState({})
  const [coverKeys, setCoverKeys] = React.useState({})
  const [coverBaseUrls, setCoverBaseUrls] = React.useState({})
  const [compatDraft, setCompatDraft] = React.useState({})
  const [compatTest, setCompatTest] = React.useState(null)
  const [compatModels, setCompatModels] = React.useState(null)
  const [compatPickerOpen, setCompatPickerOpen] = React.useState(false)
  const compatPickerOpenRef = React.useRef(false)
  compatPickerOpenRef.current = compatPickerOpen
  const [extraBodyError, setExtraBodyError] = React.useState('')
  const [compatAdvOpen, setCompatAdvOpen] = React.useState(null)
  const [portraitUrl, setPortraitUrl] = React.useState(null)
  const [persona, setPersona] = React.useState({})
  const [portraitBusy, setPortraitBusy] = React.useState(false)
  // 预览只在上传成功或输入框失焦时更新，避免手输地址时每敲一个字就请求一次图片
  const [portraitPreview, setPortraitPreview] = React.useState(null)
  const [portraitPreviewFailed, setPortraitPreviewFailed] = React.useState(false)
  const portraitInput = React.useRef(null)
  const [key, setKey] = React.useState('')
  const [endpoint, setEndpoint] = React.useState(null)
  const [fixed, setFixed] = React.useState(null)
  const [preflightWords, setPreflightWords] = React.useState(null)
  const [test, setTest] = React.useState(null)
  const [mp, setMp] = React.useState(null)
  const [mpTest, setMpTest] = React.useState(null)
  const [subBusy, setSubBusy] = React.useState(null)
  const [subWaiting, setSubWaiting] = React.useState(null)
  const [subAuthUrl, setSubAuthUrl] = React.useState('')
  const [subNotice, setSubNotice] = React.useState(null)
  const [subTest, setSubTest] = React.useState(null)
  const [busy, setBusy] = React.useState(false)
  const [copiedContact, setCopiedContact] = React.useState(null)

  const formRef = React.useRef(null)
  const canvasRef = React.useRef(null)
  const copyTimerRef = React.useRef(null)
  const mountedRef = React.useRef(true)
  const uploadSeqRef = React.useRef(0)
  const doSaveRef = React.useRef(null)
  const lastCoverByModeRef = React.useRef({})

  React.useEffect(() => {
    mountedRef.current = true
    loadSettings()
    return () => {
      mountedRef.current = false
      uploadSeqRef.current += 1
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  const activeCoverProviderId = coverProvider ?? settings?.coverProvider ?? null
  const activePollProviderId = subWaiting?.provider ?? (SUBSCRIPTION_ADAPTERS[activeCoverProviderId] ? activeCoverProviderId : null)

  // 订阅登录中每 2 秒轮询一次登录态，并在窗口重新获得焦点时立即复查（上限 10.5 分钟，对齐回环窗口）。
  React.useEffect(() => {
    const adapter = activePollProviderId ? SUBSCRIPTION_ADAPTERS[activePollProviderId] : null
    if (!adapter || (page !== 'cover' && !subWaiting)) return undefined
    let active = true
    const probe = async () => {
      const status = await adapter.getStatus()
      if (!active || !mountedRef.current || !status) return
      if (status.loggedIn && subWaiting?.provider === activePollProviderId) {
        setSubWaiting(null)
        setSubAuthUrl('')
        setSubTest(null)
        setSubNotice({ provider: activePollProviderId, ok: true, text: adapter.formatLoggedInNotice(status.email) })
      } else if (subWaiting?.provider === activePollProviderId && Date.now() - subWaiting.since > 10.5 * 60 * 1000) {
        setSubWaiting(null)
        setSubAuthUrl('')
        setSubNotice({ provider: activePollProviderId, ok: false, text: adapter.timeoutText })
      }
    }
    if (subWaiting) void probe()
    const timer = subWaiting ? setInterval(() => { void probe() }, 2000) : null
    const onFocus = () => { void probe() }
    window.addEventListener('focus', onFocus)
    return () => {
      active = false
      if (timer) clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [page, activePollProviderId, subWaiting])

  const { closing, requestClose: finishClose } = useDialogClose(() => setState({ dialog: null, settingsPage: null }))
  const { containerRef: navRef, hasThumb: navHasThumb, thumbProps: navThumb } = useSlidingIndicator(settings ? page : '', { selector: 'button[aria-current="page"]' })

  // 从其他模块直达设置，或切到横向导航时，保持当前分类可见。
  const hasSettings = Boolean(settings)
  React.useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav || !hasSettings) return
    const reveal = () => nav.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    reveal()
    if (typeof ResizeObserver !== 'function') return
    const observer = new ResizeObserver(reveal)
    observer.observe(nav)
    return () => observer.disconnect()
  }, [page, hasSettings, navRef])

  const copyContact = async (id, text, message) => {
    const ok = await copyText(text, message)
    if (!ok) return
    setCopiedContact(id)
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => setCopiedContact(prev => (prev === id ? null : prev)), 1600)
  }

  const resetDrafts = React.useCallback(() => {
    uploadSeqRef.current += 1
    lastCoverByModeRef.current = {}
    setPortraitBusy(false)
    setCloudinary({})
    setImageHost(null)
    setR2({})
    setBrand({})
    clearAppearancePreview()
    setCoverProvider(null)
    setCoverModels({})
    setCoverKeys({})
    setCoverBaseUrls({})
    setCompatDraft({})
    setCompatTest(null)
    setCompatModels(null)
    setCompatPickerOpen(false)
    setExtraBodyError('')
    setCompatAdvOpen(null)
    setPortraitUrl(null)
    setPersona({})
    setPortraitPreview(null)
    setPortraitPreviewFailed(false)
    setKey('')
    setEndpoint(null)
    setFixed(null)
    setPreflightWords(null)
    setTest(null)
    setMp(null)
    setMpTest(null)
    setSubTest(null)
    setSubNotice(null)
    setSubAuthUrl('')
  }, [])

  const draft = React.useMemo(() => ({
    brand,
    uiSkin,
    uiPalette,
    coverProvider,
    coverModels,
    coverKeys,
    coverBaseUrls,
    compat: compatDraft,
    portraitUrl,
    persona,
    cloudinary,
    imageHost,
    r2,
    key,
    endpoint,
    fixed,
    preflightWords,
    mp,
  }), [brand, uiSkin, uiPalette, coverProvider, coverModels, coverKeys, coverBaseUrls, compatDraft, portraitUrl, persona, cloudinary, imageHost, r2, key, endpoint, fixed, preflightWords, mp])

  const dirtyPages = React.useMemo(() => computeDirtyPages(settings, draft), [settings, draft])
  const dirtySet = React.useMemo(() => new Set(dirtyPages), [dirtyPages])
  const hasChanges = dirtyPages.length > 0
  const close = React.useCallback(async () => {
    if (busy || getState().confirmDialog) return
    if (hasChanges && !await confirmAction('设置尚未保存。要放弃本次修改并关闭吗？', {
      title: '放弃设置修改？', confirmText: '放弃修改', cancelText: '继续编辑', danger: true,
    })) return
    finishClose()
  }, [busy, hasChanges, finishClose])

  const doSave = React.useCallback(async () => {
    if (!settings || busy) return
    const extraError = draft.compat?.extraBody !== undefined ? validateExtraBody(draft.compat.extraBody) : ''
    if (extraError) {
      setExtraBodyError(extraError)
      toast(extraError, true)
      return
    }
    // Chrome：火山 / 百炼 / OpenAI 生图结果图在通配子域名下，只能在保存的点击手势内申请可选权限
    const bridge = getHostKind() === 'chrome' ? getHostBridge() : null
    const resultOrigins = bridge?.imageResultOrigins?.[draft.coverProvider ?? settings.coverProvider] ?? []
    // 同一手势里一并申请自定义朱雀 endpoint / 生图 baseUrl 的域名（后台封面、插图任务无法再弹授权）
    const wanted = bridge ? [...resultOrigins, ...settingsEndpointUrls(settings, buildSettingsPatch(settings, draft))] : []
    const granted = wanted.length ? bridge.requestHostPermission(wanted) : null
    setBusy(true)
    if (granted && !(await granted.catch(() => false))) toast('没有获得生图 / 朱雀接口域名的授权，相关生成或检测可能失败；之后出现授权提示时可再次授权。', true)
    const ok = await saveSettings(buildSettingsPatch(settings, draft))
    if (!mountedRef.current) return
    setBusy(false)
    if (ok) finishClose()
  }, [busy, finishClose, draft, settings])

  doSaveRef.current = doSave

  const submit = async event => {
    event.preventDefault()
    await doSave()
  }

  // 打开时把焦点放进弹窗，关闭后还给原来的元素（仅挂载时运行一次，避免输入期间抢焦点）
  React.useEffect(() => {
    const previous = document.activeElement
    formRef.current?.focus({ preventScroll: true })
    return () => {
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [])

  // Escape 关闭、⌘S / Ctrl+S 保存与 Tab / Shift+Tab 焦点锁定
  React.useEffect(() => {
    const onKeyDown = event => {
      if (getState().confirmDialog || event.isComposing || event.keyCode === 229) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        if (compatPickerOpenRef.current) {
          setCompatPickerOpen(false)
          return
        }
        if (!busy) close()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        event.stopPropagation()
        void doSaveRef.current?.()
        return
      }
      if (event.key === 'Tab') {
        const box = formRef.current
        if (!box) return
        const focusables = [...box.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled):not([hidden]), textarea:not(:disabled), select:not(:disabled), summary')]
          .filter(el => el.offsetParent !== null)
        if (!focusables.length) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (!box.contains(document.activeElement) || document.activeElement === box) {
          event.preventDefault()
          ;(event.shiftKey ? last : first).focus()
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [busy, close])

  const switchPage = nextPage => {
    setPage(nextPage)
    if (canvasRef.current) canvasRef.current.scrollTo({ top: 0, behavior: 'auto' })
  }

  if (!settings) {
    return (
      <div className={`ws-scrim${closing ? ' is-closing' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
        <div ref={formRef} tabIndex={-1} className="ws-dialog ws-md-dialog ws-st-dialog" role="dialog" aria-modal="true" aria-label="设置">
          <header className="ws-md-head ws-st-head">
            <div className="ws-md-head-row">
              <div className="ws-md-heading">
                <h2 className="ws-md-title">设置</h2>
                <span className="ws-st-live"><span className="ws-md-dot is-muted" aria-hidden="true" /><span>{settingsError ? '配置读取失败' : '正在读取配置…'}</span></span>
              </div>
              <button type="button" className="ws-icon-btn ws-md-close" aria-label="关闭" onClick={close}><DialogIcon name="close" /></button>
            </div>
          </header>
          {settingsError ? (
            <div className="ws-center" role="alert">
              <p className="ws-muted">{settingsError}</p>
              <button type="button" className="ws-btn is-primary" onClick={() => void loadSettings()}>重新读取</button>
            </div>
          ) : <div className="ws-st-body ws-st-skeleton" aria-busy="true">
            <div className="ws-md-rail">
              <span className="ws-md-skel-bar is-short" />
              <span className="ws-md-skel-bar" />
              <span className="ws-md-skel-bar" />
              <span className="ws-md-skel-bar is-short" />
              <span className="ws-md-skel-bar" />
            </div>
            <div className="ws-st-canvas">
              <span className="ws-md-skel-head" />
              <span className="ws-md-skel-row" />
              <span className="ws-md-skel-row" />
              <span className="ws-md-skel-card" />
            </div>
          </div>}
          <footer className="ws-md-foot ws-st-foot">
            <span className="ws-st-foot-meta">{settingsError ? '本地设置未更改' : '正在读取本地设置…'}</span>
            <span className="ws-st-foot-acts">
              <button type="button" className="ws-btn" onClick={close}>关闭</button>
            </span>
          </footer>
        </div>
      </div>
    )
  }

  const providerValue = coverProvider ?? settings.coverProvider
  const pMeta = providerMeta(providerValue)
  const readiness = computeReadinessSummary(settings, { coverProvider: providerValue, portraitUrl })
  const portraitConfigured = readiness.byPage.persona
  const coverStatusBadge = describeCoverSelectionStatus(settings, {
    providerId: providerValue,
    modelId: coverModels[providerValue] ?? settings[pMeta.modelField],
    draftKey: coverKeys[providerValue] ?? '',
    draftBaseUrl: coverBaseUrls[providerValue] ?? '',
  })

  const hostValue = imageHost ?? settings.imageHost ?? 'cloudinary'
  const hostLink = hostValue === 'r2'
    ? { link: 'https://dash.cloudflare.com/?to=/:account/r2/overview', linkLabel: 'Cloudflare R2 控制台' }
    : { link: 'https://console.cloudinary.com/settings/api-keys', linkLabel: 'Cloudinary 控制台' }
  const pages = [
    { id: 'appearance', group: '偏好设置', title: '工作台外观', icon: 'grid', description: '切换模块查看效果。仅改变工作台外观，不影响文章排版。' },
    { id: 'brand', group: '账号与形象', title: '公众号品牌', icon: 'doc', description: '定制文章开头横幅与文末关注卡呈现的品牌标识。' },
    { id: 'persona', group: '账号与形象', title: 'IP 人物形象', icon: 'user', description: '设定封面出镜人物的参考照、性别、穿搭与外貌特征。', statusBadge: { tone: portraitConfigured ? 'ok' : 'muted', label: portraitConfigured ? '已设参考图' : '随机人物' } },
    {
      id: 'cover',
      group: '视觉与媒体',
      title: '生图模型',
      icon: 'spark',
      description: '配置封面、插图与图库精修所用的生图通道，支持官方 API、订阅账号或兼容接口。',
      ready: readiness.byPage.cover,
      statusBadge: coverStatusBadge,
    },
    { id: 'storage', group: '视觉与媒体', title: '图片图床', icon: 'upload', description: '接入 Cloudinary 或 Cloudflare R2，自动转存飞书插图与本地上传的参考照片。', ready: readiness.byPage.storage, statusBadge: describeImageHostStatus(settings, imageHost), ...hostLink },
    { id: 'quality', group: '质检与发布', title: '朱雀质检', icon: 'scan', description: '管理腾讯云 EdgeOne 检测密钥，以及检测前自动排除的固定文案。', ready: readiness.byPage.quality, link: 'https://console.cloud.tencent.com/edgeone', linkLabel: 'EdgeOne 控制台' },
    { id: 'preflight', group: '质检与发布', title: '发布体检', icon: 'shield', description: '配置本地发布体检的自定义提醒词，仅做人工复核提示，不阻断发布。' },
    { id: 'mp', group: '质检与发布', title: '公众号凭证', icon: 'key', description: '配置微信公众号 AppID 与 AppSecret，用于一键推送排版至草稿箱。', ready: readiness.byPage.mp, link: 'https://developers.weixin.qq.com/platform', linkLabel: '微信开发者平台' },
    { id: 'backup', group: '其他', title: '工作区备份与恢复', icon: 'upload', description: '把稿件、图库、风格与设置导出为 .zip，换机、重装或在 Chrome / DSH / Antigravity 之间迁移时一键恢复。' },
    { id: 'about', group: '其他', title: '关于', icon: 'info', description: '公众号成稿台的版本信息、作者交流与开源赞赏。' },
  ]

  const previewSkin = uiSkin ?? settings.uiSkin ?? DEFAULT_UI_SKIN
  const previewPalette = uiPalette ?? settings.uiPalette ?? DEFAULT_UI_PALETTE
  const isDefaultAppearance = previewSkin === DEFAULT_UI_SKIN && previewPalette === DEFAULT_UI_PALETTE
  const selected = pages.find(item => item.id === page) ?? pages[0]
  const dirtyTitleSummary = dirtyPages.map(id => pages.find(p => p.id === id)?.title).filter(Boolean).join('、')

  const brandAuthorValue = brand.author ?? settings.brand?.author ?? ''
  const brandSloganValue = brand.slogan ?? settings.brand?.slogan ?? ''
  const brandPreview = resolveBrandPreview({ author: brandAuthorValue, slogan: brandSloganValue })

  const endpointValue = endpoint ?? (settings.zhuqueEndpointDefault ? '' : settings.zhuqueEndpoint)
  const fixedValue = fixed ?? settings.fixedLines.join('\n')
  const fixedRuleCount = countFixedLines(fixedValue)
  const preflightWordsValue = preflightWords ?? (settings.preflightWords ?? []).join('\n')
  const parsedPreflightTerms = parsePreflightTerms(preflightWordsValue)

  const portraitValue = portraitUrl ?? settings.portraitUrl ?? ''
  const previewUrl = portraitPreview ?? settings.portraitUrl ?? ''
  const showPortraitPreview = /^https:\/\//.test(previewUrl) && !portraitPreviewFailed
  const updatePortraitPreview = value => { setPortraitPreview(value); setPortraitPreviewFailed(false) }
  const personaValue = { ...settings.persona, ...persona }
  const cloudReady = readiness.byPage.storage

  const pickPortraitFile = async file => {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { toast('照片不能超过 10 MB。', true); return }
    if (file.type === 'image/gif') { toast('参考照片请用 PNG、JPEG 或 WebP。', true); return }
    const seq = ++uploadSeqRef.current
    setPortraitBusy(true)
    try {
      const url = await uploadPortrait(file)
      if (!mountedRef.current || uploadSeqRef.current !== seq) return
      setPortraitUrl(url)
      updatePortraitPreview(url)
    } catch (err) {
      if (!mountedRef.current || uploadSeqRef.current !== seq) return
      toast(err.message, true)
    } finally {
      if (mountedRef.current && uploadSeqRef.current === seq) setPortraitBusy(false)
    }
  }

  const runTest = async () => {
    setTest({ running: true })
    setTest(await testZhuque({ zhuqueKey: key.trim(), zhuqueEndpoint: endpointValue }))
  }
  const runMpTest = async () => {
    setMpTest({ running: true })
    const curMp = mp ?? {}
    // 没填的项用已保存的值：和后端「填了就试新的，没填就试已保存的」约定对齐
    setMpTest(await testWechat({ mpAppId: curMp.appId?.trim() || undefined, mpAppSecret: curMp.appSecret?.trim() || undefined }))
  }
  const clearKey = async () => {
    if (await saveSettings({ zhuqueKey: '' })) { setKey(''); setTest(null) }
  }

  const subAdapter = SUBSCRIPTION_ADAPTERS[providerValue] ?? null
  const subLoggedIn = subAdapter ? Boolean(settings[subAdapter.loggedInField]) : false
  const subEmail = subAdapter ? (settings[subAdapter.emailField] || '') : ''
  const isSubWaitingHere = subWaiting?.provider === providerValue
  const visibleSubTest = subTest?.provider === providerValue ? subTest : null
  const visibleSubNotice = subNotice?.provider === providerValue ? subNotice : null
  const visibleSubAuthUrl = isSubWaitingHere ? subAuthUrl : ''

  const selectCoverProvider = nextId => {
    lastCoverByModeRef.current[coverProviderMode(nextId)] = nextId
    setCoverProvider(nextId)
  }

  const selectCoverMode = nextMode => {
    lastCoverByModeRef.current[coverProviderMode(providerValue)] = providerValue
    const target = pickCoverProviderForMode(nextMode, {
      settings,
      lastByMode: lastCoverByModeRef.current,
    })
    selectCoverProvider(target)
  }

  const stepListByArrow = (event, items, currentId, onPick) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    const idx = items.findIndex(item => item.id === currentId)
    if (idx < 0) return
    event.preventDefault()
    const nextIdx = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? items.length - 1
        : (idx + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length
    const next = items[nextIdx]
    if (!next) return
    onPick(next.id)
    const buttons = event.currentTarget.parentElement?.querySelectorAll('button[role="radio"], button[role="tab"]')
    buttons?.[nextIdx]?.focus()
  }

  const startSubLogin = async () => {
    if (!subAdapter) return
    const targetProvider = providerValue
    setSubBusy('login')
    setSubTest(null)
    setSubNotice(null)
    const res = await subAdapter.beginLogin()
    if (!mountedRef.current) return
    setSubBusy(null)
    if (!res?.ok || !res.url) {
      setSubNotice({ provider: targetProvider, ok: false, text: res?.error || subAdapter.loginFailText })
      return
    }
    setSubWaiting({ provider: targetProvider, since: Date.now() })
    setSubAuthUrl(res.url)
    const bridge = getHostBridge()
    let opened = false
    if (typeof bridge?.openExternalUrl === 'function') {
      try {
        await bridge.openExternalUrl(res.url)
        opened = true
      } catch {
        opened = Boolean(window.open(res.url, '_blank', 'noopener'))
      }
    } else {
      opened = Boolean(window.open(res.url, '_blank', 'noopener'))
    }
    if (!mountedRef.current) return
    setSubNotice({
      provider: targetProvider,
      ok: true,
      text: opened ? subAdapter.authOpenedText : subAdapter.authManualText,
    })
  }

  const doSubLogout = async () => {
    if (!subAdapter) return
    const targetProvider = providerValue
    setSubBusy('logout')
    setSubTest(null)
    setSubNotice(null)
    const res = await subAdapter.logout()
    if (!mountedRef.current) return
    setSubBusy(null)
    if (subWaiting?.provider === targetProvider) {
      setSubWaiting(null)
      setSubAuthUrl('')
    }
    if (res?.ok === false) {
      setSubNotice({ provider: targetProvider, ok: false, text: res.error || '退出登录失败，请重试。' })
      return
    }
    setSubNotice({ provider: targetProvider, ok: true, text: subAdapter.logoutOkText })
  }

  const runSubTest = async () => {
    if (!subAdapter) return
    const targetProvider = providerValue
    setSubTest({ provider: targetProvider, running: true })
    setSubNotice(null)
    const res = await subAdapter.test()
    if (!mountedRef.current) return
    setSubTest(res ? { ...res, provider: targetProvider } : null)
  }

  const activeCoverModels = modelsFor(providerValue)
  const currentCoverModel = coverModels[providerValue] ?? settings[pMeta.modelField]
  const compatBaseUrlValue = coverBaseUrls['openai-compat'] ?? settings.compatBaseUrl ?? ''
  const compatModelValue = coverModels['openai-compat'] ?? settings.compatModel ?? ''
  const compatCoverSizeValue = compatDraft.coverSize ?? settings.compatCoverSize ?? ''
  const compatInlineSizeValue = compatDraft.inlineSize ?? settings.compatInlineSize ?? ''
  const compatEditsValue = compatDraft.edits ?? settings.compatEdits === true
  const compatExtraBodyValue = compatDraft.extraBody ?? settings.compatExtraBody ?? ''
  const compatCoverTrim = compatCoverSizeValue.trim()
  const compatInlineTrim = compatInlineSizeValue.trim()
  const compatSizeInvalid = [compatCoverTrim, compatInlineTrim].some(value => value && !COMPAT_SIZE_PATTERN.test(value.toLowerCase()))
  const compatSizesCustom = compatCoverTrim !== COMPAT_DEFAULT_SIZE || compatInlineTrim !== COMPAT_DEFAULT_SIZE
  const compatHasExtra = Boolean(compatExtraBodyValue.trim())
  const compatAdvExpanded = Boolean(compatSizeInvalid || extraBodyError || (compatAdvOpen ?? (compatHasExtra || compatSizesCustom)))
  const compatSizeSummary = !compatCoverTrim && !compatInlineTrim
    ? '不传 size'
    : compatCoverTrim === compatInlineTrim
      ? (compatCoverTrim === COMPAT_DEFAULT_SIZE ? `默认 ${COMPAT_DEFAULT_SIZE}` : compatCoverTrim)
      : `封面 ${compatCoverTrim || '不传'} / 插图 ${compatInlineTrim || '不传'}`
  const compatAdvMeta = compatHasExtra ? `${compatSizeSummary} · 含额外参数` : compatSizeSummary
  const compatDraftKey = (coverKeys['openai-compat'] ?? '').trim()
  const compatCanQuery = Boolean(compatBaseUrlValue.trim() && (compatDraftKey || settings.compatKeySet))
  const compatQuery = () => ({
    compatBaseUrl: compatBaseUrlValue.trim() || undefined,
    compatKey: compatDraftKey || undefined,
    compatModel: compatModelValue.trim() || undefined,
  })
  const runCompatTest = async () => {
    setCompatTest({ running: true })
    const result = await testImageCompat(compatQuery())
    if (mountedRef.current) setCompatTest(result)
  }
  const pullCompatModels = async () => {
    setCompatModels(prev => ({ ...(prev ?? {}), running: true, error: '' }))
    const result = await listImageCompatModels(compatQuery())
    if (!mountedRef.current) return
    if (result?.error) {
      setCompatModels({ models: [], error: result.error })
      setCompatPickerOpen(false)
      return
    }
    const models = result.models ?? []
    setCompatModels({ models, unsupported: Boolean(result.unsupported) })
    if (models.length) setCompatPickerOpen(true)
  }
  const mpNameValue = mp?.name ?? settings.mp?.name ?? ''
  const mpAuthorValue = mp?.author ?? settings.mp?.author ?? ''
  const mpAppIdValue = mp?.appId ?? settings.mp?.appId ?? ''
  const showMpCard = Boolean(settings.mp?.headImg || mpTest?.nickname || mpNameValue.trim() || mpAppIdValue.trim())

  const selectedBadge = selected.statusBadge
    ?? (selected.ready !== undefined ? { tone: selected.ready ? 'ok' : 'muted', label: selected.ready ? '已配置' : '未配置' } : null)
  const selectedBadgeTone = selectedBadge?.tone ?? (selectedBadge?.ok ? 'ok' : 'muted')
  const selectedBadgeDot = selectedBadgeTone === 'pending' ? 'is-pinned' : selectedBadgeTone === 'ok' ? 'is-ok' : 'is-muted'

  return (
    <div
      className={`ws-scrim${closing ? ' is-closing' : ''}`}
      onMouseDown={e => { if (e.target === e.currentTarget && !busy) close() }}
    >
      <form
        ref={formRef}
        tabIndex={-1}
        className="ws-dialog ws-md-dialog ws-st-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="设置"
        onSubmit={submit}
      >
        {/* 顶栏：衬线标题 + 能力就绪/修改状态 + 还原与关闭 */}
        <header className="ws-md-head ws-st-head">
          <div className="ws-md-head-row">
            <div className="ws-md-heading">
              <h2 className="ws-md-title">设置</h2>
              {hasChanges ? (
                <span className="ws-st-live is-dirty">
                  <span className="ws-md-dot is-pinned" aria-hidden="true" />
                  <span>{dirtyPages.length} 项分类有未保存修改</span>
                </span>
              ) : (
                <span className="ws-st-live">
                  <span className={`ws-md-dot ${readiness.readyCount === readiness.totalCount ? 'is-ok' : 'is-muted'}`} aria-hidden="true" />
                  <span>已就绪 <b>{readiness.readyCount}/{readiness.totalCount}</b> 项外部能力</span>
                </span>
              )}
            </div>
            <div className="ws-md-head-acts">
              {hasChanges ? (
                <button type="button" className="ws-md-reset-btn" disabled={busy} onClick={async () => {
                  if (await confirmAction('要还原所有分类的未保存修改吗？', {
                    title: '还原所有修改？', confirmText: '全部还原', cancelText: '继续编辑', danger: true,
                  })) resetDrafts()
                }}>
                  <DialogIcon name="undo" size={13} />
                  <span>还原修改</span>
                </button>
              ) : null}
              <button type="button" className="ws-icon-btn ws-md-close" aria-label="关闭" disabled={busy} onClick={close}>
                <DialogIcon name="close" size={15} />
              </button>
            </div>
          </div>
        </header>

        {/* 主体：左温润档案索引栏 + 右编辑工坊画布 */}
        <div className="ws-st-body">
          <nav
            ref={navRef}
            className={`ws-md-rail ws-st-nav ws-seg-host${navHasThumb ? ' has-thumb' : ''}`}
            aria-label="设置分类"
          >
            <span {...navThumb} className={`${navThumb.className} ws-md-rail-thumb`} />
            {pages.map((item, index) => {
              const isDirty = dirtySet.has(item.id)
              return (
                <React.Fragment key={item.id}>
                  {index === 0 || pages[index - 1].group !== item.group
                    ? <span className="ws-st-nav-group">{item.group}</span> : null}
                  <button
                    type="button"
                    className={`ws-md-rail-item ws-st-nav-item${page === item.id ? ' is-on' : ''}`}
                    aria-current={page === item.id ? 'page' : undefined}
                    onClick={() => switchPage(item.id)}
                  >
                    <span className="ws-st-nav-ico" aria-hidden="true"><DialogIcon name={item.icon} size={14} /></span>
                    <span className="ws-md-rail-name">{item.title}</span>
                    {isDirty ? (
                      <span className="ws-st-nav-dot is-dirty" title="有未保存修改" aria-label="有未保存修改" />
                    ) : item.id === 'about' && update ? (
                      <span className="ws-st-nav-badge" aria-label={`发现新版本 v${update.latest}`}>新版本</span>
                    ) : item.ready === true ? (
                      <span className="ws-st-nav-dot is-ready" title="已配置" aria-hidden="true" />
                    ) : null}
                  </button>
                </React.Fragment>
              )
            })}
          </nav>

          <div ref={canvasRef} className="ws-st-canvas">
            {/* 分类抬头 */}
            <div key={page} className="ws-st-page-head ws-view-enter">
              <div className="ws-st-page-top">
                <h3>{selected.title}</h3>
                <div className="ws-st-page-meta">
                  {page === 'appearance' && (
                    <button type="button" className="ws-look-link" disabled={busy || isDefaultAppearance}
                      title="恢复默认风格和配色"
                      onClick={() => setState({ uiSkinPreview: DEFAULT_UI_SKIN, uiPalettePreview: DEFAULT_UI_PALETTE })}>
                      <DialogIcon name="refresh" size={13} />恢复默认
                    </button>
                  )}
                  {selectedBadge ? (
                    <span className={`ws-st-pill is-${selectedBadgeTone}`} title={selectedBadge.label}>
                      <i className={`ws-md-dot ${selectedBadgeDot}`} aria-hidden="true" />
                      <span>{selectedBadge.label}</span>
                    </span>
                  ) : null}
                  {selected.link ? (
                    <a className="ws-st-ext-link" href={selected.link} target="_blank" rel="noreferrer">
                      <span>{selected.linkLabel}</span>
                      <DialogIcon name="arrowUpRight" size={12} />
                    </a>
                  ) : null}
                </div>
              </div>
              <p className="ws-st-page-desc">{selected.description}</p>
            </div>

            {page === 'appearance' && (
              <AppearancePane skin={previewSkin} palette={previewPalette} busy={busy}
                onSkin={uiSkinPreview => setState({ uiSkinPreview })}
                onPalette={uiPalettePreview => setState({ uiPalettePreview })} />
            )}

            {/* 1. 公众号品牌 */}
            <fieldset className="ws-st-pane" hidden={page !== 'brand'}>
              <div className="ws-st-section">
                <label className="ws-st-field">
                  <span className="ws-st-label">
                    <span>账号名称</span>
                    <span className="ws-st-counter">{brandAuthorValue.length} / 32</span>
                  </span>
                  <input
                    value={brandAuthorValue}
                    maxLength={32}
                    placeholder="留空保存可恢复默认名称"
                    onChange={e => setBrand({ ...brand, author: e.target.value })}
                  />
                </label>
                <label className="ws-st-field">
                  <span className="ws-st-label">
                    <span>Slogan</span>
                    <span className="ws-st-counter">{brandSloganValue.length} / 80</span>
                  </span>
                  <input
                    value={brandSloganValue}
                    maxLength={80}
                    placeholder="留空保存可恢复默认 Slogan"
                    onChange={e => setBrand({ ...brand, slogan: e.target.value })}
                  />
                </label>
              </div>

              {/* 实时排版样张预览 */}
              <div className="ws-st-specimen" aria-label="实时样张预览">
                <div className="ws-st-specimen-head">
                  <span>实时样张预览</span>
                  <span>{brandPreview.isDefaultAuthor || brandPreview.isDefaultSlogan ? '含默认兜底文案' : '已实时同步输入'}</span>
                </div>
                <div className="ws-st-specimen-grid">
                  <div className="ws-st-banner-mock">
                    <span className="ws-st-mock-kicker">开头横幅</span>
                    <div className="ws-st-banner-strip">
                      <span className="ws-st-banner-rule" aria-hidden="true" />
                      <div className="ws-st-banner-copy">
                        <strong>{brandPreview.author}</strong>
                        <span>{brandPreview.slogan}</span>
                      </div>
                    </div>
                  </div>
                  <div className="ws-st-card-mock">
                    <span className="ws-st-mock-kicker">文末关注卡</span>
                    <div className="ws-st-follow-card">
                      {settings.mp?.headImg ? (
                        <img className="ws-st-follow-avatar" src={settings.mp.headImg} alt="" referrerPolicy="no-referrer" />
                      ) : (
                        <span className="ws-st-follow-seal" aria-hidden="true">{brandPreview.monogram}</span>
                      )}
                      <div className="ws-st-follow-copy">
                        <strong>{brandPreview.author}</strong>
                        <span>{brandPreview.slogan}</span>
                      </div>
                      <span className="ws-st-follow-btn" aria-hidden="true">关注</span>
                    </div>
                  </div>
                </div>
                <p className="ws-st-note">清空字段并保存即可恢复插件内置默认文案。</p>
              </div>
            </fieldset>

            {/* 2. IP 人物形象 */}
            <fieldset className="ws-st-pane" hidden={page !== 'persona'}>
              <div className="ws-st-portrait-stage">
                <div className={`ws-st-portrait-frame${showPortraitPreview ? ' has-img' : ''}`}>
                  {showPortraitPreview ? (
                    <img
                      src={previewUrl}
                      alt="IP 人物参考图预览"
                      referrerPolicy="no-referrer"
                      onError={() => setPortraitPreviewFailed(true)}
                    />
                  ) : (
                    <span className="ws-st-portrait-empty" aria-hidden="true">
                      <DialogIcon name="user" size={22} />
                      <span>{portraitPreviewFailed ? '无法预览' : '未设参考图'}</span>
                    </span>
                  )}
                </div>
                <div className="ws-st-portrait-controls">
                  <label className="ws-st-field">
                    <span className="ws-st-label"><span>参考图地址（HTTPS）</span></span>
                    <input
                      type="url"
                      spellCheck={false}
                      value={portraitValue}
                      placeholder="https://…/portrait.png，留空则随机生成人物"
                      onChange={e => setPortraitUrl(e.target.value)}
                      onBlur={e => updatePortraitPreview(e.target.value.trim())}
                    />
                  </label>
                  <div className="ws-st-portrait-acts">
                    <button
                      type="button"
                      className="ws-btn ws-st-btn"
                      disabled={!cloudReady || portraitBusy}
                      onClick={() => portraitInput.current?.click()}
                    >
                      <DialogIcon name="upload" size={13} />
                      <span>{portraitBusy ? '正在上传…' : '上传本地照片'}</span>
                    </button>
                    {portraitValue.trim() ? (
                      <button
                        type="button"
                        className="ws-st-ghost-btn"
                        disabled={portraitBusy}
                        onClick={() => { setPortraitUrl(''); updatePortraitPreview('') }}
                      >
                        清空
                      </button>
                    ) : null}
                    <input
                      ref={portraitInput}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      hidden
                      onChange={e => { void pickPortraitFile(e.target.files?.[0]); e.target.value = '' }}
                    />
                  </div>
                  <p className="ws-st-note">
                    {portraitPreviewFailed
                      ? <span className="ws-st-text-bad">该图片地址无法打开，请检查是否公网可访问。</span>
                      : cloudReady
                        ? '建议上传清晰正脸半身照（可看清上衣），上传后自动转存至图床。'
                        : '本地上传需先在「图片图床」配置图床；也可以直接粘贴公网图片地址。'}
                  </p>
                </div>
              </div>

              {portraitUrl === null && settings.portraitIsAuthorSample ? (
                <div className="ws-md-alert is-subtle" role="status">
                  <span>当前参考图仍是插件作者的示例照片。如果你不是作者本人，请换成自己的照片，或点右侧「清空」。</span>
                </div>
              ) : null}

              <div className="ws-st-section">
                <div className="ws-st-field">
                  <span className="ws-st-label"><span>人物性别</span></span>
                  <SlidingTabs activeKey={personaValue.gender} className="ws-st-seg" role="radiogroup" aria-label="人物性别">
                    {[
                      { id: 'auto', label: '自动 · 按参考图' },
                      { id: 'male', label: '男' },
                      { id: 'female', label: '女' },
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={personaValue.gender === opt.id}
                        className={personaValue.gender === opt.id ? 'is-on' : ''}
                        onClick={() => setPersona({ ...persona, gender: opt.id })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </SlidingTabs>
                </div>

                <div className="ws-st-field">
                  <span className="ws-st-label"><span>服装来源</span></span>
                  <SlidingTabs activeKey={personaValue.outfit} className="ws-st-seg" role="radiogroup" aria-label="服装来源">
                    {[
                      { id: 'photo', label: '沿用参考图衣服' },
                      { id: 'simple', label: '简约纯色上衣' },
                      { id: 'custom', label: '自定义描述' },
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={personaValue.outfit === opt.id}
                        className={personaValue.outfit === opt.id ? 'is-on' : ''}
                        onClick={() => setPersona({ ...persona, outfit: opt.id })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </SlidingTabs>
                  <p className="ws-st-note">半身照推荐「沿用参考图衣服」；若只传了大头头像，选「简约纯色上衣」更稳。</p>
                </div>

                {personaValue.outfit === 'custom' ? (
                  <label className="ws-st-field">
                    <span className="ws-st-label">
                      <span>服装描述</span>
                      <span className="ws-st-counter">{(personaValue.outfitText ?? '').length} / 300</span>
                    </span>
                    <textarea
                      rows={3}
                      maxLength={300}
                      value={personaValue.outfitText}
                      placeholder="例如：午夜绿（#004953）宽松华夫格短袖 Polo，落肩，领口敞开"
                      onChange={e => setPersona({ ...persona, outfitText: e.target.value })}
                    />
                  </label>
                ) : null}

                <label className="ws-st-field">
                  <span className="ws-st-label">
                    <span>外貌补充</span>
                    <span className="ws-st-counter">{(personaValue.appearance ?? '').length} / 120</span>
                  </span>
                  <input
                    maxLength={120}
                    value={personaValue.appearance}
                    placeholder="例如：短黑发，戴细黑框眼镜（无参考图或羊毛毡风格时生效）"
                    onChange={e => setPersona({ ...persona, appearance: e.target.value })}
                  />
                </label>
              </div>
            </fieldset>

            {/* 3. 生图模型 */}
            <fieldset className="ws-st-pane ws-st-cover-pane" hidden={page !== 'cover'}>
              {(() => {
                const groups = groupCoverProviders()
                // Chrome 扩展没有本地 OAuth 回调，不提供 ChatGPT 订阅生图
                if (getHostKind() === 'chrome') groups.subscription = groups.subscription.filter(item => item.id !== 'chatgpt-sub')
                const activeMode = coverProviderMode(providerValue)
                const readyApiCount = groups.api.filter(item => Boolean(settings[providerMeta(item.id).keySetField])).length
                const readySubCount = groups.subscription.filter(item => Boolean(settings[providerMeta(item.id).keySetField])).length
                const readyCustomCount = groups.custom.filter(item => Boolean(settings[providerMeta(item.id).keySetField])).length
                const modes = [
                  {
                    id: 'api',
                    label: '官方 API',
                    icon: 'key',
                    ready: readyApiCount > 0,
                    meta: `${readyApiCount}/${groups.api.length}`,
                  },
                  ...(groups.subscription.length ? [{
                    id: 'subscription',
                    label: '账号订阅',
                    icon: 'spark',
                    ready: readySubCount > 0,
                    meta: readySubCount > 0 ? '已登录' : '',
                  }] : []),
                  ...(groups.custom.length ? [{
                    id: 'custom',
                    label: '自定义接口',
                    icon: 'link',
                    ready: readyCustomCount > 0,
                    meta: readyCustomCount > 0 ? '已就绪' : '',
                  }] : []),
                ]

                const renderVendorStrip = (items, ariaLabel) => (
                  <SlidingTabs
                    activeKey={page === 'cover' ? providerValue : ''}
                    mode="underline"
                    underlineOffset={-2}
                    className="ws-st-vendor-strip"
                    thumbClassName="ws-st-vendor-bar"
                    role="radiogroup"
                    aria-label={ariaLabel}
                  >
                    {items.map(item => {
                      const meta = providerMeta(item.id)
                      const ready = Boolean(settings[meta.keySetField])
                      const active = providerValue === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`ws-st-vendor-tab${active ? ' is-on' : ''}${ready ? ' is-ready' : ''}`}
                          onClick={() => selectCoverProvider(item.id)}
                          onKeyDown={event => stepListByArrow(event, items, providerValue, selectCoverProvider)}
                        >
                          <span className="ws-st-vendor-name">{item.name}</span>
                          {ready ? (
                            <span
                              className="ws-st-provider-dot"
                              title={meta.authMode === 'subscription' ? '已登录订阅账号' : '已配置 API Key'}
                              aria-label={meta.authMode === 'subscription' ? '已登录' : '已配置'}
                            />
                          ) : null}
                        </button>
                      )
                    })}
                  </SlidingTabs>
                )

                return (
                  <>
                    {/* 一级切换：三种生图接入范式（免平铺三组堆叠挤占首屏） */}
                    <SlidingTabs
                      activeKey={page === 'cover' ? activeMode : ''}
                      className="ws-st-mode-bar"
                      role="tablist"
                      aria-label="生图接入方式"
                    >
                      {modes.map(mode => {
                        const on = activeMode === mode.id
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            className={`ws-st-mode-tab${on ? ' is-on' : ''}`}
                            onClick={() => selectCoverMode(mode.id)}
                            onKeyDown={event => stepListByArrow(event, modes, activeMode, selectCoverMode)}
                          >
                            <DialogIcon name={mode.icon} size={13} />
                            <span className="ws-st-mode-label">{mode.label}</span>
                            {mode.ready ? <span className="ws-st-mode-dot" aria-hidden="true" /> : null}
                            {mode.meta ? <span className="ws-st-mode-meta">{mode.meta}</span> : null}
                          </button>
                        )
                      })}
                    </SlidingTabs>

                    {/* 二级工坊活页：按所选接入方式直接展开对应配置舞台 */}
                    {activeMode === 'subscription' ? (
                      <div key={providerValue} className="ws-st-sub-stage ws-view-enter">
                        {groups.subscription.length > 1 ? (
                          <div className="ws-st-folio is-strip-only">
                            {renderVendorStrip(groups.subscription, '账号订阅提供方')}
                          </div>
                        ) : null}
                        {subAdapter ? (
                          <>
                            <div className={`ws-st-sub-pass${subLoggedIn ? ' is-ready' : ''}`}>
                              <div className="ws-st-sub-pass-head">
                                <span className={`ws-st-sub-seal${subLoggedIn ? ' is-on' : ''}`} aria-hidden="true">
                                  {subLoggedIn
                                    ? firstDisplayChar(subEmail, subAdapter.sealFallback).toUpperCase()
                                    : <DialogIcon name="user" size={16} />}
                                </span>
                                <div className="ws-st-sub-ident">
                                  <strong>
                                    {subLoggedIn
                                      ? (subEmail || subAdapter.accountFallback)
                                      : subAdapter.emptyTitle}
                                  </strong>
                                  <span>{subLoggedIn ? subAdapter.readyDesc : subAdapter.emptyDesc}</span>
                                </div>
                                <span className={`ws-st-pill ${subLoggedIn ? 'is-ok' : 'is-muted'}`}>
                                  <i className={`ws-md-dot ${subLoggedIn ? 'is-ok' : 'is-muted'}`} aria-hidden="true" />
                                  <span>{subLoggedIn ? '已登录' : '未登录'}</span>
                                </span>
                              </div>

                              <dl className="ws-st-sub-specs">
                                <div>
                                  <dt>固定模型</dt>
                                  <dd><code>{currentCoverModel || subAdapter.defaultModel}</code></dd>
                                </div>
                                <div>
                                  <dt>通道能力</dt>
                                  <dd>{subAdapter.capabilityText}</dd>
                                </div>
                              </dl>

                              <div className="ws-st-sub-pass-foot">
                                <div className="ws-st-action-bar">
                                  {!subLoggedIn ? (
                                    <button
                                      type="button"
                                      className="ws-btn is-primary ws-st-btn"
                                      disabled={busy || Boolean(subBusy)}
                                      onClick={startSubLogin}
                                    >
                                      {subBusy === 'login' ? '正在打开授权页…' : isSubWaitingHere ? '重新打开授权页' : subAdapter.loginLabel}
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    className="ws-btn ws-st-btn"
                                    disabled={busy || Boolean(subBusy) || visibleSubTest?.running}
                                    onClick={runSubTest}
                                  >
                                    {visibleSubTest?.running ? '正在测试…' : '测试连接'}
                                  </button>
                                  {visibleSubTest?.ok ? (
                                    <span className="ws-st-receipt is-ok">
                                      <DialogIcon name="check" size={13} />
                                      <span>连接就绪{visibleSubTest.email ? ` · ${visibleSubTest.email}` : ''}</span>
                                    </span>
                                  ) : null}
                                </div>

                                {subLoggedIn ? (
                                  <button
                                    type="button"
                                    className="ws-st-ghost-btn is-bad"
                                    disabled={busy || Boolean(subBusy)}
                                    onClick={doSubLogout}
                                  >
                                    {subBusy === 'logout' ? '正在退出…' : '退出登录'}
                                  </button>
                                ) : null}
                              </div>

                              {visibleSubTest?.error || visibleSubNotice || (visibleSubAuthUrl && !subLoggedIn) ? (
                                <div className="ws-st-sub-feedback">
                                  {visibleSubTest?.error ? <p className="ws-st-text-bad">{visibleSubTest.error}</p> : null}
                                  {visibleSubNotice ? (
                                    <p className={visibleSubNotice.ok ? 'ws-st-note' : 'ws-st-text-bad'} role="status">{visibleSubNotice.text}</p>
                                  ) : null}
                                  {visibleSubAuthUrl && !subLoggedIn ? (
                                    <div className="ws-st-action-bar">
                                      <a className="ws-st-ext-link" href={visibleSubAuthUrl} target="_blank" rel="noreferrer">
                                        <span>打开授权页</span>
                                        <DialogIcon name="arrowUpRight" size={12} />
                                      </a>
                                      <button
                                        type="button"
                                        className="ws-st-ghost-btn"
                                        onClick={() => void copyText(visibleSubAuthUrl, subAdapter.copyLinkToast)}
                                      >
                                        复制授权链接
                                      </button>
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>

                            <div className="ws-st-sub-footnotes">
                              <div className="ws-st-sub-advisory" role="note">
                                <DialogIcon name="alert" size={13} />
                                <p>
                                  <strong>风险提示：</strong>{subAdapter.riskText}
                                  {subAdapter.fallbackProvider ? (
                                    <button
                                      type="button"
                                      className="ws-st-inline-link"
                                      onClick={() => selectCoverProvider(subAdapter.fallbackProvider)}
                                    >
                                      {subAdapter.fallbackLabel}
                                    </button>
                                  ) : null}
                                  。
                                </p>
                              </div>

                              {subAdapter.proxyNote ? (
                                <details className="ws-st-fold">
                                  <summary>{subAdapter.proxyTitle}</summary>
                                  <div className="ws-st-fold-body">
                                    <p className="ws-st-note">{subAdapter.proxyNote}</p>
                                  </div>
                                </details>
                              ) : null}
                            </div>
                          </>
                        ) : (
                          <div className="ws-st-callout">
                            <strong>{pMeta.name}</strong>
                            <p>暂未注册该订阅提供方的登录适配器，请先注册后再使用。</p>
                          </div>
                        )}
                      </div>
                    ) : activeMode === 'custom' ? (
                      <div key={providerValue} className="ws-st-folio ws-view-enter">
                        <div className="ws-st-folio-head is-tinted">
                          <div className="ws-st-folio-ident">
                            <strong>OpenAI 兼容接口</strong>
                            <span>任意 /images/generations 同步生图服务（硅基流动、中转站、本机等）</span>
                          </div>
                          <span className={`ws-st-pill ${settings.compatReady ? 'is-ok' : 'is-muted'}`}>
                            <i className={`ws-md-dot ${settings.compatReady ? 'is-ok' : 'is-muted'}`} aria-hidden="true" />
                            <span>{settings.compatReady ? '已就绪' : settings.compatKeySet ? '待补全' : '未配置'}</span>
                          </span>
                        </div>

                        <div className="ws-st-folio-body">
                          <div className="ws-st-section">
                            <label className="ws-st-field">
                              <span className="ws-st-label">
                                <span>接口地址</span>
                                <span className="ws-st-counter">通常以 /v1 结尾</span>
                              </span>
                              <input
                                type="url"
                                spellCheck={false}
                                disabled={busy}
                                value={compatBaseUrlValue}
                                placeholder="例如 https://api.siliconflow.cn/v1"
                                onChange={e => { setCoverBaseUrls(prev => ({ ...prev, [providerValue]: e.target.value })); setCompatTest(null) }}
                              />
                            </label>

                            <label className="ws-st-field">
                              <span className="ws-st-label">
                                <span>API Key</span>
                                {settings.compatKeySet ? <span className="ws-st-saved-tag">已保存密钥</span> : null}
                              </span>
                              <SecretInput
                                value={coverKeys[providerValue] ?? ''}
                                disabled={busy}
                                placeholder={settings.compatKeySet ? '已保存，留空保持不变' : pMeta.keyPlaceholder}
                                onChange={e => { setCoverKeys(prev => ({ ...prev, [providerValue]: e.target.value })); setCompatTest(null) }}
                              />
                            </label>

                            <div className="ws-st-field">
                              <span className="ws-st-label">
                                <label htmlFor="ws-st-compat-model">模型</label>
                                <span className="ws-st-counter">
                                  {compatModels?.models?.length ? `已拉取 ${compatModels.models.length} 个，点击选择或手填` : '原样发给接口'}
                                </span>
                              </span>
                              <CompatModelPicker
                                id="ws-st-compat-model"
                                value={compatModelValue}
                                models={compatModels?.models ?? []}
                                running={Boolean(compatModels?.running)}
                                canPull={compatCanQuery}
                                disabled={busy}
                                open={compatPickerOpen}
                                onOpenChange={setCompatPickerOpen}
                                onChange={nextValue => { setCoverModels(prev => ({ ...prev, [providerValue]: nextValue })); setCompatTest(null) }}
                                onPull={pullCompatModels}
                              />
                              {compatModels?.unsupported ? <p className="ws-st-note">这个服务没有提供模型列表接口，请照服务文档手动填写模型名。</p> : null}
                              {compatModels?.error ? <p className="ws-st-text-bad">{compatModels.error}</p> : null}
                            </div>
                          </div>

                          <div className="ws-st-folio-rule" />

                          <div className="ws-st-section">
                            <div className="ws-st-switch-row">
                              <span className="ws-st-switch-text">
                                <b id="ws-st-compat-edits">支持图生图</b>
                                <span>开启后，人物参考图、风格参考图和图库精修会发到 /images/edits；服务不支持时请保持关闭。</span>
                              </span>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={compatEditsValue}
                                aria-labelledby="ws-st-compat-edits"
                                className="ws-lp-switch"
                                disabled={busy}
                                onClick={() => setCompatDraft(prev => ({ ...prev, edits: !compatEditsValue }))}
                              >
                                <span aria-hidden="true" />
                              </button>
                            </div>

                            {compatEditsValue && (
                              <label className="ws-st-field">
                                <span className="ws-st-label">编辑模型（可选）</span>
                                <input type="text" spellCheck={false} maxLength={200} disabled={busy}
                                  value={compatDraft.editModel ?? settings.compatEditModel ?? ''}
                                  placeholder="留空沿用生图模型"
                                  onChange={e => setCompatDraft(prev => ({ ...prev, editModel: e.target.value }))} />
                              </label>
                            )}

                            <details
                              className="ws-st-fold"
                              open={compatAdvExpanded}
                              onToggle={e => setCompatAdvOpen(e.currentTarget.open)}
                            >
                              <summary>
                                <span>高级 · 请求尺寸与额外参数</span>
                                <span className="ws-st-fold-meta">{compatAdvMeta}</span>
                              </summary>
                              <div className="ws-st-fold-body">
                                <div className="ws-st-grid-2">
                                  <label className="ws-st-field">
                                    <span className="ws-st-label"><span>封面请求尺寸</span></span>
                                    <input
                                      type="text"
                                      spellCheck={false}
                                      disabled={busy}
                                      value={compatCoverSizeValue}
                                      placeholder="留空则不传 size"
                                      onChange={e => setCompatDraft(prev => ({ ...prev, coverSize: e.target.value }))}
                                    />
                                  </label>
                                  <label className="ws-st-field">
                                    <span className="ws-st-label"><span>插图请求尺寸</span></span>
                                    <input
                                      type="text"
                                      spellCheck={false}
                                      disabled={busy}
                                      value={compatInlineSizeValue}
                                      placeholder="留空则不传 size"
                                      onChange={e => setCompatDraft(prev => ({ ...prev, inlineSize: e.target.value }))}
                                    />
                                  </label>
                                </div>
                                {compatSizeInvalid ? <p className="ws-st-text-bad">尺寸要写成 宽x高，比如 1536x1024；留空表示不传 size。</p> : (
                                  <p className="ws-st-note">发给接口的请求像素（默认 1536x1024，留空则不传 size）；生图时仍会按所选画幅自动裁切。</p>
                                )}

                                <div className="ws-st-folio-rule" />

                                <label className="ws-st-field">
                                  <span className="ws-st-label">
                                    <span>额外请求参数（JSON 对象）</span>
                                    <span className="ws-st-counter">会合并进请求体，不能包含 prompt</span>
                                  </span>
                                  <textarea
                                    rows={3}
                                    spellCheck={false}
                                    disabled={busy}
                                    value={compatExtraBodyValue}
                                    placeholder={'例如 {"watermark": false}'}
                                    onChange={e => { setCompatDraft(prev => ({ ...prev, extraBody: e.target.value })); setExtraBodyError('') }}
                                    onBlur={() => setExtraBodyError(validateExtraBody(compatExtraBodyValue))}
                                  />
                                </label>
                                {extraBodyError ? <p className="ws-st-text-bad">{extraBodyError}</p> : null}
                              </div>
                            </details>
                          </div>
                        </div>

                        <div className="ws-st-folio-foot">
                          <div className="ws-st-action-bar">
                            <button
                              type="button"
                              className="ws-btn ws-st-btn"
                              disabled={busy || compatTest?.running || !compatCanQuery}
                              onClick={runCompatTest}
                            >
                              {compatTest?.running ? '正在测试…' : '测试连接'}
                            </button>
                            {compatTest?.ok ? (
                              <span className="ws-st-receipt is-ok">
                                <DialogIcon name="check" size={13} />
                                <span>{compatTestSummary(compatTest)}</span>
                              </span>
                            ) : null}
                          </div>
                          {compatTest?.error ? <p className="ws-st-text-bad">{compatTest.error}</p> : null}
                          {compatTest?.ok && compatTest.modelFound === false ? (
                            <p className="ws-st-note">模型列表里没找到「{compatModelValue.trim()}」。有些服务的列表不全，可以先试着生成一张。</p>
                          ) : null}
                          <p className="ws-st-note">测试连接只读取模型列表（GET /models），不会生成图片，也不会产生生图费用。{pMeta.hint}</p>
                        </div>
                      </div>
                    ) : (
                      <div className="ws-st-folio">
                        {renderVendorStrip(groups.api, '官方 API 提供方')}

                        <div key={providerValue} className="ws-st-folio-body ws-view-enter">
                          <div className="ws-st-folio-head">
                            <div className="ws-st-folio-ident">
                              <strong>{pMeta.name}</strong>
                              {pMeta.subtitle ? <span>{pMeta.subtitle}</span> : null}
                            </div>
                            {pMeta.link ? (
                              <a className="ws-st-ext-link" href={pMeta.link} target="_blank" rel="noreferrer">
                                <span>获取 API Key</span>
                                <DialogIcon name="arrowUpRight" size={12} />
                              </a>
                            ) : null}
                          </div>

                          <div className="ws-st-field">
                            <span className="ws-st-label">
                              <span>图片模型</span>
                              <span className="ws-st-counter">
                                {activeCoverModels.length === 1 ? '默认模型' : `${activeCoverModels.length} 款可选`}
                              </span>
                            </span>
                            <div className="ws-st-ledger" role="radiogroup" aria-label="图片模型">
                              {activeCoverModels.map(model => {
                                const on = currentCoverModel === model.id
                                return (
                                  <button
                                    key={model.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={on}
                                    className={`ws-st-ledger-row${on ? ' is-on' : ''}`}
                                    onClick={() => setCoverModels(prev => ({ ...prev, [providerValue]: model.id }))}
                                  >
                                    <RadioMark selected={on} saving={false} />
                                    <span className="ws-st-ledger-main">
                                      <span className="ws-st-ledger-name">{model.name}</span>
                                      <code className="ws-st-ledger-id">{model.id}</code>
                                    </span>
                                    {on ? (
                                      <span className="ws-md-state is-on">当前选用</span>
                                    ) : (
                                      <span className="ws-md-state is-hover" aria-hidden="true">选用</span>
                                    )}
                                  </button>
                                )
                              })}
                            </div>
                          </div>

                          <div className="ws-st-folio-rule" />

                          <div className="ws-st-section">
                            <label className="ws-st-field">
                              <span className="ws-st-label">
                                <span>API Key</span>
                                {settings[pMeta.keySetField] ? <span className="ws-st-saved-tag">已保存密钥</span> : null}
                              </span>
                              <SecretInput
                                value={coverKeys[providerValue] ?? ''}
                                disabled={busy}
                                placeholder={settings[pMeta.keySetField] ? '已保存，留空保持不变' : pMeta.keyPlaceholder}
                                onChange={e => setCoverKeys(prev => ({ ...prev, [providerValue]: e.target.value }))}
                              />
                            </label>

                            {pMeta.baseUrlField ? (
                              <label className="ws-st-field">
                                <span className="ws-st-label">
                                  <span>API 地址（选填）</span>
                                  <span className="ws-st-counter">默认官方接口</span>
                                </span>
                                <input
                                  type="url"
                                  spellCheck={false}
                                  value={coverBaseUrls[providerValue] ?? settings[pMeta.baseUrlField] ?? ''}
                                  placeholder={`${pMeta.defaultBaseUrl}，留空使用官方地址`}
                                  onChange={e => setCoverBaseUrls(prev => ({ ...prev, [providerValue]: e.target.value }))}
                                />
                              </label>
                            ) : null}

                            {pMeta.hint ? <p className="ws-st-note">{pMeta.hint}</p> : null}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )
              })()}
            </fieldset>

            {/* 4. 图片图床 */}
            <fieldset className="ws-st-pane" hidden={page !== 'storage'}>
              <div className="ws-st-section">
                <div className="ws-st-field">
                  <span className="ws-st-label"><span>使用的图床</span></span>
                  <SlidingTabs activeKey={hostValue} className="ws-st-seg" role="radiogroup" aria-label="使用的图床">
                    {[{ id: 'cloudinary', label: 'Cloudinary' }, { id: 'r2', label: 'Cloudflare R2' }].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={hostValue === opt.id}
                        className={hostValue === opt.id ? 'is-on' : ''}
                        onClick={() => setImageHost(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </SlidingTabs>
                </div>
              </div>
              {hostValue === 'r2' ? (
                <div className="ws-st-section">
                  <div className="ws-st-grid-2">
                    {[
                      ['accountId', 'Account ID', '32 位账户 ID'],
                      ['bucket', 'Bucket', '例如 wechat-images'],
                      ['accessKeyId', 'Access Key ID', '在 R2 API 令牌页创建'],
                      ['publicBaseUrl', '公开访问地址', 'https://img.example.com'],
                    ].map(([field, label, placeholder]) => (
                      <label key={field} className="ws-st-field">
                        <span className="ws-st-label"><span>{label}</span></span>
                        <input
                          type="text"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder={placeholder}
                          value={r2[field] ?? settings.r2?.[field] ?? ''}
                          onChange={e => setR2({ ...r2, [field]: e.target.value })}
                        />
                      </label>
                    ))}
                  </div>
                  <label className="ws-st-field">
                    <span className="ws-st-label">
                      <span>Secret Access Key</span>
                      {settings.r2?.secretAccessKeySet ? <span className="ws-st-saved-tag">已保存密钥</span> : null}
                    </span>
                    <SecretInput
                      value={r2.secretAccessKey ?? ''}
                      disabled={busy}
                      placeholder={settings.r2?.secretAccessKeySet ? '已保存，留空保持不变' : '粘贴 R2 Secret Access Key'}
                      onChange={e => setR2({ ...r2, secretAccessKey: e.target.value })}
                    />
                  </label>
                </div>
              ) : (
              <div className="ws-st-section">
                <div className="ws-st-grid-2">
                  <label className="ws-st-field">
                    <span className="ws-st-label"><span>Cloud Name</span></span>
                    <input
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="例如 my-studio-cloud"
                      value={cloudinary.cloudName ?? settings.cloudinary?.cloudName ?? ''}
                      onChange={e => setCloudinary({ ...cloudinary, cloudName: e.target.value })}
                    />
                  </label>
                  <label className="ws-st-field">
                    <span className="ws-st-label"><span>API Key</span></span>
                    <input
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="输入 Cloudinary API Key"
                      value={cloudinary.apiKey ?? settings.cloudinary?.apiKey ?? ''}
                      onChange={e => setCloudinary({ ...cloudinary, apiKey: e.target.value })}
                    />
                  </label>
                </div>
                <label className="ws-st-field">
                  <span className="ws-st-label">
                    <span>API Secret</span>
                    {settings.cloudinary?.apiSecretSet ? <span className="ws-st-saved-tag">已保存密钥</span> : null}
                  </span>
                  <SecretInput
                    value={cloudinary.apiSecret ?? ''}
                    disabled={busy}
                    placeholder={settings.cloudinary?.apiSecretSet ? '已保存，留空保持不变' : '粘贴 Cloudinary API Secret'}
                    onChange={e => setCloudinary({ ...cloudinary, apiSecret: e.target.value })}
                  />
                </label>
              </div>
              )}
              <div className="ws-st-callout">
                <strong>用途说明</strong>
                <p>从飞书导入文章或上传本地插图 / 人物参考照时，插件会自动转存到你选的图床并生成公网直链，便于公众号排版预览与推送。凭证仅存在本机。</p>
                {hostValue === 'r2' ? <p>R2 需要先给 Bucket 开启 r2.dev 公开访问或绑定自定义域名，并把该地址填到「公开访问地址」。</p> : null}
              </div>
            </fieldset>

            {/* 5. 朱雀质检 */}
            <fieldset className="ws-st-pane" hidden={page !== 'quality'}>
              <div className="ws-st-section">
                <label className="ws-st-field">
                  <span className="ws-st-label">
                    <span>EdgeOne Makers API Key</span>
                    {settings.zhuqueKeySet ? <span className="ws-st-saved-tag">已保存 · 末四位 {settings.zhuqueKeyTail}</span> : null}
                  </span>
                  <SecretInput
                    value={key}
                    disabled={busy}
                    placeholder={settings.zhuqueKeySet ? '留空保持当前密钥' : '粘贴 EdgeOne Makers 的 API Key'}
                    onChange={e => { setKey(e.target.value); setTest(null) }}
                  />
                </label>
                <p className="ws-st-note">在腾讯云 EdgeOne 控制台的「Makers → Models → API Key」中创建。密钥仅留在本机，检测时直连腾讯云接口。</p>

                <div className="ws-st-action-bar">
                  <button
                    type="button"
                    className="ws-btn ws-st-btn"
                    disabled={test?.running || (!key.trim() && !settings.zhuqueKeySet)}
                    onClick={runTest}
                  >
                    {test?.running ? '正在测试…' : '测试连接'}
                  </button>
                  {settings.zhuqueKeySet ? (
                    <button type="button" className="ws-st-ghost-btn is-bad" onClick={clearKey}>
                      清除已保存密钥
                    </button>
                  ) : null}
                  {test?.ok ? (
                    <span className="ws-st-receipt is-ok">
                      <DialogIcon name="check" size={13} />
                      <span>连接可用{test.tokens !== null && test.tokens !== undefined ? ` · 本次消耗 ${test.tokens} token` : ''}</span>
                    </span>
                  ) : null}
                </div>
                {test?.error ? <p className="ws-st-text-bad">{test.error}</p> : null}

                <details className="ws-st-fold">
                  <summary>高级 · 自定义接口地址</summary>
                  <div className="ws-st-fold-body">
                    <label className="ws-st-field">
                      <span className="ws-st-label"><span>接口地址</span></span>
                      <input
                        type="url"
                        value={endpointValue}
                        spellCheck={false}
                        placeholder="留空使用默认的 EdgeOne 网关"
                        onChange={e => { setEndpoint(e.target.value); setTest(null) }}
                      />
                    </label>
                  </div>
                </details>
              </div>

              <div className="ws-st-divider" />

              <div className="ws-st-section">
                <label className="ws-st-field">
                  <span className="ws-st-label">
                    <span>检测时排除的固定句</span>
                    <span className="ws-st-counter">{fixedRuleCount} / 20 条</span>
                  </span>
                  <textarea
                    rows={3}
                    value={fixedValue}
                    placeholder="每行一句，例如：设为「星标」"
                    onChange={e => setFixed(e.target.value)}
                  />
                </label>
                <p className="ws-st-note">每行一句。每篇都一样的开头语、文末关注引导会和正文混在同一检测片段里拉高 AI 分数，列入后检测时会自动整行剔除。</p>
              </div>
            </fieldset>

            {/* 6. 发布体检 */}
            <fieldset className="ws-st-pane" hidden={page !== 'preflight'}>
              <div className="ws-st-section">
                <label className="ws-st-field">
                  <span className="ws-st-label">
                    <span>自定义提醒词（每行一个）</span>
                    <span className="ws-st-counter">{parsedPreflightTerms.length} / 100</span>
                  </span>
                  <textarea
                    rows={6}
                    value={preflightWordsValue}
                    placeholder={'每行输入一个敏感词或内部代号，例如：\n竞品名\n客户禁用词\n内部项目代号'}
                    onChange={e => setPreflightWords(e.target.value)}
                  />
                </label>

                {parsedPreflightTerms.length > 0 ? (
                  <div className="ws-st-term-preview" aria-label="已解析词条预览">
                    {parsedPreflightTerms.slice(0, 16).map(term => (
                      <span key={term} className="ws-st-term-chip">{term}</span>
                    ))}
                    {parsedPreflightTerms.length > 16 ? (
                      <span className="ws-st-term-chip is-more">+{parsedPreflightTerms.length - 16} 项</span>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="ws-st-callout">
                <strong>体检规则说明</strong>
                <p>正文命中上述词条时会在「发布防踩坑体检」中标出（自动跳过代码块与固定句），仅提醒不阻断发布。风险词检查仅供人工复核，不代表微信官方审核结论。</p>
              </div>
            </fieldset>

            {/* 7. 公众号凭证 */}
            <fieldset className="ws-st-pane" hidden={page !== 'mp'}>
              {showMpCard ? (
                <div className="ws-st-mp-card">
                  {settings.mp?.headImg ? (
                    <img className="ws-st-mp-avatar" src={settings.mp.headImg} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="ws-st-mp-seal" aria-hidden="true">
                      {firstDisplayChar(mpTest?.nickname || mpNameValue, '公')}
                    </span>
                  )}
                  <div className="ws-st-mp-info">
                    <strong>{mpTest?.nickname || mpNameValue || '未命名公众号'}</strong>
                    <span>{mpAppIdValue ? `AppID · ${mpAppIdValue}` : '尚未填写 AppID'}</span>
                  </div>
                  <span className={`ws-st-pill ${mpTest?.ok || settings.mp?.appSecretSet ? 'is-ok' : 'is-muted'}`}>
                    <i className={`ws-md-dot ${mpTest?.ok || settings.mp?.appSecretSet ? 'is-ok' : 'is-muted'}`} aria-hidden="true" />
                    <span>{mpTest?.ok ? '验证通过' : settings.mp?.appSecretSet ? '已保存凭证' : '待完善'}</span>
                  </span>
                </div>
              ) : null}

              <div className="ws-st-section">
                <div className="ws-st-grid-2">
                  <label className="ws-st-field">
                    <span className="ws-st-label"><span>公众号名称</span></span>
                    <input
                      value={mpNameValue}
                      maxLength={100}
                      placeholder="用于识别账号"
                      onChange={e => setMp({ ...mp, name: e.target.value })}
                    />
                  </label>
                  <label className="ws-st-field">
                    <span className="ws-st-label"><span>AppID</span></span>
                    <input
                      spellCheck={false}
                      autoComplete="off"
                      value={mpAppIdValue}
                      placeholder="例如 wx1234567890abcdef"
                      onChange={e => { setMp({ ...mp, appId: e.target.value }); setMpTest(null) }}
                    />
                  </label>
                </div>

                <label className="ws-st-field">
                  <span className="ws-st-label"><span>草稿作者</span></span>
                  <input
                    value={mpAuthorValue}
                    maxLength={32}
                    placeholder="留空则不在草稿中显示作者"
                    onChange={e => setMp({ ...mp, author: e.target.value })}
                  />
                  <span className="ws-st-note">仅用于微信草稿的作者字段，与品牌账号名称互不影响。微信上限 8 字，英文、数字等半角字符按 0.5 字计算，超长会在推送时截断。</span>
                </label>

                <label className="ws-st-field">
                  <span className="ws-st-label">
                    <span>AppSecret</span>
                    {settings.mp?.appSecretSet ? <span className="ws-st-saved-tag">已保存密钥</span> : null}
                  </span>
                  <SecretInput
                    value={mp?.appSecret ?? ''}
                    disabled={busy}
                    placeholder={settings.mp?.appSecretSet ? '已保存，留空保持不变' : '粘贴 32 位 AppSecret'}
                    onChange={e => { setMp({ ...mp, appSecret: e.target.value }); setMpTest(null) }}
                  />
                </label>

                <div className="ws-st-action-bar">
                  <button
                    type="button"
                    className="ws-btn ws-st-btn"
                    disabled={mpTest?.running
                      || (!mp?.appSecret?.trim() && !settings.mp?.appSecretSet)
                      || (!mp?.appId?.trim() && !settings.mp?.appId)}
                    onClick={runMpTest}
                  >
                    {mpTest?.running ? '正在验证…' : '验证凭证'}
                  </button>
                  {mpTest?.ok ? (
                    <span className="ws-st-receipt is-ok">
                      <DialogIcon name="check" size={13} />
                      <span>凭证有效{mpTest.nickname ? ` · ${mpTest.nickname}` : ''}</span>
                    </span>
                  ) : null}
                </div>
                {mpTest?.error ? <p className="ws-st-text-bad">{mpTest.error}</p> : null}
              </div>

              <div className="ws-st-callout">
                <strong>获取凭证与 IP 白名单</strong>
                <p>在微信开发者平台「我的业务 → 公众号/服务号 → 基础信息 → 开发密钥」查看 AppID / AppSecret。凭证仅存本机，若验证或推送提示 IP 不在白名单，把报错里的 IP 加入白名单即可。</p>
              </div>
            </fieldset>

            <div className="ws-st-pane" hidden={page !== 'backup'}>
              <BackupCard />
            </div>

            {/* 8. 关于（版本志） */}
            <div className="ws-st-pane" hidden={page !== 'about'}>
              <div className="ws-st-colophon">
                <div className="ws-st-colophon-top">
                  <div>
                    <h4 className="ws-st-colophon-title">公众号成稿台</h4>
                    <p className="ws-st-colophon-sub">{getHostKind() === 'chrome' ? '浏览器内写作、改稿、质检、排版与一稿多发工作台' : 'DeepSeek Harness 写作、改稿、质检、排版与一稿多发工作台'}</p>
                  </div>
                  {settings.version ? <span className="ws-st-version-seal">v{settings.version}</span> : null}
                </div>
                {update && getHostKind() !== 'chrome' ? (
                  <div className="ws-st-update-bar">
                    <span>发现新版本 <strong>v{update.latest}</strong> 可用</span>
                    <a
                      className="ws-st-ext-link"
                      href="https://github.com/lqshow/dsh-wechat-studio/releases/latest"
                      target="_blank"
                      rel="noreferrer"
                      onClick={event => { if (!hasChanges && onOpenPlugin?.()) { event.preventDefault(); finishClose() } }}
                    >
                      <span>前往更新</span>
                      <DialogIcon name="arrowUpRight" size={12} />
                    </a>
                  </div>
                ) : null}
              </div>

              <div className="ws-st-section">
                <div className="ws-st-author-row">
                  <span className="ws-st-author-seal" aria-hidden="true">林</span>
                  <div>
                    <div className="ws-st-author-name">林月半子</div>
                    <div className="ws-st-author-desc">作者 · 点击下方微信号或公众号名一键复制，加好友请备注「成稿台」</div>
                  </div>
                </div>
                <div className="ws-st-contact-pills">
                  <button
                    type="button"
                    className={`ws-st-contact-pill${copiedContact === 'wechat' ? ' is-copied' : ''}`}
                    onClick={() => copyContact('wechat', 'cloud-native-101', '已复制微信号：cloud-native-101')}
                    title="点击复制微信号"
                  >
                    <DialogIcon name={copiedContact === 'wechat' ? 'check' : 'chat'} size={14} />
                    <span>微信 cloud-native-101</span>
                  </button>
                  <button
                    type="button"
                    className={`ws-st-contact-pill${copiedContact === 'official' ? ' is-copied' : ''}`}
                    onClick={() => copyContact('official', '林月半子的AI笔记', '已复制公众号：林月半子的AI笔记')}
                    title="点击复制公众号名称"
                  >
                    <DialogIcon name={copiedContact === 'official' ? 'check' : 'doc'} size={14} />
                    <span>公众号 林月半子的AI笔记</span>
                  </button>
                  <a
                    className="ws-st-contact-pill"
                    href="https://github.com/lqshow/dsh-wechat-studio"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <DialogIcon name="globe" size={14} />
                    <span>GitHub 仓库</span>
                    <DialogIcon name="arrowUpRight" size={12} />
                  </a>
                </div>
              </div>

              <div className="ws-st-divider" />

              <div className="ws-st-section">
                <SponsorCard />
              </div>
            </div>
          </div>
        </div>

        {/* 底部操作栏：实时未保存汇总 + 快捷键提示 + 取消/保存 */}
        <footer className="ws-md-foot ws-st-foot">
          <div className="ws-st-foot-left">
            {hasChanges ? (
              <span className="ws-st-foot-dirty" title={dirtyTitleSummary}>
                <i className="ws-md-dot is-pinned" aria-hidden="true" />
                <span>已修改：{dirtyTitleSummary}</span>
              </span>
            ) : (
              <span className="ws-st-foot-meta">所有分类修改将在点击保存后统一生效</span>
            )}
          </div>
          <div className="ws-st-foot-acts">
            <span className="ws-md-foot-keys ws-st-foot-keys" aria-hidden="true">
              <span><kbd>⌘S</kbd> 保存</span>
              <span><kbd>Esc</kbd> 关闭</span>
            </span>
            <button type="button" className="ws-btn ws-st-btn" disabled={busy} onClick={close}>取消</button>
            <button type="submit" className={`ws-btn is-primary ws-st-btn${hasChanges ? '' : ' is-calm'}`} disabled={busy}>
              {busy ? '正在保存…' : '保存设置'}
            </button>
          </div>
        </footer>
      </form>
    </div>
  )
}
