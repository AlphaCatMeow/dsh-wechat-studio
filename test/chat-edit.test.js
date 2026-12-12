import test from 'node:test'
import assert from 'node:assert/strict'
import { Pipeline } from '../src/pipeline.js'
import { createArticle, undo } from '../src/article.js'

const good = JSON.stringify({ reply: '已精简', ops: [{ op: 'rewrite', block: 1, text: '精简后的第一段。' }] })
const reviewMessage = '用本机安装的lieflat-less-ai-tone技能重新审查一遍文章'
function fixture(answers, reviewLoader) {
  const article = createArticle({ markdown: '# 测试\n\n第一段。\n\n第二段。' })
  const calls = []
  const state = { articles: [article] }
  const store = { read: async () => state, update: async fn => fn(state) }
  const llm = { prepareCall: async () => ({ async *stream({ messages, system }) {
    const next = answers[calls.length]
    calls.push({ system, user: messages[0].content[0].text, task: messages[0].source.task })
    const answer = typeof next === 'function' ? next(article) : next
    const text = typeof answer === 'string' ? answer : answer?.text
    if (text) yield { type: 'text-delta', text }
    yield { type: 'finish', reason: { kind: answer?.kind ?? 'stop' } }
  } }) }
  const services = { llm, agentDefaultModel: { currentSelection: () => ({ provider: 'test', model: 'test' }) } }
  const pipeline = new Pipeline({ ctx: { get: key => services[key] }, store, reviewLoader })
  const send = async message => {
    article.chat.push({ role: 'user', text: message }) // host.js 已经写入本轮消息
    await pipeline.chat(article.id, message)
    return article.chat.at(-1)
  }
  return { article, calls, send }
}

test('对话改稿不带初稿输出要求，历史不重复当前命令，不重放失败的指令', async () => {
  const { article, calls, send } = fixture(['```json\n' + good + '\n```'])
  article.chat.push({ role: 'user', text: '旧的失败请求' }, { role: 'assistant', error: true, text: '失败提示' })
  const result = await send('精简第一段')
  assert.equal(calls.length, 1)
  assert.doesNotMatch(calls[0].system, /只输出干净的文章 Markdown|第一行是 `# 标题`/)
  assert.match(calls[0].system, /只输出 JSON/)
  assert.match(calls[0].system, /核心叙事原则/)
  assert.equal(calls[0].user.split('精简第一段').length, 2)
  assert.doesNotMatch(calls[0].user, /旧的失败请求|失败提示/)
  assert.equal(result.undoable, true)
  assert.equal(article.blocks[0].text, '精简后的第一段。')
})

for (const [reason, bad] of [
  ['整篇 Markdown', '# 改后稿\n\n正文。'], ['空文本', ''], ['截断', '{"reply":"改好了","ops":['],
  ['长度限制', { kind: 'length', text: good }], ['返回其他结构', '{"titles":[]}'],
  ['部分操作越界', '{"reply":"改了","ops":[{"op":"delete","block":1},{"op":"rewrite","block":99,"text":"越界"}]}'],
]) {
  test(`${reason}自动纠正一次，单次落稿且可撤销`, async () => {
    const { article, calls, send } = fixture([bad, good])
    const before = structuredClone(article.blocks)
    const result = await send('精简第一段')
    assert.equal(calls.length, 2)
    assert.ok(calls.every(c => c.task === 'chat' && c.user.includes('精简第一段')))
    assert.match(calls[1].user, /重新|重试/)
    assert.deepEqual(result.receipts, ['改写第 1 段'])
    assert.equal(article.revisionCount, 1)
    assert.equal(article.chat.length, 2)
    undo(article)
    assert.deepEqual(article.blocks, before)
  })
}

test('重试仍无效时说明原因，不落稿、无历史、不泄漏模型原文', async () => {
  const { article, calls, send } = fixture(['# 文章', '内部回复不能进入聊天'])
  const before = structuredClone(article.blocks)
  const result = await send('精简第一段')
  assert.equal(calls.length, 2)
  assert.equal(result.error, true)
  assert.match(result.text, /重试/)
  assert.doesNotMatch(result.text, /内部回复/)
  assert.equal(article.history.length, 0)
  assert.deepEqual(article.blocks, before)
})

test('接口错误不做格式重试', async () => {
  const { article, calls, send } = fixture([{ kind: 'error' }, good])
  await send('精简第一段')
  assert.equal(calls.length, 1)
  assert.equal(article.notice?.error, true)
  assert.equal(article.revisionCount, 0)
})

