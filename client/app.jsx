import { blockKind, cleanDisplayTitle, parseMarkdownImage, plainOf, splitMarkdown, unescapeMarkdown } from '../src/article.js'
import { DEFAULT_GALLERY_LABEL, galleryColors, parseGalleryBlock } from '../src/gallery.js'
import magentaPreview from './assets/cover-styles/magenta.webp'
import { acceptsReferenceImage, COVER_PROVIDERS, providerFormats, providerMeta, COVER_RESOLUTIONS, MAX_COVER_COUNT } from '../src/cover-options.js'
import classicPreview from './assets/cover-styles/classic.webp'
import editorialPreview from './assets/cover-styles/editorial.webp'
import campaignPreview from './assets/cover-styles/campaign.webp'
import kineticPreview from './assets/cover-styles/kinetic.webp'
import grungePreview from './assets/cover-styles/grunge.webp'
import feltPreview from './assets/cover-styles/felt.webp'
import { COVER_STYLES, CUSTOM_COVER_STYLE_LIMITS, resolveCoverStyleName } from '../src/cover-styles.js'
// 稿面：左边对话改稿，中间是稿子和纸边批注，右边是标题、朱雀质检和导出。
import React from 'react'
import { cardMarkdown, emphasisFormats, formatSelection, insertFormats } from './editor-format.js'
import { ColophonSlipModal } from './colophon-slip.jsx'
import { act, confirmAction, copyDetectionText, copyMarkdown, copyText, countCurrentParagraphDrafts, deleteArticle, deleteCustomCoverStyle, dispatchAntigravityCollab, getState, loadCoverStyles, loadLayout, loadRevisions, loadSettings, loadVersion, openColophonSlip, openCustomCoverStyleWizard, openStyleWizard, previewMarkdownReimport, refresh, reimportMarkdown, rememberArticleView, replaceArticleText, retryAssetCleanup, setQuickCaptureOpen, setState, startCollabWatch, stopCollabWatch, toast, uploadImage, uploadReport, useAllTimeReads, useStudio } from './state.js'
import { DshModelDialog } from './model-dialog.jsx'
import { SettingsDialog } from './settings-dialog.jsx'
import { SponsorDialog } from './sponsor-dialog.jsx'
import { AgyModelDialog } from './agy-model-dialog.jsx'
import { ChromeModelDialog } from './chrome-model-dialog.jsx'
import { parseJobPermissionError, parsePermissionError } from './chrome-model-dialog-model.js'
import { apiUrl, getHostBridge, getHostKind } from './runtime.js'
import { COVER_SQUARE_PRESETS, coverSquareFocusLabel, coverSquareFocusOf, coverSquareObjectPosition, deriveDigest, MAX_DIGEST, normalizeCoverSquareFocus } from '../src/wechat-meta.js'
import { diffInline } from './text-diff.js'
import { CustomCoverStyleWizard, CustomCoverTestBanner } from './custom-cover-style.jsx'
import { CustomInlineStyleWizard } from './custom-inline-style.jsx'
import { hasUnsavedDeriveDrafts } from './derive-draft-model.js'
import { DeriveView } from './derive.jsx'
import { buildDraftHome, canDeleteDraft, HOME_TABS, readMinutes, resolveHeroPlan, shelfSections, shelfStep } from './draft-home-model.js'
import { FeedCardPreview } from './feed-preview.jsx'
import { LayoutPanel, runSectionSubtitles } from './layout-panel.jsx'
import { InsightsView } from './insights.jsx'
import { InlineDiagramDialog, InlineDiagramPane } from './inline-diagrams.jsx'
import { MoreMenu, useKeepInView } from './style-row.jsx'
import { INSERT, SUMMARY, TITLE, paperInput, modelLabel, nextFlaggedId, noteLabel, paperH2Display, paperStatus, stackPaperAnnotations } from './paper-model.js'
import { MarkdownImportFields } from './markdown-import.jsx'
import { AnimatedNumber, scrollBehavior, SlidingTabs, useDialogClose, usePresence, usePresenceValue, useSlidingIndicator } from './motion.jsx'
import { isQuickCaptureShortcut } from './prep-model.js'
import { PrepView, QuickCaptureModal, SourceBagCard } from './prep.jsx'
import { ScheduleView } from './schedule.jsx'
import { coverUrl, ReadinessRing } from './schedule-shared.jsx'
import { EditorialColophon, EditorialMasthead, ReadinessSeals } from './editorial-chrome.jsx'
import { CoverJobProgress, CoverProofPlate } from './cover-progress.jsx'
import { resolveCoverProgress } from './cover-progress-model.js'
import { SkillsView } from './skills-page.jsx'
import { isSvgCardText, SvgCardBlock, SvgCardsPane } from './svg-cards.jsx'
import { isVideoCardText, VideoCardBlock, VideoCardInsert } from './video-card.jsx'
import { TodayStrip, useMinuteNow } from './today.jsx'
import { formatDeskDateline } from './today-model.js'
import { InsightsContextCard } from './insights-context.jsx'
import { qualityVerdict } from './quality-progress-model.js'
import { QualityMoment } from './quality-moment.jsx'
import { sectionSubtitleStats } from './layout-panel-model.js'
import { WritingStyleWizard } from './writing-style.jsx'
import { LibraryView } from './library.jsx'

const ICONS = {
  images: 'M2.5 3h11v10h-11zM2.5 10.5l3-3 2.5 2.5 2-2 3.5 3.5M10.5 6.2h.01',
  check: 'M3 8.5l3.2 3.2L13 5',
  send: 'M8 13V3M3.5 7.5L8 3l4.5 4.5',
  plus: 'M8 3v10M3 8h10',
  undo: 'M6 4L2.5 7.5 6 11M3 7.5h6.5a3.5 3.5 0 010 7H8',
  chat: 'M2.5 3.5h11v7.5h-6L4.5 13.5v-2.5h-2z',
  down: 'M4 6l4 4 4-4',
  close: 'M4 4l8 8M12 4l-8 8',
  doc: 'M4 2h5.5L12.5 5v9H4zM6.5 8h4M6.5 10.5h4',
  upload: 'M8 11V3M4.5 6.5L8 3l3.5 3.5M3 13h10',
  materials: 'M2.5 2.5h4.5v4.5h-4.5zM9 3.5h4.5v4.5H9zM3.5 9H8v4.5H3.5z',
  schedule: 'M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 2v3M10.5 2v3',
  insights: 'M2.5 13.5h11M3.5 10.5l3-3.5 2.5 2 4-5',
  skills: 'M8 2l5.5 3v6L8 14l-5.5-3V5zM2.5 5L8 8l5.5-3M8 8v6',
  gear: 'M8 5.6a2.4 2.4 0 100 4.8 2.4 2.4 0 000-4.8zM8 1.8v1.7M8 12.5v1.7M1.8 8h1.7M12.5 8h1.7M3.6 3.6l1.2 1.2M11.2 11.2l1.2 1.2M12.4 3.6l-1.2 1.2M4.8 11.2l-1.2 1.2',
  scan: 'M2.5 5.5v-3h3M10.5 2.5h3v3M13.5 10.5v3h-3M5.5 13.5h-3v-3M5 8h6',
  key: 'M5.5 5a3 3 0 100 6 3 3 0 000-6zM8.5 8h5.5M11.5 8v2.2M14 8v2.2',
  search: 'M7 2.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM10.4 10.4L13.5 13.5',
  spark: 'M7 2l1.3 3.7L12 7l-3.7 1.3L7 12l-1.3-3.7L2 7l3.7-1.3zM12.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z',
  list: 'M6 4h7.5M6 8h7.5M6 12h7.5M2.5 4h.01M2.5 8h.01M2.5 12h.01',
  up: 'M4 10l4-4 4 4',
  user: 'M8 8.2a2.8 2.8 0 100-5.6 2.8 2.8 0 000 5.6zM3.2 13.5a4.8 4.8 0 019.6 0',
  quickNote: 'M10.8 2.4l2.8 2.8-7.4 7.4-3.2.5.5-3.2zM2.5 13.8h11',
  arrowUp: 'M8 12.5V3.5M4.5 7L8 3.5 11.5 7',
  arrowDown: 'M8 3.5v9M4.5 9L8 12.5 11.5 9',
  info: 'M8 14a6 6 0 100-12 6 6 0 000 12zM8 7.5v3.5M8 5.2h.01',
  globe: 'M8 14a6 6 0 100-12 6 6 0 000 12zM2.2 8h11.6M8 2a9 9 0 010 12M8 2a9 9 0 000 12',
  model: 'M8 2L13.5 8 8 14 2.5 8zM8 5.2L10.8 8 8 10.8 5.2 8z',
  coffee: 'M2.8 6.5h8.2v3.6a3.4 3.4 0 01-3.4 3.4H6.2a3.4 3.4 0 01-3.4-3.4V6.5zM11 7.5h1.2a1.6 1.6 0 010 3.2H11M5 3.6v1.3M7.4 3v1.9M9.8 3.6v1.3',
  openTab: 'M2.5 3.5h11v10h-11zM6.5 10.5l4-4M7.5 6.5h3v3',
}

export function Icon({ name, size = 16 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg>
}

/** 行内 Markdown：加粗、色块强调、行内代码，以及 [可补：…] [截图：…] 这类待办占位。 */
function inline(text) {
  const parts = []
  const pattern = /(\*\*[^*\n]+\*\*|==[^=\n]+==|\+\+[^+\n]+\+\+|`[^`\n]+`|\[(?:可补|截图|可选)[：:][^\]\n]*\])/g
  let last = 0
  let match
  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push(unescapeMarkdown(text.slice(last, match.index)))
    const token = match[0]
    const key = parts.length
    if (token.startsWith('**')) parts.push(<strong key={key}>{unescapeMarkdown(token.slice(2, -2))}</strong>)
    else if (token.startsWith('==')) parts.push(<mark key={key}>{unescapeMarkdown(token.slice(2, -2))}</mark>)
    else if (token.startsWith('++')) parts.push(<u key={key}>{unescapeMarkdown(token.slice(2, -2))}</u>)
    else if (token.startsWith('`')) parts.push(<code key={key}>{token.slice(1, -1)}</code>)
    else parts.push(<span key={key} className="ws-todo">{unescapeMarkdown(token)}</span>)
    last = match.index + token.length
  }
  if (last < text.length) parts.push(unescapeMarkdown(text.slice(last)))
  return parts
}

function PaperImage({ src, caption, long }) {
  const [failed, setFailed] = React.useState(false)
  const description = caption && !/^image$/i.test(caption.trim()) ? caption : ''
  let usable = false
  try {
    const url = new URL(src)
    usable = ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    // A local path or unfilled template has no browser-accessible source.
  }
  if (!usable || failed) {
    return <div className="ws-media">
      <span className="ws-tag">{long ? '长图卡' : '图片'}</span> {description || (failed ? '图片加载失败' : '图片地址不可预览')}
      {description ? <span className="ws-media-hint">{failed ? '图片加载失败' : '图片地址不可预览'}</span> : null}
    </div>
  }
  return <div className={`ws-paper-image${long ? ' is-long' : ''}`}>
    <img src={src} alt={description || (long ? '正文长图' : '正文图片')} loading="lazy" decoding="async"
      referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    {description ? <span className="ws-paper-caption">{description}</span> : null}
  </div>
}

function PaperGallerySlide({ item, index, total }) {
  const [failed, setFailed] = React.useState(false)
  const caption = item.caption.trim()
  const description = /^(image|img|图片)$/i.test(caption) ? '' : caption
  let usable = false
  try {
    const url = new URL(item.src)
    usable = ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    // Unpreviewable URL falls back to placeholder card.
  }
  return <div className={`ws-paper-gallery-item${total === 1 ? ' is-single' : ''}`}>
    {usable && !failed ? (
      <img src={item.src} alt={description || `图集第 ${index + 1} 张`} loading="lazy" decoding="async"
        referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    ) : (
      <div className="ws-media ws-paper-gallery-fallback">
        <span className="ws-tag">图集</span> {description || (failed ? '图片加载失败' : '图片地址不可预览')}
      </div>
    )}
    {description ? <span className="ws-paper-gallery-caption">{description}</span> : null}
  </div>
}

function PaperGallery({ gallery, layoutStyle, palette }) {
  const { label, items } = gallery
  const { badgeBg, badgeText, countColor } = galleryColors(layoutStyle, palette)
  return <div className={`ws-paper-gallery${layoutStyle === 'dark' ? ' is-dark' : ''}`}
    style={{ '--gallery-badge-bg': badgeBg, '--gallery-badge-text': badgeText, '--gallery-count': countColor }}>
    <div className="ws-paper-gallery-head">
      <span className={`ws-paper-gallery-badge${layoutStyle === 'zen' ? ' is-zen' : ''}`}>{label || DEFAULT_GALLERY_LABEL}</span>
      <span className="ws-paper-gallery-hint">{items.length} 张{items.length > 1 ? ' · 左右滑动 →' : ''}</span>
    </div>
    <div className="ws-paper-gallery-track">
      {items.map((item, index) => <PaperGallerySlide key={`${item.src}-${index}`} item={item} index={index} total={items.length} />)}
    </div>
  </div>
}

function BlockBody({ block, articleId, layoutPreferences, palette, onEdit }) {
  const { kind, text } = block
  if (kind === 'code' && isSvgCardText(text)) return <SvgCardBlock articleId={articleId} block={block} layoutPreferences={layoutPreferences} />
  if (kind === 'code' && isVideoCardText(text)) return <VideoCardBlock text={text} layoutStyle={layoutPreferences?.style} palette={palette} onEdit={onEdit} />
  if (kind === 'heading') {
    const level = /^#+/.exec(text)[0].length
    const h2 = level === 2 ? paperH2Display(text) : null
    const heading = h2?.title ?? text.replace(/^#+\s+/, '')
    return <div className={`ws-h ws-h${Math.min(level, 3)}`}>
      {inline(heading)}
      {h2?.subtitle ? <small className="ws-paper-subtitle">{h2.subtitle}</small> : null}
    </div>
  }
  if (kind === 'code') {
    const lines = text.split('\n')
    const info = /^\s*(?:`{3,}|~{3,})\s*(bash|text|promptbox|promptmin|prompt)(?:\s+(.*))?\s*$/.exec(lines[0])
    if (info && lines.length > 1 && /^\s*(?:`{3,}|~{3,})\s*$/.test(lines.at(-1))) {
      const [, lang, title] = info
      return <div className={`ws-code-card is-${lang}`}>
        <span className="ws-tag">{lang === 'prompt' ? 'PROMPT' : lang === 'promptbox' ? '长提示词' : lang === 'promptmin' ? '极简提示词' : '终端'}</span>
        {title ? <span> {title}</span> : null}
        <pre className="ws-pre">{lines.slice(1, -1).join('\n')}</pre>
      </div>
    }
  }
  if (kind === 'code' || kind === 'table') return <pre className="ws-pre">{text}</pre>
  if (kind === 'quote') {
    const tag = /^\s*>\s?\[!([A-Z]+)\]/.exec(text)?.[1]
    const names = { QUOTE: '金句', TIP: '小技巧', NOTE: '说明', WARN: '注意', TLDR: '省流版' }
    return (
      <blockquote className={`ws-quote${tag === 'QUOTE' ? ' is-golden' : tag ? ' is-callout' : ''}`}>
        {tag ? <span className="ws-tag">{names[tag] ?? tag}</span> : null}
        {text.split('\n').map((line, i) => <div key={i}>{inline(line.replace(/^\s*>\s?(\[![A-Z]+\]\s*)?/, ''))}</div>)}
      </blockquote>
    )
  }
  if (kind === 'list') return <div className="ws-list">{text.split('\n').map((line, i) => <div key={i}>{inline(line)}</div>)}</div>
  if (kind === 'media') {
    const gallery = parseGalleryBlock(text)
    if (gallery) return <PaperGallery gallery={gallery} layoutStyle={layoutPreferences?.style} palette={palette} />
    const image = parseMarkdownImage(text)
    if (image) return <PaperImage key={image.src} src={image.src} caption={image.caption} long={image.title.toLowerCase() === 'long'} />
    return <div className="ws-media">{unescapeMarkdown(text)}</div>
  }
  if (kind === 'rule') return <hr className="ws-rule" />
  return <p className="ws-p">{text.split('\n').map((line, i) => <React.Fragment key={i}>{i ? <br /> : null}{inline(line)}</React.Fragment>)}</p>
}

// Keep unfinished edits separate from the saved article.
const paragraphDrafts = new Map()

function draftsFor(articleId) {
  if (!paragraphDrafts.has(articleId)) {
    let entries = []
    try {
      const stored = JSON.parse(localStorage.getItem(`wechat-studio:paragraph-drafts:v1:${articleId}`) ?? '[]')
      if (Array.isArray(stored)) entries = stored.filter(entry =>
        Array.isArray(entry) && typeof entry[0] === 'string' &&
        typeof entry[1]?.text === 'string' && typeof entry[1]?.original === 'string')
    } catch {
      // Editing remains available if local storage is unavailable.
    }
    paragraphDrafts.set(articleId, new Map(entries))
  }
  return paragraphDrafts.get(articleId)
}

function unsavedParagraphCount(article) {
  return countCurrentParagraphDrafts(article.blocks, draftsFor(article.id))
}

function trackParagraphDraft(articleId, id, draft) {
  const drafts = draftsFor(articleId)
  const hadDraft = drafts.has(id)
  if (draft) drafts.set(id, draft)
  else drafts.delete(id)
  if (!draft && !hadDraft) return
  const key = `wechat-studio:paragraph-drafts:v1:${articleId}`
  try {
    if (drafts.size) localStorage.setItem(key, JSON.stringify([...drafts]))
    else localStorage.removeItem(key)
    if (getState().draftStorageFailed) setState({ draftStorageFailed: false })
  } catch {
    if (!getState().draftStorageFailed) setState({ draftStorageFailed: true })
  }
  if (hadDraft !== Boolean(draft)) setState(s => ({ draftVersion: (s.draftVersion ?? 0) + 1 }))
}

function usePaperInput(articleId, key, original) {
  useStudio(s => s.draftVersion)
  const input = paperInput(draftsFor(articleId), key, original)
  // 输入过程中只刷新当前编辑器，增删暂存项时再通知整张稿面。
  const [, redraw] = React.useReducer(n => n + 1, 0)
  const update = text => {
    trackParagraphDraft(articleId, key, input.change(text))
    redraw()
  }
  const clear = () => {
    if (input.canClear()) trackParagraphDraft(articleId, key, null)
  }
  return [input.value, update, clear, input.conflict]
}

function openParagraph(articleId, blockId) {
  setState({ editing: blockId })
  try { localStorage.setItem(`wechat-studio:last-paragraph:${articleId}`, blockId) } catch {}
  requestAnimationFrame(() => document.getElementById(`ws-review-${articleId}-${blockId}`)?.scrollIntoView({ block: 'nearest' }))
}

function lastParagraph(articleId) {
  try { return localStorage.getItem(`wechat-studio:last-paragraph:${articleId}`) } catch { return null }
}

function clearArticleLocalState(articleId) {
  const hadDrafts = Boolean(paragraphDrafts.get(articleId)?.size)
  paragraphDrafts.delete(articleId)
  chatInputs.delete(articleId)
  try {
    localStorage.removeItem(`wechat-studio:paragraph-drafts:v1:${articleId}`)
    localStorage.removeItem(`wechat-studio:last-paragraph:${articleId}`)
  } catch {}
  if (hadDrafts) setState(s => ({ draftVersion: (s.draftVersion ?? 0) + 1 }))
}

