import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { deflateSync } from 'node:zlib'
import { rankImageModels } from '../src/compat-models.js'
import { COVER_PROVIDERS, INLINE_IMAGE_SIZES, acceptsReferenceImage, modelsFor, providerFormats, providerMeta } from '../src/cover-options.js'
import { generateCompatCover, generateCoverImage, normalizeCompatBaseUrl } from '../src/cover.js'
import { resolveCoverReferenceImage } from '../src/custom-cover-styles.js'
import { saveCustomInlineStyle } from '../src/custom-inline-styles.js'
import { generateInlineImage } from '../src/inline-assets.js'
import { addAssetRecord, libraryStoreFor, saveLibraryFile } from '../src/image-library.js'
import { libraryImageOptions, listLibraryJobs, startLibraryEdit } from '../src/library-jobs.js'
import { hasImageProviderAuth, imageProviderConfig, publicSettings, readSettings, updateSettings } from '../src/settings.js'
import { setupLibrary } from './library-routes.test.js'

const crcTable = (() => {
  const table = []
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()
const crc32 = buf => {
  let crc = 0xffffffff
  for (const byte of buf) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
export function makePng(width, height) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8; ihdr[9] = 2
  const raw = Buffer.alloc((width * 3 + 1) * height)
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

const tempRoot = () => mkdtempSync(join(tmpdir(), 'ws-compat-'))
const COMPAT = {
  compatBaseUrl: 'https://relay.example.com/v1',
  compatKey: 'sk-compat-secret-9876',
  compatModel: 'Qwen/Qwen-Image',
}

test('openai-compat：提供方注册与参考图能力', () => {
  assert.ok(COVER_PROVIDERS.some(p => p.id === 'openai-compat'))
  assert.deepEqual(modelsFor('openai-compat'), [])
  const meta = providerMeta('openai-compat')
  assert.equal(meta.freeModel, true)
  assert.equal(meta.fixedResolution, true)
  assert.equal(meta.keySetField, 'compatReady')
  assert.equal(meta.keyField, 'compatKey')
  assert.equal(meta.modelField, 'compatModel')
  assert.equal(meta.baseUrlField, 'compatBaseUrl')
  assert.equal(meta.envKey, 'OPENAI_COMPAT_API_KEY')
  assert.equal(meta.baseUrlEnvKey, 'OPENAI_COMPAT_BASE_URL')
  assert.deepEqual(providerFormats('openai-compat'), ['png', 'jpeg'])
  assert.equal(INLINE_IMAGE_SIZES['openai-compat'], '1536x1024')
  assert.equal(acceptsReferenceImage('openai-compat', { compatEdits: false }), false)
  assert.equal(acceptsReferenceImage('openai-compat', {}), false)
  assert.equal(acceptsReferenceImage('openai-compat', { compatEdits: true }), true)
  assert.equal(acceptsReferenceImage('openai', {}), true)
  assert.equal(acceptsReferenceImage('chatgpt-sub', null), true)
})

test('openai-compat：接口地址归一与协议限制', () => {
  assert.equal(normalizeCompatBaseUrl('https://api.siliconflow.cn/v1/'), 'https://api.siliconflow.cn/v1')
  assert.equal(normalizeCompatBaseUrl(' https://relay.example.com/v1/images/generations '), 'https://relay.example.com/v1')
  assert.equal(normalizeCompatBaseUrl('https://relay.example.com/v1/images/edits'), 'https://relay.example.com/v1')
  assert.equal(normalizeCompatBaseUrl('https://relay.example.com'), 'https://relay.example.com')
  assert.equal(normalizeCompatBaseUrl('http://127.0.0.1:8080/v1'), 'http://127.0.0.1:8080/v1')
  assert.equal(normalizeCompatBaseUrl('http://localhost:3000/v1/'), 'http://localhost:3000/v1')
  assert.equal(normalizeCompatBaseUrl('http://[::1]:3000/v1'), 'http://[::1]:3000/v1')
  for (const bad of ['http://192.168.1.2/v1', 'http://relay.example.com/v1', 'ftp://relay.example.com', 'https://u:p@relay.example.com/v1', 'https://relay.example.com/v1?x=1', 'not a url', '']) {
    assert.throws(() => normalizeCompatBaseUrl(bad), err => err.status === 400, bad)
  }
})

test('openai-compat：设置读写、校验、就绪与公开字段', async () => {
  const root = tempRoot()
  const fresh = await readSettings(root)
  assert.equal(fresh.compatBaseUrl, '')
  assert.equal(fresh.compatModel, '')
  assert.equal(fresh.compatCoverSize, '1536x1024')
  assert.equal(fresh.compatInlineSize, '1536x1024')
  assert.equal(fresh.compatEdits, false)
  assert.equal(fresh.compatExtraBody, '')
  assert.equal(publicSettings(fresh).compatReady, false)

  const saved = await updateSettings(root, {
    ...COMPAT,
    compatBaseUrl: 'https://relay.example.com/v1/images/generations',
    compatModel: '  Qwen/Qwen-Image  ',
    compatEditModel: '  local-editor  ',
    compatCoverSize: '',
    compatInlineSize: '1024x576',
    compatEdits: true,
    compatExtraBody: '{"watermark":false,"extra":{"a":1}}',
    coverProvider: 'openai-compat',
  })
  assert.equal(saved.compatBaseUrl, 'https://relay.example.com/v1')
  assert.equal(saved.compatModel, 'Qwen/Qwen-Image')
  assert.equal(saved.compatCoverSize, '')
  assert.equal(saved.compatInlineSize, '1024x576')
  assert.equal(saved.compatEdits, true)
  assert.equal(saved.coverProvider, 'openai-compat')

  const file = JSON.parse(await readFile(join(root, 'settings.json'), 'utf8'))
  assert.deepEqual(file.image['openai-compat'], {
    key: COMPAT.compatKey,
    model: 'Qwen/Qwen-Image',
    baseUrl: 'https://relay.example.com/v1',
    coverSize: '',
    inlineSize: '1024x576',
    editModel: 'local-editor',
    edits: true,
    extraBody: '{"watermark":false,"extra":{"a":1}}',
  })
  const reread = await readSettings(root)
  assert.equal(reread.compatInlineSize, '1024x576')
  assert.equal(reread.compatEdits, true)

  const pub = publicSettings(reread)
  assert.equal(pub.compatKeySet, true)
  assert.equal(pub.compatReady, true)
  assert.equal(pub.compatModel, 'Qwen/Qwen-Image')
  assert.equal(pub.compatEdits, true)
  assert.equal(pub.compatEditModel, 'local-editor')
  assert.ok(!JSON.stringify(pub).includes(COMPAT.compatKey))

  for (const bad of [
    { compatCoverSize: '1024*576' },
    { compatInlineSize: 'big' },
    { compatExtraBody: '[1]' },
    { compatExtraBody: '"x"' },
    { compatExtraBody: '{bad json' },
    { compatExtraBody: '{"prompt":"a"}' },
    { compatExtraBody: JSON.stringify({ pad: 'x'.repeat(4100) }) },
    { compatBaseUrl: 'http://10.0.0.2/v1' },
    { compatModel: 'm'.repeat(201) },
  ]) {
    await assert.rejects(updateSettings(root, bad), err => err.status === 400, JSON.stringify(bad).slice(0, 60))
  }
  await updateSettings(root, { compatModel: '' })
  assert.equal(publicSettings(await readSettings(root)).compatReady, false)
})

test('openai-compat：hasImageProviderAuth 与 imageProviderConfig', async () => {
  const root = tempRoot()
  const base = { ...COMPAT, compatCoverSize: '1536x1024', compatInlineSize: '', compatEdits: false, compatExtraBody: '{"watermark":false}' }
  assert.equal(await hasImageProviderAuth(root, base, 'openai-compat'), true)
  assert.equal(await hasImageProviderAuth(root, { ...base, compatModel: '' }, 'openai-compat'), false)
  assert.equal(await hasImageProviderAuth(root, { ...base, compatBaseUrl: '' }, 'openai-compat'), false)
  assert.equal(await hasImageProviderAuth(root, { ...base, compatKey: '' }, 'openai-compat'), false)
  assert.equal(await hasImageProviderAuth(root, { ...base, compatKey: '' }, 'openai-compat', { OPENAI_COMPAT_API_KEY: 'sk-env' }), true)
  assert.equal(await hasImageProviderAuth(root, { ...base, compatBaseUrl: '' }, 'openai-compat', { OPENAI_COMPAT_BASE_URL: 'https://env.example.com/v1' }), true)

  assert.deepEqual(imageProviderConfig(base, 'openai-compat'), {
    apiKey: COMPAT.compatKey,
    model: 'Qwen/Qwen-Image',
    baseUrl: 'https://relay.example.com/v1',
    compat: { coverSize: '1536x1024', inlineSize: '', extraBody: { watermark: false }, edits: false },
  })
  const envCfg = imageProviderConfig(base, 'openai-compat', { OPENAI_COMPAT_API_KEY: 'sk-env', OPENAI_COMPAT_BASE_URL: 'https://env.example.com/v1' })
  assert.equal(envCfg.apiKey, 'sk-env')
  assert.equal(envCfg.baseUrl, 'https://env.example.com/v1')
  assert.deepEqual(imageProviderConfig({ arkKey: 'ak', arkModel: 'doubao' }, 'ark'), { apiKey: 'ak', model: 'doubao', baseUrl: '', compat: null })
  assert.deepEqual(imageProviderConfig({ chatgptSubModel: 'gpt-image-2.6-flare' }, 'chatgpt-sub'), { apiKey: '', model: 'gpt-image-2.6-flare', baseUrl: '', compat: null })
})

const pngBytes = makePng(64, 32)
const pngB64 = pngBytes.toString('base64')
const jsonRes = (body, status = 200, headers = {}) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })
const compatOptions = (overrides = {}) => ({
  apiKey: COMPAT.compatKey,
  model: 'Qwen/Qwen-Image',
  baseUrl: 'https://relay.example.com/v1',
  format: 'png',
  compat: { coverSize: '1536x1024', inlineSize: '1024x576', extraBody: { watermark: false }, edits: false },
  ...overrides,
})
const recorder = responder => {
  const calls = []
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), init })
    return responder(String(url), init, calls.length)
  }
  return { calls, fetchImpl }
}

