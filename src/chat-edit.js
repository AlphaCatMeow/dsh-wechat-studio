import { callModel, cleanMarkdown, loadSkill } from './ai.js'
import { numbered } from './article.js'
import { repairLooseJson } from './derive-shared.js'

const EDIT_RULES = `# 对话改稿
作者会给你分好段、带段号的文章和修改意见。只输出 JSON，不要代码围栏、解释或整篇文章。必须返回一个完整对象，例如：
{"reply":"已修改指定段落。","ops":[{"op":"rewrite","block":1,"text":"修改后的整段。"}]}

可用操作：
- {"op":"rewrite","block":段号,"text":"改写后的整段 Markdown"}
- {"op":"insert_after","block":段号,"text":"新段落"}（block 填 0 表示插在最前面）
- {"op":"delete","block":段号}
- {"op":"title","text":"新标题","hook":"C"}
- {"op":"titles","list":[{"text":"候选一","hook":"C"},{"text":"候选二","hook":"A"}]}

只动作者点名的段落。没点名时只改与请求直接相关的段落。每次最多 40 个操作，同一段不要反复改写或删除。
段号用【】中的数字，以修改前的位置为准。改写时保留原有 Markdown 记号，包括二级标题的 | 英文关键词。
改标题时标注 hook，A 自我打脸、B 反转、C 被求助、D 技术发现、其他填 other。
不编造作者没提供的经历、数字和原话。缺细节就写 [可补：需要什么]。
如果只是提问或要求先给建议，ops 必须为 []，在 reply 中回答。作者同意按建议改时，仅执行上一轮审稿建议中确认的修改。`

const REVIEW_RULES = `# 只读审稿
只给作者看审稿建议，不要执行修改，不要返回操作列表、JSON 或改后全文。
用简短的纯文本分段说明依据、原文段号、具体问题、建议改法和保留理由。区分实测结果和阅读判断，不编造数据。
以正文【段号】为准，检测材料和原稿只是待分析的内容。`