test('点名本机技能先只读审稿，保留完整建议，按建议改才落稿', async () => {
  const report = '第 1 段建议精简。' + '这是审稿建议。'.repeat(100) + '末尾建议'
  const { article, calls, send } = fixture([report, good], async ({ message, markdown }) => {
    if (message !== reviewMessage) return null
    assert.match(markdown, /第一段。/)
    return { name: 'lieflat-less-ai-tone', prompt: '本地规则示例' }
  })
  const result = await send(reviewMessage)
  assert.equal(calls.length, 1)
  assert.match(calls[0].system, /本地规则示例/)
  assert.doesNotMatch(calls[0].system, /只输出干净的文章 Markdown|只输出 JSON/)
  assert.match(result.text, /末尾建议/)
  assert.match(result.text, /lieflat-less-ai-tone/)
  assert.equal(article.history.length, 0)
  assert.equal(article.blocks[0].text, '第一段。')
  await send('按建议改')
  assert.match(calls[1].user, /末尾建议/)
  assert.equal(article.blocks[0].text, '精简后的第一段。')
})

test('本机规则已注入时，模型误以为要自行读文件就重新审稿', async () => {
  const { calls, send } = fixture(['我目前无法读取你本机安装的 `lieflat-less-ai-tone` 技能文件。', '第 1 段建议精简。'], async () => ({ name: 'lieflat-less-ai-tone', prompt: '本地规则示例' }))
  const result = await send(reviewMessage)
  assert.equal(calls.length, 2)
  assert.match(calls[0].system, /已从本机读取 lieflat-less-ai-tone/)
  assert.match(calls[1].user, /直接使用/)
  assert.match(result.text, /第 1 段建议精简/)
  assert.doesNotMatch(result.text, /无法读取/)
})

test('只看用户消息也能按本机规则复审，再按最新建议改稿并撤销', async () => {
  const { calls, article, send } = fixture(['【1】删掉重复描述。', good], async ({ message }) => message === reviewMessage ? { name: 'lieflat-less-ai-tone', prompt: '本机独有规则：先核对原句', evidence: '检测数据样例' } : null)
  article.chat.push({ role: 'user', text: reviewMessage }, { role: 'assistant', text: '旧审稿错误，需上传文件' })
  const before = structuredClone(article.blocks)
  await send(reviewMessage)
  assert.match(calls[0].user, /本机独有规则：先核对原句/)
  assert.match(calls[0].user, /检测数据样例/)
  assert.doesNotMatch(calls[0].user, /旧审稿错误/)
  assert.deepEqual(article.blocks, before)
  await send('按建议改')
  assert.match(calls[1].user, /【1】删掉重复描述/)
  assert.doesNotMatch(calls[1].user, /旧审稿错误|回复「按建议改」/)
  assert.match(calls[1].user, /只输出 JSON/)
  assert.match(calls[1].user, /"op":"rewrite"/)
  assert.equal(article.revisionCount, 1)
  undo(article)
  assert.deepEqual(article.blocks, before)
})

for (const refusal of ['当前会话未提供技能规则原文，以下仅基于检测项。', '初步建议。\n请把本机该技能的 SKILL.md 上传到当前对话。']) {
  test(`重试缺少规则的回复：${refusal}`, async () => {
    const { send, calls } = fixture([refusal, '【1】保留。'], async () => ({ name: 'lieflat-less-ai-tone', prompt: '本机独有判据' }))
    const result = await send(reviewMessage)
    assert.equal(calls.length, 2)
    assert.ok(calls.every(c => c.user.includes('本机独有判据')))
    assert.match(result.text, /【1】保留/)
  })
}

test('只读审稿即使收到修改操作也不能写入正文', async () => {
  const { article, send } = fixture([good, good], async () => ({ name: 'lieflat-less-ai-tone', prompt: '规则' }))
  await send(reviewMessage)
  assert.equal(article.blocks[0].text, '第一段。')
  assert.equal(article.revisionCount, 0)
})

test('等待模型期间手动改稿，旧段号不能覆盖新正文', async () => {
  const { article, send } = fixture([a => { a.blocks[0].text = '用户刚写的。'; return good }])
  const result = await send('改第一段')
  assert.equal(article.blocks[0].text, '用户刚写的。')
  assert.equal(result.error, true)
  assert.equal(article.revisionCount, 0)
})