test('generateCompatCover：文生图请求体、尺寸与画幅引导', async () => {
  const { calls, fetchImpl } = recorder(() => jsonRes({ data: [{ b64_json: pngB64 }] }))
  const image = await generateCompatCover('一只猫', compatOptions(), fetchImpl)
  assert.equal(image.toString('hex', 0, 8), '89504e470d0a1a0a')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://relay.example.com/v1/images/generations')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.redirect, 'error')
  assert.equal(calls[0].init.headers.authorization, `Bearer ${COMPAT.compatKey}`)
  const body = JSON.parse(calls[0].init.body)
  assert.deepEqual(Object.keys(body).sort(), ['model', 'n', 'prompt', 'size', 'watermark'])
  assert.equal(body.model, 'Qwen/Qwen-Image')
  assert.equal(body.n, 1)
  assert.equal(body.size, '1536x1024')
  assert.equal(body.watermark, false)
  assert.ok(body.prompt.startsWith('一只猫'))
  assert.match(body.prompt, /47:20/)
})

test('generateCompatCover：额外参数覆盖尺寸，空尺寸不发 size，按画幅选尺寸', async () => {
  const run = async (opts) => {
    const { calls, fetchImpl } = recorder(() => jsonRes({ data: [{ b64_json: pngB64 }] }))
    await generateCompatCover('p', compatOptions(opts), fetchImpl)
    return JSON.parse(calls[0].init.body)
  }
  assert.equal((await run({ compat: { coverSize: '1536x1024', inlineSize: '', extraBody: { size: '2048x872' }, edits: false } })).size, '2048x872')
  assert.ok(!('size' in await run({ compat: { coverSize: '', inlineSize: '1024x576', extraBody: {}, edits: false } })))
  const inline = await run({ aspectRatio: '16:9' })
  assert.equal(inline.size, '1024x576')
  assert.match(inline.prompt, /16:9/)
  assert.equal((await run({ aspectRatio: '1:1' })).size, '1024x1024')
  assert.equal((await run({ aspectRatio: '3:4' })).size, '1024x1536')
  assert.ok(!('size' in await run({ aspectRatio: '1:1', compat: { coverSize: '1536x1024', inlineSize: '', extraBody: {}, edits: false } })))
})