function PaperOutline({ article, onJump }) {
  const details = React.useRef(null)
  const listRef = React.useRef(null)
  const [listOpen, setListOpen] = React.useState(false)
  useKeepInView(listRef, listOpen)
  const headings = article.blocks.flatMap((block, index) => block.kind === 'heading' ? [{ ...block, number: index + 1 }] : [])
  React.useEffect(() => {
    const dismiss = event => {
      if (details.current?.open && !details.current.contains(event.target)) details.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  return <details ref={details} className="ws-unsaved-menu ws-pp-outline" onToggle={event => setListOpen(event.currentTarget.open)} onKeyDown={event => {
    if (event.key === 'Escape') {
      details.current.open = false
      details.current.querySelector('summary')?.focus()
    }
  }}>
    <summary className="ws-icon-btn" aria-label="正文目录" title="正文目录"><Icon name="list" /></summary>
    <nav ref={listRef} className="ws-unsaved-list" aria-label="正文小标题">
      {headings.length ? headings.map(block => <button type="button" key={block.id} onClick={() => {
        details.current.open = false
        onJump(block.id, true)
      }}><b>{block.number}</b><span>{plainOf(block.text)}</span></button>) : <p className="ws-muted ws-small">这篇文章还没有小标题。</p>}
    </nav>
  </details>
}

function ResumeButton({ article, onJump }) {
  const pending = useStudio(s => s.pending)
  const index = article.blocks.findIndex(block => block.id === lastParagraph(article.id))
  if (index < 0) return null
  const resume = article.blocks[index]
  return <button type="button" className="ws-pp-text-btn" disabled={Boolean(article.job || pending)} onClick={() => {
    onJump(resume.id)
    openParagraph(article.id, resume.id)
  }}>接着改第 {index + 1} 段</button>
}

function UnsavedParagraphs({ article }) {
  useStudio(s => s.draftVersion)
  const storageFailed = useStudio(s => s.draftStorageFailed)
  const pending = useStudio(s => s.pending)
  const [open, setOpen] = React.useState(false)
  const { mounted: menuMounted, closing: menuClosing } = usePresence(open)
  const root = React.useRef(null)
  const listRef = React.useRef(null)
  useKeepInView(listRef, menuMounted)
  const stored = draftsFor(article.id)
  const drafts = article.blocks.flatMap((block, index) => stored.has(block.id) ? [{ block, number: index + 1 }] : [])
  React.useEffect(() => {
    if (!open) return
    const dismiss = event => { if (!root.current?.contains(event.target)) setOpen(false) }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])
  if (!drafts.length) return null
  return <div ref={root} className="ws-unsaved-menu" onKeyDown={event => {
    if (open && event.key === 'Escape') {
      setOpen(false)
      root.current?.querySelector('button')?.focus()
    }
  }}>
    <button type="button" className="ws-pp-text-btn" aria-expanded={open} disabled={Boolean(article.job || pending)} onClick={() => setOpen(!open)}
      title={storageFailed ? '本地暂存失败，退出前请保存正文' : '未保存修改已在本机暂存'}>
      {drafts.length} 段未保存
    </button>
    {menuMounted ? <div ref={listRef} className={`ws-unsaved-list${menuClosing ? ' is-closing' : ''}`} aria-label="未保存段落">
      {drafts.map(({ block, number }) => <button key={block.id} type="button" disabled={Boolean(article.job || pending)} onClick={() => {
        setOpen(false)
        if (getState().view !== 'paper') openArticleView(article, 'paper')
        openParagraph(article.id, block.id)
      }}><b>第 {number} 段</b> <span>{plainOf(stored.get(block.id).text) || '已清空'}</span></button>)}
    </div> : null}
  </div>
}

function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function CardInsert({ card, onInsert, onClose, onUpload }) {
  const ref = React.useRef(null)
  const fileInput = React.useRef(null)
  const heading = React.useId()
  const image = card.id === 'image' || card.id === 'long'
  const isLong = card.id === 'long'
  const selectedUrl = image && /^https?:\/\/\S+$/i.test(card.selection)
  const [title, setTitle] = React.useState(image && !selectedUrl ? card.selection.replace(/\s+/g, ' ') : '')
  const [value, setValue] = React.useState(!image || selectedUrl ? card.selection : '')
  const [promptStyle, setPromptStyle] = React.useState(() => (card.id === 'promptbox' || card.id === 'promptmin' ? card.id : 'prompt'))
  const [file, setFile] = React.useState(card.file ?? null)
  const [preview, setPreview] = React.useState('')
  const [sourceMode, setSourceMode] = React.useState(() => (selectedUrl && !card.file ? 'url' : 'local'))
  const [previewDark, setPreviewDark] = React.useState(false)
  const [dragOver, setDragOver] = React.useState(false)
  const [imgMeta, setImgMeta] = React.useState(null)
  const [previewBroken, setPreviewBroken] = React.useState(false)
  const [uploading, setUploading] = React.useState(false)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])
  React.useEffect(() => {
    if (!file) { setPreview(''); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const trimmedUrl = value.trim()
  let validRemoteUrl = ''
  if (trimmedUrl && !/\s/.test(trimmedUrl)) {
    try {
      const parsed = new URL(trimmedUrl)
      if (['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password) validRemoteUrl = parsed.href
    } catch {}
  }
  const invalidRemoteUrl = Boolean(!file && trimmedUrl && !validRemoteUrl)
  const previewSrc = file ? preview : validRemoteUrl

  React.useEffect(() => {
    setImgMeta(null)
    setPreviewBroken(false)
  }, [previewSrc])

  const label = insertFormats.flatMap(group => group.items).find(([id]) => id === card.id)?.[1]
  const { closing, requestClose } = useDialogClose(onClose)
  const close = () => { if (!uploading) requestClose() }

  const chooseFile = React.useCallback(next => {
    if (!next) return
    if (next.size > 10 * 1024 * 1024) { setError('本地图片不能超过 10 MB。'); return }
    setFile(next)
    setSourceMode('local')
    setError('')
  }, [])

  React.useEffect(() => {
    if (!image) return undefined
    const onPaste = event => {
      if (uploading) return
      const clipFiles = [...(event.clipboardData?.files ?? [])]
      const imgFile = clipFiles.find(f => f.type?.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(f.name))
      if (imgFile) {
        event.preventDefault()
        chooseFile(imgFile)
      }
    }
    const dialog = ref.current
    dialog?.addEventListener('paste', onPaste)
    return () => dialog?.removeEventListener('paste', onPaste)
  }, [image, uploading, chooseFile])

  const onFileDrop = event => {
    event.preventDefault()
    setDragOver(false)
    if (uploading || !event.dataTransfer?.files?.length) return
    const dropped = [...event.dataTransfer.files].find(f => !f.type || f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(f.name))
    if (dropped) chooseFile(dropped)
  }

  const submit = async event => {
    event.preventDefault()
    if (uploading) return
    setError('')
    try {
      let next = value
      if (image && file) {
        setUploading(true)
        next = await onUpload(file)
        setValue(next)
        setFile(null)
      }
      onInsert(cardMarkdown(image ? card.id : promptStyle, title, next))
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  if (!image) {
    const isBlackTag = promptStyle === 'prompt'
    const isMinDashed = promptStyle === 'promptmin'
    const promptContent = value.trim()
    const promptLines = promptContent ? value.replace(/\r\n/g, '\n').split('\n') : []
    const lineCount = promptLines.length
    const charCount = promptContent.length
    const displayHeader = title.trim() || (isBlackTag ? '提示词.txt' : '提示词')
    const renderHighlightedLine = line => {
      if (!line) return '\u00A0'
      if (!isBlackTag && !isMinDashed) return line
      const parts = line.split(/(【[^】]+】)/g)
      return parts.map((part, i) => (/^【[^】]+】$/.test(part) ? <strong key={i} className="ws-prm-tag">{part}</strong> : part))
    }
    const fillTemplate = () => {
      setValue('【角色】\n你是一位资深行业编辑，擅长把复杂概念讲透。\n\n【任务】\n根据我提供的素材，输出一份结构清晰的分析结论。\n\n【输出要求】\n1. 先给核心判断，再展开论据\n2. 避免空泛套话，多用具体数字与案例')
      setError('')
    }
    return (
      <dialog
        ref={ref}
        className={`ws-dialog ws-ccw ws-gal ws-prm-dialog${closing ? ' is-closing' : ''}`}
        aria-labelledby={heading}
        onCancel={e => { e.preventDefault(); close() }}
        onClick={e => { if (e.target === e.currentTarget) close() }}
      >
        <form className="ws-ccw-form" onSubmit={submit}>
          <header className="ws-ccw-head">
            <div className="ws-ccw-head-main">
              <h2 id={heading} className="ws-ccw-title">
                {isBlackTag ? '插入长提示词 · 黑标签' : isMinDashed ? '插入长提示词 · 极简虚线' : '插入长提示词 · 虚线框'}
              </h2>
              <span className={`ws-gal-status-pill${promptContent ? ' is-ready' : ''}`}>
                <i aria-hidden="true" />
                {promptContent ? `已就绪 · ${lineCount} 行 · ${charCount} 字` : '待填写提示词'}
              </span>
            </div>
            <button type="button" className="ws-icon-btn ws-ccw-close" aria-label="关闭" disabled={uploading} onClick={close}>
              <Icon name="close" />
            </button>
          </header>

          <div className="ws-gal-workbench">
            <section className="ws-gal-stage" aria-label="长提示词实时预览">
              <div className="ws-ccw-stage-bar">
                <span className="ws-ccw-kicker">
                  {isBlackTag ? 'LIVE PROOF · 黑标签提示词卡' : isMinDashed ? 'LIVE PROOF · 极简虚线提示词卡' : 'LIVE PROOF · 虚线框提示词卡'}
                </span>
                <div className="ws-video-seg" role="group" aria-label="预览底色">
                  <button type="button" className={!previewDark ? 'is-on' : ''} onClick={() => setPreviewDark(false)}>浅色</button>
                  <button type="button" className={previewDark ? 'is-on' : ''} onClick={() => setPreviewDark(true)}>深色</button>
                </div>
              </div>

              <div className="ws-gal-stage-center">
                <div className={`ws-gal-paper${previewDark ? ' is-dark' : ''}`}>
                  <div className="ws-video-ghost-line" aria-hidden="true" />
                  <div className="ws-video-ghost-line is-short" aria-hidden="true" />

                  {isBlackTag ? (
                    <div className="ws-prm-black-card">
                      <div className="ws-prm-black-head">
                        <span className="ws-prm-pill">PROMPT</span>
                        <span className="ws-prm-black-meta">{displayHeader} · ↑↓ 上下滚动</span>
                      </div>
                      <div className="ws-prm-body">
                        {promptLines.length ? (
                          promptLines.map((line, idx) => <p key={idx}>{renderHighlightedLine(line)}</p>)
                        ) : (
                          <div className="ws-prm-empty">
                            <p><strong className="ws-prm-tag">【角色】</strong> 资深行业编辑</p>
                            <p><strong className="ws-prm-tag">【任务】</strong> 把右侧输入的提示词渲染为可滑动卡片…</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : isMinDashed ? (
                    <div className="ws-prm-min-card">
                      <div className="ws-prm-min-head">
                        <span className="ws-prm-min-title">{displayHeader}</span>
                        <span className="ws-prm-min-hint">↑↓ 上下滚动</span>
                      </div>
                      <div className="ws-prm-min-box">
                        <div className="ws-prm-body is-min">
                          {promptLines.length ? (
                            promptLines.map((line, idx) => <p key={idx}>{renderHighlightedLine(line)}</p>)
                          ) : (
                            <div className="ws-prm-empty">
                              <p>标题与滚动提示外置，虚线边框自动跟随当前风格配色变化…</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="ws-img-long-card ws-prm-dashed-card">
                      <div className="ws-img-long-head">
                        <span className="ws-prm-list-icon" aria-hidden="true"><i /><i /><i /></span>
                        <span className="ws-img-long-title">{displayHeader}</span>
                        <span className="ws-img-long-hint">↕ 滑动</span>
                      </div>
                      <div className="ws-prm-body">
                        {promptLines.length ? (
                          promptLines.map((line, idx) => <p key={idx}>{line || '\u00A0'}</p>)
                        ) : (
                          <div className="ws-prm-empty">
                            <p>在右侧输入完整提示词内容，公众号内将封装为虚线滑动卡，不占满整屏…</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="ws-video-ghost-line is-bottom" aria-hidden="true" />
                </div>
              </div>

              <p className="ws-ccw-stage-note">
                {isBlackTag
                  ? '正文限高可上下滑动；黑标签样式会自动用主题色高亮【中括号】小节标题。'
                  : isMinDashed
                    ? '标题与滚动提示外置，虚线边框随当前风格配色自动变化，清爽克制。'
                    : '正文限高可上下滑动，适合在长文中收拢完整指令、清单或模板。'}
              </p>
            </section>

            <aside className="ws-gal-inspector" aria-label="提示词配置">
              <section className="ws-ccw-group">
                <div className="ws-ccw-group-head">
                  <span>卡片样式与标识</span>
                  <div className="ws-gal-mode-seg" role="tablist" aria-label="提示词卡片样式">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isBlackTag}
                      className={isBlackTag ? 'is-on' : ''}
                      onClick={() => setPromptStyle('prompt')}
                    >
                      黑标签
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={promptStyle === 'promptbox'}
                      className={promptStyle === 'promptbox' ? 'is-on' : ''}
                      onClick={() => setPromptStyle('promptbox')}
                    >
                      虚线框
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isMinDashed}
                      className={isMinDashed ? 'is-on' : ''}
                      onClick={() => setPromptStyle('promptmin')}
                    >
                      极简虚线
                    </button>
                  </div>
                </div>
                <label className="ws-ccw-field">
                  <span className="ws-ccw-field-head">
                    <span>{isBlackTag ? '文件名（选填）' : '标题（选填）'}</span>
                    <small className="ws-ccw-count">{title.length} / 120</small>
                  </span>
                  <input
                    type="text"
                    className="ws-ccw-input-name"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    maxLength={120}
                    disabled={uploading}
                    placeholder={isBlackTag ? '提示词.txt' : '提示词'}
                  />
                </label>
              </section>

              <section className="ws-ccw-group ws-prm-body-group">
                <div className="ws-ccw-group-head">
                  <span>提示词内容</span>
                  {promptContent ? (
                    <button type="button" className="ws-wsw-add-btn" disabled={uploading} onClick={() => setValue('')}>清空</button>
                  ) : (
                    <button type="button" className="ws-wsw-add-btn" disabled={uploading} onClick={fillTemplate}>填入结构模板</button>
                  )}
                </div>
                <label className="ws-ccw-field">
                  <span className="ws-sr">提示词内容</span>
                  <textarea
                    className="ws-prm-textarea"
                    value={value}
                    onChange={e => setValue(e.target.value)}
                    onKeyDown={e => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229 && promptContent) {
                        e.preventDefault()
                        void submit(e)
                      }
                    }}
                    rows={9}
                    required
                    disabled={uploading}
                    placeholder={'粘贴或编写完整提示词…\n支持使用【角色】【任务】【输出要求】分节'}
                  />
                </label>
                <p className="ws-img-url-hint">
                  支持多行文本与【分节标签】；超长内容在正文内自动限高滚动。
                </p>
              </section>

              {error ? <p className="ws-ccw-callout is-warn" role="alert">{error}</p> : null}
            </aside>
          </div>

          <footer className="ws-ccw-foot">
            <div className="ws-ccw-foot-left">
              <span className="ws-ccw-foot-note">
                {promptContent ? `共 ${lineCount} 行 · ${charCount} 字 · ⌘ / Ctrl + Enter 插入` : '请填写提示词内容'}
              </span>
            </div>
            <div className="ws-ccw-foot-right">
              <button type="button" className="ws-btn" disabled={uploading} onClick={close}>取消</button>
              <button type="submit" className="ws-btn is-primary" disabled={uploading || !promptContent}>
                {isBlackTag ? '插入黑标签卡' : '插入虚线框卡'}
              </button>
            </div>
          </footer>
        </form>
      </dialog>
    )
  }

  const ready = Boolean(file || validRemoteUrl)
  const displayTitle = title.trim()
  const dimText = imgMeta ? `${imgMeta.w} × ${imgMeta.h}` : ''

  return (
    <dialog
      ref={ref}
      className={`ws-dialog ws-ccw ws-gal ws-img-dialog${closing ? ' is-closing' : ''}`}
      aria-labelledby={heading}
      onCancel={e => { e.preventDefault(); close() }}
      onClick={e => { if (e.target === e.currentTarget) close() }}
    >
      <form className="ws-ccw-form" onSubmit={submit}>
        <header className="ws-ccw-head">
          <div className="ws-ccw-head-main">
            <h2 id={heading} className="ws-ccw-title">插入{label}</h2>
            <span className={`ws-gal-status-pill${ready ? ' is-ready' : ''}`}>
              <i aria-hidden="true" />
              {file
                ? `本地待传${dimText ? ` · ${dimText}` : ''}`
                : validRemoteUrl
                  ? `网络图片${dimText ? ` · ${dimText}` : ' · 已就绪'}`
                  : '待添加图片'}
            </span>
          </div>
          <button type="button" className="ws-icon-btn ws-ccw-close" aria-label="关闭" disabled={uploading} onClick={close}>
            <Icon name="close" />
          </button>
        </header>

        <div className="ws-gal-workbench">
          <section
            className={`ws-gal-stage${dragOver ? ' is-over' : ''}`}
            aria-label={isLong ? '长图卡实时预览' : '图片与图注实时预览'}
            onDragOver={e => {
              if (e.dataTransfer?.types?.includes('Files')) {
                e.preventDefault()
                setDragOver(true)
              }
            }}
            onDragLeave={e => {
              if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false)
            }}
            onDrop={onFileDrop}
          >
            <div className="ws-ccw-stage-bar">
              <span className="ws-ccw-kicker">{isLong ? 'LIVE PROOF · 长图滑动卡实景' : 'LIVE PROOF · 稿纸配图实景'}</span>
              <div className="ws-video-seg" role="group" aria-label="预览底色">
                <button type="button" className={!previewDark ? 'is-on' : ''} onClick={() => setPreviewDark(false)}>浅色</button>
                <button type="button" className={previewDark ? 'is-on' : ''} onClick={() => setPreviewDark(true)}>深色</button>
              </div>
            </div>

            <div className="ws-gal-stage-center">
              <div className={`ws-gal-paper${previewDark ? ' is-dark' : ''}`}>
                <div className="ws-video-ghost-line" aria-hidden="true" />
                <div className="ws-video-ghost-line is-short" aria-hidden="true" />

                {isLong ? (
                  <div className="ws-img-long-card">
                    <div className="ws-img-long-head">
                      <span className="ws-img-long-icon" aria-hidden="true"><i /></span>
                      <span className="ws-img-long-title">{displayTitle || '滑动查看长图'}</span>
                      <span className="ws-img-long-hint">↕ 滑动</span>
                    </div>
                    <div className="ws-img-long-body">
                      {previewSrc && !previewBroken ? (
                        <img
                          src={previewSrc}
                          alt={displayTitle || '长图预览'}
                          referrerPolicy="no-referrer"
                          onLoad={e => setImgMeta({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                          onError={() => setPreviewBroken(true)}
                        />
                      ) : previewBroken ? (
                        <div className="ws-img-broken">
                          <strong>图片预览加载失败</strong>
                          <small>请检查链接是否可公开访问，或改用本地图片上传</small>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="ws-gal-empty-specimen ws-img-long-empty"
                          disabled={uploading}
                          onClick={() => fileInput.current?.click()}
                        >
                          <span className="ws-ccw-placeholder-mark">LONG IMAGE · SCROLL CARD</span>
                          <strong>拖入、粘贴或选择一张竖版长图</strong>
                          <small>适合信息图、长截图与流程图，公众号内可上下滑动查看</small>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <figure className="ws-img-figure">
                    {previewSrc && !previewBroken ? (
                      <div className="ws-img-frame">
                        <img
                          src={previewSrc}
                          alt={displayTitle || '配图预览'}
                          referrerPolicy="no-referrer"
                          onLoad={e => setImgMeta({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                          onError={() => setPreviewBroken(true)}
                        />
                      </div>
                    ) : previewBroken ? (
                      <div className="ws-img-broken">
                        <strong>图片预览加载失败</strong>
                        <small>请检查链接是否可公开访问，或改用本地图片上传</small>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="ws-gal-empty-specimen"
                        disabled={uploading}
                        onClick={() => fileInput.current?.click()}
                      >
                        <span className="ws-ccw-placeholder-mark">IMAGE SPECIMEN · FIGURE</span>
                        <strong>拖入、粘贴或选择一张图片</strong>
                        <small>支持 PNG、JPEG、GIF、WebP，实时预览正文配图与图注效果</small>
                      </button>
                    )}
                    <figcaption className={`ws-img-caption${displayTitle ? '' : ' is-empty'}`}>
                      <i aria-hidden="true" />
                      <span>{displayTitle || '图注文字（选填）'}</span>
                      <i aria-hidden="true" />
                    </figcaption>
                  </figure>
                )}

                <div className="ws-video-ghost-line is-bottom" aria-hidden="true" />
              </div>
            </div>

            <p className="ws-ccw-stage-note">
              {isLong
                ? '支持拖入图片或直接 ⌘V / Ctrl+V 粘贴截图；图片较高时可在上方长图卡内直接上下滚动体验。'
                : '支持拖入图片或直接 ⌘V / Ctrl+V 粘贴截图；也可在正文编辑时直接粘贴。'}
            </p>
          </section>

          <aside className="ws-gal-inspector" aria-label="图片配置">
            <section className="ws-ccw-group">
              <div className="ws-ccw-group-head">
                <span>图片来源</span>
                <div className="ws-gal-mode-seg" role="tablist" aria-label="图片来源方式">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sourceMode === 'local'}
                    className={sourceMode === 'local' ? 'is-on' : ''}
                    onClick={() => setSourceMode('local')}
                  >
                    本地图片
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sourceMode === 'url'}
                    className={sourceMode === 'url' ? 'is-on' : ''}
                    onClick={() => setSourceMode('url')}
                  >
                    图片地址
                  </button>
                </div>
              </div>

              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp,.png,.jpg,.jpeg,.gif,.webp"
                hidden
                onChange={event => {
                  chooseFile(event.target.files?.[0])
                  event.target.value = ''
                }}
              />

              {sourceMode === 'local' ? (
                file ? (
                  <div className="ws-img-file-card">
                    <div className="ws-img-file-thumb">
                      <img src={preview} alt="已选本地图片" />
                    </div>
                    <div className="ws-img-file-info">
                      <strong title={file.name}>{file.name}</strong>
                      <small>{formatFileSize(file.size)}{dimText ? ` · ${dimText}` : ''}</small>
                    </div>
                    <div className="ws-img-file-ops">
                      <button type="button" className="ws-btn" disabled={uploading} onClick={() => fileInput.current?.click()}>更换</button>
                      <button type="button" className="ws-icon-btn is-danger" aria-label="移除图片" disabled={uploading} onClick={() => setFile(null)}>
                        <Icon name="close" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`ws-gal-drop${dragOver ? ' is-over' : ''}`}
                    disabled={uploading}
                    onClick={() => fileInput.current?.click()}
                    onDragOver={e => {
                      if (e.dataTransfer?.types?.includes('Files')) {
                        e.preventDefault()
                        setDragOver(true)
                      }
                    }}
                    onDragLeave={e => {
                      if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false)
                    }}
                    onDrop={onFileDrop}
                  >
                    <span className="ws-gal-drop-icon" aria-hidden="true">
                      <Icon name="upload" />
                    </span>
                    <span className="ws-gal-drop-copy">
                      <strong>拖入、粘贴或选择本地图片</strong>
                      <small>PNG、JPEG、GIF、WebP · 不超过 10 MB</small>
                    </span>
                  </button>
                )
              ) : (
                <div className="ws-img-url-box">
                  <label className="ws-ccw-field">
                    <span className="ws-ccw-field-head">
                      <span>HTTP / HTTPS 图片地址</span>
                      {value ? (
                        <button type="button" className="ws-wsw-add-btn" disabled={uploading} onClick={() => setValue('')}>清空</button>
                      ) : null}
                    </span>
                    <input
                      type="url"
                      className="ws-img-url-input"
                      value={value}
                      onChange={e => {
                        if (file) setFile(null)
                        setValue(e.target.value)
                      }}
                      placeholder="https://example.com/image.png"
                      aria-invalid={invalidRemoteUrl || undefined}
                      required={!file}
                      disabled={uploading}
                    />
                  </label>
                  {invalidRemoteUrl ? (
                    <p className="ws-warn" role="alert">请输入有效的 HTTP/HTTPS 图片地址</p>
                  ) : file ? (
                    <p className="ws-img-url-hint">当前已选本地文件「{file.name}」，输入链接后将改为使用网络图片。</p>
                  ) : null}
                </div>
              )}
            </section>

            <section className="ws-ccw-group">
              <div className="ws-ccw-group-head">
                <span>{isLong ? '长图卡标题' : '图注说明'}</span>
                <em>{isLong ? 'CARD HEADER' : 'CAPTION'}</em>
              </div>
              <label className="ws-ccw-field">
                <span className="ws-ccw-field-head">
                  <span>{isLong ? '标题文字（选填）' : '图注（选填）'}</span>
                  <small className="ws-ccw-count">{title.length} / 120</small>
                </span>
                <textarea
                  rows={2}
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  maxLength={120}
                  disabled={uploading}
                  placeholder={isLong ? '滑动查看长图（留空将使用默认标题）' : '描述这张图，显示在图片下方居中位置'}
                />
              </label>
            </section>

            <div className="ws-img-spec-note">
              {isLong
                ? '插入后会封装为带「↕ 滑动」提示的虚线滑动长图卡，适合高长比信息图或长截图，避免在公众号正文里过度刷屏。'
                : '插入后会跟随当前正文排版风格自动套用配图圆角、阴影与居中图注样式。'}
            </div>

            {error ? <p className="ws-ccw-callout is-warn" role="alert">{error}</p> : null}
          </aside>
        </div>

        <footer className="ws-ccw-foot">
          <div className="ws-ccw-foot-left">
            <span className="ws-ccw-foot-note">
              {uploading
                ? '正在上传本地图片到图床…'
                : file
                  ? '已选择本地图片，插入时将自动上传图床'
                  : validRemoteUrl
                    ? '已填写图片地址，可直接插入正文'
                    : invalidRemoteUrl
                      ? '请输入有效的 HTTP/HTTPS 图片地址'
                      : '请先选择本地图片或填写图片地址'}
            </span>
          </div>
          <div className="ws-ccw-foot-right">
            <button type="button" className="ws-btn" disabled={uploading} onClick={close}>取消</button>
            <button type="submit" className="ws-btn is-primary" disabled={uploading || !ready}>
              {uploading ? '正在上传图床…' : isLong ? '插入长图卡' : '插入图片'}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}

function GalleryInsert({ card, onInsert, onClose, onUpload }) {
  const ref = React.useRef(null)
  const fileInput = React.useRef(null)
  const trackRef = React.useRef(null)
  const pendingScrollRef = React.useRef(null)
  const objectUrls = React.useRef(new Set())
  const seq = React.useRef(0)
  const heading = React.useId()
  const existingGallery = parseGalleryBlock(card.selection)
  const [label, setLabel] = React.useState(existingGallery?.label ?? '')
  const [items, setItems] = React.useState(() => {
    if (existingGallery) return existingGallery.items.map(item => ({ key: ++seq.current, file: null, previewUrl: '', src: item.src, caption: item.caption }))
    const urls = String(card.selection ?? '').split(/\r?\n/).map(line => line.trim()).filter(line => /^https?:\/\/\S+$/i.test(line))
    return urls.map(src => ({ key: ++seq.current, file: null, previewUrl: '', src, caption: '' }))
  })
  const [urlInput, setUrlInput] = React.useState('')
  const [addMode, setAddMode] = React.useState('local') // 'local' | 'url'
  const [previewDark, setPreviewDark] = React.useState(false)
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [dragOverFiles, setDragOverFiles] = React.useState(false)
  const [dragItemIdx, setDragItemIdx] = React.useState(null)
  const [dragOverIdx, setDragOverIdx] = React.useState(null)
  const [uploading, setUploading] = React.useState(null)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])
  React.useEffect(() => () => {
    for (const url of objectUrls.current) URL.revokeObjectURL(url)
    objectUrls.current.clear()
  }, [])
  React.useEffect(() => {
    setActiveIndex(prev => (items.length ? Math.min(prev, items.length - 1) : 0))
  }, [items.length])

  const { closing, requestClose } = useDialogClose(onClose)
  const close = () => { if (!uploading) requestClose() }

  const scrollTrackTo = React.useCallback(index => {
    const track = trackRef.current
    const slide = track?.children?.[index]
    if (!track || !slide) return
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
    const targetLeft = Math.min(maxScroll, Math.max(0, slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2))
    if (typeof track.scrollTo === 'function') {
      track.scrollTo({ left: targetLeft, behavior: 'smooth' })
    } else {
      track.scrollLeft = targetLeft
    }
  }, [])

  React.useEffect(() => {
    if (pendingScrollRef.current === null) return
    const target = Math.min(pendingScrollRef.current, Math.max(0, items.length - 1))
    pendingScrollRef.current = null
    if (items.length) scrollTrackTo(target)
  }, [items, activeIndex, scrollTrackTo])

  const focusSlide = React.useCallback(index => {
    setActiveIndex(index)
    scrollTrackTo(index)
  }, [scrollTrackTo])

  const parseUrlLines = raw => {
    const lines = String(raw ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    const added = []
    for (const line of lines) {
      let parsed
      try { parsed = new URL(line) } catch { throw new Error(`图片地址无效：${line}`) }
      if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
        throw new Error(`请输入有效的 HTTP 或 HTTPS 图片地址：${line}`)
      }
      added.push({ key: ++seq.current, file: null, previewUrl: '', src: parsed.href, caption: '' })
    }
    return added
  }

  const chooseFiles = fileList => {
    const files = [...(fileList ?? [])].filter(f => !f.type || f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(f.name))
    if (!files.length) return
    const next = []
    for (const file of files) {
      if (file.size > 10 * 1024 * 1024) { setError(`「${file.name}」超过 10 MB，请压缩后再选。`); return }
      const previewUrl = URL.createObjectURL(file)
      objectUrls.current.add(previewUrl)
      next.push({ key: ++seq.current, file, previewUrl, src: '', caption: '' })
    }
    const nextIndex = items.length
    pendingScrollRef.current = nextIndex
    setItems(prev => [...prev, ...next])
    setActiveIndex(nextIndex)
    setError('')
  }

  const addUrls = () => {
    if (!urlInput.trim()) return
    try {
      const added = parseUrlLines(urlInput)
      const nextIndex = items.length
      pendingScrollRef.current = nextIndex
      setItems(prev => [...prev, ...added])
      setActiveIndex(nextIndex)
      setUrlInput('')
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  const moveItem = (index, delta) => {
    const target = index + delta
    if (target < 0 || target >= items.length) return
    pendingScrollRef.current = target
    setItems(prev => {
      if (target < 0 || target >= prev.length) return prev
      const copy = [...prev]
      const [moved] = copy.splice(index, 1)
      copy.splice(target, 0, moved)
      return copy
    })
    setActiveIndex(target)
  }

  const reorderItem = (from, to) => {
    if (from === null || to === null || from === to) return
    pendingScrollRef.current = to
    setItems(prev => {
      if (from < 0 || to < 0 || from >= prev.length || to >= prev.length) return prev
      const copy = [...prev]
      const [moved] = copy.splice(from, 1)
      copy.splice(to, 0, moved)
      return copy
    })
    setActiveIndex(to)
  }

  const removeItem = index => {
    setItems(prev => {
      const target = prev[index]
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl)
        objectUrls.current.delete(target.previewUrl)
      }
      return prev.filter((_, i) => i !== index)
    })
  }

  const updateCaption = (index, caption) => {
    setItems(prev => prev.map((item, i) => i === index ? { ...item, caption } : item))
  }

  const onFileDrop = e => {
    e.preventDefault()
    setDragOverFiles(false)
    if (uploading || !e.dataTransfer?.files?.length) return
    chooseFiles(e.dataTransfer.files)
  }

  const submit = async event => {
    event.preventDefault()
    if (uploading) return
    setError('')
    let working = items
    try {
      if (urlInput.trim()) {
        const added = parseUrlLines(urlInput)
        working = [...working, ...added]
        setItems(working)
        setUrlInput('')
      }
      if (working.length < 2) { setError('横滑图集至少需要 2 张图片。'); return }
      const pending = working.filter(item => item.file && !item.src)
      let done = 0
      const resolved = []
      for (const item of working) {
        if (item.file && !item.src) {
          done += 1
          setUploading({ current: done, total: pending.length })
          const uploadedUrl = await onUpload(item.file)
          const updated = { ...item, src: uploadedUrl, file: null }
          resolved.push(updated)
          setItems(prev => prev.map(entry => entry.key === item.key ? updated : entry))
        } else {
          resolved.push(item)
        }
      }
      onInsert(cardMarkdown('gallery', label, resolved))
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(null)
    }
  }

  const pendingUrlCount = urlInput.trim() ? urlInput.split(/\r?\n/).map(s => s.trim()).filter(Boolean).length : 0
  const effectiveCount = items.length + pendingUrlCount
  const needed = Math.max(0, 2 - effectiveCount)
  const displayLabel = label.trim() || DEFAULT_GALLERY_LABEL

  return (
    <dialog
      ref={ref}
      className={`ws-dialog ws-ccw ws-gal${closing ? ' is-closing' : ''}`}
      aria-labelledby={heading}
      onCancel={e => { e.preventDefault(); close() }}
      onClick={e => { if (e.target === e.currentTarget) close() }}
    >
      <form className="ws-ccw-form" onSubmit={submit}>
        <header className="ws-ccw-head">
          <div className="ws-ccw-head-main">
            <h2 id={heading} className="ws-ccw-title">{existingGallery ? '编辑横滑图集' : '插入横滑图集'}</h2>
            <span className={`ws-gal-status-pill${effectiveCount >= 2 ? ' is-ready' : ''}`}>
              <i aria-hidden="true" />
              {effectiveCount >= 2 ? `已就绪 · ${effectiveCount} 张` : `${items.length} / 2 张起`}
            </span>
          </div>
          <button type="button" className="ws-icon-btn ws-ccw-close" aria-label="关闭" disabled={Boolean(uploading)} onClick={close}>
            <Icon name="close" />
          </button>
        </header>

        <div className="ws-gal-workbench">
          <section
            className={`ws-gal-stage${dragOverFiles ? ' is-over' : ''}`}
            aria-label="横滑图集实时预览"
            onDragOver={e => {
              if (e.dataTransfer?.types?.includes('Files')) {
                e.preventDefault()
                setDragOverFiles(true)
              }
            }}
            onDragLeave={e => {
              if (!e.currentTarget.contains(e.relatedTarget)) setDragOverFiles(false)
            }}
            onDrop={onFileDrop}
          >
            <div className="ws-ccw-stage-bar">
              <span className="ws-ccw-kicker">LIVE PROOF · 稿纸横滑实景</span>
              <div className="ws-video-seg" role="group" aria-label="预览底色">
                <button type="button" className={!previewDark ? 'is-on' : ''} onClick={() => setPreviewDark(false)}>浅色</button>
                <button type="button" className={previewDark ? 'is-on' : ''} onClick={() => setPreviewDark(true)}>深色</button>
              </div>
            </div>

            <div className="ws-gal-stage-center">
              <div className={`ws-gal-paper${previewDark ? ' is-dark' : ''}`}>
                <div className="ws-video-ghost-line" aria-hidden="true" />
                <div className="ws-video-ghost-line is-short" aria-hidden="true" />

                <div className="ws-gal-card">
                  <div className="ws-gal-card-head">
                    <span className="ws-gal-badge">{displayLabel}</span>
                    <span className="ws-gal-card-meta">
                      {items.length ? `${items.length} 张${items.length > 1 ? ' · 左右滑动 →' : ''}` : '待添加图片'}
                    </span>
                  </div>

                  {items.length ? (
                    <>
                      <div
                        ref={trackRef}
                        className="ws-gal-track"
                        onScroll={e => {
                          const el = e.currentTarget
                          if (!el.children.length) return
                          const center = el.scrollLeft + el.clientWidth / 2
                          let closest = 0
                          let minDist = Infinity
                          for (let i = 0; i < el.children.length; i += 1) {
                            const child = el.children[i]
                            const dist = Math.abs(child.offsetLeft + child.offsetWidth / 2 - center)
                            if (dist < minDist) { minDist = dist; closest = i }
                          }
                          setActiveIndex(closest)
                        }}
                      >
                        {items.map((item, idx) => (
                          <figure
                            key={item.key}
                            className={`ws-gal-slide${items.length === 1 ? ' is-single' : ''}${idx === activeIndex ? ' is-active' : ''}`}
                            onClick={() => focusSlide(idx)}
                          >
                            <div className="ws-gal-slide-frame">
                              <img src={item.previewUrl || item.src} alt={`第 ${idx + 1} 张预览`} referrerPolicy="no-referrer" />
                              <span className="ws-gal-slide-no">{String(idx + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}</span>
                            </div>
                            {item.caption ? (
                              <figcaption className="ws-gal-slide-cap">{item.caption}</figcaption>
                            ) : (
                              <figcaption className="ws-gal-slide-cap is-empty">未填写图注</figcaption>
                            )}
                          </figure>
                        ))}
                      </div>
                      {items.length > 1 ? (
                        <div className="ws-gal-nav">
                          <button
                            type="button"
                            className="ws-gal-nav-btn"
                            aria-label="上一张"
                            disabled={activeIndex <= 0}
                            onClick={() => focusSlide(Math.max(0, activeIndex - 1))}
                          >
                            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M10 3.5L5.5 8l4.5 4.5" />
                            </svg>
                          </button>
                          <div className="ws-gal-dots" role="tablist" aria-label="图集页码">
                            {items.map((item, idx) => (
                              <button
                                key={item.key}
                                type="button"
                                role="tab"
                                aria-selected={idx === activeIndex}
                                aria-label={`查看第 ${idx + 1} 张`}
                                className={`ws-gal-dot${idx === activeIndex ? ' is-on' : ''}`}
                                onClick={() => focusSlide(idx)}
                              />
                            ))}
                          </div>
                          <button
                            type="button"
                            className="ws-gal-nav-btn"
                            aria-label="下一张"
                            disabled={activeIndex >= items.length - 1}
                            onClick={() => focusSlide(Math.min(items.length - 1, activeIndex + 1))}
                          >
                            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M6 3.5L10.5 8 6 12.5" />
                            </svg>
                          </button>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <button
                      type="button"
                      className="ws-gal-empty-specimen"
                      disabled={Boolean(uploading)}
                      onClick={() => fileInput.current?.click()}
                    >
                      <span className="ws-ccw-placeholder-mark">GALLERY SPECIMEN · SWIPE</span>
                      <strong>拖入或选择 2 张以上图片</strong>
                      <small>添加后可在此实时预览公众号左右滑动与图注效果</small>
                    </button>
                  )}
                </div>

                <div className="ws-video-ghost-line is-bottom" aria-hidden="true" />
              </div>
            </div>

            <p className="ws-ccw-stage-note">
              支持直接拖入图片到此区域；在右侧列表可拖拽排序并逐张填写图注。
            </p>
          </section>

          <aside className="ws-gal-inspector" aria-label="图集配置与排序">
            <section className="ws-ccw-group">
              <div className="ws-ccw-group-head">
                <span>图集标识</span>
                <em>IDENTITY</em>
              </div>
              <label className="ws-ccw-field">
                <span className="ws-ccw-field-head">
                  <span>标签文字（选填）</span>
                  <small className="ws-ccw-count">留空显示「{DEFAULT_GALLERY_LABEL}」</small>
                </span>
                <input
                  type="text"
                  className="ws-ccw-input-name"
                  maxLength={24}
                  value={label}
                  onChange={e => setLabel(e.target.value)}
                  disabled={Boolean(uploading)}
                  placeholder={DEFAULT_GALLERY_LABEL}
                />
              </label>
            </section>

            <section className="ws-ccw-group">
              <div className="ws-ccw-group-head">
                <span>添加图片</span>
                <div className="ws-gal-mode-seg" role="tablist" aria-label="添加方式">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={addMode === 'local'}
                    className={addMode === 'local' ? 'is-on' : ''}
                    onClick={() => setAddMode('local')}
                  >
                    本地图片
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={addMode === 'url'}
                    className={addMode === 'url' ? 'is-on' : ''}
                    onClick={() => setAddMode('url')}
                  >
                    粘贴链接{pendingUrlCount ? ` (${pendingUrlCount})` : ''}
                  </button>
                </div>
              </div>

              <input
                ref={fileInput}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/gif,image/webp,.png,.jpg,.jpeg,.gif,.webp"
                hidden
                onChange={event => {
                  chooseFiles(event.target.files)
                  event.target.value = ''
                }}
              />

              {addMode === 'local' ? (
                <button
                  type="button"
                  className={`ws-gal-drop${dragOverFiles ? ' is-over' : ''}`}
                  disabled={Boolean(uploading)}
                  onClick={() => fileInput.current?.click()}
                  onDragOver={e => {
                    if (e.dataTransfer?.types?.includes('Files')) {
                      e.preventDefault()
                      setDragOverFiles(true)
                    }
                  }}
                  onDragLeave={e => {
                    if (!e.currentTarget.contains(e.relatedTarget)) setDragOverFiles(false)
                  }}
                  onDrop={onFileDrop}
                >
                  <span className="ws-gal-drop-icon" aria-hidden="true">
                    <Icon name="upload" />
                  </span>
                  <span className="ws-gal-drop-copy">
                    <strong>{items.length ? '继续添加本地图片' : '拖入或选择多张本地图片'}</strong>
                    <small>支持 PNG、JPEG、GIF、WebP · 单张不超过 10 MB</small>
                  </span>
                </button>
              ) : (
                <div className="ws-gal-url-dock">
                  <textarea
                    value={urlInput}
                    onChange={e => setUrlInput(e.target.value)}
                    rows={3}
                    disabled={Boolean(uploading)}
                    placeholder={'https://example.com/1.jpg\nhttps://example.com/2.jpg'}
                  />
                  <div className="ws-gal-url-bar">
                    <span>支持多行粘贴，每行一个 HTTP/HTTPS 图片地址</span>
                    <button type="button" className="ws-btn" disabled={Boolean(uploading) || !urlInput.trim()} onClick={addUrls}>
                      添加到图集
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="ws-ccw-group">
              <div className="ws-ccw-group-head">
                <span>图集序列 · {items.length} 张</span>
                <em>SEQUENCE</em>
              </div>

              {items.length ? (
                <div className="ws-gal-list" aria-label="已选图片">
                  {items.map((item, index) => (
                    <div
                      key={item.key}
                      className={`ws-gal-item${index === activeIndex ? ' is-active' : ''}${dragItemIdx === index ? ' is-dragging' : ''}${dragOverIdx === index && dragItemIdx !== index ? ' is-drop-target' : ''}`}
                      draggable={!uploading && items.length > 1}
                      onClick={() => focusSlide(index)}
                      onDragStart={e => {
                        setDragItemIdx(index)
                        e.dataTransfer.effectAllowed = 'move'
                      }}
                      onDragOver={e => {
                        if (dragItemIdx === null) return
                        e.preventDefault()
                        setDragOverIdx(index)
                      }}
                      onDrop={e => {
                        if (dragItemIdx === null) return
                        e.preventDefault()
                        reorderItem(dragItemIdx, index)
                        setDragItemIdx(null)
                        setDragOverIdx(null)
                      }}
                      onDragEnd={() => {
                        setDragItemIdx(null)
                        setDragOverIdx(null)
                      }}
                    >
                      <div className="ws-gal-thumb">
                        <img src={item.previewUrl || item.src} alt={`第 ${index + 1} 张预览`} referrerPolicy="no-referrer" />
                        <span className="ws-gal-thumb-idx">{String(index + 1).padStart(2, '0')}</span>
                      </div>
                      <div className="ws-gal-item-body">
                        <input
                          value={item.caption}
                          onChange={e => updateCaption(index, e.target.value)}
                          onFocus={() => focusSlide(index)}
                          maxLength={120}
                          disabled={Boolean(uploading)}
                          placeholder="输入图注（选填）"
                        />
                        <div className="ws-gal-item-meta">
                          <span>{item.file ? '本地待传' : '网络图片'}</span>
                          {item.caption ? <span>{item.caption.length} / 120</span> : null}
                        </div>
                      </div>
                      <div className="ws-gal-item-ops" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          className="ws-icon-btn"
                          aria-label="上移"
                          disabled={Boolean(uploading) || index === 0}
                          onClick={() => moveItem(index, -1)}
                        >
                          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="ws-icon-btn"
                          aria-label="下移"
                          disabled={Boolean(uploading) || index === items.length - 1}
                          onClick={() => moveItem(index, 1)}
                        >
                          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M8 3.5v9M4.5 9L8 12.5 11.5 9" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="ws-icon-btn is-danger"
                          aria-label="移除"
                          disabled={Boolean(uploading)}
                          onClick={() => removeItem(index)}
                        >
                          <Icon name="close" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="ws-gal-list-empty">
                  还没有图片，至少添加 2 张即可生成横滑图集。
                </div>
              )}
            </section>

            {error ? <p className="ws-ccw-callout is-warn" role="alert">{error}</p> : null}
          </aside>
        </div>

        <footer className="ws-ccw-foot">
          <div className="ws-ccw-foot-left">
            <span className="ws-ccw-foot-note">
              {uploading
                ? `正在上传第 ${uploading.current} / ${uploading.total} 张图片…`
                : needed > 0
                  ? `还需添加 ${needed} 张图片即可生成横滑图集`
                  : `共 ${effectiveCount} 张图片，将按当前顺序横向滑动展示`}
            </span>
          </div>
          <div className="ws-ccw-foot-right">
            <button type="button" className="ws-btn" disabled={Boolean(uploading)} onClick={close}>取消</button>
            <button type="submit" className="ws-btn is-primary" disabled={Boolean(uploading)}>
              {uploading
                ? `正在上传 ${uploading.current}/${uploading.total}…`
                : `${existingGallery ? '更新横滑图集' : '插入横滑图集'}${effectiveCount ? `（${effectiveCount} 张）` : ''}`}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}

function InsertItemGlyph({ id }) {
  switch (id) {
    case 'quote':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4.5v7M6.5 5.5h6.5M6.5 9h5" /></svg>
    case 'QUOTE':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M3.2 8.2c0-2.1 1.3-3.7 3.3-4.2l.5 1.1c-1.1.4-1.8 1.2-1.9 2.3h1.6v3.8H3.2V8.2zm6.4 0c0-2.1 1.3-3.7 3.3-4.2l.5 1.1c-1.1.4-1.8 1.2-1.9 2.3h1.6v3.8H9.6V8.2z" /></svg>
    case 'TIP':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2.5a4 4 0 0 0-2.2 7.3c.5.4.7.9.7 1.4h3c0-.5.2-1 .7-1.4A4 4 0 0 0 8 2.5zM6.5 13.5h3" /></svg>
    case 'WARN':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2.8 13.6 13H2.4L8 2.8zM8 6.8v2.8M8 11.4h.01" /></svg>
    case 'NOTE':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="5.5" /><path d="M8 7.4v3.2M8 5.2h.01" /></svg>
    case 'TLDR':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 4.5h10M3 8h7.5M3 11.5h5" /></svg>
    case 'bash':
    case 'text':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 5 6.8 8 3.5 11M8.5 11h4" /></svg>
    case 'prompt':
      return <span className="ws-fp-pill-glyph">P</span>
    case 'promptbox':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.2 1.8"><rect x="2.5" y="3" width="11" height="10" rx="2" /></svg>
    case 'promptmin':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M2.5 3.2h4.2" /><rect x="2.5" y="5.6" width="11" height="7.6" rx="1.8" strokeDasharray="2 1.8" /></svg>
    case 'image':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2.5" y="3.2" width="11" height="9.6" rx="1.8" /><circle cx="6" cy="6.5" r="1" fill="currentColor" stroke="none" /><path d="M3.5 11.5 6.6 8.4l2.2 2.1 1.6-1.5 2.1 2.5" /></svg>
    case 'long':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="2.5" width="8" height="11" rx="1.6" /><path d="M8 5.2v5.6M6.4 6.8 8 5.2l1.6 1.6M6.4 9.2 8 10.8l1.6-1.6" /></svg>
    case 'gallery':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3.5" width="8.5" height="9" rx="1.5" /><path d="M12.5 5v6M14.3 6.2v3.6" /></svg>
    case 'video':
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2.2" y="3.5" width="11.6" height="9" rx="1.8" /><path d="M6.8 6.2 10.2 8l-3.4 1.8V6.2z" fill="currentColor" stroke="none" /></svg>
    case 'rule':
    default:
      return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M2.5 8h11" /></svg>
  }
}

function Editor({ articleId, block, number, layoutPreferences, palette, busy, isFirst, isLast, nextId, onInsertAfter, onDone }) {
  const [draft, setDraft] = React.useState(() => draftsFor(articleId).get(block.id) ?? { text: block.text, original: block.text })
  const storageFailed = useStudio(s => s.draftStorageFailed)
  const [preview, setPreview] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [card, setCard] = React.useState(null)
  const ref = React.useRef(null)
  const menu = React.useRef(null)
  const lock = React.useRef(false)
  const changed = draft.text.trim() !== draft.original
  const conflict = block.text !== draft.original
  const empty = !draft.text.trim()
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      el.style.height = '0px'
      el.style.height = `${el.scrollHeight}px`
    }
    fit()
    const observer = new ResizeObserver(entries => {
      const width = entries[0].contentRect.width
      if (width !== lastWidth) { lastWidth = width; fit() }
    })
    let lastWidth
    observer.observe(el)
    return () => observer.disconnect()
  }, [draft.text, preview])
  React.useEffect(() => {
    if (!preview) ref.current?.focus({ preventScroll: true })
  }, [preview])
  const edit = text => {
    const next = { ...draft, text }
    trackParagraphDraft(articleId, block.id, text.trim() === draft.original ? null : next)
    setDraft(next)
  }
  const cancel = () => {
    if (lock.current) return
    trackParagraphDraft(articleId, block.id, null)
    onDone()
  }
  const save = async (remove = false, advance = false) => {
    if (lock.current || busy || (!changed && !remove) || conflict || (empty && !remove)) return
    lock.current = true
    setSaving(true)
    const ok = await act('block/update', { id: articleId, blockId: block.id, text: remove ? '' : draft.text, expectedText: draft.original })
    lock.current = false
    if (ok) {
      trackParagraphDraft(articleId, block.id, null)
      onDone(advance ? nextId : null)
    } else setSaving(false)
  }
  const format = id => {
    const el = ref.current
    if (!el) return
    const { selectionStart: start, selectionEnd: end } = el
    if (['image', 'long', 'gallery', 'video', 'prompt', 'promptbox', 'promptmin'].includes(id)) {
      if (menu.current) menu.current.open = false
      if (id === 'video') {
        const nextCard = start === end && isVideoCardText(draft.text)
          ? { id, start: 0, end: draft.text.length, selection: draft.text }
          : { id, start, end, selection: draft.text.slice(start, end) }
        setState({
          videoCardModal: {
            card: nextCard,
            layoutStyle: layoutPreferences?.style,
            palette,
            onUpload: file => uploadImage(file, articleId),
            onClose: () => { setState({ videoCardModal: null }); focusRange(nextCard.start, nextCard.end) },
            onInsert: markdown => {
              const next = formatSelection(draft.text, nextCard.start, nextCard.end, nextCard.id, markdown)
              if (next.text.length > 20000) throw new Error('插入后会超过这一段的 20000 字符上限。')
              setState({ videoCardModal: null })
              applyFormat(next)
            },
          },
        })
        return
      }
      if (id === 'gallery' && start === end && parseGalleryBlock(draft.text)) {
        setCard({ id, start: 0, end: draft.text.length, selection: draft.text })
      } else {
        setCard({ id, start, end, selection: draft.text.slice(start, end) })
      }
      return
    }
    applyFormat(formatSelection(draft.text, start, end, id))
  }
  const focusRange = (start, end) => {
    requestAnimationFrame(() => {
      ref.current?.focus({ preventScroll: true })
      ref.current?.setSelectionRange(start, end)
    })
  }
  const applyFormat = next => {
    if (next.text.length > 20000) { toast('这一段最多可编辑 20000 个字符。', true); return }
    if (menu.current) menu.current.open = false
    edit(next.text)
    focusRange(next.start, next.end)
  }
  React.useEffect(() => {
    const dismiss = event => {
      if (menu.current?.open && !menu.current.contains(event.target)) menu.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  const pasteImage = event => {
    if (saving) return
    const data = event.clipboardData
    const item = [...(data?.items ?? [])].find(item => item.kind === 'file' && item.type.startsWith('image/'))
    const file = item?.getAsFile() ?? [...(data?.files ?? [])].find(file => file.type.startsWith('image/'))
    if (!file) return
    event.preventDefault()
    if (menu.current) menu.current.open = false
    const el = ref.current
    const start = el.selectionStart
    const end = el.selectionEnd
    setCard({ id: 'image', start, end, selection: draft.text.slice(start, end), file })
  }
  return (
    <div className="ws-editor" onKeyDown={event => {
      if (card) return
      if (event.nativeEvent.isComposing || event.keyCode === 229) return
      if (event.key === 'Escape') {
        event.preventDefault()
        if (menu.current?.open) { menu.current.open = false; ref.current?.focus() }
        else cancel()
      }
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault()
        if (!event.shiftKey || nextId) void save(false, event.shiftKey)
      }
    }}>
      <div className="ws-editor-tools">
        <div className="ws-editor-head-left">
          <span className="ws-editor-badge">第 {number} 段</span>
          {!preview && !saving ? (
            <>
              <i className="ws-editor-sep" aria-hidden="true" />
              <div className="ws-editor-block-ops" role="group" aria-label="段落快捷操作">
                <button type="button" className="ws-editor-tool is-icon" title={changed ? '请先保存修改再调整顺序' : '上移这段'} aria-label="上移这段"
                  disabled={isFirst || busy || changed || conflict} onClick={() => void act('block/move', { id: articleId, blockId: block.id, direction: 'up' })}>
                  <Icon name="arrowUp" size={13} />
                </button>
                <button type="button" className="ws-editor-tool is-icon" title={changed ? '请先保存修改再调整顺序' : '下移这段'} aria-label="下移这段"
                  disabled={isLast || busy || changed || conflict} onClick={() => void act('block/move', { id: articleId, blockId: block.id, direction: 'down' })}>
                  <Icon name="arrowDown" size={13} />
                </button>
                {onInsertAfter ? (
                  <button type="button" className="ws-editor-tool" title={changed ? '请先保存修改再插入段落' : '在此段下方插入新段落'}
                    disabled={busy || changed || conflict} onClick={() => onInsertAfter(block.id)}>+ 插段</button>
                ) : null}
                <button type="button" className="ws-editor-tool is-ai" title="带入左侧改稿对话，让 AI 协助修改这一段"
                  disabled={busy} onClick={() => {
                    setState({ chatOpen: true, chatDraftSeed: { text: `第 ${number} 段：`, at: Date.now() } })
                    if (!changed) onDone()
                  }}>交给 AI</button>
              </div>
            </>
          ) : null}
        </div>
        <div className="ws-editor-head-right">
          {!preview && !saving ? <>
            <div className="ws-format-group" role="group" aria-label="文字强调">
              {emphasisFormats.map(item => <button key={item.id} type="button" className={`ws-editor-fmt ws-format-${item.id}`}
                title={item.label} aria-label={item.label} onMouseDown={e => e.preventDefault()} onClick={() => format(item.id)}>{item.symbol}</button>)}
            </div>
            <details className="ws-format-insert" ref={menu}>
              <summary className="ws-editor-tool">
                <span>插入</span>
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4.5 6.5L8 10l3.5-3.5" />
                </svg>
              </summary>
              <div className="ws-format-panel">
                {insertFormats.map(group => {
                  const kicker = group.label === '引用与提示' ? 'CALLOUTS' : group.label === '代码与提示词' ? 'CODE & PROMPT' : 'MEDIA'
                  const cols3 = group.label === '引用与提示'
                  return (
                    <div className={`ws-format-section${cols3 ? ' is-cols-3' : ''}`} key={group.label} role="group" aria-label={group.label}>
                      <div className="ws-fp-head">
                        <span>{group.label}</span>
                        <em>{kicker}</em>
                      </div>
                      <div className="ws-fp-grid">
                        {group.items.map(([id, label]) => {
                          const opensModal = ['prompt', 'promptbox', 'promptmin', 'image', 'long', 'gallery', 'video'].includes(id)
                          return (
                            <button
                              type="button"
                              key={id}
                              className={`ws-fp-item${id === 'rule' ? ' is-wide' : ''}`}
                              onClick={() => format(id)}
                            >
                              <span className={`ws-fp-ico is-${id}`} aria-hidden="true">
                                <InsertItemGlyph id={id} />
                              </span>
                              <span className="ws-fp-label">{label}</span>
                              {opensModal ? <span className="ws-fp-arrow" aria-hidden="true">↗</span> : null}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </details>
          </> : null}
          <button type="button" className="ws-editor-tool is-preview-toggle" aria-pressed={preview} disabled={saving} onClick={() => setPreview(!preview)}>{preview ? '继续编辑' : '预览'}</button>
        </div>
      </div>
      {preview ? <div className="ws-editor-preview">{splitMarkdown(draft.text, { bodyOnly: true }).blocks.map((text, index) =>
        <BlockBody key={index} layoutPreferences={layoutPreferences} palette={palette} block={{ kind: blockKind(text), text }} />)}</div> : (
        <textarea ref={ref} className="ws-edit" value={draft.text} aria-label={`编辑第 ${number} 段`} readOnly={saving}
          placeholder="输入正文内容…（支持 Markdown，可直接粘贴图片）"
          maxLength={20000} onChange={event => edit(event.target.value)} onPaste={pasteImage} />
      )}
      <div className="ws-editor-footer">
        <span
          className={`ws-editor-status${conflict ? ' is-bad' : changed ? ' is-dirty' : ''}`}
          role="status"
        >
          <i aria-hidden="true" />
          {saving ? '正在保存…' : storageFailed ? '本地暂存失败，退出前请保存正文' : conflict ? '正文已有新版本，当前修改仍保留' : empty ? '清空后可手动删除这段' : changed ? '已在本机暂存，尚未写入正文' : '⌘ / Ctrl + Enter 保存'}
        </span>
        <div className="ws-editor-actions">
          {conflict ? <button type="button" className="ws-btn" onClick={() => copyText(draft.text, '已复制未保存的修改')}>复制修改</button> : null}
          {!empty ? <button type="button" className="ws-btn ws-delete-block" title="删除当前段落，可通过顶部撤销恢复" disabled={saving || busy || conflict} onClick={() => void save(true)}>删除</button> : null}
          <button type="button" className="ws-btn" disabled={saving} onClick={cancel}>取消</button>
          {nextId && !empty ? <button type="button" className="ws-btn" title="⌘ / Ctrl + Shift + Enter" disabled={saving || busy || !changed || conflict}
            onClick={() => void save(false, true)}>保存并改下一段</button> : null}
          <button type="button" className={`ws-btn ${empty ? 'is-danger-solid' : 'is-primary'}`} disabled={saving || busy || !changed || conflict} onClick={() => void save(empty)}>{empty ? '删除段落' : '保存'}</button>
        </div>
      </div>
      {card?.id === 'gallery' ? <GalleryInsert card={card} onClose={() => { setCard(null); focusRange(card.start, card.end) }}
        onUpload={file => uploadImage(file, articleId)}
        onInsert={markdown => {
          const next = formatSelection(draft.text, card.start, card.end, card.id, markdown)
          if (next.text.length > 20000) throw new Error('插入后会超过这一段的 20000 字符上限。')
          setCard(null)
          applyFormat(next)
        }} /> : card ? <CardInsert card={card} onClose={() => { setCard(null); focusRange(card.start, card.end) }}
        onUpload={file => uploadImage(file, articleId)}
        onInsert={markdown => {
          const next = formatSelection(draft.text, card.start, card.end, card.id, markdown)
          if (next.text.length > 20000) throw new Error('插入后会超过这一段的 20000 字符上限。')
          setCard(null)
          applyFormat(next)
        }} /> : null}
    </div>
  )
}

function Annotation({ block, job, number }) {
  const check = block.check
  const compare = block.previousText != null ? <button type="button" className="ws-note-btn" onClick={() => setState({ dialog: 'block-revision', revisionBlockId: block.id })}>看改动</button> : null
  if ((job?.kind === 'fix' && job.target === block.id) || (job?.kind === 'fixall' && job.targets.includes(block.id))) return <div className="ws-note is-busy"><span className="ws-shimmer">正在改写这一段…</span></div>
  if (!check) return compare ? <div className="ws-note-actions">{compare}</div> : null
  if (check.status === 'pass') return <div className="ws-mark is-pass"><Icon name="check" size={14} />已通过 {compare}</div>
  if (check.status === 'kept') return <div className="ws-mark">保留原样 {compare}</div>
  if (check.status === 'fixed') {
    return (
      <div className="ws-note">
        <p className="ws-note-title">第 {number} 段 · 已改写，待复测</p>
        {compare || block.hasPrev ? <div className="ws-note-actions">{compare}{block.hasPrev ? <button type="button" className="ws-note-btn" onClick={() => act('block/revert', { blockId: block.id })}>退回上一版</button> : null}</div> : null}
      </div>
    )
  }
  if (check.status !== 'flag') return compare
  return (
    <div className="ws-note is-flag">
      <p className="ws-note-title">第 {number} 段 · {noteLabel(check)}</p>
      {check.worse ? <p className="ws-note-text">改完分数反而升了，建议退回上一版的写法。</p>
        : check.fixes >= 2 ? <p className="ws-note-text">这一段已经改过两轮。建议你用自己平时说话的方式重说一遍，点正文就能直接改。</p>
        : check.source !== 'api' && check.score < 0.6 ? <p className="ws-note-text">0.5–0.6 是噪声带，每次重测都会浮动，可以不改。</p> : null}
      <div className="ws-note-actions">
        {compare}
        {check.worse && block.hasPrev ? <button type="button" className="ws-note-btn is-main" onClick={() => act('block/revert', { blockId: block.id })}>退回上一版</button>
          : <button type="button" className="ws-note-btn is-main" disabled={Boolean(job)} onClick={() => act('block/fix', { blockId: block.id })}>改这段</button>}
        <button type="button" className="ws-note-btn" onClick={() => act('block/keep', { blockId: block.id })}>保留</button>
      </div>
    </div>
  )
}

function PaperTitle({ article, busy, chars }) {
  const [editing, setEditing] = React.useState(() => draftsFor(article.id).has(TITLE))
  const [draft, setDraft, clear, conflict] = usePaperInput(article.id, TITLE, article.title)
  const [saving, setSaving] = React.useState(false)
  const ref = React.useRef(null)
  const lock = React.useRef(false)
  const value = draft.trim()
  const changed = value !== article.title
  React.useLayoutEffect(() => {
    if (!editing) return
    const el = ref.current
    if (!el) return
    const fit = () => {
      el.style.height = '0px'
      el.style.height = `${el.scrollHeight}px`
    }
    fit()
    const observer = new ResizeObserver(entries => {
      const width = entries[0].contentRect.width
      if (width !== lastWidth) { lastWidth = width; fit() }
    })
    let lastWidth
    observer.observe(el)
    return () => observer.disconnect()
  }, [draft, editing])
  React.useEffect(() => {
    if (editing) ref.current?.focus({ preventScroll: true })
  }, [editing])
  const start = () => {
    setEditing(true)
  }
  const cancel = () => {
    if (lock.current) return
    clear()
    setEditing(false)
  }
  const save = async () => {
    if (lock.current || busy || !value || !changed) return
    lock.current = true
    if (conflict && !await confirmAction(`标题已变为「${article.title}」。要用当前输入覆盖它吗？`)) {
      lock.current = false
      return
    }
    setSaving(true)
    const ok = await act('title/pick', { id: article.id, text: value })
    lock.current = false
    setSaving(false)
    if (ok) { clear(); setEditing(false) }
  }
  if (editing) return (
    <div className="ws-editor ws-title-editor" onKeyDown={event => {
      if (event.nativeEvent.isComposing || event.keyCode === 229) return
      if (event.key === 'Escape') { event.preventDefault(); cancel() }
      if (event.key === 'Enter') { event.preventDefault(); void save() }
    }}>
      <textarea ref={ref} className="ws-title-input" aria-label="编辑文章标题" rows={2} maxLength={80}
        value={draft} readOnly={saving} onChange={event => setDraft(event.target.value.replace(/\s*\r?\n\s*/g, ' '))} />
      <div className="ws-editor-footer">
        <span role="status">{saving ? '正在保存…' : !value ? '标题不能为空' : `${value.length} / 80 字 · Enter 保存，Esc 取消`}</span>
        <div>
          <button type="button" className="ws-btn" disabled={saving} onClick={cancel}>取消</button>
          <button type="button" className="ws-btn is-primary" disabled={saving || busy || !value || !changed} onClick={() => void save()}>保存标题</button>
        </div>
      </div>
    </div>
  )
  return (
    <>
      <div className="ws-paper-title-head">
        <h1 className="ws-title"><button type="button" className="ws-title-button" disabled={busy}
          title="点击编辑标题" onClick={start}>{cleanDisplayTitle(article.title) || '还没有标题'}</button></h1>
        {chars != null ? <span className="ws-pp-paper-meta">{chars.toLocaleString()} 字 · 约 {readMinutes(chars)} 分钟读完</span> : null}
      </div>
    </>
  )
}

function BlankDraftCard({ article, busy }) {
  const [composing, setComposing] = React.useState(() => draftsFor(article.id).has(INSERT))
  const [text, setText, clear] = usePaperInput(article.id, INSERT, 'end')
  const cancel = async () => {
    if (text.trim() && !await confirmAction('要放弃刚写的第一段吗？', { danger: true, confirmText: '放弃', cancelText: '继续写' })) return
    clear()
    setComposing(false)
  }
  const [saving, setSaving] = React.useState(false)
  const ref = React.useRef(null)
  const reimportReason = article.publishedAt ? '已发布稿件不能覆盖正文。'
    : article.job || article.coverJob || article.inlineDiagramJob || article.imageImport?.total
      ? '请等当前任务完成后再导入。' : ''

  React.useLayoutEffect(() => {
    if (!composing) return
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${Math.max(108, el.scrollHeight)}px`
  }, [text, composing])

  React.useEffect(() => {
    if (composing) ref.current?.focus({ preventScroll: true })
  }, [composing])

  const save = async () => {
    const trimmed = text.trim()
    if (!trimmed || saving || busy) return
    setSaving(true)
    const ok = await act('block/append', { id: article.id, text: trimmed })
    setSaving(false)
    if (ok) {
      clear()
      setComposing(false)
    }
  }

  if (composing) {
    return (
      <div
        className="ws-editor ws-blank-editor"
        onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return
          if (event.key === 'Escape') {
            event.preventDefault()
            if (!saving) cancel()
          }
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            event.preventDefault()
            void save()
          }
        }}
      >
        <div className="ws-editor-tools">
          <span>写下第一段</span>
          <span className="ws-muted ws-small">空一行会自动分段</span>
        </div>
        <textarea
          ref={ref}
          className="ws-edit"
          value={text}
          aria-label="写下第一段正文"
          readOnly={saving}
          maxLength={20000}
          placeholder="直接开始写正文…（支持 Markdown，空一行可一次写多段）"
          onChange={e => setText(e.target.value)}
        />
        <div className="ws-editor-footer">
          <span role="status">{saving ? '正在保存…' : '⌘ / Ctrl + Enter 保存，Esc 取消'}</span>
          <div>
            <button type="button" className="ws-btn" disabled={saving} onClick={cancel}>取消</button>
            <button type="button" className="ws-btn is-primary" disabled={saving || busy || !text.trim()} onClick={() => void save()}>保存正文</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="ws-blank-draft">
      <p className="ws-blank-draft-title">这篇稿面已备好，等你落笔</p>
      <p className="ws-blank-draft-desc">
        {article.sourceBag
          ? '右侧「原备料袋」已为你展开要点与攒好的想法——可以直接动笔写第一段、点击素材插入正文，或导入在外部写好的 Markdown。'
          : '可以直接在纸面写下第一段，也可以导入写好的 Markdown 文件，或在左侧通过对话起草。'}
      </p>
      <div className="ws-blank-draft-actions">
        <button type="button" className="ws-btn is-primary" disabled={busy} onClick={() => setComposing(true)}>
          开始写第一段
        </button>
        <button
          type="button"
          className="ws-btn"
          disabled={busy || Boolean(reimportReason)}
          title={reimportReason || undefined}
          onClick={() => setState({ dialog: 'reimport', reimportArticleId: article.id })}
        >
          <Icon name="upload" size={14} />导入 Markdown
        </button>
      </div>
    </div>
  )
}

function InlineBlockComposer({ articleId, afterBlockId = null, afterNumber = null, busy, onClose }) {
  const [text, setText, clear, moved] = usePaperInput(articleId, INSERT, afterBlockId ?? 'end')
  const cancel = async () => {
    if (text.trim() && !await confirmAction('要放弃尚未写入正文的段落吗？', { danger: true, confirmText: '放弃', cancelText: '继续写' })) return
    clear()
    onClose()
  }
  const [saving, setSaving] = React.useState(false)
  const ref = React.useRef(null)

  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${Math.max(88, el.scrollHeight)}px`
  }, [text])

  React.useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])

  const save = async () => {
    const trimmed = text.trim()
    if (!trimmed || saving || busy) return
    setSaving(true)
    const ok = await act('block/append', {
      id: articleId,
      text: trimmed,
      ...(afterBlockId ? { afterBlockId } : {}),
    })
    setSaving(false)
    if (ok) {
      clear()
      onClose()
    }
  }

  return (
    <div
      className="ws-editor ws-inline-insert"
      onKeyDown={event => {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return
        if (event.key === 'Escape') {
          event.preventDefault()
          if (!saving) cancel()
        }
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault()
          void save()
        }
      }}
    >
      <div className="ws-editor-tools">
        <span>{afterNumber != null ? `在第 ${afterNumber} 段后插入` : moved ? '原插入位置已删除，将写入文末' : '文末续写新段落'}</span>
        <span className="ws-muted ws-small">空一行自动拆成多段</span>
      </div>
      <textarea
        ref={ref}
        className="ws-edit"
        value={text}
        aria-label={afterNumber != null ? `在第 ${afterNumber} 段后插入新段落` : '文末续写新段落'}
        readOnly={saving}
        maxLength={20000}
        placeholder="输入要新增的正文（支持 Markdown，空一行可一次写多段）…"
        onChange={e => setText(e.target.value)}
      />
      <div className="ws-editor-footer">
        <span role="status">{saving ? '正在写入…' : '⌘ / Ctrl + Enter 写入，Esc 取消'}</span>
        <div>
          <button type="button" className="ws-btn" disabled={saving} onClick={cancel}>取消</button>
          <button type="button" className="ws-btn is-primary" disabled={saving || busy || !text.trim()} onClick={() => void save()}>写入正文</button>
        </div>
      </div>
    </div>
  )
}

// Keep annotations in their own column. Only the tail of the scroll area can grow.
function usePaperAnnotations(wrapRef) {
  React.useLayoutEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const notes = [...wrap.querySelectorAll(':scope > .ws-row > .ws-margin > *')]
    if (!notes.length) {
      wrap.style.removeProperty('--paper-note-tail')
      return
    }
    const rows = [...wrap.children]
    const layout = () => {
      if (getComputedStyle(notes[0]).position !== 'absolute') {
        wrap.style.removeProperty('--paper-note-tail')
        return
      }
      const measurements = notes.map(note => ({
        anchor: note.parentElement.getBoundingClientRect().top,
        height: note.offsetHeight,
      }))
      const tail = rows.at(-1).getBoundingClientRect().bottom
      const placements = stackPaperAnnotations(measurements)
      for (const [index, note] of notes.entries()) {
        note.style.setProperty('--paper-note-offset', `${placements[index].top - measurements[index].anchor}px`)
      }
      wrap.style.setProperty('--paper-note-tail', `${Math.max(0, Math.ceil(placements.at(-1).bottom - tail))}px`)
    }
    layout()
    const observer = new ResizeObserver(layout)
    observer.observe(wrap)
    for (const node of [...rows, ...notes]) observer.observe(node)
    return () => observer.disconnect()
  })
}

function Paper({ article, chars, reviewTarget, reviewPulse, searchMatchedIds }) {
  const wrapRef = React.useRef(null)
  usePaperAnnotations(wrapRef)
  const editing = useStudio(s => s.editing)
  const job = article.job
  const pending = useStudio(s => s.pending)
  const [target, setInsertingAfter] = React.useState(() => draftsFor(article.id).get(INSERT)?.original ?? null)
  const anchor = target ?? draftsFor(article.id).get(INSERT)?.original
  const insertingAfter = anchor && !article.blocks.some(block => block.id === anchor) ? 'end' : anchor
  const startInsertion = id => {
    if (draftsFor(article.id).has(INSERT) && id !== insertingAfter) {
      toast('请先保存或取消正在续写的段落')
      wrapRef.current?.querySelector('.ws-inline-insert textarea')?.focus()
      return
    }
    setState({ editing: null })
    setInsertingAfter(id)
  }
  if (job?.kind === 'draft') {
    return (
      <div ref={wrapRef} className="ws-sheet-wrap">
        <div className="ws-row"><div className="ws-sheet is-first is-last"><p className="ws-live">{job.text || <span className="ws-shimmer">正在写正文…</span>}</p></div><div className="ws-margin" /></div>
      </div>
    )
  }
  if (!article.blocks.length) {
    return (
      <div ref={wrapRef} className="ws-sheet-wrap is-neo">
        <div className="ws-row">
          <div className="ws-sheet is-first"><PaperTitle key={article.id} article={article} chars={chars} busy={Boolean(job || pending)} /></div>
          <div className="ws-margin" />
        </div>
        <div className="ws-row">
          <div className="ws-sheet is-last">
            <BlankDraftCard article={article} busy={Boolean(job || pending)} />
          </div>
          <div className="ws-margin" />
        </div>
      </div>
    )
  }
  const busy = Boolean(job || pending)
  return (
    <div ref={wrapRef} className="ws-sheet-wrap is-neo">
      <div className="ws-row">
        <div className="ws-sheet is-first"><PaperTitle key={article.id} article={article} chars={chars} busy={busy} /></div>
        <div className="ws-margin" />
      </div>
      {article.blocks.map((block, index) => {
        const flagged = block.check?.status === 'flag'
        const searchHit = searchMatchedIds?.has(block.id)
        return (
          <React.Fragment key={block.id}>
            <div className={`ws-row ${reviewTarget === block.id ? 'is-review-target' : ''} ${reviewPulse === block.id ? 'is-review-pulse' : ''} ${searchHit ? 'is-search-hit' : ''}`} id={`ws-review-${article.id}-${block.id}`}>
              <div className={`ws-sheet${flagged ? ' is-flag' : ''}${block.kind === 'heading' ? ' is-heading' : ''}`}>
                {editing === block.id ? <span className="ws-no" aria-hidden="true">{index + 1}</span> :
                  <button type="button" className="ws-no ws-edge-edit" aria-label={`编辑第 ${index + 1} 段`} disabled={busy}
                    onClick={() => openParagraph(article.id, block.id)}><span>{index + 1}</span><span aria-hidden="true">✎</span></button>}
                {editing === block.id ? <Editor key={block.id} articleId={article.id} block={block} number={index + 1} layoutPreferences={article.effectiveLayoutPreferences} palette={article.xhsPalette} busy={busy}
                  isFirst={index === 0} isLast={index === article.blocks.length - 1}
                  nextId={article.blocks[index + 1]?.id}
                  onInsertAfter={startInsertion}
                  onDone={nextId => {
                  const state = getState()
                  if (state.editing !== block.id) return
                  if (nextId && state.data?.current?.blocks.some(item => item.id === nextId)) {
                    openParagraph(article.id, nextId)
                    return
                  }
                  setState({ editing: null })
                  requestAnimationFrame(() => document.getElementById(`ws-review-${article.id}-${block.id}`)?.querySelector('.ws-block')?.focus({ preventScroll: true }))
                }} />
                  : isSvgCardText(block.text) ? <div className="ws-block ws-svg-block">
                    <BlockBody block={block} articleId={article.id} layoutPreferences={article.effectiveLayoutPreferences} />
                  </div> : isVideoCardText(block.text) ? <div className="ws-block ws-svg-block">
                    <BlockBody block={block} layoutPreferences={article.effectiveLayoutPreferences} palette={article.xhsPalette}
                      onEdit={busy ? null : () => setState({
                        videoCardModal: {
                          card: { id: 'video', start: 0, end: block.text.length, selection: block.text },
                          layoutStyle: article.effectiveLayoutPreferences?.style,
                          palette: article.xhsPalette,
                          onUpload: file => uploadImage(file, article.id),
                          onClose: () => setState({ videoCardModal: null }),
                          onInsert: async markdown => {
                            if (markdown !== block.text) {
                              const ok = await act('block/update', { id: article.id, blockId: block.id, text: markdown, expectedText: block.text })
                              if (!ok) throw new Error('保存失败，请稍后重试。')
                              trackParagraphDraft(article.id, block.id, null)
                            }
                            setState({ videoCardModal: null })
                          },
                        },
                      })} />
                    {draftsFor(article.id).has(block.id) ? <span className="ws-unsaved">有未保存的修改</span> : null}
                  </div> : <button type="button" className="ws-block" disabled={busy} title="点一下直接改这一段" onClick={() => openParagraph(article.id, block.id)}>
                    <BlockBody block={block} layoutPreferences={article.effectiveLayoutPreferences} palette={article.xhsPalette} />
                    {draftsFor(article.id).has(block.id) ? <span className="ws-unsaved">有未保存的修改</span> : null}
                  </button>}
              </div>
              <div className="ws-margin"><Annotation block={block} job={job} number={index + 1} /></div>
            </div>
            {insertingAfter === block.id ? (
              <div className="ws-row">
                <div className="ws-sheet">
                  <InlineBlockComposer articleId={article.id} afterBlockId={block.id} afterNumber={index + 1} busy={busy} onClose={() => setInsertingAfter(null)} />
                </div>
                <div className="ws-margin" />
              </div>
            ) : null}
          </React.Fragment>
        )
      })}
      <div className="ws-row">
        <div className="ws-sheet is-last ws-paper-tail">
          {insertingAfter === 'end' ? (
            <InlineBlockComposer articleId={article.id} busy={busy} onClose={() => setInsertingAfter(null)} />
          ) : (
            <button type="button" className="ws-paper-append" disabled={busy} onClick={() => startInsertion('end')}>
              <Icon name="plus" size={14} /><span>续写一段</span>
            </button>
          )}
        </div>
        <div className="ws-margin" />
      </div>
    </div>
  )
}

function LayoutView({ article, brand, mp }) {
  const pending = useStudio(s => s.pending)
  const layout = useStudio(s => s.layout)
  const tried = useStudio(s => s.bannerTried)
  const [previewMode, setPreviewMode] = React.useState('article')
  const [info, setInfo] = React.useState(null) // 最近一次成功读到的 studioLayout.info()
  const [ready, setReady] = React.useState(false) // 当前 iframe 的接口是否就绪
  const [picked, setPicked] = React.useState(null) // 风格 / 配色点下去、保存结果回来之前的选中态
  const frame = React.useRef(null)
  React.useEffect(() => { setPreviewMode('article'); setInfo(null); setPicked(null) }, [article.id])
  const showFrame = Boolean(layout?.html) && !layout.loading && !layout.error
  // Chrome 的 CSP 转换把 window.studioLayout= 挪进了外置 layout-preview.js，不能据此判旧版
  const legacy = showFrame && getHostKind() !== 'chrome' && !layout.html.includes('window.studioLayout=')
  const readInfo = () => {
    try {
      const bridge = frame.current?.contentWindow?.studioLayout
      if (!bridge) return
      setInfo(bridge.info())
      setReady(true)
    } catch {
      // The frame is replaced when a new preview arrives.
    }
  }
  const syncOptions = () => {
    const banner = article.banner
    try {
      frame.current?.contentWindow?.setStudioOptions?.({
        banner, busy: Boolean(article.job) || Boolean(pending),
        status: article.job?.kind === 'banner' ? '正在生成横幅…'
          : banner.style === 'none' ? ''
          : banner.warnings.length ? `有 ${banner.warnings.length} 处字数提醒`
          : banner.ready ? '已生成' : '待生成',
        layoutPreferences: article.layoutPreferences,
        followCard: article.followCard, followPending: pending === 'layout/follow-card',
      }, (path, body) => act(path, { ...body, id: article.id }))
    } catch {
      // The frame is replaced when a new preview arrives.
    }
  }
  // iframe 里的点击和按键到不了成稿台的文档：转发过来，让「···」菜单点外面就关、Esc 也能关菜单和自查
  const forwardEvents = () => {
    const doc = frame.current?.contentDocument
    if (!doc) return
    doc.addEventListener('pointerdown', () => document.dispatchEvent(new Event('pointerdown', { bubbles: true })))
    doc.addEventListener('keydown', event => {
      if (event.key === 'Escape') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
  }
  const connect = () => { forwardEvents(); syncOptions(); readInfo() }
  const lookAt = React.useRef(null)
  const onLook = index => {
    if (previewMode === 'article') frame.current?.contentWindow?.studioLayout?.focusVideo(index)
    else { lookAt.current = index; setPreviewMode('article') }
  }
  React.useEffect(() => {
    if (previewMode !== 'article' || lookAt.current == null) return
    const index = lookAt.current
    lookAt.current = null
    frame.current?.contentWindow?.studioLayout?.focusVideo(index)
  }, [previewMode])
  React.useLayoutEffect(() => {
    syncOptions()
    const iframe = frame.current
    iframe?.addEventListener('studio-options-ready', syncOptions)
    return () => iframe?.removeEventListener('studio-options-ready', syncOptions)
  }, [article, layout, pending])
  React.useEffect(() => {
    const iframe = frame.current
    setReady(false)
    if (!iframe) return undefined
    iframe.addEventListener('studio-options-ready', readInfo)
    iframe.addEventListener('studio-layout-change', readInfo)
    return () => {
      iframe.removeEventListener('studio-options-ready', readInfo)
      iframe.removeEventListener('studio-layout-change', readInfo)
    }
  }, [showFrame, layout?.key])
  const onSelect = async (style, theme) => {
    const bridge = frame.current?.contentWindow?.studioLayout
    if (!bridge) return
    setPicked({ style, theme })
    try {
      await bridge.select(style, theme)
    } finally {
      setPicked(null)
      readInfo()
    }
  }
  // 存新的自定义色：页面里还没有这个色，走服务端，bodyKey 变了 iframe 会重载
  const onApplyColor = async (style, color) => {
    setPicked({ style, theme: 'custom' })
    const ok = await act('layout/preferences', { id: article.id, style, theme: 'custom', color })
    if (!ok) setPicked(null)
    return ok
  }
  React.useEffect(() => { if (layout?.key) setPicked(null) }, [layout?.key])
  const banner = article.banner
  const tryKey = `${article.id}:${banner.style}`
  // 第一次打开排版、当前风格还没有横幅时，自动做一次；失败了不再自动重试
  React.useEffect(() => {
    if (banner.ready || article.job || tried[tryKey] || !article.blocks.length) return
    setState(s => ({ bannerTried: { ...s.bannerTried, [tryKey]: true } }))
    act('banner/generate', {}, { quiet: true })
  }, [banner.ready, article.job, tryKey])
  React.useEffect(() => { if (!layout && article.job?.kind !== 'banner') loadLayout() }, [layout, article.id, article.job?.kind])
  let content
  if (article.job?.kind === 'banner' && !layout?.html) content = <div className="ws-center"><span className="ws-shimmer">先按文章做开头横幅，做好就排版…</span></div>
  else if (!layout || layout.loading) content = <div className="ws-center"><span className="ws-shimmer">正在排版…</span></div>
  else if (layout.error) content = <div className="ws-center"><p className="ws-muted">排版失败：{layout.error}</p><button type="button" className="ws-btn" onClick={loadLayout}>重试</button></div>
  else content = <iframe key={layout.key} ref={frame} onLoad={connect} className="ws-frame" title="公众号排版预览" srcDoc={layout.html} allow="clipboard-write" />
  const modeSwitch = (
    <SlidingTabs activeKey={previewMode} className="ws-tabs ws-lp-mode" role="tablist" aria-label="排版预览模式">
      <button type="button" role="tab" aria-selected={previewMode === 'article'} className={previewMode === 'article' ? 'is-on' : ''} onClick={() => setPreviewMode('article')}>正文</button>
      <button type="button" role="tab" aria-selected={previewMode === 'feed'} className={previewMode === 'feed' ? 'is-on' : ''} onClick={() => setPreviewMode('feed')}>信息流卡片</button>
    </SlidingTabs>
  )
  return (
    <div className="ws-layout">
      <div className="ws-lp-stage">
        <div className="ws-layout-article" hidden={previewMode !== 'article'}>
          <div className="ws-lp-top">
            {modeSwitch}
            <span className="ws-lp-hint">贴进公众号后就是这样</span>
          </div>
          {content}
        </div>
        {previewMode === 'feed' ? (
          <FeedCardPreview
            article={article}
            brand={brand}
            mp={mp}
            lead={modeSwitch}
            onSquareFocusChange={focus => act('cover/square-focus', { id: article.id, focus })}
          />
        ) : null}
      </div>
      <LayoutPanel key={article.id} article={article} frameRef={frame} onLook={onLook} info={info && picked ? { ...info, ...picked } : info} ready={ready && !picked} legacy={legacy} onSelect={onSelect} onApplyColor={onApplyColor} />
    </div>
  )
}

function FixAll({ article }) {
  const job = article.job
  if (job?.kind === 'fixall') {
    const { done, total } = job.progress ?? { done: 0, total: 0 }
    return (
      <div className="ws-batch">
        <div className="ws-batch-head">
          <span>{job.stopping ? '正在停下…' : `正在处理 ${done}/${total} 段`}</span>
          <button type="button" className="ws-link" disabled={job.stopping} onClick={() => act('job/stop')}>停止</button>
        </div>
        <div className="ws-meter" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><span style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
        <p className="ws-muted ws-small">相邻的标红段一组一起改，同时改三组。改完可以撤销一次全部退回。</p>
      </div>
    )
  }
  const plan = article.fixPlan
  if (!plan?.count) return null
  const skipped = plan.skipped.twice + plan.skipped.worse + plan.skipped.noise
  return (
    <div className="ws-batch">
      <button type="button" className="ws-btn is-primary is-wide" disabled={Boolean(job)} onClick={() => act('block/fix-all')}>一键处理 {plan.count} 段</button>
      <p className="ws-muted ws-small">AI 特征先改，疑似 AI 后改{skipped ? `；${skipped} 段不在其中（改过两轮、该退回上一版或在噪声带）` : ''}。</p>
    </div>
  )
}

const CHAT_QUICK_PROMPTS = [
  { label: '收紧开头', prompt: '把开头两段收紧，第一句直接抛核心观点或画面。' },
  { label: '删啰嗦词', prompt: '检查全文节奏，精简重复或铺垫过长的段落，保留原意和口吻。' },
  { label: '顺畅过渡', prompt: '检查各小节之间的衔接，补足或顺滑生硬的过渡句。' },
  { label: '提炼金句', prompt: '在核心论证处提炼 2～3 句更有记忆点的短句，不要生硬说教。' },
]

// 未发送指令只保留到本次会话结束，不写入文章或本地持久存储。
const chatInputs = new Map()

function ChatPane({ article }) {
  const [text, setText] = React.useState(() => chatInputs.get(article.id) ?? '')
  React.useLayoutEffect(() => {
    if (text) chatInputs.set(article.id, text)
    else chatInputs.delete(article.id)
  }, [article.id, text])
  const seed = useStudio(s => s.chatDraftSeed)
  const hasDirectModel = useStudio(s => Boolean(s.data?.model))
  const listRef = React.useRef(null)
  const inputRef = React.useRef(null)
  const sending = useStudio(s => s.pending === 'chat')
  const busy = Boolean(article.job || sending)
  const isAntigravity = getHostKind() === 'antigravity'
  const hostBridge = getHostBridge()
  const useHeadlessAgy = isAntigravity && !hasDirectModel && !hostBridge?.canSendMessage?.() && Boolean(hostBridge?.canRunHeadless?.())
  const sendToAntigravity = async rawMessage => {
    const message = String(rawMessage ?? '').trim()
    if (!message) return false
    const res = await dispatchAntigravityCollab({
      task: 'chat',
      label: '对话改稿',
      articleId: article.id,
      params: { message },
      summary: `把本次改稿要求交给 Antigravity 对话执行（免费使用你的订阅套餐模型），改完后自动写回正文并支持撤销。`,
    })
    if (res?.ok && chatInputs.get(article.id) === text) {
      chatInputs.delete(article.id)
      setText('')
    }
    return Boolean(res?.ok)
  }
  React.useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: scrollBehavior() }) }, [article.chat.length, busy])
  React.useEffect(() => {
    if (!seed?.text) return
    setText(prev => prev.trim() ? `${prev.trim()} ${seed.text}` : seed.text)
    setState({ chatDraftSeed: null })
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    })
  }, [seed])
  const send = async event => {
    event.preventDefault()
    const message = text.trim()
    if (!message || busy) return
    if (isAntigravity && !hasDirectModel) {
      await sendToAntigravity(message)
      return
    }
    if (await act('chat', { message }) && chatInputs.get(article.id) === text) {
      chatInputs.delete(article.id)
      setText('')
    }
  }
  const lastUndoable = article.canUndo ? article.chat.findLastIndex(turn => turn.undoable) : -1
  return (
    <section className="ws-chat" aria-label="改稿对话">
      <h2 className="ws-pane-title">改稿对话</h2>
      <div className="ws-chat-list" ref={listRef}>
        {article.chat.length ? null : (
          <p className="ws-muted">
            {isAntigravity && !hasDirectModel
              ? (useHeadlessAgy
                  ? '当前已连接本机 agy 订阅模型（免 Key）：输入修改意见后将直接后台改稿并自动写回，支持撤销。'
                  : '当前为 Antigravity 对话协作模式：输入修改意见后会发送到 Antigravity 对话，由你当前选中的账户模型改稿并写回。')
              : '说一句，改一段。比如「第 3 段太啰嗦，砍一半」「开头直接一点」「标题别超过 20 个字」。'}
          </p>
        )}
        {article.chat.map((turn, index) => turn.role === 'user' ? <p className="ws-bubble" key={index}>{turn.text}</p> : (
          <div className={`ws-reply ${turn.error ? 'is-error' : ''}`} key={index}>
            <p>{turn.text}</p>
            {turn.receipts?.length ? (
              <div className="ws-receipts">
                <span>{turn.receipts.join('，')}</span>
                {index === lastUndoable && index === article.chat.length - 1 ? <button type="button" className="ws-link" disabled={busy} onClick={() => act('undo')}>撤销</button> : null}
              </div>
            ) : null}
          </div>
        ))}
        {article.job?.kind === 'chat' ? <div className="ws-reply"><span className="ws-shimmer">正在改…</span></div> : null}
      </div>
      {article.blocks.length ? (
        <div className="ws-chat-prompts" role="group" aria-label="快捷改稿指令">
          {CHAT_QUICK_PROMPTS.map(item => (
            <button key={item.label} type="button" className="ws-chat-chip" disabled={busy}
              onClick={() => {
                setText(prev => prev.trim() ? `${prev.trim()} ${item.prompt}` : item.prompt)
                requestAnimationFrame(() => inputRef.current?.focus())
              }}>{item.label}</button>
          ))}
          {isAntigravity && hasDirectModel && hostBridge?.sendMessage ? (
            <button type="button" className="ws-chat-chip" disabled={busy || !text.trim()}
              title="改用 Antigravity 当前对话里的账户模型执行本次修改"
              onClick={() => void sendToAntigravity(text)}>发给 Antigravity</button>
          ) : null}
        </div>
      ) : null}
      <form className="ws-composer" onSubmit={send}>
        <label className="ws-sr" htmlFor="ws-chat-input">改稿指令</label>
        <input ref={inputRef} id="ws-chat-input" type="text" value={text}
          placeholder={isAntigravity && !hasDirectModel ? (useHeadlessAgy ? '输入改稿意见，直接用 Antigravity 订阅模型改稿' : '输入改稿意见，发给 Antigravity 对话执行') : '说一句，改一段'}
          autoComplete="off" onChange={e => setText(e.target.value)} />
        <button type="submit" className="ws-send" aria-label={isAntigravity && !hasDirectModel ? '发给 Antigravity 对话' : '发送'} disabled={busy || !text.trim()}><Icon name="send" size={17} /></button>
      </form>
    </section>
  )
}

const coverStylePreviews = { classic: classicPreview, editorial: editorialPreview, campaign: campaignPreview, kinetic: kineticPreview, grunge: grungePreview, magenta: magentaPreview, felt: feltPreview }

function CoverZoom({ scrim, target, src, maxWidth = 860 }) {
  const geom = React.useMemo(() => {
    if (!scrim || !target || !src) return null
    const box = scrim.getBoundingClientRect()
    const anchor = target.getBoundingClientRect()
    const clamp = (value, lo, hi) => Math.max(lo, Math.min(value, hi))
    const width = Math.min(maxWidth, box.width - 32)
    const height = width / 2.35 + 14
    const left = Math.round(clamp(anchor.left - box.left + anchor.width / 2 - width / 2, 12, box.width - width - 12))
    let top = anchor.top - box.top - height - 10
    if (top < 12) top = anchor.bottom - box.top + 10
    top = Math.round(clamp(top, 12, Math.max(12, box.height - height - 12)))
    return { left, top, width, src }
  }, [scrim, target, src, maxWidth])
  const { mounted, closing, value } = usePresenceValue(geom, 140)
  if (!mounted || !value) return null
  return <div className={`ws-cover-zoom${closing ? ' is-closing' : ''}`}
    style={{ width: value.width, transform: `translate3d(${value.left}px, ${value.top}px, 0)` }} aria-hidden="true">
    <img src={value.src} alt="" />
  </div>
}

function CoverOptionGroup({ label, name, options, value, onChange, disabled }) {
  return (
    <fieldset className="ws-cover-option" disabled={disabled}>
      <legend>{label}</legend>
      <SlidingTabs activeKey={String(value)} className="ws-cover-segments">
        {options.map(option => (
          <label key={option}>
            <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} />
            <span>{String(option).toUpperCase()}</span>
          </label>
        ))}
      </SlidingTabs>
    </fieldset>
  )
}

function CoverStyleDialog({ article }) {
  const settings = useStudio(s => s.settings)
  const coverStylesState = useStudio(s => s.coverStyles)
  const selectedCoverStyleId = useStudio(s => s.selectedCoverStyleId)
  const [settingsStatus, setSettingsStatus] = React.useState('loading')
  const readCoverSettings = React.useCallback(async () => {
    setSettingsStatus('loading')
    const [ok] = await Promise.all([loadSettings(), loadCoverStyles()])
    setSettingsStatus(ok ? 'ready' : 'failed')
  }, [])
  React.useEffect(() => { void readCoverSettings() }, [readCoverSettings])
  const stylesList = coverStylesState?.styles?.length ? coverStylesState.styles : COVER_STYLES
  const builtinCount = stylesList.filter(item => item.source !== 'custom').length
  const customCount = stylesList.filter(item => item.source === 'custom').length
  const atLimit = customCount >= CUSTOM_COVER_STYLE_LIMITS.maxStyles
  const provider = settingsStatus === 'ready' ? settings?.coverProvider : null
  const formats = providerFormats(provider)
  const [pickedStyle, setStyle] = React.useState(selectedCoverStyleId ?? article.cover?.style ?? null)
  const style = pickedStyle ?? stylesList.find(item => item.isDefault)?.id ?? 'classic'
  const [styleFilter, setStyleFilter] = React.useState('all')
  const [resolution, setResolution] = React.useState(article.cover?.resolution ?? '2K')
  const [count, setCount] = React.useState(article.cover?.count ?? 1)
  const [format, setFormat] = React.useState(article.cover?.format ?? 'png')
  const [busy, setBusy] = React.useState(false)
  const [deletingId, setDeletingId] = React.useState(null)
  const effectiveFormat = formats.includes(format) ? format : 'png'

  React.useEffect(() => {
    if (selectedCoverStyleId && stylesList.some(item => item.id === selectedCoverStyleId)) {
      setStyle(selectedCoverStyleId)
      setState({ selectedCoverStyleId: null })
    }
  }, [selectedCoverStyleId, stylesList])

  React.useEffect(() => {
    if (coverStylesState && !coverStylesState.loading && !stylesList.some(item => item.id === style)) {
      setStyle('classic')
    }
  }, [coverStylesState, stylesList, style])

  React.useEffect(() => {
    if (styleFilter === 'custom' && customCount === 0) setStyleFilter('all')
  }, [styleFilter, customCount])

  const { closing, requestClose } = useDialogClose(() => setState({ dialog: null }))
  const close = React.useCallback(() => { if (!busy) requestClose() }, [busy, requestClose])

  React.useEffect(() => {
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [close])

  const submit = async event => {
    event.preventDefault()
    if (busy || !provider) return
    setBusy(true)
    const ok = await act('cover/generate', { id: article.id, style, resolution, count, format: effectiveFormat })
    setBusy(false)
    if (ok) setState({ dialog: null })
  }
  const onDeleteCustom = async (event, item) => {
    event.preventDefault()
    event.stopPropagation()
    if (busy || deletingId) return
    if (!(await confirmAction(`确定删除自定义封面风格「${item.name}」吗？\n删除后不影响已生成的文章封面，但后续无法再用此风格。`, { title: '删除自定义封面风格', confirmText: '删除', danger: true }))) return
    setDeletingId(item.id)
    try {
      await deleteCustomCoverStyle(item.id)
      if (style === item.id) setStyle('classic')
      toast(`已删除「${item.name}」`)
    } catch (err) {
      toast(err.message, true)
    } finally {
      setDeletingId(null)
    }
  }
  const previewSrcOf = item => (item?.source === 'custom' ? item.previewUrl : coverStylePreviews[item?.id])
  const visibleStyles = styleFilter === 'builtin'
    ? stylesList.filter(item => item.source !== 'custom')
    : styleFilter === 'custom'
      ? stylesList.filter(item => item.source === 'custom')
      : stylesList
  const selectedStyle = stylesList.find(item => item.id === style) ?? stylesList[0] ?? null
  const selectedSrc = previewSrcOf(selectedStyle)
  const selectedIsCustom = selectedStyle?.source === 'custom'
  const providerName = COVER_PROVIDERS.find(item => item.id === provider)?.name ?? ''
  const fixedResolution = Boolean(provider && providerMeta(provider).fixedResolution)
  const resolutionSummary = provider === 'openai-compat' ? (settings?.compatCoverSize || '接口默认尺寸') : fixedResolution ? '服务端尺寸' : resolution
  const referenceIgnored = Boolean(provider && settings?.portraitUrl && !acceptsReferenceImage(provider, settings))

  return (
    <div className={`ws-scrim${closing ? ' is-closing' : ''}`} onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
      <form className="ws-dialog ws-cover-dialog ws-cs" role="dialog" aria-modal="true" aria-label="选择封面风格" onSubmit={submit}>
        <header className="ws-cs-head">
          <div className="ws-cs-head-left">
            <h2 className="ws-cs-title">选择封面风格</h2>
            <span className="ws-cs-kicker" aria-hidden="true">STYLE ATELIER</span>
            <div className="ws-cs-filters" role="tablist" aria-label="筛选封面风格">
              <button type="button" role="tab" aria-selected={styleFilter === 'all'} className={styleFilter === 'all' ? 'is-on' : ''} onClick={() => setStyleFilter('all')}>
                全部 <em>{stylesList.length}</em>
              </button>
              <button type="button" role="tab" aria-selected={styleFilter === 'builtin'} className={styleFilter === 'builtin' ? 'is-on' : ''} onClick={() => setStyleFilter('builtin')}>
                内置 <em>{builtinCount}</em>
              </button>
              {customCount > 0 ? (
                <button type="button" role="tab" aria-selected={styleFilter === 'custom'} className={styleFilter === 'custom' ? 'is-on' : ''} onClick={() => setStyleFilter('custom')}>
                  自定义 <em>{customCount}</em>
                </button>
              ) : null}
            </div>
          </div>
          <div className="ws-cs-head-right">
            <button
              type="button"
              className="ws-cs-new-btn"
              disabled={busy || atLimit}
              title={atLimit ? `已达 ${CUSTOM_COVER_STYLE_LIMITS.maxStyles} 套自定义风格上限` : '上传参考图或写诉求，新建自定义封面风格'}
              onClick={() => openCustomCoverStyleWizard({ mode: 'create', returnTo: 'cover' })}
            >
              <Icon name="plus" size={13} />
              <span>{atLimit ? `已达 ${CUSTOM_COVER_STYLE_LIMITS.maxStyles} 套上限` : '新建风格'}</span>
            </button>
            <button type="button" className="ws-icon-btn" disabled={busy} aria-label="关闭" onClick={close}>
              <Icon name="close" />
            </button>
          </div>
        </header>

        <CustomCoverTestBanner returnTo="cover" />

        <div className="ws-cs-body">
          <fieldset className="ws-cs-gallery" disabled={busy}>
            <legend className="ws-sr">风格列表</legend>
            {coverStylesState?.error ? (
              <p className="ws-cs-notice is-bad" role="status">读取自定义封面风格失败：{coverStylesState.error}</p>
            ) : null}
            {coverStylesState?.warnings?.length ? (
              <p className="ws-cs-notice" role="status">{coverStylesState.warnings.join(' ')}</p>
            ) : null}
            <div className="ws-cs-grid">
              {visibleStyles.map(item => {
                const isCustom = item.source === 'custom'
                const isSelected = style === item.id
                const src = previewSrcOf(item)
                return (
                  <label
                    key={item.id}
                    className={`ws-cs-card${isSelected ? ' is-on' : ''}${isCustom ? ' is-custom' : ''}`}
                  >
                    <input
                      type="radio"
                      aria-label={item.name}
                      name="cover-style"
                      value={item.id}
                      checked={isSelected}
                      onChange={() => setStyle(item.id)}
                    />
                    <span className="ws-cs-card-media">
                      {src ? (
                        <img src={src} alt="" loading="lazy" />
                      ) : (
                        <span className="ws-cs-card-placeholder"><span>{item.name}</span></span>
                      )}
                      {isCustom ? <span className="ws-cs-tag">自定</span> : null}
                      {isSelected ? (
                        <span className="ws-cs-check" aria-hidden="true">
                          <Icon name="check" size={11} />
                        </span>
                      ) : null}
                    </span>
                    <span className="ws-cs-card-name" title={item.name}>{item.name}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          <aside className="ws-cs-inspector" aria-label="已选风格与生成参数">
            {selectedStyle ? (
              <div className="ws-cs-specimen">
                <div className="ws-cs-mat">
                  <div className="ws-cs-mat-frame">
                    {selectedSrc ? (
                      <img src={selectedSrc} alt={selectedStyle.name} />
                    ) : (
                      <span className="ws-cs-card-placeholder"><span>{selectedStyle.name}</span></span>
                    )}
                  </div>
                </div>
                <div className="ws-cs-specimen-head">
                  <h3 className="ws-cs-specimen-title">{selectedStyle.name}</h3>
                  {selectedIsCustom ? (
                    <div className="ws-cs-specimen-ops">
                      <button
                        type="button"
                        className="ws-cs-inline-btn"
                        disabled={busy || Boolean(deletingId)}
                        onClick={event => {
                          event.preventDefault()
                          openCustomCoverStyleWizard({ mode: 'edit', styleId: selectedStyle.id, returnTo: 'cover' })
                        }}
                      >
                        编辑
                      </button>
                      <button
                        type="button"
                        className="ws-cs-inline-btn is-danger"
                        disabled={busy || deletingId === selectedStyle.id}
                        onClick={event => void onDeleteCustom(event, selectedStyle)}
                      >
                        {deletingId === selectedStyle.id ? '删除中' : '删除'}
                      </button>
                    </div>
                  ) : null}
                </div>
                {selectedStyle.description ? (
                  <p className="ws-cs-specimen-desc">{selectedStyle.description}</p>
                ) : null}
              </div>
            ) : null}

            <div className="ws-cs-params">
              {provider === 'openai-compat' ? (
                <div className="ws-cs-spec-row">
                  <span className="ws-cs-spec-label">输出尺寸</span>
                  <span className="ws-cs-spec-val" title="自定义接口按设置里的封面尺寸请求，留空则交给接口默认">{settings?.compatCoverSize || '接口默认'}</span>
                </div>
              ) : fixedResolution ? (
                <div className="ws-cs-spec-row">
                  <span className="ws-cs-spec-label">输出分辨率</span>
                  <span className="ws-cs-spec-val" title="ChatGPT 订阅通道的输出尺寸由服务端决定，不支持手动切换">服务端自动决定</span>
                </div>
              ) : (
                <CoverOptionGroup
                  label="输出分辨率"
                  name="cover-resolution"
                  options={COVER_RESOLUTIONS}
                  value={resolution}
                  onChange={setResolution}
                  disabled={busy}
                />
              )}

              <CoverOptionGroup
                label="生成张数"
                name="cover-count"
                options={Array.from({ length: MAX_COVER_COUNT }, (_, i) => i + 1)}
                value={count}
                onChange={setCount}
                disabled={busy}
              />

              {provider ? (
                <CoverOptionGroup
                  label="图片格式"
                  name="cover-format"
                  options={formats}
                  value={effectiveFormat}
                  onChange={setFormat}
                  disabled={busy}
                />
              ) : null}
            </div>

            <div className="ws-cs-colophon">
              {provider ? (
                <>
                  <div className="ws-cs-provider-row">
                    <span>生成引擎</span>
                    <div className="ws-cs-provider-right">
                      <strong>{providerName}</strong>
                      <button
                        type="button"
                        className="ws-cs-inline-btn"
                        disabled={busy}
                        onClick={() => setState({ dialog: 'settings', settingsPage: 'cover' })}
                      >
                        切换
                      </button>
                    </div>
                  </div>
                  {referenceIgnored ? (
                    <p className="ws-cs-notice" role="status">当前接口没开图生图，参考照不会发送，成图不会出现你的形象。</p>
                  ) : settings?.portraitIsAuthorSample ? (
                    <div className="ws-cs-portrait-warn" role="status">
                      <p>当前使用作者示例参考照，成图会出镜示例人脸。</p>
                      <button
                        type="button"
                        className="ws-cs-portrait-link"
                        disabled={busy}
                        onClick={() => setState({ dialog: 'settings', settingsPage: 'persona' })}
                      >
                        去更换参考照 →
                      </button>
                    </div>
                  ) : null}
                </>
              ) : settingsStatus === 'failed' ? (
                <p className="ws-cs-notice is-bad" role="status">
                  无法读取封面设置。<button type="button" className="ws-cs-inline-btn" onClick={readCoverSettings}>重试</button>
                </p>
              ) : (
                <p className="ws-cs-loading" role="status">正在读取封面设置…</p>
              )}
            </div>
          </aside>
        </div>

        <footer className="ws-cs-foot">
          <div className="ws-cs-summary">
            {selectedStyle ? (
              <span>
                <strong>{selectedStyle.name}</strong>
                {' · '}
                {count} 张
                {provider ? ` · ${effectiveFormat.toUpperCase()} · ${resolutionSummary}` : ''}
              </span>
            ) : null}
          </div>
          <div className="ws-cs-foot-ops">
            <button type="button" className="ws-btn" disabled={busy} onClick={close}>取消</button>
            <button type="submit" className="ws-btn is-primary" disabled={busy || !provider}>
              {busy ? '正在提交…' : '生成封面'}
            </button>
          </div>
        </footer>
      </form>
    </div>
  )
}

const coverRunStatus = { running: '进行中', succeeded: '完成', partial: '部分完成', failed: '失败', interrupted: '已中断' }

function CoverHistoryDialog({ article }) {
  const pending = useStudio(s => s.pending)
  const coverStyles = useStudio(s => s.coverStyles)
  React.useEffect(() => {
    if (!coverStyles) void loadCoverStyles()
  }, [])
  const runs = article.coverRuns ?? []
  const historyAvailable = Array.isArray(article.coverRuns)
  const orderedRuns = React.useMemo(() => [...runs].reverse(), [runs])
  const [selectedId, setSelectedId] = React.useState(null)
  const [activeImageId, setActiveImageId] = React.useState(null)
  const [showCropGuide, setShowCropGuide] = React.useState(false)
  const [promptExpanded, setPromptExpanded] = React.useState(false)
  const [copiedPrompt, setCopiedPrompt] = React.useState(false)
  const [lightboxImage, setLightboxImage] = React.useState(null)
  const copyTimerRef = React.useRef(null)

  React.useEffect(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
  }, [])

  const run = runs.find(item => item.id === selectedId) ?? runs.at(-1)
  const runIndex = run ? runs.findIndex(item => item.id === run.id) : -1
  const runNumber = runIndex >= 0 ? runIndex + 1 : 0
  const images = run?.images ?? []
  const activeImage = images.find(img => img.id === activeImageId)
    ?? images.find(img => img.id === article.cover?.id)
    ?? images[0]
    ?? null
  const activeImageIndex = activeImage ? images.findIndex(img => img.id === activeImage.id) : -1

  React.useEffect(() => {
    setPromptExpanded(false)
    setCopiedPrompt(false)
    setLightboxImage(null)
    if (!run) { setActiveImageId(null); return }
    const preferred = run.images.find(img => img.id === article.cover?.id) ?? run.images[0]
    setActiveImageId(preferred?.id ?? null)
  }, [run?.id])

  const styleName = item => resolveCoverStyleName(item.style, coverStyles?.styles, item.styleName)
  const pad2 = n => String(n).padStart(2, '0')
  const shortDate = value => {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('zh-CN', {
      month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
    })
  }
  const fullDate = value => {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    })
  }
  const totalImages = React.useMemo(() => runs.reduce((sum, item) => sum + (item.images?.length ?? 0), 0), [runs])
  const { closing, requestClose: close } = useDialogClose(() => setState({ dialog: null }))
  const imageUrl = id => apiUrl(`cover/image?${new URLSearchParams({ id: article.id, asset: id })}`)

  React.useEffect(() => {
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (lightboxImage) { setLightboxImage(null); return }
        close()
        return
      }
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'PRE') return
      if (!orderedRuns.length || !run) return
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (lightboxImage) return
        const pos = orderedRuns.findIndex(item => item.id === run.id)
        if (pos < 0) return
        const nextPos = event.key === 'ArrowDown'
          ? Math.min(orderedRuns.length - 1, pos + 1)
          : Math.max(0, pos - 1)
        if (nextPos !== pos) {
          event.preventDefault()
          setSelectedId(orderedRuns[nextPos].id)
        }
      } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && images.length > 1 && activeImageIndex >= 0) {
        const nextIdx = event.key === 'ArrowRight'
          ? Math.min(images.length - 1, activeImageIndex + 1)
          : Math.max(0, activeImageIndex - 1)
        if (nextIdx !== activeImageIndex) {
          event.preventDefault()
          const nextImg = images[nextIdx]
          setActiveImageId(nextImg.id)
          if (lightboxImage) setLightboxImage(nextImg)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [orderedRuns, run, images, activeImageIndex, lightboxImage, close])

  const copyPrompt = async () => {
    if (!run?.prompt) return
    const ok = await copyText(run.prompt, '已复制提示词')
    if (!ok) return
    setCopiedPrompt(true)
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => setCopiedPrompt(false), 1600)
  }

  const specs = run
    ? [
      run.model,
      run.provider === 'chatgpt-sub' ? '服务端尺寸' : run.provider === 'openai-compat' ? '自定义尺寸' : run.resolution,
      run.format?.toUpperCase(),
    ].filter(Boolean)
    : []

  const isCurrentActive = Boolean(activeImage && article.cover?.id === activeImage.id)
  const selectBusy = Boolean(article.coverJob) || pending === 'cover/select'
  const savedSquareFocus = coverSquareFocusOf(article)
  const [squareFocus, setSquareFocus] = React.useState(savedSquareFocus)
  const squareFocusRef = React.useRef(savedSquareFocus)
  React.useEffect(() => {
    setSquareFocus(savedSquareFocus)
    squareFocusRef.current = savedSquareFocus
  }, [article.id, savedSquareFocus])
  const commitSquareFocus = next => {
    const normalized = normalizeCoverSquareFocus(next)
    setSquareFocus(normalized)
    squareFocusRef.current = normalized
    if (Math.abs(normalized - savedSquareFocus) >= 0.0005) {
      void act('cover/square-focus', { id: article.id, focus: normalized })
    }
  }
  const cropLeftPct = (((1 - 0.425532) * squareFocus) * 100).toFixed(3)

  return (
    <div
      className={`ws-scrim${closing ? ' is-closing' : ''}`}
      onMouseDown={event => { if (event.target === event.currentTarget) close() }}
    >
      <section className={`ws-dialog ws-cover-history ws-ch${!run ? ' is-empty' : ''}`} role="dialog" aria-modal="true" aria-label="封面生成记录">
        <header className="ws-ch-head">
          <div className="ws-ch-head-left">
            <h2 className="ws-ch-title">封面印样档案</h2>
            <span className="ws-ch-kicker" aria-hidden="true">PROOF ARCHIVE</span>
            {historyAvailable && runs.length > 0 ? (
              <span className="ws-ch-tally">{runs.length} 批 · {totalImages} 张</span>
            ) : null}
          </div>
          <button type="button" className="ws-icon-btn ws-ch-close" aria-label="关闭" onClick={close}>
            <Icon name="close" />
          </button>
        </header>

        {!run ? (
          <div className="ws-ch-empty">
            <span className="ws-ch-kicker">NO PROOFS YET</span>
            <p>{historyAvailable ? '这篇文章还没有生成过封面印样。' : '请完全退出 DSH（⌘Q）后重新打开，以加载封面记录。'}</p>
          </div>
        ) : (
          <div className="ws-ch-body">
            <nav className="ws-ch-rail" aria-label="生成批次">
              {orderedRuns.map((item, idx) => {
                const num = runs.length - idx
                const isSelected = run.id === item.id
                const hasLiveCover = Boolean(article.cover?.id && item.images.some(img => img.id === article.cover.id))
                const thumbImg = (hasLiveCover ? item.images.find(img => img.id === article.cover.id) : null) ?? item.images[0] ?? null
                const name = styleName(item)
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`ws-ch-item${isSelected ? ' is-on' : ''}${hasLiveCover ? ' has-live' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <div className="ws-ch-thumb">
                      {thumbImg ? (
                        <img src={imageUrl(thumbImg.id)} alt="" loading="lazy" />
                      ) : (
                        <span className="ws-ch-thumb-empty">{item.status === 'running' ? '生成中…' : '未出图'}</span>
                      )}
                      <span className="ws-ch-neg">{pad2(num)}</span>
                      {hasLiveCover ? <span className="ws-ch-live-tag">在用</span> : null}
                      {item.images.length > 1 ? <span className="ws-ch-stack-tag">{item.images.length} 张</span> : null}
                    </div>
                    <div className="ws-ch-item-meta">
                      <strong className="ws-ch-item-name" title={name}>{name}</strong>
                      <div className="ws-ch-item-sub">
                        <span>{shortDate(item.createdAt)}</span>
                        {item.status !== 'succeeded' ? (
                          <span className={`ws-ch-item-state is-${item.status}`}>{coverRunStatus[item.status]}</span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                )
              })}
            </nav>

            <div className="ws-ch-stage ws-view-enter" key={run.id}>
              <div className="ws-ch-stage-head">
                <div className="ws-ch-stage-title-group">
                  <div className="ws-ch-eyebrow">
                    <span className="ws-ch-no">NO. {pad2(runNumber)}</span>
                    <span className="ws-ch-date">{fullDate(run.createdAt)}</span>
                    <span className={`ws-ch-status is-${run.status}`}>
                      <i aria-hidden="true" />
                      {coverRunStatus[run.status]}
                    </span>
                  </div>
                  <h3 className="ws-ch-style-title">{styleName(run)}</h3>
                </div>
                {specs.length ? (
                  <div className="ws-ch-specs" aria-label="生成规格">
                    {specs.map(spec => <span key={spec} className="ws-ch-spec">{spec}</span>)}
                  </div>
                ) : null}
              </div>

              {article.coverJob?.id === run.id || (!article.coverJob && pending === 'cover/generate' && run.status === 'running') ? (
                <div className="ws-ch-progress">
                  <CoverJobProgress job={article.coverJob} runs={runs} coverStyles={coverStyles?.styles} pending={pending} variant="wide" />
                </div>
              ) : null}

              {activeImage ? (
                <div className="ws-ch-exhibit">
                  <div className="ws-ch-mat">
                    <button
                      type="button"
                      className="ws-ch-print-btn"
                      title="点击大图检视"
                      onClick={() => setLightboxImage(activeImage)}
                    >
                      <img src={imageUrl(activeImage.id)} alt={`封面印样 ${activeImageIndex + 1}`} />
                      {showCropGuide ? (
                        <span
                          className="ws-ch-crop-guide"
                          style={{ gridTemplateColumns: `${cropLeftPct}% 42.553% 1fr` }}
                          aria-hidden="true"
                        >
                          <span className="ws-ch-crop-mask is-left" />
                          <span className="ws-ch-crop-frame">
                            <em>1:1 裁切区 · {coverSquareFocusLabel(squareFocus)}</em>
                          </span>
                          <span className="ws-ch-crop-mask is-right" />
                        </span>
                      ) : null}
                    </button>
                  </div>
                  {showCropGuide ? (
                    <div className="ws-ch-crop-controls" aria-label="调整 1:1 次条裁切位置">
                      <span className="ws-ch-crop-label">1:1 裁切位置</span>
                      <div className="ws-feed-crop-presets" role="group" aria-label="快捷裁切位置">
                        {COVER_SQUARE_PRESETS.map(preset => (
                          <button
                            key={preset.id}
                            type="button"
                            className={Math.abs(squareFocus - preset.value) <= 0.04 ? 'is-on' : ''}
                            onClick={() => commitSquareFocus(preset.value)}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="range"
                        className="ws-feed-crop-slider"
                        aria-label="滑动调整 1:1 次条裁切位置"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(squareFocus * 100)}
                        onChange={e => {
                          const next = normalizeCoverSquareFocus(Number(e.target.value) / 100)
                          setSquareFocus(next)
                          squareFocusRef.current = next
                        }}
                        onPointerUp={() => commitSquareFocus(squareFocusRef.current)}
                        onKeyUp={() => commitSquareFocus(squareFocusRef.current)}
                        onBlur={() => commitSquareFocus(squareFocusRef.current)}
                      />
                    </div>
                  ) : null}

                  <div className="ws-ch-plaque">
                    <div className="ws-ch-plaque-left">
                      <span className="ws-ch-plate-no">
                        印样 {pad2(activeImageIndex + 1)}{images.length > 1 ? ` / ${pad2(images.length)}` : ''}
                      </span>
                      {isCurrentActive ? (
                        <span className="ws-ch-current">
                          <Icon name="check" size={13} />
                          当前使用封面
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="ws-btn is-primary ws-ch-select-btn"
                          disabled={selectBusy}
                          onClick={async () => {
                            setSelectedId(run.id)
                            if (await act('cover/select', { id: article.id, asset: activeImage.id })) toast('已设为当前封面')
                          }}
                        >
                          设为当前封面
                        </button>
                      )}
                    </div>
                    <div className="ws-ch-plaque-tools">
                      <button
                        type="button"
                        className={`ws-ch-tool${showCropGuide ? ' is-on' : ''}`}
                        aria-pressed={showCropGuide}
                        onClick={() => setShowCropGuide(v => !v)}
                      >
                        1:1 裁切线
                      </button>
                      <button
                        type="button"
                        className="ws-ch-tool"
                        onClick={() => setLightboxImage(activeImage)}
                      >
                        大图检视
                      </button>
                      <a className="ws-ch-tool" href={imageUrl(activeImage.id) + '&download=1'} download>
                        下载原图
                      </a>
                    </div>
                  </div>

                  {images.length > 1 ? (
                    <div className="ws-ch-strip" role="listbox" aria-label="本批候选印样">
                      {images.map((img, idx) => {
                        const isPicked = img.id === activeImage.id
                        const isLive = article.cover?.id === img.id
                        return (
                          <button
                            key={img.id}
                            type="button"
                            role="option"
                            aria-selected={isPicked}
                            className={`ws-ch-strip-item${isPicked ? ' is-on' : ''}`}
                            onClick={() => setActiveImageId(img.id)}
                          >
                            <img src={imageUrl(img.id)} alt={`候选封面 ${idx + 1}`} loading="lazy" />
                            <span className="ws-ch-strip-no">{pad2(idx + 1)}</span>
                            {isLive ? <i className="ws-ch-strip-live" title="当前封面" /> : null}
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="ws-ch-no-image">
                  <p>{run.status === 'running' ? '正在绘制封面印样，完成后将直接呈现于此…' : '本批次未能生成可用封面。'}</p>
                </div>
              )}

              {run.errors?.length ? (
                <div className="ws-ch-errors" role="alert">
                  {run.errors.map((error, i) => <p key={i}>{error}</p>)}
                </div>
              ) : null}

              {run.prompt ? (
                <section className={`ws-ch-prompt${promptExpanded ? ' is-open' : ''}`} aria-label="生成提示词">
                  <div className="ws-ch-prompt-head">
                    <div className="ws-ch-prompt-label">
                      <h4>生成提示词</h4>
                      <span>{run.prompt.length} 字</span>
                    </div>
                    <div className="ws-ch-prompt-ops">
                      <button
                        type="button"
                        className="ws-ch-tool"
                        aria-expanded={promptExpanded}
                        onClick={() => setPromptExpanded(v => !v)}
                      >
                        {promptExpanded ? '收起' : '展开全文'}
                      </button>
                      <button
                        type="button"
                        className={`ws-ch-tool${copiedPrompt ? ' is-copied' : ''}`}
                        onClick={copyPrompt}
                      >
                        {copiedPrompt ? '已复制 ✓' : '复制提示词'}
                      </button>
                    </div>
                  </div>
                  {promptExpanded ? (
                    <pre className="ws-ch-prompt-full" tabIndex={0} aria-label="提示词正文">{run.prompt}</pre>
                  ) : (
                    <button
                      type="button"
                      className="ws-ch-prompt-preview"
                      title="点击展开完整提示词"
                      onClick={() => setPromptExpanded(true)}
                    >
                      {run.prompt}
                    </button>
                  )}
                </section>
              ) : null}
            </div>
          </div>
        )}
      </section>

      {lightboxImage ? (
        <div
          className="ws-ch-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="封面大图检视"
          onClick={event => { if (event.target === event.currentTarget) setLightboxImage(null) }}
        >
          <div className="ws-ch-lightbox-frame">
            <img src={imageUrl(lightboxImage.id)} alt={styleName(run)} />
            <div className="ws-ch-lightbox-bar">
              <span>{styleName(run)} · 印样 {pad2(activeImageIndex + 1)}</span>
              <div className="ws-ch-lightbox-ops">
                <a className="ws-ch-lightbox-btn" href={imageUrl(lightboxImage.id) + '&download=1'} download>下载原图</a>
                <button type="button" className="ws-ch-lightbox-btn" onClick={() => setLightboxImage(null)}>关闭 (Esc)</button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function CoverPromptDialog({ article }) {
  const prompt = article?.cover?.prompt ?? ''
  const [copied, setCopied] = React.useState(false)
  const timerRef = React.useRef(null)
  React.useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])
  const { closing, requestClose: close } = useDialogClose(() => setState({ dialog: null }))
  const copy = async () => {
    if (!prompt) return
    const ok = await copyText(prompt, '已复制提示词')
    if (!ok) return
    setCopied(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setCopied(false), 1600)
  }
  return (
    <div className={`ws-scrim${closing ? ' is-closing' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
      <section className="ws-dialog ws-cover-prompt-dialog" role="dialog" aria-modal="true" aria-label="封面生成提示词">
        <div className="ws-dialog-head">
          <h2 className="ws-dialog-title">封面生成提示词</h2>
          <button type="button" className="ws-icon-btn" aria-label="关闭" onClick={close}><Icon name="close" /></button>
        </div>
        <pre className="ws-cover-prompt-full" tabIndex={0} aria-label="提示词正文">{prompt}</pre>
        <div className="ws-dialog-foot">
          <button type="button" className="ws-btn" onClick={close}>关闭</button>
          <button type="button" className="ws-btn is-primary" onClick={copy}>{copied ? '已复制 ✓' : '复制提示词'}</button>
        </div>
      </section>
    </div>
  )
}

function CoverPane({ article }) {
  const pending = useStudio(s => s.pending)
  const coverStyles = useStudio(s => s.coverStyles)
  const { cover, coverJob, coverError } = article
  const [promptOpen, setPromptOpen] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const copyTimerRef = React.useRef(null)
  React.useEffect(() => { setPromptOpen(false); setCopied(false) }, [cover?.id])
  React.useEffect(() => () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current) }, [])
  const imageUrl = id => apiUrl(`cover/image?${new URLSearchParams({ id: article.id, asset: id })}`)
  const src = cover && imageUrl(cover.id)
  const coverProgress = React.useMemo(
    () => resolveCoverProgress(coverJob, { runs: article.coverRuns, coverStyles: coverStyles?.styles, pending }),
    [coverJob, article.coverRuns, coverStyles?.styles, pending],
  )
  const copyPrompt = async () => {
    if (!cover?.prompt) return
    const ok = await copyText(cover.prompt, '已复制提示词')
    if (!ok) return
    setCopied(true)
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => setCopied(false), 1600)
  }
  return (
    <section className="ws-sec ws-cover-pane">
      <div className="ws-sec-head">
        <h2 className="ws-pane-title">封面</h2>
        <div className="ws-cover-actions">
          <button type="button" className="ws-link" onClick={() => setState({ dialog: 'cover-history' })}>
            生成记录{Array.isArray(article.coverRuns) ? `（${article.coverRuns.length} 次）` : ''}
          </button>
          <button type="button" className="ws-link" disabled={Boolean(coverProgress) || !article.title || !article.blocks.length}
            onClick={() => setState({ dialog: 'cover' })}>{cover ? '重新生成' : '生成封面'}</button>
        </div>
      </div>
      <CoverProofPlate cover={cover} src={src} progress={coverProgress} />
      <CoverJobProgress progress={coverProgress} variant="compact" />
      {!coverProgress && coverError ? <p className="ws-warn" role="status">{coverError}</p> : null}
      {cover ? (
        <div className="ws-cover-bar">
          <a className="ws-link" href={src + '&download=1'} download>下载封面</a>
          {cover.prompt ? (
            <button type="button" className="ws-cover-prompt-toggle" aria-expanded={promptOpen} onClick={() => setPromptOpen(open => !open)}>
              <span>{promptOpen ? '收起提示词' : '查看提示词'}</span>
              <Icon name="down" size={13} />
            </button>
          ) : null}
        </div>
      ) : null}
      {cover?.prompt && promptOpen ? (
        <div className="ws-cover-prompt-card">
          <div className="ws-cover-prompt-head">
            <span className="ws-muted ws-small">生成提示词</span>
            <div className="ws-cover-prompt-tools">
              <button type="button" className="ws-link" onClick={() => setState({ dialog: 'cover-prompt' })}>大窗查看</button>
              <button type="button" className={`ws-link${copied ? ' is-copied' : ''}`} onClick={copyPrompt}>{copied ? '已复制 ✓' : '复制'}</button>
            </div>
          </div>
          <pre className="ws-cover-prompt-body" tabIndex={0} aria-label="封面生成提示词">{cover.prompt}</pre>
        </div>
      ) : null}
    </section>
  )
}

function ReviewQueue({ article, target, onJump }) {
  const rows = article.blocks.map((block, index) => ({ block, number: index + 1 }))
    .filter(({ block }) => ['flag', 'fixed'].includes(block.check?.status))
  if (!rows.length) return null
  const current = rows.findIndex(({ block }) => block.id === target)
  return (
    <section className="ws-review-queue" aria-label="待处理段落">
      <div className="ws-sec-head">
        <h3 className="ws-pane-title">待处理</h3>
        <div className="ws-review-nav">
          <button type="button" className="ws-icon-btn" aria-label="上一处" title="上一处" disabled={current <= 0} onClick={() => onJump(rows[current - 1].block.id)}><Icon name="up" /></button>
          <button type="button" className="ws-icon-btn" aria-label="下一处" title="下一处" disabled={current >= rows.length - 1} onClick={() => onJump(rows[current + 1].block.id)}><Icon name="down" /></button>
        </div>
      </div>
      <div className="ws-review-list">
        {rows.map(({ block, number }) => {
          const check = block.check
          const status = check.status === 'fixed' ? '待复测' : check.worse ? '建议退回' : check.level === 'ai' ? 'AI 特征' : '疑似 AI'
          const excerpt = block.text.replace(/\s+/g, ' ').trim()
          return (
            <button type="button" key={block.id} className="ws-review-item" aria-current={target === block.id ? 'true' : undefined}
              aria-label={`第 ${number} 段，${status}`} title={`第 ${number} 段，${status}`} onClick={() => onJump(block.id)}>
              <span className={`ws-review-no ${check.status === 'fixed' ? 'is-retest' : 'is-flag'}`}>第 {number} 段</span>
              <span className="ws-review-excerpt">{excerpt}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function openArticleView(article, view) {
  setState({ view, editing: null })
  void rememberArticleView(article.id, view)
}

function ArticleSummaryEditor({ article, busy }) {
  const [editing, setEditing] = React.useState(() => draftsFor(article.id).has(SUMMARY))
  const [draft, setDraft, clear, conflict] = usePaperInput(article.id, SUMMARY, article.summary ?? '')
  const cancel = () => { clear(); setEditing(false) }
  const [saving, setSaving] = React.useState(false)
  const ref = React.useRef(null)

  React.useEffect(() => {
    if (editing) ref.current?.focus({ preventScroll: true })
  }, [editing])

  const normalized = draft.replace(/\s+/g, ' ').trim()
  const changed = normalized !== (article.summary ?? '')
  const fallbackDigest = React.useMemo(
    () => deriveDigest({ blocks: article.blocks }, MAX_DIGEST).text,
    [article.blocks],
  )

  const start = () => {
    setEditing(true)
  }

  const save = async () => {
    if (saving || busy || !changed) return
    if (conflict && !await confirmAction(`摘要已变为「${article.summary || '空'}」。要用当前输入覆盖它吗？`)) return
    setSaving(true)
    const ok = await act('summary/update', { id: article.id, text: normalized })
    setSaving(false)
    if (ok) {
      clear()
      setEditing(false)
      toast(normalized ? '摘要已保存' : '已清空摘要')
    }
  }

  return (
    <div className="ws-summary-box">
      <div className="ws-sec-head">
        <span className="ws-summary-label">摘要</span>
        {editing ? (
          fallbackDigest ? (
            <button type="button" className="ws-link" disabled={saving} onClick={() => setDraft(fallbackDigest)}>从首段截取</button>
          ) : null
        ) : (
          <button type="button" className="ws-link" disabled={busy} onClick={start}>{article.summary ? '编辑' : '填写'}</button>
        )}
      </div>
      {editing ? (
        <div className="ws-summary-editor" onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return
          if (event.key === 'Escape') { event.preventDefault(); if (!saving) cancel() }
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); void save() }
        }}>
          <textarea ref={ref} rows={3} maxLength={MAX_DIGEST} value={draft} readOnly={saving}
            aria-label="文章摘要" placeholder="用于转发给好友卡片与推送公众号草稿箱（建议 50 字以内，上限 120 字）"
            onChange={e => setDraft(e.target.value.replace(/\r?\n/g, ' '))} />
          <div className="ws-summary-foot">
            <span className="ws-muted ws-small">{normalized.length} / {MAX_DIGEST} 字</span>
            <div className="ws-summary-actions">
              <button type="button" className="ws-btn" disabled={saving} onClick={cancel}>取消</button>
              <button type="button" className="ws-btn is-primary" disabled={saving || busy || !changed} onClick={() => void save()}>保存</button>
            </div>
          </div>
        </div>
      ) : (
        <button type="button" className={`ws-summary-display ${article.summary ? '' : 'is-empty'}`} disabled={busy} onClick={start}>
          {article.summary || '未填写摘要 · 推送草稿箱时将自动取首段正文'}
        </button>
      )}
    </div>
  )
}

function ArticleInfoPane({ article, cloudinaryReady, unsavedCount = 0 }) {
  const busy = Boolean(article.job)
  const hasDirectModel = useStudio(s => Boolean(s.data?.model))
  const pending = useStudio(s => s.pending)
  const generating = article.job?.kind === 'titles'
  const generatingSubtitles = article.job?.kind === 'subtitles' || pending === 'headings/subtitles'
  const h2Stats = sectionSubtitleStats(article)
  const [showTitles, setShowTitles] = React.useState(false)
  const reimportReason = article.publishedAt ? '已发布稿件不能覆盖正文。'
    : article.job || article.coverJob || article.inlineDiagramJob || article.imageImport?.total
      ? '请等当前任务完成后再重新导入。' : ''
  const openReimport = () => {
    if (unsavedParagraphCount(article)) {
      toast('请先保存或丢弃未保存的段落，再重新导入。', true)
      return
    }
    setState({ dialog: 'reimport', reimportArticleId: article.id })
  }
  return <>
    <section className="ws-sec">
      <div className="ws-sec-head">
        <h2 className="ws-pane-title">标题</h2>
        {article.title ? <button type="button" className="ws-link" aria-expanded={showTitles} onClick={() => setShowTitles(open => !open)}>
          {showTitles ? '收起候选' : '换标题'}
        </button> : null}
      </div>
      <p className="ws-side-title">{cleanDisplayTitle(article.title) || '还没有标题'}</p>
      {article.title ? <span className="ws-pp-title-count">{cleanDisplayTitle(article.title).length} 字</span> : null}
      {showTitles || !article.title ? <div className="ws-sec ws-side-candidates">
        <div className="ws-sec-head">
          <h3 className="ws-pane-title">标题候选</h3>
          <button type="button" className="ws-link" disabled={busy || !article.blocks.length} onClick={() => act('titles/regen')}>
            {article.titles.length ? '重新出' : '出标题'}
          </button>
        </div>
        {generating ? <p className="ws-shimmer">正在出标题…</p> : null}
        {article.titles.map(item => (
          <button type="button" key={item.text} className={`ws-choice ws-title-choice ${item.recommended ? 'is-recommended' : ''} ${item.text === article.title ? 'is-on' : ''}`}
            aria-pressed={item.text === article.title} disabled={busy} onClick={async () => { if (await act('title/pick', { text: item.text })) setShowTitles(false) }}>
            {item.recommended ? <span className="ws-title-recommendation"><Icon name="spark" size={13} />主推</span> : null}
            <span>{cleanDisplayTitle(item.text)}</span>
            {item.recommended && item.reason ? <small>{item.reason}</small> : null}
          </button>
        ))}
      </div> : null}
    </section>
    <section className="ws-sec">
      <ArticleSummaryEditor article={article} busy={busy} />
    </section>
    {h2Stats.total > 0 ? <section className="ws-sec ws-side-subtitles">
      <div className="ws-sec-head">
        <h3 className="ws-pane-title">小节英文副标题</h3>
        <button type="button" className="ws-link" disabled={busy || generatingSubtitles}
          onClick={() => void runSectionSubtitles(article, hasDirectModel)}>
          {generatingSubtitles ? '生成中…' : h2Stats.withSubtitle === h2Stats.total ? '重新生成' : h2Stats.withSubtitle > 0 ? '补全 / 刷新' : 'AI 生成'}
        </button>
      </div>
      <p className="ws-muted ws-small">
        {generatingSubtitles
          ? <span className="ws-shimmer">正在按各节正文提炼英文关键词…</span>
          : h2Stats.withSubtitle === h2Stats.total
            ? `全部 ${h2Stats.total} 个大标题已带英文副标题（替代默认 PART 编号）。`
            : `已填 ${h2Stats.withSubtitle}/${h2Stats.total} 个大标题，未填的小节会回退显示 PART 编号。`}
      </p>
    </section> : null}
    <SourceBagCard article={article} cloudinaryReady={cloudinaryReady} unsavedCount={unsavedCount} />
    <InsightsContextCard article={article} />
    <section className="ws-sec">
      <details className="ws-manual">
        <summary>更多操作</summary>
        <button type="button" className="ws-btn" disabled={!article.blocks.length} onClick={copyMarkdown}>复制 Markdown</button>
        <button type="button" className="ws-btn" disabled={Boolean(reimportReason)} title={reimportReason || undefined} onClick={openReimport}>{article.blocks.length ? '重新导入 Markdown' : '导入 Markdown'}</button>
      </details>
    </section>
  </>
}

const PREFLIGHT_SEV_LABELS = { blocking: '阻断', warn: '提醒', info: '提示' }

function PreflightPane({ preflight, unsavedCount, onReviewJump }) {
  if (!preflight) return null
  const { counts, stats, items, ok } = preflight
  const clean = ok && counts.warn === 0 && counts.info === 0
  const tally = [['阻断', counts.blocking, true], ['提醒', counts.warn], ['提示', counts.info]].filter(([, n]) => n > 0)
  return (
    <section className="ws-sec ws-preflight" aria-label="发布体检">
      <div className="ws-sec-head">
        <h2 className="ws-pane-title">发布体检 · 本地检查</h2>
        <button type="button" className="ws-link" onClick={() => setState({ dialog: 'settings', settingsPage: 'preflight' })}>提醒词</button>
      </div>
      {unsavedCount > 0 ? (
        <p className="ws-preflight-unsaved ws-small" role="status">有 {unsavedCount} 段未保存，保存后更新体检结果。</p>
      ) : null}
      {clean ? (
        <>
          <p className="ws-preflight-pass"><Icon name="check" size={14} />没发现明显的发布风险</p>
          <p className="ws-muted ws-small">标题 {stats.titleChars} 字 · 正文 {stats.chars} 字。仅供人工复核，不代表微信审核结论。</p>
        </>
      ) : (
        <p className="ws-preflight-summary">
          {tally.map(([label, n, bad], i) => <React.Fragment key={label}>{i ? ' · ' : null}{label} {bad ? <span className="ws-pp-bad">{n}</span> : n}</React.Fragment>)}
        </p>
      )}
      {items.length ? (
        <div className="ws-preflight-list">
          {items.map((item, idx) => {
            const key = `${item.id}-${item.blockId ?? 'title'}-${idx}`
            const body = <>
              <span className="ws-preflight-item-head">
                <span className={`ws-preflight-sev is-${item.severity}`}>{PREFLIGHT_SEV_LABELS[item.severity] ?? item.severity}</span>
                <strong>{item.title}</strong>
                {item.blockNumber != null ? <span className="ws-muted">第 {item.blockNumber} 段</span> : null}
              </span>
              <span className="ws-preflight-detail">{item.detail}</span>
            </>
            return item.blockId ? (
              <button key={key} type="button" className={`ws-preflight-item is-${item.severity}`} onClick={() => onReviewJump(item.blockId, true)}>{body}</button>
            ) : (
              <div key={key} className={`ws-preflight-item is-static is-${item.severity}`}>{body}</div>
            )
          })}
        </div>
      ) : null}
      {clean ? null : <p className="ws-muted ws-small">风险词检查仅供人工复核，不代表微信官方审核结论。</p>}
    </section>
  )
}

function QualityPane({ article, ready, reviewTarget, onReviewJump, unsavedCount }) {
  const fileRef = React.useRef(null)
  const [over, setOver] = React.useState(false)
  const busy = Boolean(article.job)
  const zhuque = article.zhuque ?? { round: 0 }
  const overall = zhuque.overall && [['人工', zhuque.overall.human], ['疑似', zhuque.overall.suspect], ['AI', zhuque.overall.ai]].filter(([, value]) => value !== null && value !== undefined)
  const metricNote = zhuque.source === 'api'
    ? 'API 分类置信度与 PDF 报告得分含义不同，不直接比较。'
    : `${zhuque.overallDerived ? '总体占比按 PDF 片段计算；' : ''}报告得分是所属片段的分数，不与 API 分类置信度直接比较。`
  const flagCount = article.blocks.filter(block => block.check?.status === 'flag').length
  const retestCount = article.blocks.filter(block => block.check?.status === 'fixed').length
  const verdict = qualityVerdict({ flagCount, retestCount, zhuque })
  const hasFix = Boolean(article.fixPlan?.count)
  const drop = event => {
    event.preventDefault()
    setOver(false)
    if (!busy) uploadReport(event.dataTransfer.files?.[0])
  }
  return (
    <>
      <section className="ws-sec ws-quality-ai">
        <h2 className="ws-pane-title">AI 味检测 · 朱雀{zhuque.round ? `第 ${zhuque.round} 轮` : ''}</h2>
        <p className="ws-pp-verdict">{verdict}</p>
        <QualityMoment articleId={article.id} zhuque={zhuque} key={zhuque.lastAt} />
        <FixAll article={article} />
        {ready ? (
          <button type="button" className={`ws-btn is-wide${hasFix ? '' : ' is-primary'}`} disabled={busy || !article.blocks.length} onClick={() => act('zhuque/detect')}>
            <Icon name="scan" />{article.job?.kind === 'report' ? '正在检测…' : zhuque.round ? '再检测一轮' : '一键检测'}
          </button>
        ) : null}
        {overall?.length ? <p className="ws-overall">{overall.map(([name, value]) => <span key={name}>{name} {value}%</span>)}</p> : null}
        {zhuque.round ? <p className="ws-muted ws-small">{metricNote}</p> : null}
        <ReviewQueue article={article} target={reviewTarget} onJump={id => onReviewJump(id, true)} />
        {ready ? null : (
          <p className="ws-muted ws-small">还没设朱雀 API Key，现在要手动上传报告。<button type="button" className="ws-link" onClick={() => setState({ dialog: 'settings', settingsPage: 'quality' })}>去设置</button></p>
        )}
        <details className="ws-manual">
          <summary>{ready ? '更多检测方式 · 上传 PDF' : '手动上传报告'}</summary>
          <ol className="ws-steps">
            <li><button type="button" className="ws-btn is-wide" disabled={!article.blocks.length} onClick={copyDetectionText}><Icon name="doc" />复制检测文本</button></li>
            <li className="ws-muted">到朱雀贴进去检测，下载报告 PDF</li>
            <li>
              <button type="button" className={`ws-drop ${over ? 'is-over' : ''}`} disabled={busy || !article.blocks.length}
                onClick={() => fileRef.current?.click()} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
                <Icon name="upload" />把报告 PDF 拖到这里，或点击选择
              </button>
              <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={e => { uploadReport(e.target.files?.[0]); e.target.value = '' }} />
            </li>
          </ol>
        </details>
        <p className="ws-muted ws-small">不保证具体分数，结果以朱雀为准。</p>
      </section>
      <PreflightPane preflight={article.preflight} unsavedCount={unsavedCount} onReviewJump={onReviewJump} />
    </>
  )
}

const SIDE_TABS = [['article', '文章'], ['images', '配图'], ['quality', '质检']]

function SidePane({ article, tab, onTab, tabId, steps, onStep, flagged, retest, ready, reviewTarget, onReviewJump, cloudinaryReady, unsavedCount }) {
  const pendingCount = flagged + retest + (article.preflight?.counts?.blocking ?? 0)
  return <aside className="ws-side" aria-label="稿面工具">
    <div className="ws-side-tabs">
      <SlidingTabs activeKey={tab} className="ws-tabs is-refined" role="tablist" aria-label="稿面工具">
        {SIDE_TABS.map(([id, label], index) => <button key={id} type="button" role="tab" id={tabId + '-' + id}
          aria-controls={tabId + '-panel-' + id} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1}
          className={tab === id ? 'is-on' : ''} onClick={() => onTab(id)} onKeyDown={event => {
            const count = SIDE_TABS.length
            const next = { ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count, Home: 0, End: count - 1 }[event.key]
            if (next == null) return
            event.preventDefault()
            const nextId = SIDE_TABS[next][0]
            onTab(nextId)
            document.getElementById(tabId + '-' + nextId)?.focus()
          }}>
          {label}{id === 'quality' && pendingCount ? <span className="ws-pp-tab-count">{pendingCount}</span> : null}
        </button>)}
      </SlidingTabs>
    </div>
    <ReadinessSeals steps={steps} size="sm" onSelect={onStep} />
    {SIDE_TABS.map(([id]) => <div key={id} role="tabpanel" id={tabId + '-panel-' + id}
      aria-labelledby={tabId + '-' + id} className={`ws-side-content ${id === 'images' ? 'ws-images-panel' : ''}`} hidden={tab !== id} tabIndex={0}>
      {id === 'article' ? <ArticleInfoPane article={article} cloudinaryReady={cloudinaryReady} unsavedCount={unsavedCount} /> : id === 'images' ? <>
        <CoverPane article={article} />
        <InlineDiagramPane article={article} cloudinaryReady={cloudinaryReady} onReviewJump={onReviewJump} unsavedCount={unsavedCount} />
        <SvgCardsPane article={article} reviewTarget={reviewTarget} unsavedCount={unsavedCount} onReviewJump={onReviewJump} />
      </> : <QualityPane article={article} ready={ready} reviewTarget={reviewTarget} onReviewJump={onReviewJump} unsavedCount={unsavedCount} />}
    </div>)}
  </aside>
}

const draftDate = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
})

function Switcher({ data }) {
  const [open, setOpen] = React.useState(false)
  const { mounted: menuMounted, closing: menuClosing } = usePresence(open)
  const [query, setQuery] = React.useState('')
  const root = React.useRef(null)
  const trigger = React.useRef(null)
  const panelId = React.useId()
  const current = data.current
  const terms = query.normalize('NFKC').trim().toLowerCase().split(/\s+/).filter(Boolean)
  const results = data.articles.filter(item => {
    if (item.archivedAt) return false
    const title = cleanDisplayTitle(item.title).normalize('NFKC').toLowerCase()
    return terms.every(term => title.includes(term))
  })
  const close = () => { setOpen(false); setQuery('') }
  React.useEffect(() => {
    if (!open) return
    const dismiss = event => { if (!root.current?.contains(event.target)) close() }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])
  const pick = async item => {
    close()
    trigger.current?.focus()
    if (item.id === current?.id) return
    if (await act('articles/select', { id: item.id })) {
      setState({ view: item.lastView === 'layout' ? 'layout' : 'paper', editing: null })
    }
  }
  return (
    <div className="ws-switch" ref={root} onKeyDown={event => {
      if (open && event.key === 'Escape') {
        event.stopPropagation()
        close()
        trigger.current?.focus()
      }
    }}>
      <button type="button" className="ws-switch-btn" ref={trigger} aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => open ? close() : setOpen(true)}>
        <span>{cleanDisplayTitle(current?.title || current?.topic) || '未命名文章'}</span><Icon name="down" size={14} />
      </button>
      {menuMounted ? (
        <div className={`ws-menu ws-draft-picker${menuClosing ? ' is-closing' : ''}`} id={panelId} role="region" aria-label="查找文章">
          <div className="ws-draft-search">
            <input autoFocus type="search" aria-label="搜索文章标题" placeholder="搜索文章标题…" value={query}
              onChange={event => setQuery(event.target.value)} onKeyDown={event => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || !results.length) return
                event.preventDefault()
                pick(results[0])
              }} />
          </div>
          <div className="ws-draft-list-label" role="status">{terms.length ? `找到 ${results.length} 篇` : '最近编辑'}</div>
          <div className="ws-draft-results">
            {results.map(item => {
              const date = new Date(item.updatedAt)
              const edited = Number.isNaN(date.getTime()) ? '' : draftDate.format(date)
              const displayTitle = cleanDisplayTitle(item.title)
              return (
                <button type="button" key={item.id} className={item.id === current?.id ? 'is-on' : ''} aria-current={item.id === current?.id ? 'true' : undefined} onClick={() => pick(item)}>
                  <div className="ws-draft-result"><span title={displayTitle}>{displayTitle}</span><small>{[edited, `${item.chars} 字`].filter(Boolean).join(' · ')}</small></div>
                  {item.id === current?.id ? <Icon name="check" size={14} /> : null}
                </button>
              )
            })}
            {!results.length ? <p className="ws-draft-empty">没有找到匹配的文章。</p> : null}
          </div>
          <button type="button" className="ws-menu-new" onClick={() => { close(); setState({ dialog: 'new' }) }}><Icon name="plus" size={14} />新建文章</button>
        </div>
      ) : null}
    </div>
  )
}

export function NewDialog() {
  const hasPersonalWriterStyle = useStudio(s => s.data?.personalStyleScopes?.writer ?? s.data?.hasPersonalStyle)
  const hasDirectModel = useStudio(s => Boolean(s.data?.model))
  const savedDraft = React.useMemo(() => getState().newDialogDraft, [])
  const [tab, setTab] = React.useState(savedDraft?.tab ?? 'paste')
  const [topic, setTopic] = React.useState(savedDraft?.topic ?? '')
  const [material, setMaterial] = React.useState(savedDraft?.material ?? '')
  const [markdown, setMarkdown] = React.useState(savedDraft?.markdown ?? '')
  const [busy, setBusy] = React.useState(false)
  const [reading, setReading] = React.useState(false)
  const readingRef = React.useRef(false)
  const handleReadingChange = value => { readingRef.current = value; setReading(value) }
  const locked = busy || reading
  const isAntigravity = getHostKind() === 'antigravity'
  const useAntigravityWrite = tab === 'write' && isAntigravity && !hasDirectModel
  const { closing, requestClose } = useDialogClose(() => setState({ dialog: null, newDialogDraft: null }))
  const close = React.useCallback(() => { if (!locked) requestClose() }, [locked, requestClose])

  React.useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  const openStyleFromNew = () => {
    setState({ newDialogDraft: { tab, topic, material, markdown } })
    openStyleWizard(1, { returnTo: 'new' })
  }
  const canSubmit = !locked && (tab === 'paste' ? Boolean(markdown.trim()) : Boolean(topic.trim()))
  const materialChars = Array.from(material.trim().replace(/\s/g, '')).length

  const submit = async event => {
    event.preventDefault()
    if (busy || readingRef.current) return
    if (useAntigravityWrite) {
      setBusy(true)
      const res = await dispatchAntigravityCollab({
        task: 'draft',
        label: '起草新文章',
        params: { title: topic.trim(), brief: material.trim() },
        summary: '使用你的 Antigravity 订阅模型按当前写作风格起草完整 Markdown，并自动写入工作台。',
      })
      setBusy(false)
      if (res?.ok) setState({ dialog: null, newDialogDraft: null })
      return
    }
    setBusy(true)
    const ok = await act('articles/new', {
      id: undefined,
      ...(tab === 'paste'
        ? { markdown, ...(isAntigravity && !hasDirectModel ? { titles: false } : {}) }
        : { topic, material }),
    })
    setBusy(false)
    if (ok) setState({ dialog: null, newDialogDraft: null, module: 'paper', paperHome: false, view: 'paper', editing: null })
  }

  return (
    <div className={`ws-scrim${closing ? ' is-closing' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
      <form
        className="ws-dialog ws-ccw ws-new-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="新建文章"
        onSubmit={submit}
        onKeyDown={e => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229 && canSubmit) {
            e.preventDefault()
            void submit(e)
          }
        }}
      >
        <header className="ws-ccw-head">
          <div className="ws-ccw-head-main">
            <h2 className="ws-ccw-title">新建文章</h2>
            <SlidingTabs activeKey={tab} className="ws-tabs ws-new-tabs" role="tablist" aria-label="新建文章方式">
              <button type="button" role="tab" disabled={locked} aria-selected={tab === 'paste'} className={tab === 'paste' ? 'is-on' : ''} onClick={() => setTab('paste')}>贴入已有文章</button>
              <button type="button" role="tab" disabled={locked} aria-selected={tab === 'write'} className={tab === 'write' ? 'is-on' : ''} onClick={() => setTab('write')}>从选题写</button>
            </SlidingTabs>
          </div>
          <button type="button" className="ws-icon-btn ws-ccw-close" aria-label="关闭" disabled={locked} onClick={close}>
            <Icon name="close" />
          </button>
        </header>

        <div className="ws-ccw-step2">
          {tab === 'paste' ? (
            <MarkdownImportFields
              Icon={Icon}
              value={markdown}
              onChange={setMarkdown}
              locked={locked}
              reading={reading}
              onReadingChange={handleReadingChange}
              studio
            />
          ) : (
            <div className="ws-new-split">
              <div className="ws-new-editor-col">
                <section className="ws-ccw-group">
                  <div className="ws-ccw-group-head">
                    <span>选题方向</span>
                    <em>TOPIC</em>
                  </div>
                  <label className="ws-ccw-field">
                    <span className="ws-ccw-field-head">
                      <span>一句话说清这篇要写什么</span>
                      <small className="ws-ccw-count">{topic.trim().length} / 120</small>
                    </span>
                    <input
                      type="text"
                      className="ws-new-topic-input"
                      required
                      maxLength={120}
                      disabled={locked}
                      value={topic}
                      placeholder="比如：为什么我把 Agent 权限从提示词挪进了运行时"
                      onChange={e => setTopic(e.target.value)}
                    />
                  </label>
                </section>

                <section className="ws-ccw-group">
                  <div className="ws-ccw-group-head">
                    <span>事实与素材（可选）</span>
                    {material ? (
                      <button type="button" className="ws-wsw-add-btn" disabled={locked} onClick={() => setMaterial('')}>清空</button>
                    ) : (
                      <em>MATERIAL</em>
                    )}
                  </div>
                  <label className="ws-ccw-field">
                    <span className="ws-sr">素材（可选）</span>
                    <textarea
                      className="ws-new-material-textarea"
                      rows={9}
                      disabled={locked}
                      value={material}
                      placeholder={'聊天记录、笔记、实测数据、你的原话。\n正文只会使用这里出现过的事实，缺失的地方会自动留 [可补] 占位。'}
                      onChange={e => setMaterial(e.target.value)}
                    />
                  </label>
                </section>
              </div>

              <aside className="ws-new-dossier" aria-label="起草规格">
                <div className="ws-ccw-stage-bar">
                  <span className="ws-ccw-kicker">WRITING BRIEF · 起草规格</span>
                  <span className={`ws-gal-status-pill${topic.trim() ? ' is-ready' : ''}`}>
                    <i aria-hidden="true" />
                    {topic.trim() ? '已就绪' : '待填选题'}
                  </span>
                </div>

                <div className="ws-new-card">
                  <span className="ws-new-card-eyebrow">WORKING TITLE · 拟定方向</span>
                  <h3 className={`ws-new-card-title${topic.trim() ? '' : ' is-empty'}`}>
                    {topic.trim() || '等待输入选题…'}
                  </h3>
                  <p className="ws-new-card-meta">
                    {materialChars ? `已提供 ${materialChars.toLocaleString('zh-CN')} 字事实素材` : '纯选题起草 · 事实缺失处将自动标 [可补]'}
                  </p>
                </div>

                <div className="ws-new-style-box">
                  <div className="ws-new-style-head">
                    <span className={`ws-new-style-dot${hasPersonalWriterStyle ? ' is-on' : ''}`} aria-hidden="true" />
                    <strong>{hasPersonalWriterStyle ? '已启用个人写作口吻' : '当前按内置默认风格写作'}</strong>
                  </div>
                  <p>
                    {hasPersonalWriterStyle
                      ? '本次起草会自动套用你在「技能」中启用的个人写作风格与标题习惯。'
                      : '投喂 1–5 篇过往文章，即可提炼出你自己的专属写作口吻。'}
                  </p>
                  {!hasPersonalWriterStyle ? (
                    <button type="button" className="ws-new-style-btn" disabled={locked} onClick={openStyleFromNew}>
                      生成我的风格 →
                    </button>
                  ) : null}
                </div>

                <p className="ws-ccw-stage-note">
                  成稿后直接进入稿面，可逐段质检、对话改稿并一键排版发往公众号。
                </p>
              </aside>
            </div>
          )}

          <footer className="ws-ccw-foot">
            <div className="ws-ccw-foot-left">
              <span className="ws-ccw-foot-note">
                {tab === 'paste'
                  ? (markdown.trim() ? '⌘ / Ctrl + Enter 放上稿面' : '支持粘贴 Markdown 或直接拖入 .md 文件')
                  : (topic.trim() ? '⌘ / Ctrl + Enter 开始起草' : '填写选题后即可开始起草')}
              </span>
            </div>
            <div className="ws-ccw-foot-right">
              <button type="button" className="ws-btn" disabled={locked} onClick={close}>取消</button>
              <button type="submit" className="ws-btn is-primary" disabled={!canSubmit}>
                {busy
                  ? (tab === 'paste' ? '正在导入…' : useAntigravityWrite ? '正在发送…' : '正在创建…')
                  : (tab === 'paste' ? '放上稿面' : useAntigravityWrite ? '发给 Antigravity 写稿' : '开始写')}
              </button>
            </div>
          </footer>
        </div>
      </form>
    </div>
  )
}

const MAX_REIMPORT_JSON = 2_000_000

function ReimportDialog({ article }) {
  const [markdown, setMarkdown] = React.useState('')
  const [updateTitle, setUpdateTitle] = React.useState(false)
  const [plan, setPlan] = React.useState(null)
  const [acknowledgeRemovedMedia, setAcknowledgeRemovedMedia] = React.useState(false)
  const [busy, setBusy] = React.useState('')
  const [reading, setReading] = React.useState(false)
  const readingRef = React.useRef(false)
  const [error, setError] = React.useState('')
  const sequence = React.useRef(0)
  const isBlank = article.blocks.length === 0
  const taskReason = article.publishedAt ? '已发布稿件不能覆盖正文。'
    : article.job || article.coverJob || article.inlineDiagramJob || article.imageImport?.total
      ? '请等当前任务完成后再重新导入。' : ''
  const handleReadingChange = value => { readingRef.current = value; setReading(value) }
  const locked = Boolean(busy || reading || taskReason)
  const incomingTitle = React.useMemo(() => markdown.trim() ? splitMarkdown(markdown).title : '', [markdown])
  React.useEffect(() => () => { sequence.current++ }, [])
  const { closing, requestClose } = useDialogClose(() => setState({ dialog: null, reimportArticleId: null }))
  const close = () => {
    if (busy) return
    requestClose()
  }
  const invalidate = () => {
    sequence.current++
    setPlan(null)
    setAcknowledgeRemovedMedia(false)
    setError('')
  }
  const changeMarkdown = value => {
    invalidate()
    setUpdateTitle(false)
    setMarkdown(value)
  }
  const changeUpdateTitle = value => { invalidate(); setUpdateTitle(value) }
  const checkReady = () => {
    if (readingRef.current) { setError('正在读取文件，请稍候。'); return false }
    if (taskReason) { setError(taskReason); return false }
    if (unsavedParagraphCount(article)) {
      setError('请先保存或丢弃未保存的段落，再重新导入。')
      return false
    }
    if (!markdown.trim()) { setError('请先粘贴或选择一个 Markdown 文件。'); return false }
    return true
  }
  const checkSize = payload => {
    if (new TextEncoder().encode(JSON.stringify(payload)).length <= MAX_REIMPORT_JSON) return true
    setError('序列化后的导入内容超过 2 MB，请拆分或减少正文后再试。')
    return false
  }
  const runPreview = async () => {
    if (!checkReady()) return
    const payload = { id: article.id, markdown, updateTitle }
    if (!checkSize(payload)) return
    const requestId = ++sequence.current
    setBusy('preview')
    setError('')
    try {
      const result = await previewMarkdownReimport(payload)
      if (requestId !== sequence.current) return
      setPlan(result)
      setAcknowledgeRemovedMedia(false)
    } catch (err) {
      if (requestId !== sequence.current) return
      setPlan(null)
      setError(err.message)
    } finally {
      if (requestId === sequence.current) setBusy('')
    }
  }
  const submit = async event => {
    event.preventDefault()
    if (busy || readingRef.current) return
    if (!plan) { await runPreview(); return }
    if (!plan.changed || !checkReady()) return
    if (plan.removedMedia.length && !acknowledgeRemovedMedia) {
      setError('请先确认将移出的图片和动画卡。')
      return
    }
    const payload = { id: article.id, markdown, updateTitle, token: plan.token, acknowledgeRemovedMedia }
    if (!checkSize(payload)) return
    const requestId = ++sequence.current
    setBusy('submit')
    setError('')
    try {
      const result = await reimportMarkdown(payload)
      if (requestId !== sequence.current) return
      const editing = getState().editing
      const keepEditing = editing && result.current?.blocks.some(block => block.id === editing)
      const nextView = isBlank ? 'paper' : 'layout'
      setState({
        dialog: null, reimportArticleId: null, module: 'paper', paperHome: false,
        view: nextView, layout: null, svgCardCandidate: null,
        editing: keepEditing ? editing : null, paperSession: Date.now(),
      })
      void rememberArticleView(article.id, nextView)
    } catch (err) {
      if (requestId !== sequence.current) return
      if (err.status === 409) {
        setPlan(null)
        setAcknowledgeRemovedMedia(false)
      }
      setError(err.message)
    } finally {
      if (requestId === sequence.current) setBusy('')
    }
  }
  return (
    <div className={`ws-scrim${closing ? ' is-closing' : ''}`} onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
      <form className="ws-dialog ws-import-dialog ws-reimport-dialog" role="dialog" aria-modal="true" aria-label={isBlank ? '导入 Markdown' : '重新导入 Markdown'} onSubmit={submit}>
        <div className="ws-dialog-head">
          <div>
            <h2 className="ws-dialog-title">{isBlank ? '导入 Markdown' : '重新导入 Markdown'}</h2>
            <p className="ws-muted ws-small">{isBlank ? `导入到「${cleanDisplayTitle(article.title) || '未命名文章'}」` : `覆盖到「${cleanDisplayTitle(article.title) || '未命名文章'}」`}</p>
          </div>
          <button type="button" className="ws-icon-btn" aria-label="关闭" disabled={Boolean(busy)} onClick={close}><Icon name="close" /></button>
        </div>
        <MarkdownImportFields Icon={Icon} value={markdown} onChange={changeMarkdown} locked={locked} reading={reading} onReadingChange={handleReadingChange} />
        <div className="ws-reimport-options">
          <p className="ws-muted ws-small">默认只替换正文；新文件的 front matter 不会写入稿件配置。文章 ID、封面、排期、排版配置和改稿聊天保留。</p>
          {incomingTitle && incomingTitle !== article.title ? (
            <label className="ws-reimport-title-option">
              <input type="checkbox" checked={updateTitle} disabled={locked} onChange={event => changeUpdateTitle(event.target.checked)} />
              <span><b>同时更新标题</b><small>{cleanDisplayTitle(article.title) || '无标题'} → {cleanDisplayTitle(incomingTitle)}</small></span>
            </label>
          ) : null}
        </div>
        {taskReason ? <p className="ws-warn" role="alert">{taskReason}</p> : null}
        {plan ? (
          <section className="ws-reimport-impact" aria-label="覆盖影响">
            <h3>覆盖影响</h3>
            <dl className="ws-import-metrics ws-reimport-metrics">
              <div><dt>保留</dt><dd><AnimatedNumber value={plan.kept} /> 块</dd></div>
              <div><dt>移出</dt><dd><AnimatedNumber value={plan.removed} /> 块</dd></div>
              <div><dt>新增</dt><dd><AnimatedNumber value={plan.added} /> 块</dd></div>
            </dl>
            <p className="ws-muted ws-small">没有可安全复用 ID 的内容按移出＋新增计算。旧摘要、标题候选和朱雀检查结果会在正文变化后清空。</p>
            {plan.transfers ? <p className="ws-import-transfer"><Icon name="upload" />{plan.transfers} 张飞书图片将在覆盖后后台转存</p> : null}
            {plan.bannerReview ? <p className="ws-warn">原有横幅样式和内容会保留，请复查旧横幅文案。</p> : null}
            {plan.removedMedia.length ? (
              <div className="ws-reimport-media">
                <b>以下内容将从正文移出：</b>
                <ul>{plan.removedMedia.map(item => <li key={`${item.blockId}:${item.occurrence ?? 0}`}>{item.kind === 'image' ? `图片：${item.caption || '无图注'}` : `动画卡：${item.title}`}（旧第 {item.number} 块）</li>)}</ul>
                <label className="ws-reimport-acknowledge">
                  <input type="checkbox" checked={acknowledgeRemovedMedia} disabled={locked} onChange={event => setAcknowledgeRemovedMedia(event.target.checked)} />
                  <span>我确认这些图片和动画卡将从正文移出，可撤销</span>
                </label>
              </div>
            ) : null}
            {!plan.changed ? <p className="ws-warn">与当前稿件一致，无需覆盖。</p> : null}
          </section>
        ) : null}
        {error ? <p className="ws-warn" role="alert">{error}</p> : null}
        <div className="ws-dialog-foot">
          <button type="button" className="ws-btn" disabled={Boolean(busy)} onClick={close}>取消</button>
          <button type="submit" className="ws-btn is-primary" disabled={locked || !markdown.trim() || Boolean(plan && (!plan.changed || (plan.removedMedia.length && !acknowledgeRemovedMedia)))}>
            {busy === 'preview' ? '正在预检…' : busy === 'submit' ? (isBlank ? '正在导入…' : '正在覆盖…') : plan ? (isBlank ? '确认导入' : '确认覆盖') : (isBlank ? '预览并导入' : '查看覆盖影响')}
          </button>
        </div>
      </form>
    </div>
  )
}

function ModelDialog({ initialSlot = 'default' } = {}) {
  const kind = getHostKind()
  if (kind === 'chrome') return <ChromeModelDialog initialSlot={initialSlot} />
  return kind === 'antigravity' ? <AgyModelDialog /> : <DshModelDialog initialSlot={initialSlot} />
}

function AntigravityCollabDialog({ req }) {
  const { closing, requestClose: close } = useDialogClose(() => setState({ collabDialog: null }))
  const [copying, setCopying] = React.useState(false)
  const copyAndWatch = async () => {
    if (copying) return
    setCopying(true)
    const ok = await copyText(
      req.prompt,
      '已复制协作指令，请粘贴到任意 Antigravity 对话中发送；完成后本页面会自动同步',
    )
    setCopying(false)
    if (ok) {
      startCollabWatch(req.label, { task: req.task, articleId: req.articleId })
      setState({ collabDialog: null })
    }
  }
  const openDirectConfig = () => {
    setState({ collabDialog: null, dialog: 'model' })
  }
  return (
    <div className={`ws-scrim${closing ? ' is-closing' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
      <div className="ws-dialog" role="dialog" aria-modal="true" aria-label={req.label || 'Antigravity 协作'}>
        <div className="ws-dialog-head">
          <h2 className="ws-dialog-title">{req.label || 'Antigravity 协作'}（零 Key / 直连二选一）</h2>
          <button type="button" className="ws-icon-btn" aria-label="关闭" onClick={close}><Icon name="close" /></button>
        </div>
        <p className="ws-muted ws-small" style={{ marginBottom: 12 }}>
          {req.summary}
        </p>
        {req.headlessError ? (
          <p className="ws-warn ws-small" style={{ marginBottom: 12 }}>
            后台 agy 直跑未能完成：{req.headlessError}（仍可复制下方指令粘贴到对话执行）
          </p>
        ) : null}
        <div className="ws-model-group" style={{ background: 'var(--paper-2, rgba(37, 99, 235, 0.05))', padding: 12, borderRadius: 10, border: '1px solid var(--line)' }}>
          <h3>方式 1 · 交给 Antigravity 对话执行（免费用你的订阅套餐）</h3>
          <p className="ws-muted ws-small" style={{ marginTop: 4 }}>
            当前处于全屏视图{req.canRunHeadless ? '，可复制协作指令粘贴到任意 Antigravity 对话执行。' : '且未检测到本机 agy CLI。点击复制协作指令，粘贴到任意 Antigravity 对话即可用你账户里的 Gemini / Claude 执行并自动写回；安装官方 agy CLI 或在对话右侧栏打开「公众号成稿台」可免复制一键直跑。'}
          </p>
          <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="ws-btn is-primary" disabled={copying} onClick={copyAndWatch}>
              {copying ? '正在复制…' : '复制协作指令并等待同步'}
            </button>
          </div>
        </div>
        <div className="ws-model-group" style={{ padding: 12, borderRadius: 10, border: '1px solid var(--line)' }}>
          <h3>方式 2 · 配置自有 API Key（全屏原地流式直出）</h3>
          <p className="ws-muted ws-small" style={{ marginTop: 4 }}>
            填入你自己的 Google Gemini / DeepSeek / OpenRouter / OpenAI API Key（仅存 Antigravity 专属目录，不影响 DSH），即可在全屏画布里一键原地流式运行全部 18 项后台 AI 能力。
          </p>
          <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="ws-btn" onClick={openDirectConfig}>去配置直连 Key</button>
          </div>
        </div>
      </div>
    </div>
  )
}

function ManualCopyDialog({ text }) {
  const area = React.useRef(null)
  const box = React.useRef(null)
  const close = () => setState({ manualCopy: null })
  React.useEffect(() => {
    const before = document.activeElement
    area.current?.focus()
    area.current?.select()
    const onKey = event => {
      if (event.key === 'Escape' && !event.isComposing) {
        event.preventDefault()
        event.stopPropagation()
        close()
      } else if (event.key === 'Tab') {
        const items = [...(box.current?.querySelectorAll('textarea, button:not(:disabled)') ?? [])]
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (!box.current.contains(document.activeElement)) {
          event.preventDefault()
          first.focus()
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      if (before?.isConnected) before.focus?.()
    }
  }, [])
  return (
    <div className="ws-scrim" style={{ zIndex: 90 }} onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
      <div className="ws-dialog" ref={box} role="dialog" aria-modal="true" aria-labelledby="ws-manual-copy-title" style={{ maxWidth: 520 }}>
        <h2 className="ws-dialog-title" id="ws-manual-copy-title">浏览器没让我写剪贴板，请手动复制</h2>
        <p className="ws-lp-note">已全选，按 ⌘C / Ctrl+C。</p>
        <textarea ref={area} className="ws-lp-manual" readOnly value={text} aria-label="待复制的内容" onFocus={e => e.target.select()} />
        <div className="ws-dialog-foot">
          <button type="button" className="ws-btn is-primary" onClick={close}>关闭</button>
        </div>
      </div>
    </div>
  )
}

function ConfirmDialog({ req }) {
  React.useEffect(() => {
    const onKey = event => {
      if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) {
        event.preventDefault()
        event.stopPropagation()
        req.resolve(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [req])
  return (
    <div
      className="ws-scrim"
      style={{ zIndex: 90 }}
      onMouseDown={e => { if (e.target === e.currentTarget) req.resolve(false) }}
    >
      <div className="ws-dialog" role="alertdialog" aria-modal="true" aria-label={req.title || '请确认'} style={{ maxWidth: 420 }}>
        <div className="ws-dialog-head">
          <h2 className="ws-dialog-title">{req.title || '请确认'}</h2>
          <button type="button" className="ws-icon-btn" aria-label="关闭" onClick={() => req.resolve(false)}><Icon name="close" /></button>
        </div>
        <p style={{ margin: '6px 0 18px', whiteSpace: 'pre-line', lineHeight: 1.6, fontSize: 13.5 }}>{req.message}</p>
        <div className="ws-dialog-foot">
          <button type="button" autoFocus={Boolean(req.danger)} className="ws-btn" onClick={() => req.resolve(false)}>{req.cancelText || '取消'}</button>
          <button
            type="button"
            className={`ws-btn ${req.danger ? 'is-danger' : 'is-primary'}`}
            autoFocus={!req.danger}
            onClick={() => req.resolve(true)}
          >
            {req.confirmText || '确定'}
          </button>
        </div>
      </div>
    </div>
  )
}

function CollabWatchBar({ watch }) {
  const isHeadless = Boolean(watch.jobId)
  const elapsedSec = Math.max(0, Math.floor((Date.now() - (watch.startedAt || Date.now())) / 1000))
  const elapsedLabel = elapsedSec >= 60
    ? `${Math.floor(elapsedSec / 60)}分${elapsedSec % 60}秒`
    : `${elapsedSec}秒`
  const statusText = isHeadless
    ? `「${watch.label}」· ${watch.phase || '正在用 Antigravity 订阅模型执行…'}`
    : `正在等待 Antigravity 完成「${watch.label}」…`
  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        right: 16,
        top: 14,
        zIndex: 48,
        maxWidth: 500,
        padding: '8px 12px',
        borderRadius: 'var(--r-md, 10px)',
        border: '1px solid var(--line)',
        background: 'var(--card)',
        color: 'var(--ink)',
        boxShadow: 'var(--shadow-pop)',
        fontSize: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <span className="ws-shimmer" style={{ flex: 1 }}>
        {statusText}
        {isHeadless && watch.model ? <span className="ws-muted">（{watch.model} · {elapsedLabel}）</span> : (isHeadless ? <span className="ws-muted">（{elapsedLabel}）</span> : null)}
      </span>
      <button type="button" className="ws-link" onClick={() => void refresh()}>立即刷新</button>
      <button type="button" className="ws-icon-btn" aria-label={isHeadless ? '取消后台执行' : '停止等待'} onClick={() => stopCollabWatch()}>×</button>
    </div>
  )
}

function Empty({ model }) {
  return (
    <div className="ws-empty">
      <h1>把写好的文章放上来，<span>改到能发为止。</span></h1>
      <p>按段改稿、朱雀报告质检、公众号排版和一键复制，都在这一页。</p>
      <div className="ws-empty-actions">
        <button type="button" className="ws-btn is-primary is-big" onClick={() => setState({ dialog: 'new' })}><Icon name="plus" />新建文章</button>
      </div>
      {model ? null : (
        getHostKind() === 'chrome'
          ? <p className="ws-warn">还没有可用的文本模型。不填 Key 也能先体验排版与一键复制；写稿和改稿前，请在 <button type="button" className="ws-link" onClick={() => setState({ dialog: 'model' })}>AI 模型 → 服务商与密钥</button> 里添加一个服务商。</p>
          : getHostKind() === 'antigravity'
          ? <p className="ws-muted ws-small">当前使用 Antigravity 对话协作模式（零额外 Key）；如需面板内直连流式生成，可在右上角「Antigravity 对话」中配置自有 API Key。</p>
          : <p className="ws-warn">还没有可用的模型。先在 DeepSeek Harness 里配置好模型，写稿和改稿才能用。</p>
      )}
    </div>
  )
}

const MODULES = [
  { id: 'prep', label: '备稿', icon: 'materials' },
  { id: 'paper', label: '稿面', icon: 'doc' },
  { id: 'images', label: '图库', icon: 'images' },
  { id: 'schedule', label: '排期', icon: 'schedule' },
  { id: 'insights', label: '复盘', icon: 'insights', title: '复盘', lead: '导入公众号后台导出的数据，看哪种写法读的人更多。', points: ['单篇阅读、账号每日趋势按篇对比', '成稿时记下的标题套路、横幅和皮肤，可以拿来比较', '从数据里提炼出的规则，确认后写进写作 skill'] },
  { id: 'skills', label: '技能', icon: 'skills' },
]

function Rail({ module }) {
  const update = useStudio(s => s.update)
  const data = useStudio(s => s.data)
  const { containerRef, hasThumb, thumbProps } = useSlidingIndicator(module, { selector: 'button.is-on' })
  const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod|darwin/i.test(String(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || ''))
  const hostBridge = getHostBridge()
  const model = data
    ? modelLabel(data, {
      kind: getHostKind(),
      canSend: Boolean(hostBridge?.canSendMessage?.()),
      canHeadless: Boolean(hostBridge?.canRunHeadless?.()),
      agyModel: hostBridge?.getAgyModel?.() || '',
    })
    : null
  const customSlotCount = getHostKind() === 'antigravity'
    ? 0
    : Object.keys(data?.modelSlots ?? {}).length
  const modelTitle = model
    ? (model.warn
      ? `${model.warnText}${data?.modelError ? `：${data.modelError}` : ''}`
      : `AI 模型：${model.label}${customSlotCount ? `（另自定义 ${customSlotCount} 个场景）` : ''}`)
    : 'AI 模型'
  return (
    <nav ref={containerRef} className={`ws-rail ws-seg-host${hasThumb ? ' has-thumb' : ''}`} aria-label="模块" data-window-drag="">
      <span {...thumbProps} className={`${thumbProps.className} ws-rail-thumb`} />
      {MODULES.map(item => (
        <button type="button" key={item.id} className={module === item.id ? 'is-on' : ''} aria-current={module === item.id ? 'page' : undefined} onClick={() => setState({ module: item.id, ...(item.id === 'paper' ? { paperHome: true } : {}) })}>
          <Icon name={item.icon} size={20} />
          <span>{item.label}</span>
          {item.soon ? <small>即将</small> : null}
        </button>
      ))}
      <span className="ws-grow" />
      <button
        type="button"
        className="ws-rail-quick"
        title={isMac ? '随手记灵感（⌘J 或 Alt+Shift+J）' : '随手记灵感（Alt+Shift+J）'}
        aria-label="随手记灵感"
        onClick={() => setQuickCaptureOpen(true)}
      >
        <Icon name="quickNote" size={18} />
        <span>速记</span>
      </button>
      <button
        type="button"
        title={modelTitle}
        aria-label="AI 模型"
        onClick={() => setState({ dialog: 'model' })}
      >
        <Icon name="model" size={19} />
        <span>模型</span>
        {model?.warn ? <i className="ws-update-dot is-bad" aria-hidden="true" /> : null}
      </button>
      {getHostKind() === 'chrome' && hostBridge?.surface === 'sidepanel' ? (
        <button type="button" title="在新标签页全屏打开工作台" onClick={() => void hostBridge.openFullTab()}>
          <Icon name="openTab" size={19} /><span>新标签页打开</span>
        </button>
      ) : null}
      <button type="button" title="请作者喝杯咖啡（支持开源）" aria-label="请作者喝杯咖啡" onClick={() => setState({ dialog: 'sponsor' })}>
        <Icon name="coffee" size={19} /><span>咖啡</span>
      </button>
      <button type="button" title={update ? `发现新版本 v${update.latest}` : '设置'} onClick={() => setState({ dialog: 'settings' })}>
        <Icon name="gear" size={20} /><span>设置</span>{update ? <i className="ws-update-dot" aria-hidden="true" /> : null}
      </button>
    </nav>
  )
}

function SoonView({ item }) {
  return (
    <div className="ws-soon">
      <p className="ws-soon-tag">还在做</p>
      <h1>{item.title}</h1>
      <p className="ws-soon-lead">{item.lead}</p>
      <ul>{item.points.map(point => <li key={point}>{point}</li>)}</ul>
      <button type="button" className="ws-btn" onClick={() => setState({ module: 'paper' })}>回到稿面</button>
    </div>
  )
}

const revisionKinds = { title: '标题', rewrite: '改写', insert: '新增', delete: '删除', move: '调整顺序' }

function RevisionDialog({ article, blockId }) {
  const pending = useStudio(s => s.pending)
  const modal = React.useRef(null)
  const [result, setResult] = React.useState(null)
  const [selected, setSelected] = React.useState(null)
  const headingId = React.useId()
  const { closing, requestClose: close } = useDialogClose(() => setState({ dialog: null }))
  React.useEffect(() => {
    const dialog = modal.current
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])
  React.useEffect(() => {
    if (blockId) return
    const controller = new AbortController()
    loadRevisions(article.id, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult(data)
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ error: error.message })
    })
    return () => controller.abort()
  }, [article.id, blockId])
  const index = blockId ? article.blocks.findIndex(block => block.id === blockId) : -1
  const block = article.blocks[index]
  const restored = block?.lastChangeWasRestore
  const revision = blockId ? block?.previousText != null ? { index, rows: [{
    kind: 'rewrite', before: { text: block.previousText, number: index + 1 }, after: { text: block.text, number: index + 1 },
  }] } : null : result?.revisions?.find(item => item.index === selected) ?? result?.revisions?.[0]
  const renderDiffParts = (parts, fallbackText) => {
    if (!parts) return <p>{fallbackText}</p>
    return (
      <p>
        {parts.map((part, idx) => part.kind === 'del'
          ? <del key={idx} className="ws-diff-del">{part.text}</del>
          : part.kind === 'ins'
            ? <ins key={idx} className="ws-diff-ins">{part.text}</ins>
            : <React.Fragment key={idx}>{part.text}</React.Fragment>)}
      </p>
    )
  }
  const renderCell = (entry, empty, side, kind, parts = null) => (
    <div className={`ws-revision-cell is-${side}${entry ? '' : ' is-empty'}`}>
      <span className="ws-revision-cell-label">{blockId ? side === 'before' ? (restored ? '恢复前的版本' : '上一个版本') : '当前正文' : side === 'before' ? '改稿前' : '改稿后'}{entry?.number ? ` · 第 ${entry.number} 段` : kind === 'title' ? ' · 标题' : ''}</span>
      {entry ? renderDiffParts(parts, entry.text) : <p className="ws-muted">{empty}</p>}
    </div>
  )
  return (
    <dialog ref={modal} className={`ws-dialog ws-revision-dialog${closing ? ' is-closing' : ''}`} aria-labelledby={headingId}
      onCancel={event => { event.preventDefault(); close() }}
      onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="ws-dialog-head">
        <div><h2 id={headingId} className="ws-dialog-title">{block ? `第 ${index + 1} 段 · 看改动` : '改稿对比'}</h2><p className="ws-muted ws-small">{blockId ? (restored ? '这一段已恢复，右侧是当前正文。' : '对照上一个版本和当前正文') : '逐次查看标题和正文的改动'}</p></div>
        <button type="button" className="ws-icon-btn" aria-label="关闭" onClick={close}><Icon name="close" /></button>
      </div>
      {revision ? (
        <>
          {!blockId ? <div className="ws-revision-tools">
            <label>改稿记录
              <select value={revision.index} onChange={event => setSelected(Number(event.target.value))}>
                {result.revisions.map((item, i) => (
                  <option key={item.index} value={item.index}>{i === 0 ? '最近一次 · ' : ''}{item.label} · {draftDate.format(new Date(item.at))}</option>
                ))}
              </select>
            </label>
            <span className="ws-muted ws-small">{revision.rows.length} 处改动</span>
          </div> : null}
          <div className="ws-revision-rows" key={revision.index} tabIndex={0} aria-label="改稿差异">
            {revision.rows.map((row, i) => {
              const diff = row.before && row.after && (row.kind === 'rewrite' || row.kind === 'title')
                ? diffInline(row.before.text, row.after.text)
                : null
              return (
                <section className={`ws-revision-row is-${row.kind}`} key={i}>
                  <div className="ws-revision-kind">
                    <span>{restored ? '已恢复' : revisionKinds[row.kind]}</span>
                    {diff && (diff.added || diff.removed) ? (
                      <span className="ws-diff-stats" aria-label={`新增 ${diff.added} 字，删去 ${diff.removed} 字`}>
                        {diff.removed ? <span className="ws-diff-stat is-del">-{diff.removed}</span> : null}
                        {diff.added ? <span className="ws-diff-stat is-add">+{diff.added}</span> : null}
                      </span>
                    ) : null}
                  </div>
                  {renderCell(row.before, row.kind === 'title' ? '原来没有标题' : '原来没有这段', 'before', row.kind, diff?.before)}
                  {renderCell(row.after, row.kind === 'title' ? '标题已移除' : '这段已删除', 'after', row.kind, diff?.after)}
                </section>
              )
            })}
          </div>
          {blockId ? <div className="ws-revision-tools">
            <span className="ws-muted ws-small">只恢复这一段，恢复后可以撤销。</span>
            <button type="button" className="ws-btn is-primary" disabled={Boolean(pending || article.job || draftsFor(article.id).has(blockId))}
              title={draftsFor(article.id).has(blockId) ? '请先保存或取消这一段的未保存修改' : undefined}
              onClick={async () => {
                if (await act('block/restore-revision', { id: article.id, blockId, expectedText: block.text, previousText: block.previousText })) {
                  close()
                  toast(restored ? '已切回恢复前的版本，可撤销' : '已恢复左侧版本，可撤销')
                }
              }}>{restored ? '切回恢复前的版本' : '恢复左侧版本'}</button>
          </div> : null}
        </>
      ) : <p className="ws-revision-message ws-muted" role="status">{blockId ? '这一段已没有可对比的上一版。' : result?.error ? `加载失败：${result.error}` : result ? '还没有可对比的标题或正文改动。' : '正在读取改稿记录…'}</p>}
    </dialog>
  )
}

function PaperSearchBar({ article, query, setQuery, caseSensitive, setCaseSensitive, matches, activeIndex, onStep, onClose, busy }) {
  const [showReplace, setShowReplace] = React.useState(false)
  const [replaceText, setReplaceText] = React.useState('')
  const inputRef = React.useRef(null)

  React.useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  const currentMatch = matches[activeIndex] ?? null
  const totalOccurrences = matches.reduce((sum, m) => sum + m.count, 0)

  const runReplace = async (scope) => {
    if (!query || busy || !matches.length) return
    if (unsavedParagraphCount(article)) {
      toast('请先保存或丢弃未保存的段落，再执行替换。', true)
      return
    }
    const blockId = scope === 'one' ? currentMatch?.id : null
    if (scope === 'one' && !blockId) return
    const result = await replaceArticleText({
      id: article.id,
      find: query,
      replace: replaceText,
      caseSensitive,
      ...(blockId ? { blockId } : {}),
    })
    if (result && result.count > 0) {
      toast(`已替换 ${result.count} 处（涉及 ${result.blocks} 段），可撤销`)
    } else if (result) {
      toast('没有找到可替换的内容')
    }
  }

  return (
    <div className="ws-findbar" role="search" aria-label="文内查找与替换" onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }}>
      <div className="ws-findbar-row">
        <div className="ws-findbar-input">
          <Icon name="search" size={14} />
          <input ref={inputRef} type="search" aria-label="查找正文内容" placeholder="查找正文关键词…" value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                onStep(event.shiftKey ? -1 : 1)
              }
            }} />
          <button type="button" className={`ws-findbar-flag ${caseSensitive ? 'is-on' : ''}`}
            aria-pressed={caseSensitive} title="区分大小写" onClick={() => setCaseSensitive(v => !v)}>Aa</button>
        </div>
        <span className="ws-findbar-count ws-muted ws-small" role="status">
          {!query ? '输入关键词' : matches.length ? `第 ${activeIndex + 1} / ${matches.length} 段（共 ${totalOccurrences} 处）` : '无匹配'}
        </span>
        <button type="button" className="ws-btn ws-editor-mini" disabled={!matches.length} title="上一处（Shift + Enter）" onClick={() => onStep(-1)}><Icon name="arrowUp" size={13} /></button>
        <button type="button" className="ws-btn ws-editor-mini" disabled={!matches.length} title="下一处（Enter）" onClick={() => onStep(1)}><Icon name="arrowDown" size={13} /></button>
        <button type="button" className="ws-link" aria-expanded={showReplace} onClick={() => setShowReplace(v => !v)}>{showReplace ? '收起替换' : '替换'}</button>
        <button type="button" className="ws-icon-btn" aria-label="关闭查找" onClick={onClose}><Icon name="close" size={14} /></button>
      </div>
      {showReplace ? (
        <div className="ws-findbar-row ws-findbar-replace">
          <input type="text" className="ws-findbar-replace-input" aria-label="替换为" placeholder="替换为…" value={replaceText}
            onChange={e => setReplaceText(e.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void runReplace('one')
              }
            }} />
          <button type="button" className="ws-btn" disabled={busy || !currentMatch} onClick={() => void runReplace('one')}>替换当前段</button>
          <button type="button" className="ws-btn is-primary" disabled={busy || !matches.length} onClick={() => void runReplace('all')}>全部替换</button>
        </div>
      ) : null}
    </div>
  )
}

function PaperModule({ data }) {
  const view = useStudio(s => s.view)
  const chatOpen = useStudio(s => s.chatOpen)
  const deriveDrafts = useStudio(s => s.deriveDrafts)
  const storageFailed = useStudio(s => s.draftStorageFailed)
  const editing = useStudio(s => s.editing)
  useStudio(s => s.draftVersion)
  const [review, setReview] = React.useState(null)
  const [reviewPulse, setReviewPulse] = React.useState(null)
  const pulseTimer = React.useRef(null)
  const [side, setSide] = React.useState(() => getState().sideTabSeed ?? null)
  // 今日台留下的一次性信标：读进初始值后立即清空，不影响之后打开的稿件。
  React.useEffect(() => { if (getState().sideTabSeed) setState({ sideTabSeed: null }) }, [])
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState('')
  const [searchCase, setSearchCase] = React.useState(false)
  const [searchIdx, setSearchIdx] = React.useState(0)
  const sideTabId = React.useId()
  const mainRef = React.useRef(null)
  const article = data.current
  const draft = data.articles.find(item => item.id === article?.id)
  React.useEffect(() => () => clearTimeout(pulseTimer.current), [])
  React.useEffect(() => {
    setSearchOpen(false)
    setSearchQuery('')
    setSearchIdx(0)
  }, [article?.id])
  React.useEffect(() => {
    if (view !== 'paper') setSearchOpen(false)
  }, [view])
  React.useEffect(() => {
    const onKeyDown = event => {
      if (view !== 'paper' || !article?.blocks?.length) return
      const state = getState()
      if (state.dialog || state.quickCaptureOpen || state.confirmDialog || state.videoCardModal || state.manualCopy != null || event.defaultPrevented || event.isComposing) return
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [view, article?.blocks?.length])
  const searchMatches = React.useMemo(() => {
    if (!searchOpen || !searchQuery || !article?.blocks?.length) return []
    const needle = searchCase ? searchQuery : searchQuery.toLowerCase()
    const list = []
    for (const block of article.blocks) {
      const hay = searchCase ? block.text : block.text.toLowerCase()
      let count = 0
      let pos = 0
      while ((pos = hay.indexOf(needle, pos)) !== -1) {
        count += 1
        pos += needle.length
      }
      if (count > 0) list.push({ id: block.id, count })
    }
    return list
  }, [searchOpen, searchQuery, searchCase, article?.blocks])
  const searchMatchedIds = React.useMemo(
    () => searchMatches.length ? new Set(searchMatches.map(m => m.id)) : null,
    [searchMatches],
  )
  React.useEffect(() => {
    setSearchIdx(prev => searchMatches.length ? Math.min(prev, searchMatches.length - 1) : 0)
  }, [searchMatches.length])
  if (!article) return <Empty model={data.model} />
  const sideTab = side?.articleId === article.id ? side.tab : 'article'
  const selectSideTab = tab => setSide({ articleId: article.id, tab })
  const selectStep = ({ target }) => {
    if (target.view === 'layout') {
      openArticleView(article, 'layout')
      requestAnimationFrame(() => document.getElementById(sideTabId + '-layout')?.focus())
    } else if (target.sideTab) {
      selectSideTab(target.sideTab)
    } else {
      const first = mainRef.current?.querySelector('button.ws-block:not(:disabled), textarea.ws-edit, .ws-blank-draft-actions button:not(:disabled)')
      first?.focus({ preventScroll: true })
      first?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
    }
  }
  const openQuality = () => {
    if (view !== 'paper') openArticleView(article, 'paper')
    selectSideTab('quality')
    requestAnimationFrame(() => document.getElementById(sideTabId + '-quality')?.focus())
  }
  const reviewTarget = review?.articleId === article.id ? review.blockId : null
  const jumpToReview = (blockId, focus = false) => {
    setReview({ articleId: article.id, blockId })
    clearTimeout(pulseTimer.current)
    setReviewPulse(null)
    requestAnimationFrame(() => {
      setReviewPulse(blockId)
      pulseTimer.current = setTimeout(() => setReviewPulse(null), 950)
    })
    const row = document.getElementById(`ws-review-${article.id}-${blockId}`)
    if (focus) row?.querySelector('.ws-block, .ws-edit')?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'center', behavior: scrollBehavior() })
  }
  const paperJump = useStudio(s => s.paperJump)
  React.useEffect(() => {
    if (!paperJump || paperJump.articleId !== article.id) return
    setState({ paperJump: null })
    requestAnimationFrame(() => jumpToReview(paperJump.blockId))
  }, [paperJump, article.id])
  const status = paperStatus(article)
  const openStatus = () => {
    if (status.action === 'quality') return openQuality()
    if (status.action === 'article') {
      if (view !== 'paper') openArticleView(article, 'paper')
      selectSideTab('article')
      requestAnimationFrame(() => document.getElementById(sideTabId + '-article')?.focus())
      return
    }
    const id = nextFlaggedId(article.blocks, reviewTarget ?? editing ?? lastParagraph(article.id))
    if (!id) return
    if (view === 'paper') return jumpToReview(id, true)
    // 稿纸要等切回稿面后的下一帧才渲染，段落 DOM 才找得到。
    openArticleView(article, 'paper')
    requestAnimationFrame(() => jumpToReview(id, true))
  }
  const hostBridge = getHostBridge()
  const model = modelLabel(data, {
    kind: getHostKind(),
    canSend: Boolean(hostBridge?.canSendMessage?.()),
    canHeadless: Boolean(hostBridge?.canRunHeadless?.()),
    agyModel: hostBridge?.getAgyModel?.() || '',
  })
  const moreItems = [
    ...(article.canUndo ? [{ label: '改稿对比', disabled: Boolean(article.job), onSelect: () => setState({ dialog: 'revisions' }) }] : []),
  ]
  const stepSearch = delta => {
    if (!searchMatches.length) return
    const next = (searchIdx + delta + searchMatches.length) % searchMatches.length
    setSearchIdx(next)
    jumpToReview(searchMatches[next].id, false)
  }
  const stored = draftsFor(article.id)
  const unsaved = [stored.has(TITLE) && '标题', stored.has(SUMMARY) && '摘要', stored.has(INSERT) && '新增段落',
    unsavedParagraphCount(article) > 0 && '正文修改'].filter(Boolean)
  const flagged = article.blocks.filter(b => b.check?.status === 'flag').length
  const retest = article.blocks.filter(b => b.check?.status === 'fixed').length
  return (
    <>
      <header className="ws-top" data-window-drag="">
        <nav className="ws-crumb" aria-label="当前位置"><button type="button" className="ws-link" onClick={() => setState({ paperHome: true })}>稿面</button><span aria-hidden="true">/</span><Switcher data={data} /></nav>
        {status ? <button type="button" className="ws-pp-status" data-tone={status.tone} aria-label={status.label} onClick={openStatus}><i className={`ws-pp-dot is-${status.tone}`} aria-hidden="true" />{status.text}</button> : null}
        {view === 'paper' && article.blocks.length ? <ResumeButton key={`resume:${article.id}`} article={article} onJump={jumpToReview} /> : null}
        <UnsavedParagraphs key={`unsaved:${article.id}`} article={article} />
        <span className="ws-grow" />
        <SlidingTabs activeKey={view} className="ws-tabs is-refined" role="tablist" aria-label="视图">
          <button type="button" role="tab" aria-selected={view === 'paper'} className={view === 'paper' ? 'is-on' : ''} onClick={() => openArticleView(article, 'paper')}>稿面</button>
          <button type="button" role="tab" id={sideTabId + '-layout'} aria-selected={view === 'layout'} className={view === 'layout' ? 'is-on' : ''} onClick={() => openArticleView(article, 'layout')}>排版预览</button>
          <button type="button" role="tab" aria-selected={view === 'derive'} className={view === 'derive' ? 'is-on' : ''} onClick={() => setState({ view: 'derive', editing: null })}>一稿多发{hasUnsavedDeriveDrafts(article.id, deriveDrafts) ? <i className="ws-derive-tab-dot" aria-label="有未保存修改" /> : null}</button>
        </SlidingTabs>
        {view === 'paper' && article.blocks.length ? <PaperOutline key={`outline:${article.id}`} article={article} onJump={jumpToReview} /> : null}
        {view === 'paper' && article.blocks.length ? (
          <button type="button" className="ws-icon-btn" aria-label="文内查找与替换" title="文内查找与替换（⌘ / Ctrl + F）" aria-pressed={searchOpen}
            onClick={() => setSearchOpen(open => !open)}><Icon name="search" /></button>
        ) : null}
        {article.canUndo ? <button type="button" className="ws-icon-btn" aria-label="撤销上一步" title="撤销上一步" disabled={Boolean(article.job)} onClick={() => act('undo')}><Icon name="undo" /></button> : null}
        {view === 'paper' ? <button type="button" className="ws-icon-btn" aria-label={chatOpen ? '收起改稿对话' : '打开改稿对话'} title={chatOpen ? '收起改稿对话' : '打开改稿对话'} aria-pressed={chatOpen} onClick={() => setState({ chatOpen: !chatOpen })}><Icon name="chat" /></button> : null}
        {model.warn ? <button type="button" className="ws-pp-warn" title={model.title} onClick={() => setState({ dialog: 'model' })}>{model.warnText}</button> : null}
        {moreItems.length ? <MoreMenu label="稿面更多操作" items={moreItems} /> : null}
      </header>
      {storageFailed && unsaved.length ? <div className="ws-banner is-error" role="alert">本地暂存失败，离开工作区前请保存修改。</div> : null}
      {view !== 'paper' && unsaved.length ? (
        <div className="ws-banner" role="status">
          <span>{unsaved.join('、')}尚未保存。{view === 'layout' ? '预览、复制和推送' : '派生内容'}使用已保存的版本。</span>
          <button type="button" className="ws-btn" onClick={() => {
            if (stored.has(SUMMARY)) selectSideTab('article')
            openArticleView(article, 'paper')
          }}>返回稿面</button>
        </div>
      ) : null}
      {article.imageImport?.error ? (
        <div className="ws-banner is-error" role="status">
          <span>飞书图片转存未完成。{article.imageImport.error}</span>
          <button type="button" className="ws-btn" onClick={async () => {
            const perm = getHostKind() === 'chrome' ? parsePermissionError(article.imageImport?.error) : null
            if (perm && !(await getHostBridge()?.requestHostPermission(perm.origin))) {
              toast(`未获得访问 ${perm.origin} 的授权，无法继续转存图片。`, true)
              return
            }
            await act('images/retry')
          }}>重试转存</button>
        </div>
      ) : article.imageImport?.total ? (
        <div className="ws-transfer-banner">
          <span className="ws-transfer-icon"><Icon name="upload" size={18} /></span>
          <div className="ws-transfer-content">
            <div className="ws-transfer-heading">
              <strong>正在后台转存飞书图片</strong>
              <span>{article.imageImport.done} / {article.imageImport.total} 张</span>
            </div>
            <progress aria-label="飞书图片转存进度" value={article.imageImport.done} max={article.imageImport.total} />
            <p className="ws-muted ws-small">正文已导入，可以继续编辑。</p>
          </div>
        </div>
      ) : null}
      {article.notice ? (
        <div className={`ws-banner ${article.notice.error ? 'is-error' : ''}`} role="status">
          <span>{article.notice.text}</span>
          <button type="button" className="ws-icon-btn" aria-label="关闭提示" onClick={() => act('notice/clear', {}, { quiet: true })}><Icon name="close" size={14} /></button>
        </div>
      ) : null}
      <div className={`ws-body ${view !== 'paper' ? 'no-chat' : chatOpen ? 'ws-paper-body' : 'ws-paper-body is-chat-collapsed'}`}>
        {view === 'paper' ? (
          <div className="ws-chat-shell" aria-hidden={!chatOpen || undefined} inert={!chatOpen ? '' : undefined}>
            <ChatPane article={article} />
          </div>
        ) : null}
        <main className="ws-main" ref={mainRef}>
          {view === 'paper' && searchOpen ? (
            <PaperSearchBar
              article={article}
              query={searchQuery}
              setQuery={value => { setSearchQuery(value); setSearchIdx(0) }}
              caseSensitive={searchCase}
              setCaseSensitive={setSearchCase}
              matches={searchMatches}
              activeIndex={searchIdx}
              onStep={stepSearch}
              onClose={() => setSearchOpen(false)}
              busy={Boolean(article.job)}
            />
          ) : null}
          {view === 'layout' ? <LayoutView article={article} brand={data.brand} mp={data.mp} />
            : view === 'derive' ? <DeriveView article={article} brand={data.brand} />
              : <Paper article={article} chars={draft?.chars} reviewTarget={reviewTarget} reviewPulse={reviewPulse} searchMatchedIds={searchMatchedIds} />}
        </main>
        {view === 'paper' ? <SidePane key={article.id} article={article} tab={sideTab} onTab={selectSideTab} tabId={sideTabId} steps={resolveHeroPlan(draft).steps} onStep={selectStep} flagged={flagged} retest={retest} ready={data.zhuqueReady} reviewTarget={reviewTarget} onReviewJump={jumpToReview} cloudinaryReady={data.cloudinaryReady} unsavedCount={unsavedParagraphCount(article)} /> : null}
      </div>
    </>
  )
}

const shortScheduleDate = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
})

function formatShortDate(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : shortScheduleDate.format(date)
}

function DraftCover({ draft, onOpen, busy }) {
  const [failed, setFailed] = React.useState(false)
  const title = cleanDisplayTitle(draft.title)
  const image = draft.coverId && !failed ? coverUrl(draft) : ''
  return (
    <aside className="ws-home-cover">
      <div className="ws-home-cover-frame">
        {image ? <img src={image} alt={`《${title}》的头条封面`} onError={() => setFailed(true)} /> : <span>封面待定</span>}
      </div>
      <div className="ws-home-cover-caption">
        <span>头条封面 · 2.35:1</span>
        <button type="button" className="ws-link" onClick={onOpen} disabled={busy}>{image ? '查看封面' : '生成封面'}</button>
      </div>
      <div className="ws-home-cover-square">
        {image ? (
          <img
            src={image}
            alt=""
            style={{ objectPosition: coverSquareObjectPosition(draft.coverSquareFocus) }}
            onError={() => setFailed(true)}
          />
        ) : <span aria-hidden="true">1:1</span>}
        <span>{image ? `次条方图 · 1:1 ${coverSquareFocusLabel(draft.coverSquareFocus)}裁切` : '生成头条封面后，自动裁出次条方图。'}</span>
      </div>
    </aside>
  )
}

// 无封面时沿用稿纸的底色，绘制低对比的山纹书签，不把占位图当作成稿封面。
function ShelfCover({ draft }) {
  const [failed, setFailed] = React.useState(null)
  const seed = [...draft.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0)
  const image = draft.coverId && failed !== draft.coverId
  return (
    <span className="ws-shelf-cover" aria-hidden="true">
      {image ? <img loading="lazy" decoding="async" src={coverUrl(draft)} alt="" onError={() => setFailed(draft.coverId)} />
        : <svg viewBox="0 0 92 40" fill="currentColor" data-variant={seed % 3}>
          <g transform={seed % 2 ? 'translate(92 0) scale(-1 1)' : undefined}>
            <circle cx={58 + seed % 20} cy={10 + seed % 5} r="5" opacity=".55" />
            <path d="M0 28 Q12 25 24 15 T52 19 T92 22 V40 H0Z" opacity=".13" />
            <path d="M0 18 C24 13 30 37 58 26 S82 15 92 19 V40 H0Z" opacity=".22" />
            <path d="M0 34 Q20 25 42 31 T92 26 V40 H0Z" opacity=".32" />
            <path d="M0 35 Q20 26 42 32 T92 27" fill="none" stroke="var(--card)" opacity=".65" />
          </g>
        </svg>}
    </span>
  )
}

function ShelfStep({ draft, open, busy }) {
  const { label, hint, target, done, steps } = shelfStep(draft)
  const readiness = { done, total: steps.length, items: steps.map(step => ({ ...step, done: step.state === 'done' })) }
  return (
    <button type="button" className={`ws-shelf-step${draft.review ? ' is-flagged' : ''}`}
      disabled={busy} onClick={() => open(draft, target)}
      aria-label={`${label}，已完成 ${done}/5，${hint}：${cleanDisplayTitle(draft.title)}`}
      title={`${hint} · 已完成 ${done}/5`}>
      <ReadinessRing readiness={readiness} size={17} />{label}
    </button>
  )
}

function DraftHome({ data }) {
  const [query, setQuery] = React.useState('')
  const [tab, setTab] = React.useState('active')
  const [compact, setCompact] = React.useState(() => {
    try { return localStorage.getItem('wechat-studio:compact-shelf') === '1' } catch { return false }
  })
  const [folded, setFolded] = React.useState({})
  const [openMonths, setOpenMonths] = React.useState({})
  const [olderOpen, setOlderOpen] = React.useState(null)
  const [openFamilies, setOpenFamilies] = React.useState({})
  const [deleteTarget, setDeleteTarget] = React.useState(null)
  const pending = useStudio(s => s.pending)
  const now = useMinuteNow()
  const deleting = pending === 'articles/delete'
  const { mounted: deleteMounted, closing: deleteClosing, value: activeDeleteTarget } = usePresenceValue(deleteTarget)
  // 阅读数始终按全时段，取不到就不显示。
  const reads = useAllTimeReads()
  const home = React.useMemo(
    () => buildDraftHome(data.articles, { currentId: data.current?.id, tab, query, reads, now }),
    [data.articles, data.current?.id, tab, query, reads, now],
  )
  const { featured } = home
  React.useEffect(() => {
    if (!deleteTarget) return
    const latest = data.articles.find(item => item.id === deleteTarget.id)
    if (!latest || !canDeleteDraft(latest)) setDeleteTarget(null)
  }, [data.articles, deleteTarget])
  React.useEffect(() => {
    if (!deleteTarget) return
    const onKeyDown = event => {
      if (event.key === 'Escape' && !deleting) setDeleteTarget(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [deleteTarget, deleting])
  const open = async (draft, target = null) => {
    if (pending) return
    if (target?.type === 'schedule') {
      setState({ module: 'schedule', scheduleLocateId: draft.id })
      return
    }
    if (draft.id !== data.current?.id && !await act('articles/select', { id: draft.id })) return
    const view = target?.view ?? (draft.lastView === 'layout' ? 'layout' : 'paper')
    const sideTabSeed = target?.sideTab ? { articleId: draft.id, tab: target.sideTab } : null
    setState({ paperHome: false, view, editing: null, sideTabSeed })
  }
  const move = async draft => {
    if (pending) return
    const restore = Boolean(draft.archivedAt)
    if (await act(restore ? 'articles/restore' : 'articles/archive', { id: draft.id })) {
      toast(restore ? '已恢复' : '已归档，可在「已归档」中恢复或删除')
    }
  }
  const duplicate = async draft => {
    if (pending) return
    const hasUnsaved = draftsFor(draft.id).size > 0
    if (await act('articles/duplicate', { id: draft.id })) {
      setState({ paperHome: false, view: 'paper', editing: null })
      toast(hasUnsaved ? '已创建副本（原稿有未保存的修改，未包含在副本中）' : '已创建副本')
    }
  }
  const confirmDelete = async () => {
    const target = deleteTarget
    if (!target || pending || !canDeleteDraft(target)) return
    const result = await deleteArticle(target.id)
    if (result.ok) {
      clearArticleLocalState(target.id)
      setDeleteTarget(null)
      if (result.assetCleanup?.ok === false) {
        toast(result.warnings[0] || '稿件已删除，但部分附件未能清理，已记录以便稍后重试。', true)
      } else {
        toast('已永久删除归档稿件')
      }
    }
  }
  const handleRetryCleanup = async () => {
    if (pending) return
    const result = await retryAssetCleanup()
    if (!result.ok) return
    if (result.assetCleanup?.ok) toast('残留附件已全部清理完成')
    else toast(result.warnings[0] || '仍有残留附件未能清理，请检查目录权限后再重试。', true)
  }
  const edited = draft => {
    const date = new Date(draft.updatedAt)
    return Number.isNaN(date.getTime()) ? '' : draftDate.format(date)
  }
  const emptyText = home.hasQuery
    ? '没有找到匹配的稿件。'
    : tab === 'published'
      ? '还没有发布过的稿件。在排期里把稿件标记为已发，它就会出现在这里。'
      : tab === 'archived'
        ? '还没有归档稿件。'
        : '还没有在写的稿件。可以新建文章，或从「已归档」恢复旧稿。'
  // 有搜索词时全部展开；否则用户切换过的按切换结果，其余只展开第一个月。
  const monthOpen = (id, index) => home.hasQuery || (id in openMonths ? openMonths[id] : index === 0)
  const row = (draft, status, when, { toggle, staticTitle = false, scheduled = false } = {}) => {
    const title = cleanDisplayTitle(draft.title)
    const moveLabel = draft.archivedAt ? '恢复' : '归档'
    const actions = [
      ...(draft.publishedAt && !draft.archivedAt ? [{ label: '出刊小票', onSelect: () => openColophonSlip({ articleId: draft.id, mode: 'published' }) }] : []),
      { label: '创建副本', onSelect: () => duplicate(draft) },
      { label: moveLabel, onSelect: () => move(draft) },
    ]
    if (canDeleteDraft(draft)) actions.push({ label: '删除', onSelect: () => setDeleteTarget(draft), danger: true })
    return (
      <li className={`ws-home-row${draft.id === featured?.id ? ' is-featured' : ''}${staticTitle ? ' is-archived' : ''}`} key={draft.id}>
        {!compact ? <ShelfCover draft={draft} /> : null}
        <div className="ws-home-title-cell">
          <div className="ws-shelf-title-line">
            {staticTitle ? <span className="ws-home-title" title={title}>{title}</span> : (
              <button type="button" className="ws-home-title" title={title} disabled={Boolean(pending)} onClick={() => open(draft)}>{title}</button>
            )}
            {draft.id === featured?.id ? <span className="ws-home-seal">案头</span> : null}
            {toggle}
          </div>
          {!compact ? <div className="ws-shelf-detail">
            <span>{draft.chars ? `${draft.chars.toLocaleString('zh-CN')} 字` : '尚无正文'}</span>
            {draft.excerpt ? <span>{draft.excerpt}</span> : null}
          </div> : null}
        </div>
        <div className="ws-home-row-status">{status}</div>
        {scheduled ? <button type="button" className="ws-home-when" title="在排期中定位" aria-label={`${when}，查看排期：${title}`}
          disabled={Boolean(pending)} onClick={() => open(draft, { type: 'schedule' })}><Icon name="schedule" size={14} />{when}</button>
          : <span className="ws-home-when">{when}</span>}
        {staticTitle ? <span className="ws-home-row-actions">
          {actions.filter(action => action.label !== '创建副本').map(action => (
            <button key={action.label} type="button" className={action.danger ? 'is-danger' : undefined} disabled={Boolean(pending)}
              onClick={action.onSelect} aria-label={`${action.label}：${title}`}>{action.label}</button>
          ))}
        </span> : null}
        <span className="ws-home-row-menu"><MoreMenu label={`稿件操作：${title}`} title="更多操作" items={actions} disabled={Boolean(pending)} /></span>
      </li>
    )
  }
  const activeRow = ({ draft }, toggle) => row(draft,
    <ShelfStep draft={draft} open={open} busy={Boolean(pending)} />,
    formatShortDate(draft.scheduledFor || draft.updatedAt), { toggle, scheduled: Boolean(draft.scheduledFor) })
  const hero = featured ? resolveHeroPlan(featured) : null
  const coverTarget = { view: 'paper', sideTab: 'images' }
  return (
    <main className="ws-draft-home">
      <div className="ws-home">
        <EditorialMasthead title="稿面" meta={formatDeskDateline(now)} drag actions={(
          <div className="ws-home-tools">
            <label className="ws-dh-search">
              <Icon name="search" size={14} />
              <input type="search" aria-label="搜索稿件标题" placeholder="搜索稿件" value={query}
                onChange={event => setQuery(event.target.value)} onKeyDown={event => {
                  if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
                  event.preventDefault()
                  setQuery('')
                  event.currentTarget.blur()
                }} />
            </label>
            <button type="button" className="ws-btn is-primary" onClick={() => setState({ dialog: 'new' })}><Icon name="plus" />新建文章</button>
          </div>
        )} />

        {!home.hasQuery ? <TodayStrip data={data} now={now} /> : null}

        {!home.hasQuery && hero ? (
          <section className="ws-home-continue" aria-label="案头主稿">
            <div className="ws-home-continue-copy">
              <div className="ws-home-continue-meta"><span className="ws-home-seal">案头</span>{edited(featured) ? <span>{edited(featured)} 存过一版</span> : null}</div>
              <h2><button type="button" disabled={Boolean(pending)} onClick={() => open(featured)}>{cleanDisplayTitle(featured.title)}</button></h2>
              {featured.excerpt ? <p className="ws-home-excerpt">{featured.excerpt}</p> : null}
              <div className="ws-home-continue-sub">
                <span>{(featured.chars ?? 0).toLocaleString('zh-CN')} 字</span>
                <span>约 {readMinutes(featured.chars)} 分钟读完</span>
                <span>上次停在{featured.lastView === 'layout' ? '排版预览' : '稿面'}</span>
              </div>
              <ReadinessSeals steps={hero.steps} disabled={Boolean(pending)} onSelect={step => open(featured, step.target)} />
              <div className="ws-home-continue-actions">
                <button type="button" className="ws-btn is-primary" disabled={Boolean(pending)}
                  onClick={() => open(featured, hero.primary.target)}>{hero.primary.label}</button>
                <button type="button" className="ws-btn ws-home-secondary" disabled={Boolean(pending)}
                  onClick={() => open(featured, hero.secondary.target)}>{hero.secondary.label}</button>
                <span className="ws-home-hero-note">{hero.note}</span>
              </div>
            </div>
            <DraftCover key={`${featured.id}:${featured.coverId}`} draft={featured} busy={Boolean(pending)} onOpen={() => open(featured, coverTarget)} />
          </section>
        ) : null}

        <section className="ws-home-shelf" data-compact={compact} data-searching={home.hasQuery} aria-label={HOME_TABS.find(([id]) => id === tab)?.[1]}>
          <div className="ws-shelf-tools">
          <SlidingTabs activeKey={tab} mode="underline" underlineOffset={-1} thumbClassName="ws-home-tab-ink" className="ws-home-tabs" role="tablist" aria-label="稿件分类">
            {HOME_TABS.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={`ws-home-tab${tab === id ? ' is-on' : ''}`}
                onClick={() => setTab(id)}>
                {label}<span>{home.counts[id]}</span>
              </button>
            ))}
          </SlidingTabs>
          <SlidingTabs activeKey={compact} className="ws-shelf-density" role="group" aria-label="列表密度">
            {[['images', '封面'], ['list', '紧凑']].map(([icon, label]) => {
              const dense = icon === 'list'
              return <button type="button" key={icon} aria-label={label} aria-pressed={compact === dense} title={label + '视图'}
                onClick={() => {
                  setCompact(dense)
                  try { localStorage.setItem('wechat-studio:compact-shelf', dense ? '1' : '0') } catch {}
                }}><Icon name={icon} size={15} /><span>{label}</span></button>
            })}
          </SlidingTabs>
          </div>
          {data.pendingAssetCleanupCount > 0 ? (
            <div className="ws-dh-cleanup-banner" role="status">
              <span>有 {data.pendingAssetCleanupCount} 个已删稿件的附件文件此前未能清理，可检查权限后重试。</span>
              <button type="button" className="ws-btn" disabled={Boolean(pending)} onClick={() => void handleRetryCleanup()}>
                {pending === 'assets/cleanup' ? '正在清理…' : '重试清理'}
              </button>
            </div>
          ) : null}
          {tab === 'active' ? shelfSections(home.groups).map(group => {
            const groupOpen = home.hasQuery || (group.collapsible ? olderOpen ?? group.defaultOpen : !folded[group.id])
            const scheduled = group.id === 'scheduled' || group.id === 'overdue'
            return (
              <div className="ws-home-group" key={group.id} data-group={group.id}>
                <div className="ws-home-group-label">
                  <h3><button type="button" disabled={home.hasQuery} aria-expanded={groupOpen}
                    onClick={() => group.collapsible ? setOlderOpen(!groupOpen) : setFolded(prev => ({ ...prev, [group.id]: groupOpen }))}>
                    <Icon name="down" size={14} />{group.label}<span>{group.draftCount}</span>
                  </button></h3>
                  {scheduled ? <button type="button" className="ws-shelf-jump" disabled={Boolean(pending)}
                    onClick={() => open(group.rows[0].draft, { type: 'schedule' })}>查看排期 <span aria-hidden="true">↗</span></button> : null}
                </div>
                {groupOpen ? (
                  <ul className="ws-home-list">
                    {group.rows.map(row => {
                      const familyOpen = home.hasQuery || Boolean(openFamilies[row.familyKey])
                      return (
                        <React.Fragment key={row.draft.id}>
                          {activeRow(row, row.copies.length ? (
                            <button type="button" className="ws-home-copies-toggle" disabled={home.hasQuery} aria-expanded={familyOpen}
                              aria-label={`另 ${row.copies.length} 份副本：${cleanDisplayTitle(row.draft.title)}`}
                              onClick={() => { if (!home.hasQuery) setOpenFamilies(prev => ({ ...prev, [row.familyKey]: !familyOpen })) }}>
                              另 {row.copies.length} 份副本<Icon name="down" size={14} />
                            </button>
                          ) : null)}
                          {row.copies.length && familyOpen ? (
                            <li className="ws-home-copies-item">
                              <ul className="ws-home-list ws-home-copies">{row.copies.map(copy => activeRow(copy))}</ul>
                            </li>
                          ) : null}
                        </React.Fragment>
                      )
                    })}
                  </ul>
                ) : null}
              </div>
            )
          }) : null}
          {tab === 'published' ? home.months.map((month, index) => {
            const isOpen = monthOpen(month.id, index)
            return (
              <div className="ws-home-month" key={month.id}>
                <button type="button" className="ws-home-month-head ws-calm-row" disabled={home.hasQuery} aria-expanded={isOpen}
                  onClick={() => { if (!home.hasQuery) setOpenMonths(prev => ({ ...prev, [month.id]: !isOpen })) }}>
                  <span><strong>{month.label}</strong><span>{month.count} 篇{month.readsText ? ` · ${month.readsText}` : ''}</span></span>
                  <Icon name="down" size={16} />
                </button>
                {isOpen ? (
                  <ul className="ws-home-list">
                    {month.rows.map(entry => row(entry.draft, (
                      <span className="ws-home-read-summary">
                        {entry.ratio == null ? null : (
                          <span className="ws-home-bar-track" aria-hidden="true">
                            <span className={entry.top ? 'is-top' : ''} style={{ width: `${Math.round(entry.ratio * 100)}%` }} />
                          </span>
                        )}
                        <span>{entry.reads == null ? '暂无数据' : entry.reads.toLocaleString('zh-CN') + ' 阅读'}</span>
                      </span>
                    ), entry.date))}
                  </ul>
                ) : null}
              </div>
            )
          }) : null}
          {tab === 'archived' && home.archived.length ? (
            <ul className="ws-home-list">
              {home.archived.map(draft => row(draft, <span>归档于</span>,
                formatShortDate(draft.archivedAt), { staticTitle: true }))}
            </ul>
          ) : null}
          {home.empty ? <p className="ws-home-empty">{emptyText}</p> : null}
        </section>
        <EditorialColophon name={data.colophonName} />
      </div>
      {deleteMounted && activeDeleteTarget ? (
        <div
          className={`ws-scrim${deleteClosing ? ' is-closing' : ''}`}
          role="presentation"
          onClick={event => { if (event.target === event.currentTarget && !deleting) setDeleteTarget(null) }}
        >
          <div className="ws-dialog ws-delete-article-dialog" role="dialog" aria-modal="true" aria-label="永久删除归档稿件">
            <div className="ws-dialog-head">
              <h2 className="ws-dialog-title">永久删除归档稿件</h2>
              <button type="button" className="ws-icon-btn" aria-label="关闭" disabled={deleting} onClick={() => setDeleteTarget(null)}><Icon name="close" /></button>
            </div>
            <p className="ws-delete-article-lead">
              确定永久删除<strong>「{cleanDisplayTitle(activeDeleteTarget.title) || '未命名文章'}」</strong>吗？
            </p>
            <p className="ws-muted ws-small">
              删除后将移除这篇稿件的正文、修订记录、封面、插图与派生内容，且无法恢复。如需继续保留，请取消或先恢复稿件。
            </p>
            <div className="ws-dialog-foot">
              <button type="button" className="ws-btn" disabled={deleting} onClick={() => setDeleteTarget(null)}>取消</button>
              <button type="button" className="ws-btn is-danger-solid" disabled={deleting} onClick={() => void confirmDelete()}>
                {deleting ? '正在删除…' : '永久删除'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

// Chrome：异步返回后才出现的未授权域名（HOST_PERMISSION_REQUIRED），由用户新一次点击授权并重试。
function ChromePermissionPrompt({ note }) {
  const [origin, setOrigin] = React.useState(null)
  const [busy, setBusy] = React.useState(false)
  const coverError = useStudio(s => s.data?.current?.coverError)
  const inlineMessage = useStudio(s => s.data?.current?.inlineDiagramMessage)
  const imageImportError = useStudio(s => s.data?.current?.imageImport?.error)
  React.useEffect(() => {
    const hit = note?.error ? parsePermissionError(note.text) : null
    if (hit) setOrigin(hit.origin)
  }, [note])
  // 后台封面 / 插图 / 飞书图片转存任务的授权错误只写进稿件状态，不走 toast
  React.useEffect(() => {
    const hit = parseJobPermissionError({
      coverError,
      inlineDiagramMessage: inlineMessage,
      imageImport: imageImportError ? { error: imageImportError } : null,
    })
    if (hit) setOrigin(hit.origin)
  }, [coverError, inlineMessage?.error, inlineMessage?.text, inlineMessage?.at, imageImportError])
  if (!origin) return null
  const grant = async () => {
    const bridge = getHostBridge()
    const granted = bridge.requestHostPermission(origin) // 必须在点击手势内同步发起
    setBusy(true)
    try {
      if (!(await granted)) {
        toast(`未获得访问 ${origin} 的授权，相关图片或接口将无法使用。`, true)
        return
      }
      setOrigin(null)
      setState({ toast: null })
      const retried = await bridge.retryDeniedRequest(origin)
      if (!retried && parsePermissionError(imageImportError)?.origin === origin) {
        await act('images/retry')
        toast('已授权，已重新开始转存飞书图片')
      } else {
        await refresh()
        toast(retried ? '已授权，已重试' : '已授权，请重新点击生成封面或插图')
      }
    } catch (err) {
      toast(err?.message || String(err), true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="ws-chrome-perm" role="alert">
      <span>需要授权访问 <code>{origin}</code> 才能继续。</span>
      <button type="button" className="ws-btn is-primary" disabled={busy} onClick={() => void grant()}>{busy ? '正在重试…' : '授权访问该域名并重试'}</button>
      <button type="button" className="ws-icon-btn" aria-label="关闭提示" disabled={busy} onClick={() => { getHostBridge().clearDeniedRequest(); setOrigin(null) }}>×</button>
    </div>
  )
}

export function Studio({ onOpenPlugin }) {
  const data = useStudio(s => s.data)
  const error = useStudio(s => s.error)
  const module = useStudio(s => s.module)
  const paperHome = useStudio(s => s.paperHome)
  const dialog = useStudio(s => s.dialog)
  const confirmDialog = useStudio(s => s.confirmDialog)
  const manualCopy = useStudio(s => s.manualCopy)
  const colophonModal = useStudio(s => s.colophonModal)
  const collabDialog = useStudio(s => s.collabDialog)
  const collabWatch = useStudio(s => s.collabWatch)
  const customCoverWizard = useStudio(s => s.customCoverWizard)
  const customInlineWizard = useStudio(s => s.customInlineWizard)
  const videoCardModal = useStudio(s => s.videoCardModal)
  const revisionBlockId = useStudio(s => s.revisionBlockId)
  const reimportArticleId = useStudio(s => s.reimportArticleId)
  const paperSession = useStudio(s => s.paperSession)
  const note = useStudio(s => s.toast)
  const { mounted: toastMounted, closing: toastClosing, value: toastItem } = usePresenceValue(note)
  const item = MODULES.find(m => m.id === module) ?? MODULES.find(m => m.id === 'paper') ?? MODULES[0]
  React.useEffect(() => { loadVersion() }, [])
  React.useEffect(() => {
    const onKeyDown = event => {
      if (!isQuickCaptureShortcut(event)) return
      event.preventDefault()
      setQuickCaptureOpen(!getState().quickCaptureOpen)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  React.useEffect(() => {
    if (dialog === 'reimport' && data?.current?.id !== reimportArticleId) {
      setState({ dialog: null, reimportArticleId: null })
    }
  }, [dialog, data?.current?.id, reimportArticleId])
  let content
  let surfaceKey = item.id
  if (!data) { content = <div className="ws-center">{error ? <><p className="ws-muted" role="alert">加载失败：{error}，4 秒后自动重试。</p><button type="button" className="ws-btn" onClick={() => { setState({ error: null }); void refresh() }}>立即重试</button></> : <span className="ws-shimmer">正在打开稿面…</span>}</div>; surfaceKey = 'loading' }
  else if (item.id === 'prep') content = <PrepView data={data} />
  else if (item.id === 'paper') {
    content = paperHome ? <DraftHome data={data} /> : <PaperModule key={`${data.current?.id ?? 'empty'}:${paperSession ?? 0}`} data={data} />
    surfaceKey = paperHome ? 'paper-home' : `paper-doc:${data.current?.id ?? 'empty'}`
  }
  else if (item.id === 'images') content = <LibraryView />
  else if (item.id === 'insights') content = <InsightsView />
  else if (item.id === 'schedule') content = <ScheduleView data={data} />
  else if (item.id === 'skills') content = <SkillsView />
  else content = <SoonView item={item} />
  const hasTopBar = Boolean(data && item.id === 'paper' && !paperHome && data.current)
  return (
    <>
      <Rail module={item.id} />
      <div className="ws-col ws-view-enter" key={surfaceKey}>
        {!hasTopBar ? <div className="ws-drag-strip" data-window-drag="" aria-hidden="true" /> : null}
        {data && error ? <div className="ws-banner is-error" role="status">
          <span>工作区同步失败，当前内容可能已过期。正在自动重试。</span>
          <button type="button" className="ws-btn" onClick={() => void refresh()}>立即重试</button>
        </div> : null}
        {content}
      </div>
      {dialog === 'revisions' && data?.current ? <RevisionDialog key={data.current.id} article={data.current} /> : null}
      {dialog === 'block-revision' && data?.current ? <RevisionDialog key={revisionBlockId} article={data.current} blockId={revisionBlockId} /> : null}
      {dialog === 'cover-history' && data?.current ? <CoverHistoryDialog key={data.current.id} article={data.current} /> : null}
      {dialog === 'cover-prompt' && data?.current?.cover?.prompt ? <CoverPromptDialog key={data.current.cover.id} article={data.current} /> : null}
      {dialog === 'cover' && data?.current ? <CoverStyleDialog key={data.current.id} article={data.current} /> : null}
      {dialog?.type === 'inline-diagram' && data?.current ? <InlineDiagramDialog key={`${data.current.id}:${dialog.mode}:${dialog.diagramId ?? 'blocks'}`} article={data.current} cloudinaryReady={data.cloudinaryReady} /> : null}
      {dialog === 'reimport' && data?.current?.id === reimportArticleId ? <ReimportDialog key={reimportArticleId} article={data.current} /> : null}
      {dialog === 'new' ? <NewDialog /> : null}
      {dialog === 'style-wizard' ? <WritingStyleWizard /> : null}
      {customCoverWizard?.open ? <CustomCoverStyleWizard /> : null}
      {customInlineWizard?.open ? <CustomInlineStyleWizard /> : null}
      {videoCardModal ? <VideoCardInsert {...videoCardModal} Icon={Icon} /> : null}
      {dialog === 'settings' ? <SettingsDialog onOpenPlugin={onOpenPlugin} /> : null}
      {dialog === 'sponsor' ? <SponsorDialog /> : null}
      {dialog === 'model' || dialog?.type === 'model' ? <ModelDialog initialSlot={dialog?.slot ?? 'default'} /> : null}
      {collabDialog ? <AntigravityCollabDialog req={collabDialog} /> : null}
      {collabWatch ? <CollabWatchBar watch={collabWatch} /> : null}
      {confirmDialog ? <ConfirmDialog req={confirmDialog} /> : null}
      {manualCopy != null ? <ManualCopyDialog text={manualCopy} /> : null}
      {colophonModal && data ? <ColophonSlipModal req={colophonModal} data={data} /> : null}
      <QuickCaptureModal />
      {getHostKind() === 'chrome' ? <ChromePermissionPrompt note={note} /> : null}
      {toastMounted && toastItem ? (
        <div key={toastItem.at} className={`ws-toast ${toastItem.error ? 'is-error' : ''}${toastClosing ? ' is-closing' : ''}`} role="status">
          {toastItem.text}
        </div>
      ) : null}
    </>
  )
}