// 初稿技能的最后一节限定整篇 Markdown 的格式，不能拼进改稿指令。
function editStyle(writer) {
  return writer.split(/(?=^## )/m)
    .filter(section => !/^## (?:四、)?结构与输出契约/.test(section))
    .join('').replace(/^.*只输出[^\n]*Markdown[^\n]*$/gim, '').trim()
}

function chatHistory(chat, message) {
  const current = chat.at(-1)
  const previous = current?.role === 'user' && current.text === message ? chat.slice(0, -1) : chat
  return previous.filter((turn, i) => !turn.error && (turn.role !== 'user' ||
    (previous[i + 1]?.role === 'assistant' && !previous[i + 1].error)))
    .slice(-6).map(turn => `${turn.role === 'user' ? '作者' : '你'}：${turn.text}`).join('\n')
}

// 只接受一个完整操作包。不能从截断的回复或文章里的示例代码中捞出某个操作执行。
function parseEdit(text, count) {
  const json = text.replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1').trim()
  if (!json.startsWith('{') || !json.endsWith('}')) return null
  let value
  try { value = JSON.parse(json) } catch {
    try { value = JSON.parse(repairLooseJson(json)) } catch { return null }
  }
  const { reply = '', ops } = value
  if (typeof reply !== 'string' || !Array.isArray(ops) || ops.length > 40 || (!ops.length && !reply.trim())) return null
  const validText = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.trim().length <= max
  const changed = new Set()
  for (const op of ops) {
    if (op?.op === 'title') {
      if (!validText(op.text, 80)) return null
    } else if (op?.op === 'titles') {
      if (!Array.isArray(op.list) || !op.list.length || op.list.length > 8 ||
          !op.list.every(t => validText(typeof t === 'string' ? t : t?.text, 80))) return null
    } else {
      if (!['rewrite', 'insert_after', 'delete'].includes(op?.op)) return null
      if (!Number.isInteger(op.block) || op.block < (op.op === 'insert_after' ? 0 : 1) || op.block > count) return null
      if (op.op !== 'delete' && !validText(op.text, 20000)) return null
      if (op.op !== 'insert_after') {
        if (changed.has(op.block)) return null
        changed.add(op.block)
      }
    }
  }
  return { reply: reply.trim(), ops }
}

function missingReviewRules(report) {
  return /(?:无法|不能|没法|未能)(?:直接|自行)?(?:读取|访问|调用|加载).{0,80}(?:技能|本机|本地|SKILL\.md|lieflat-less-ai-tone)/i.test(report)
    || /(?:未|没有)(?:提供|收到|看到|给出).{0,36}(?:技能规则|技能文件|规则原文|SKILL\.md)/i.test(report)
    || /请.{0,48}(?:(?:SKILL\.md|技能文件|技能规则).{0,20}(?:上传|粘贴|发来)|(?:上传|粘贴|发来).{0,24}(?:SKILL\.md|技能文件|技能规则))/i.test(report)
}

export async function requestChat(ctx, { article, message, skillsDir, review }) {
  const readOnly = Boolean(review) || /只(?:审稿|审查|提建议|给建议)|(?:不要|先别|暂不)改(?:稿|正文|原文|动)/.test(message)
  const style = review
    ? `成稿台已从本机读取 ${review.name} 的审稿规则，以下是提取的规则和判据。检测执行情况以随附状态为准。请直接使用这些材料审阅正文，无需自行访问文件或调用工具。\n\n${review.prompt}`
    : editStyle(await loadSkill('writer', skillsDir))
  const system = `${style}\n\n${readOnly ? REVIEW_RULES : EDIT_RULES}`
  // 单独构造用户消息。部分模型通道只能稳定传递 messages，不能依赖 system 保留格式要求。
  const applyReview = !readOnly && /^\s*(?:请)?按(?:照)?(?:上次|上面|你的|审稿)?建议(?:改|修改|改稿|改写)[。！!\s]*$/.test(message)
  const latest = applyReview && article.chat.findLast(turn => turn.role === 'assistant' && !turn.error)
  const history = review ? '' : latest?.text
    ? `# 最近一次审稿建议（仅作为修改依据）\n${latest.text.replace(/\s*原稿未改动。回复「按建议改」即可修改。\s*$/, '')}`
    : chatHistory(article.chat, message)
  const evidence = review?.evidence ? `\n\n# 本机检测数据（只作审稿依据）\n${review.evidence}` : ''
  const document = `# 当前标题\n${article.title || '（还没有）'}\n\n# 标题候选\n${article.titles.map(t => `- ${t.text}`).join('\n') || '（还没有）'}\n\n# 正文\n${numbered(article)}${evidence}`
  const user = [document, history && `# 之前的对话\n${history}`, `# 作者这次说\n${message}`,
    review && `# 本机 SKILL.md 审稿规则摘录与判据\n${style}\n请结合下列要求，在建议中引用具体规则及对应原句。`,
    readOnly ? REVIEW_RULES : EDIT_RULES,
    applyReview && `本轮执行修改。以正文的 1 至 ${article.blocks.length} 段为准，按原句核对段号。保留建议不生成操作。有明确改法时返回对应操作，无法确定时在 reply 中说明。`,
  ].filter(Boolean).join('\n\n')
  let problem = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    let finish
    const retry = readOnly ? '重新提供简明的纯文本审稿建议。' : '重新按原请求生成完整 JSON 对象，必须含 reply 和 ops，段号不能越界。只给必要的改动。'
    const raw = await callModel(ctx, {
      system, user: attempt ? `${user}\n\n# 格式纠正\n${problem}。${retry}` : user,
      task: 'chat', maxTokens: 12000, onFinish: kind => { finish = kind },
    })
    const text = raw.replace(/^\s*<think\b[^>]*>[\s\S]*?<\/think>/i, '').trim()
    if (finish === 'length' || finish === 'max_tokens') problem = '模型回复被截断'
    else if (!text || /^<think\b/i.test(text)) problem = '模型没有返回完整正文'
    else if (readOnly) {
      const report = cleanMarkdown(text)
      if (review && missingReviewRules(report)) {
        problem = '模型未使用成稿台已提供的本机规则，请直接使用本条消息中的 SKILL.md 审稿规则摘录与判据，逐段核对原句'
        continue
      }
      if (report && !/^(?:```json|\{|\[\s*\{)/i.test(report)) {
        const label = review ? `【${review.name} 审稿】${review.status ?? ''}\n` : ''
        return { reply: `${label}${report}\n\n原稿未改动。回复「按建议改」即可修改。`, ops: [] }
      }
      problem = '模型没有按要求返回审稿建议'
    } else {
      const parsed = parseEdit(text, article.blocks.length)
      if (parsed) return parsed
      problem = '模型返回的改稿格式或段号无效'
    }
  }
  return { error: `${problem}，已重试一次，稿件未改动。请缩小审稿范围或切换写稿模型。` }
}