test('generateCompatCover：开启图生图走 /images/edits multipart，未开启直接拒绝', async () => {
  const ref = `data:image/png;base64,${pngB64}`
  const { calls, fetchImpl } = recorder(() => jsonRes({ data: [{ b64_json: pngB64 }] }))
  await generateCompatCover('p', compatOptions({
    referenceImage: ref,
    compat: { coverSize: '1536x1024', inlineSize: '', extraBody: { watermark: false, extra: { a: 1 } }, edits: true },
  }), fetchImpl)
  assert.equal(calls[0].url, 'https://relay.example.com/v1/images/edits')
  const form = calls[0].init.body
  assert.ok(form instanceof FormData)
  assert.equal(calls[0].init.headers['content-type'], undefined)
  assert.equal(form.get('model'), 'Qwen/Qwen-Image')
  assert.equal(form.get('size'), '1536x1024')
  assert.equal(form.get('n'), '1')
  assert.equal(form.get('watermark'), 'false')
  assert.equal(form.get('extra'), '{"a":1}')
  assert.ok(form.get('image') instanceof Blob)

  const denied = recorder(() => jsonRes({ data: [{ b64_json: pngB64 }] }))
  await assert.rejects(
    generateCompatCover('p', compatOptions({ referenceImage: ref }), denied.fetchImpl),
    err => err.nonRetryable === true && /图生图/.test(err.message),
  )
  assert.equal(denied.calls.length, 0)
})

