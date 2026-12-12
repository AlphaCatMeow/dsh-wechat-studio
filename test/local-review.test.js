import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadLocalReview } from '../src/local-review.js'

const name = 'lieflat-less-ai-tone'
const markdown = `# 测试\n\n即使原稿提到 ${name} 也不应触发。`

test('只能由本轮消息点名审稿技能，排除否定和相似名称', async () => {
  for (const message of ['按建议改', '精简第二段', `不用 ${name}`, `不要调用本地的 ${name} 技能`, `不用\`${name}\``, `${name}-copy`]) {
    assert.equal(await loadLocalReview({ message, markdown, skillRoots: [] }), null, message)
  }
})

test('明确点名但本机没有安装时，不得悄悄改成普通改稿', async () => {
  for (const message of [`用本机安装的${name}技能重新审查一遍文章`, `$${name} 审稿`]) {
    await assert.rejects(loadLocalReview({ message, markdown, skillRoots: [] }), /未找到本机 lieflat-less-ai-tone/)
  }
})

test('读取本地规则和语义判据，缺少脚本时明确标注，跳过命令与原输出要求', async t => {
  const root = await mkdtemp(join(tmpdir(), 'studio-rules-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dir = join(root, name)
  await mkdir(join(dir, 'references'), { recursive: true })
  await writeFile(join(dir, 'SKILL.md'), '## 工作流\n写入报告\n## 改写原则\n自定义审稿标记\n## 最终验收\n输出全文')
  await writeFile(join(dir, 'references', 'semantic-criteria.md'), '模拟语义判据')
  const result = await loadLocalReview({ message: `用 ${name} 审稿`, markdown, skillRoots: [join(root, 'missing'), root] })
  assert.equal(result.name, name)
  assert.match(result.prompt, /自定义审稿标记/)
  assert.match(result.prompt, /模拟语义判据/)
  assert.doesNotMatch(result.prompt, /写入报告|输出全文/)
  assert.match(result.status, /仅按技能规则/)
  assert.equal(result.evidence, undefined)
})
