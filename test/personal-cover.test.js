import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { runCli } from '../src/cli.js'
import { uploadLocalImage } from '../src/cloudinary.js'

async function workspace(t) {
  const dir = await mkdtemp(join(tmpdir(), 'personal-cover-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'sample.md')
  await writeFile(file, '# 测试标题\n\n试写一段。')
  await mkdir(join(dir, 'cover-styles'))
  const run = async (...flags) => {
    let out = '', err = ''
    const status = await runCli(['cover', file, '--prompt-only', '--data-dir', dir, '--json', ...flags], {
      env: {}, stdout: { write(s) { out += s } }, stderr: { write(s) { err += s } },
      fetchImpl: async () => assert.fail('生成提示词不应请求网络'),
    })
    return { status, out, err }
  }
  return { dir, run }
}

test('CLI 读取默认封面，显式参数优先，失效的默认值回退到 classic', async t => {
  const { dir, run } = await workspace(t)
  const pref = join(dir, 'cover-styles', 'default-style.txt')
  await writeFile(pref, 'felt\r\n')
  assert.equal(JSON.parse((await run()).out).style, 'felt')
  assert.equal(JSON.parse((await run('--style', 'classic')).out).style, 'classic')
  await writeFile(pref, 'unknown-style')
  assert.equal(JSON.parse((await run()).out).style, 'classic')
})

test('CLI 仅在兼容接口启用图生图后读取本地参考图', async t => {
  const { run } = await workspace(t)
  const result = await run('--reference-image', 'missing.png')
  assert.equal(result.status, 2)
  assert.match(result.err + result.out, /开启图生图/)
})

test('Cloudinary 按原因区分配置错误，不回显服务端原始消息', async () => {
  const image = Buffer.from('89504e470d0a1a0a00000000', 'hex')
  const config = { cloudName: 'demo', apiKey: 'test', apiSecret: 'test' }
  for (const [status, message, expected] of [[401, 'Invalid cloud_name', /未识别/], [403, 'Cloud name mismatch', /产品环境不匹配/], [401, 'Other', /请核对/]]) {
    const fetch = async () => Response.json({ error: { message: `${message} private-detail` } }, { status })
    await assert.rejects(uploadLocalImage(image, config, fetch), err => {
      assert.match(err.message, expected)
      assert.doesNotMatch(err.message, /private-detail/)
      return true
    })
  }
})