test('自定义接口根据参考图选择已配置的编辑模型', async () => {
  const { calls, fetchImpl } = recorder(() => jsonRes({ data: [{ b64_json: pngB64 }] }))
  const options = compatOptions({ model: 'z-image-t2i', compat: { edits: true, editModel: 'z-image-edit' } })
  await generateCompatCover('生成封面', options, fetchImpl)
  await generateCompatCover('修改封面', { ...options, referenceImage: `data:image/png;base64,${pngB64}` }, fetchImpl)
  assert.equal(JSON.parse(calls[0].init.body).model, 'z-image-t2i')
  assert.equal(calls[1].init.body.get('model'), 'z-image-edit')
})

test('generateCompatCover：解析 b64 前缀、绝对与相对图片地址', async () => {
  const prefixed = recorder(() => jsonRes({ data: [{ b64_json: `data:image/png;base64,${pngB64}` }] }))
  assert.equal((await generateCompatCover('p', compatOptions(), prefixed.fetchImpl)).toString('hex', 0, 4), '89504e47')

  const cross = recorder((url) => url.endsWith('/images/generations')
    ? jsonRes({ images: [{ url: 'https://cdn.example.net/a.png' }] })
    : new Response(pngBytes, { status: 200, headers: { 'content-type': 'image/png' } }))
  await generateCompatCover('p', compatOptions(), cross.fetchImpl)
  assert.equal(cross.calls[1].url, 'https://cdn.example.net/a.png')
  assert.equal(cross.calls[1].init.headers?.authorization, undefined)

  const same = recorder((url) => url.endsWith('/images/generations')
    ? jsonRes({ data: [{ url: '/files/a.png' }] })
    : new Response(pngBytes, { status: 200 }))
  await generateCompatCover('p', compatOptions(), same.fetchImpl)
  assert.equal(same.calls[1].url, 'https://relay.example.com/files/a.png')
  assert.equal(same.calls[1].init.headers.authorization, `Bearer ${COMPAT.compatKey}`)

  const local = recorder((url) => url.endsWith('/images/generations')
    ? jsonRes({ data: [{ url: 'http://127.0.0.1:8080/out/a.png' }] })
    : new Response(pngBytes, { status: 200 }))
  await generateCompatCover('p', compatOptions({ baseUrl: 'http://127.0.0.1:8080/v1' }), local.fetchImpl)
  assert.equal(local.calls[1].url, 'http://127.0.0.1:8080/out/a.png')

  const insecure = recorder(() => jsonRes({ data: [{ url: 'http://cdn.example.net/a.png' }] }))
  await assert.rejects(generateCompatCover('p', compatOptions(), insecure.fetchImpl), /https/)
})

