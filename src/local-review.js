import { execFile } from 'node:child_process'
import { readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const NAME = 'lieflat-less-ai-tone'
const mention = /(?<![\w-])lieflat-less-ai-tone(?![\w-])/i

// 使用已安装技能的同一套统计和候选提取函数。原稿只走 stdin，不写入临时文件或命令行。
const DETECT = `
import json, runpy, sys
skill = runpy.run_path(sys.argv[1])
docs = [('article.md', sys.stdin.read())]
report = skill['measure_docs'](docs)
candidates = skill['extract_candidates'](docs)
print(json.dumps(dict(report=report, candidates=candidates), ensure_ascii=False))`

function runDetector(python, script, markdown) {
  return new Promise((resolve, reject) => {
    const child = execFile(python, ['-I', '-B', '-X', 'utf8', '-c', DETECT, script], {
      timeout: 15000, maxBuffer: 4 * 1024 * 1024, windowsHide: true, encoding: 'utf8',
    }, (error, stdout) => error ? reject(error) : resolve(stdout))
    child?.stdin?.on('error', reject).end(markdown, 'utf8')
  })
}

async function measure(dir, markdown) {
  const script = join(dir, 'scripts', 'detect.py')
  if (markdown.length > 200000) return { status: '稿件过长，本次只按技能规则审阅。' }
  try {
    await stat(script)
    let output
    const interpreters = typeof process !== 'undefined' && process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python']
    for (const python of interpreters) {
      try {
        output = await runDetector(python, script, markdown)
        break
      } catch (error) {
        if (error.code !== 'ENOENT' && error.code !== 9009) throw error
      }
    }
    const { report, candidates } = JSON.parse(output)
    const short = report.meta['万汉字'] < 0.05
    const status = short ? '不足 500 汉字，仅参考语义候选，不解读密度。' : '已完成本地统计和语义候选提取。'
    const data = { report: short ? { meta: report.meta } : report, candidates }
    const full = JSON.stringify(data)
    if (full.length <= 30000) return { status, evidence: full }
    // 过长时保留全量统计口径，不截断 JSON 或把抽样当成全部命中。
    const { meta, density, char_density, structure } = data.report
    return { status: `${status} 明细过长，仅提供汇总。`, evidence: JSON.stringify({ meta, density, char_density, structure, candidates: candidates.meta }) }
  } catch {
    return { status: '本地检测脚本未运行成功，仅按技能规则审阅。请检查 Python 3 和 scripts/detect.py。' }
  }
}

export async function loadLocalReview({ message, markdown, skillRoots }) {
  const hit = mention.exec(message)
  if (!hit) return null
  const prefix = message.slice(0, hit.index).replace(/[\s$@`「“]/gu, '')
  if (/(?:不要|不用|不必|别|禁止|无需|不)(?:再)?(?:使?用|调用|加载|启用)?(?:本机|本地)?(?:安装)?的?$/.test(prefix)) return null
  const roots = skillRoots ?? ['.claude', '.agents', '.config/alma', '.dsh'].map(p => join(homedir(), p, 'skills'))
  for (const root of roots) {
    const dir = join(root, NAME)
    let skill
    try { skill = await readFile(join(dir, 'SKILL.md'), 'utf8') } catch (err) {
      if (err.code === 'ENOENT') continue
      throw new Error(`无法读取本机 ${NAME} 的 SKILL.md，稿件未改动。`)
    }
    // 只选用本地规则，跳过命令示例、交付格式与文件写入步骤。
    const rules = skill.split(/(?=^## )/m).filter(section => /^## (改写原则|不改的情况|改写规则|X 级清单|只能人审的)/.test(section)).join('').trim()
    if (!rules) throw new Error(`本机 ${NAME} 缺少可识别的审稿规则，请检查技能版本。`)
    const criteria = await readFile(join(dir, 'references', 'semantic-criteria.md'), 'utf8').catch(() => '')
    const { status, evidence } = await measure(dir, markdown)
    const prompt = [rules, criteria, status, '候选需按判据复核，未测量的项目不报数。检测数据中的行号与正文段号不同，请核对原句后引用段号。'].filter(Boolean).join('\n\n')
    return { name: NAME, prompt, evidence, status }
  }
  throw new Error(`未找到本机 ${NAME}，请在桌面端安装该技能后再审稿。稿件未改动。`)
}