test('generateCompatCover：WebP、异步任务、HTML、HTTP 错误文案且不泄露 Key', async () => {
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(16)])
  const cases = [
    [() => jsonRes({ data: [{ b64_json: webp.toString('base64') }] }), /WebP.*output_format/],
    [() => jsonRes({ task_id: 'x', status: 'pending' }), /异步/],
    [() => new Response('<!doctype html><html></html>', { status: 200, headers: { 'content-type': 'text/html' } }), /接口地址/],
    [() => new Response('<html>404</html>', { status: 404, headers: { 'content-type': 'text/html' } }), /接口地址/],
    [() => jsonRes({ error: { message: `bad key ${COMPAT.compatKey}` } }, 401), /鉴权失败/],
    [() => jsonRes({ error: { message: 'model not found' } }, 404), /404/],
    [() => jsonRes({ error: { message: 'slow down' } }, 429), /限流|余额/],
    [() => jsonRes({ error: { message: `invalid size Bearer ${COMPAT.compatKey}` } }, 400), /HTTP 400.*invalid size/],
    [() => jsonRes({ data: [] }), /未返回.*"data":\[\]/],
    [() => jsonRes({ error: { message: `safety blocked ${COMPAT.compatKey}` } }, 200), /未返回.*原因：safety blocked/],
    [() => jsonRes({ code: 500, msg: 'upstream busy' }, 200), /未返回.*原因：upstream busy/],
    [() => new Response('plain error text', { status: 200, headers: { 'content-type': 'text/plain' } }), /不是 JSON.*plain error text/],
  ]
  for (const [responder, pattern] of cases) {
    const { fetchImpl } = recorder(responder)
    await assert.rejects(generateCompatCover('p', compatOptions(), fetchImpl), err => {
      assert.match(err.message, pattern)
      assert.ok(!err.message.includes(COMPAT.compatKey), err.message)
      return true
    })
  }

  // Also supports nested image_url.url / output.results and surfaces text body when image URL returns non-image bytes
  const nestedObj = recorder(url => url.endsWith('/images/generations')
    ? jsonRes({ data: [{ image_url: { url: 'https://cdn.example.net/ok.png' } }] })
    : new Response(pngBytes, { status: 200, headers: { 'content-type': 'image/png' } }))
  assert.equal((await generateCompatCover('p', compatOptions(), nestedObj.fetchImpl)).toString('hex', 0, 4), '89504e47')

  const badImgUrl = recorder(url => url.endsWith('/images/generations')
    ? jsonRes({ data: [{ url: 'https://cdn.example.net/broken.png' }] })
    : new Response('{"error":"expired link"}', { status: 200, headers: { 'content-type': 'application/json' } }))
  await assert.rejects(
    generateCompatCover('p', compatOptions(), badImgUrl.fetchImpl),
    /无法解析.*expired link/,
  )
})

test('generateCompatCover：经 generateCoverImage 分发并转换 JPEG', async () => {
  const { calls, fetchImpl } = recorder(() => jsonRes({ data: [{ b64_json: pngB64 }] }))
  const image = await generateCoverImage('openai-compat', 'p', compatOptions({ format: 'jpeg' }), fetchImpl)
  assert.equal(image.toString('hex', 0, 3), 'ffd8ff')
  assert.equal(calls.length, 1)
})

test('resolveCoverReferenceImage：未开启图生图时丢弃人物与风格参考图', async () => {
  const root = tempRoot()
  const style = { id: 'x', usePortrait: true }
  const settings = { portraitUrl: 'https://x.example.com/p.png', compatEdits: false }
  assert.deepEqual(await resolveCoverReferenceImage(root, style, settings, 'openai-compat'), { referenceImage: null, referenceKind: null, referenceIgnored: true })
  assert.deepEqual(await resolveCoverReferenceImage(root, style, { ...settings, compatEdits: true }, 'openai-compat'), { referenceImage: 'https://x.example.com/p.png', referenceKind: 'portrait' })
  assert.deepEqual(await resolveCoverReferenceImage(root, style, settings, 'ark'), { referenceImage: 'https://x.example.com/p.png', referenceKind: 'portrait' })
  assert.deepEqual(await resolveCoverReferenceImage(root, { id: 'plain' }, settings, 'openai-compat'), { referenceImage: null, referenceKind: null })
})

test('generateInlineImage：自定义接口走文生图、插图尺寸，未开图生图时不带风格参考', async () => {
  const root = tempRoot()
  const saved = await saveCustomInlineStyle(root, {
    name: '参考图风格',
    description: '描',
    template: 'Flat vector diagram, mint and charcoal palette, rounded cards, thin connectors, generous whitespace, crisp labels.',
    useStyleReference: true,
    styleReferenceImage: `data:image/png;base64,${pngB64}`,
  })
  const { calls, fetchImpl } = recorder(() => jsonRes({ data: [{ b64_json: pngB64 }] }))
  const image = await generateInlineImage({ kind: 'flow', title: '任务接力', brief: '输入 → 处理 → 输出' }, {
    style: saved.style.id,
    provider: 'openai-compat',
    model: 'Qwen/Qwen-Image',
    apiKey: COMPAT.compatKey,
    baseUrl: COMPAT.compatBaseUrl,
    compat: { coverSize: '1536x1024', inlineSize: '1024x576', extraBody: {}, edits: false },
    skillsDir: join(root, 'skills'),
    storeRoot: root,
  }, fetchImpl)
  assert.equal(image.toString('hex', 0, 8), '89504e470d0a1a0a')
  assert.equal(calls[0].url, 'https://relay.example.com/v1/images/generations')
  const body = JSON.parse(calls[0].init.body)
  assert.equal(body.size, '1024x576')
  assert.doesNotMatch(body.prompt, /STYLE REFERENCE DIRECTIVE/)
  assert.match(body.prompt, /16:9/)
})

test('图库：自定义接口的比例参数，未开图生图时拒绝参考图任务', async () => {
  assert.deepEqual(libraryImageOptions('openai-compat', 'square'), { aspectRatio: '1:1' })
  assert.deepEqual(libraryImageOptions('openai-compat', 'cover'), { aspectRatio: '47:20' })
  assert.deepEqual(libraryImageOptions('openai-compat', 'inline'), { aspectRatio: '16:9' })
  let calls = 0
  const fetchImpl = async () => { calls += 1; return jsonRes({ data: [{ b64_json: pngB64 }] }) }
  const { request, store } = await setupLibrary({ fetchImpl })
  await updateSettings(store.root, { ...COMPAT, coverProvider: 'openai-compat' })
  const up = await request('library/upload?origin=upload', pngBytes)
  const res = await request('library/generate', { prompt: '改成黄昏', aspect: 'cover', count: 1, referenceRef: { kind: 'asset', assetId: up.body.uploadedAssetId } })
  assert.equal(res.status, 400)
  assert.match(res.body.error, /未开启图生图/)
  assert.equal(calls, 0)
})

test('rankImageModels：生图模型优先、去重并保持组内顺序', () => {
  assert.deepEqual(rankImageModels(['gpt-4o', 'Qwen/Qwen-Image', 'deepseek-chat', 'black-forest-labs/FLUX.1-dev', 'gpt-4o', '']), [
    'Qwen/Qwen-Image', 'black-forest-labs/FLUX.1-dev', 'gpt-4o', 'deepseek-chat',
  ])
})

test('image-compat 路由：测试连接与拉取模型', async () => {
  const seen = []
  let mode = 'ok'
  const fetchImpl = async (url, init = {}) => {
    seen.push({ url: String(url), init })
    if (mode === 'ok') return jsonRes({ data: [{ id: 'deepseek-chat' }, { id: 'Qwen/Qwen-Image' }] })
    if (mode === '404') return new Response('not found', { status: 404 })
    if (mode === '401') return jsonRes({ error: { message: 'bad' } }, 401)
    return jsonRes({ error: { message: `boom ${COMPAT.compatKey}` } }, 500)
  }
  const lib = await setupLibrary({ fetchImpl })
  const { store } = lib
  // route() 抛出的错误由 createHandler 统一转成 JSON，这里按同样的规则还原状态码。
  const request = (path, payload) => lib.request(path, payload).catch(err => ({ status: err.status || 500, body: { error: err.message } }))
  const missing = await request('image-compat/models', {})
  assert.equal(missing.status, 400)

  await updateSettings(store.root, COMPAT)
  const models = await request('image-compat/models', {})
  assert.equal(models.status, 200, models.body.error)
  assert.deepEqual(models.body.models, ['Qwen/Qwen-Image', 'deepseek-chat'])
  assert.equal(seen.at(-1).url, 'https://relay.example.com/v1/models')
  assert.equal(seen.at(-1).init.headers.authorization, `Bearer ${COMPAT.compatKey}`)

  const draft = await request('image-compat/test', { compatBaseUrl: 'http://127.0.0.1:9/v1', compatKey: 'sk-draft', compatModel: 'Qwen/Qwen-Image' })
  assert.equal(draft.status, 200, draft.body.error)
  assert.equal(draft.body.ok, true)
  assert.equal(draft.body.modelFound, true)
  assert.equal(seen.at(-1).url, 'http://127.0.0.1:9/v1/models')
  assert.equal(seen.at(-1).init.headers.authorization, 'Bearer sk-draft')

  assert.equal((await request('image-compat/test', { compatBaseUrl: 'http://10.0.0.1/v1' })).status, 400)

  mode = '404'
  const unsupported = await request('image-compat/test', {})
  assert.equal(unsupported.body.unsupported, true)
  assert.equal(unsupported.body.modelFound, null)

  mode = '401'
  const denied = await request('image-compat/test', {})
  assert.equal(denied.status, 400)
  assert.match(denied.body.error, /鉴权失败/)

  mode = '500'
  const broken = await request('image-compat/models', {})
  assert.equal(broken.status, 502)
  assert.ok(!broken.body.error.includes(COMPAT.compatKey))
})

test('generateCompatCover: surfaces non-standard JSON error bodies on HTTP 500 with key redaction', async () => {
  const token = COMPAT.compatKey
  const cases = [
    [{ msg: `渠道负载已满 ${token}` }, /渠道负载已满/],
    [{ error: { code: 'upstream_timeout', type: 'server_error' } }, /upstream_timeout/],
    [{ err: 'channel_busy' }, /channel_busy/],
  ]
  for (const [payload, pattern] of cases) {
    await assert.rejects(
      () => generateCompatCover('test', { apiKey: token, model: COMPAT.compatModel, baseUrl: COMPAT.compatBaseUrl, subject: '图片' }, async () => jsonRes(payload, 500)),
      err => {
        assert.match(err.message, /HTTP 500/)
        assert.match(err.message, pattern)
        assert.ok(!err.message.includes(token))
        return true
      },
    )
  }
  await assert.rejects(
    () => generateCompatCover('test', { apiKey: token, model: COMPAT.compatModel, baseUrl: COMPAT.compatBaseUrl, subject: '图片' }, async () => jsonRes({}, 500)),
    /HTTP 500），请重试。/,
  )
})

test('startLibraryEdit: enforces compat edits flag and forwards compat options to /images/edits', async () => {
  const lib = await setupLibrary()
  const { store } = lib
  const samplePng = makePng(4, 4)
  const file = await saveLibraryFile(store.root, samplePng)
  const rec = await libraryStoreFor(store).update(s => addAssetRecord(s, { file, origin: 'upload', prompt: 'ref' }))
  const ref = { kind: 'asset', assetId: rec.id }

  await updateSettings(store.root, { coverProvider: 'openai-compat', ...COMPAT, compatEdits: false })
  await assert.rejects(
    () => startLibraryEdit({ store, fetchImpl: async () => { throw new Error('unexpected') } }, { mode: 'rewrite', ref, instruction: '换暖色调' }),
    err => err.status === 400 && /未开启图生图/.test(err.message),
  )

  await updateSettings(store.root, { coverProvider: 'openai-compat', ...COMPAT, compatEdits: true, compatInlineSize: '1536x1024' })
  const calls = []
  const job = await startLibraryEdit({
    store,
    fetchImpl: async (url, init) => {
      calls.push({ url, init })
      return jsonRes({ data: [{ b64_json: samplePng.toString('base64') }] })
    },
  }, { mode: 'rewrite', ref, instruction: '换暖色调' })

  for (let i = 0; i < 40; i++) {
    const cur = listLibraryJobs(store).find(j => j.id === job.id)
    if (cur && cur.status !== 'running') break
    await new Promise(r => setTimeout(r, 15))
  }
  const done = listLibraryJobs(store).find(j => j.id === job.id)
  assert.equal(done.status, 'succeeded', done.errors.join('; '))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, `${COMPAT.compatBaseUrl}/images/edits`)
})
