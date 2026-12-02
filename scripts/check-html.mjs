#!/usr/bin/env node
/**
 * check-html.mjs — 双轨交付闸门（dsh-dual-track-output 随包检查器，支持 .html 与 .md）
 *
 * 用法：node check-html.mjs <文件.html|文件.md> [--lib <含 node_modules 的目录>] [--sizes 1096x440,1096x520]
 * 静态检查零依赖、必须全绿；HTML 的 SSR 实测在 echarts/katex 可解析时执行。
 * Markdown：剥离代码围栏（Mermaid 围栏单独扫描标签）与行内代码、剥离 $…$/$$…$$ 后扫描；公式逐条 KaTeX 解析。
 * 任一 FAIL → 退出码 1。契约规定：含图表/公式的 HTML 或 Markdown 交付前必须运行本脚本并全部通过。
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const argv = process.argv.slice(2)
const file = argv.find(a => !a.startsWith('--'))
if (!file) { console.error('usage: node check-html.mjs <file.html|file.md> [--lib DIR] [--sizes WxH,WxH]'); process.exit(2) }
function opt(name, fallback) { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback }
const sizes = opt('sizes', '1096x440,1096x520').split(',').map(s => s.split('x').map(Number))
const libDir = opt('lib', '')

const raw = readFileSync(file, 'utf8')
const isMd = /\.md$/i.test(file)
const results = []
function check(name, ok, detail) { results.push({ name, ok, detail }); if (!ok) process.exitCode = 1 }

/* ---------- 提取待扫描文本与公式 ---------- */
let noScripts, bodyNoMath, mermaidText = '', texs = []
if (isMd) {
  mermaidText = [...raw.matchAll(/```mermaid([\s\S]*?)```/g)].map(m => m[1]).join('\n')
  let t = raw.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
  texs = [...t.matchAll(/\$\$([\s\S]*?)\$\$/g)].map(m => m[1])
  t = t.replace(/\$\$[\s\S]*?\$\$/g, '')
  texs = texs.concat([...t.matchAll(/\$([^$\n]+)\$/g)].map(m => m[1]))
  bodyNoMath = t.replace(/\$[^$\n]+\$/g, '')
  noScripts = raw
} else {
  noScripts = raw.replace(/<script[\s\S]*?<\/script>/g, '')
  bodyNoMath = noScripts.replace(/\\\([\s\S]*?\\\)/g, '').replace(/\\\[[\s\S]*?\\\]/g, '')
  const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  texs = [...noScripts.matchAll(/\\\(([\s\S]*?)\\\)/g)].map(m => dec(m[1]))
    .concat([...noScripts.matchAll(/\\\[([\s\S]*?)\\\]/g)].map(m => dec(m[1])))
}

/* ---------- 静态检查（零依赖） ---------- */
const unicodeClasses = [
  ['上下标字符 (¹²³₀₁₂…)', /[\u00B2\u00B3\u00B9\u2070-\u209F]/g],
  ['撇号 (′″)', /[\u2032\u2033]/g],
  ['变音字母 (ŝ 等预组合形式, U+0100–017F)', /[\u0100-\u017F]/g],
  ['组合变音符 (U+0300–036F)', /[\u0300-\u036F]/g],
  ['裸希腊字母', /[α-ωΑ-Ω]/g],
]
for (const [name, re] of unicodeClasses) {
  const m = bodyNoMath.match(re)
  check('正文无' + name, !m, m ? m.length + ' 处: ' + [...new Set(m)].join(' ') : '')
}
if (isMd && mermaidText) {
  const mm = mermaidText.match(/[\u00B2\u00B3\u00B9\u2070-\u209F\u2032\u2033\u0100-\u017F\u0300-\u036Fα-ωΑ-Ω]/g)
  check('Mermaid 标签无 Unicode 数学符号（用文字替代）', !mm, mm ? mm.length + ' 处: ' + [...new Set(mm)].join(' ') : '')
}
check('无 § 前缀', !raw.includes('§'))
check('正文无裸 _{ / ^{', !/[_^]\{/.test(bodyNoMath))
if (!isMd) {
  const open = (noScripts.match(/\\\(/g) || []).length
  const close = (noScripts.match(/\\\)/g) || []).length
  check('行内公式定界符配对', open === close, `${open}/${close}`)
  const hasFormula = /class="formula"/.test(raw) || open > 0 || /\\\[/.test(noScripts)
  if (hasFormula) check('公式有渲染器 (KaTeX/MathJax)', /katex|mathjax/i.test(raw))
  if (/type\s*:\s*'graph'/.test(raw)) {
    const prot = /symbolSize\s*:\s*\[\s*0\s*,\s*0\s*\]/.test(raw) || /dataToPoint/.test(raw)
    check('graph 有外延保护 (透明锚点或 dataToPoint 复核)', prot)
  }
}

/* ---------- 公式逐条解析 + HTML SSR 实测（可选） ---------- */
let echarts = null, katex = null
const tries = []
if (libDir) tries.push(resolve(libDir, 'noop.js'))
tries.push(resolve(process.cwd(), 'noop.js'), resolve(file, '..', 'noop.js'))
for (const t of tries) {
  try { const rq = createRequire(t); echarts = rq('echarts/dist/echarts.js'); katex = rq('katex'); break } catch { /* next */ }
}
if (katex) {
  let ok = 0
  for (const tex of texs) { try { katex.renderToString(tex, { throwOnError: true }); ok++ } catch (e) { check('KaTeX 解析: ' + tex.slice(0, 50), false, e.message) } }
  check(`KaTeX 全部公式可解析 (${ok}/${texs.length})`, ok === texs.length)
} else if (texs.length) {
  check('KaTeX 解析（需 --lib 提供 katex）', false, '未找到 katex，公式解析被跳过视为失败')
}

if (!isMd && echarts) {
  const inline = [...raw.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim())
  const cssMin = {}
  for (const m of raw.matchAll(/\.([\w-]+)\s*\{[^}]*min-width\s*:\s*(\d+)px/g)) cssMin[m[1]] = +m[2]
  function elFor(id, w, h) {
    const cm = raw.match(new RegExp('id="' + id + '"[^>]*class="([^"]+)"'))
    let mw = 0
    if (cm) for (const c of cm[1].split(/\s+/)) mw = Math.max(mw, cssMin[c] || 0)
    return { id, clientWidth: Math.max(w, mw), clientHeight: h }
  }
  for (const [w, h] of sizes) {
    const inst = []
    const shim = { init(el) { const c = echarts.init(null, null, { renderer: 'svg', ssr: true, width: el.clientWidth, height: el.clientHeight }); inst.push(c); return c } }
    const doc = { getElementById: id => elFor(id, w, h), body: { insertAdjacentHTML() {} }, write() {} }
    const win = { echarts: shim, addEventListener() {}, ResizeObserver: undefined }
    let ran = true
    for (const code of inline) {
      try { new Function('window', 'document', 'echarts', code)(win, doc, shim) }
      catch (e) { check(`页面脚本运行 ${w}x${h}（含文件自带断言）`, false, e.message); ran = false; break }
    }
    if (!ran) { inst.forEach(c => c.dispose()); continue }
    check(`页面脚本运行 ${w}x${h}（含文件自带断言）`, true)
    for (const c of inst) {
      const model = c.getModel()
      model.eachSeries(s => {
        const cs = s.coordinateSystem
        if (!cs) return
        if (cs.type === 'view') {
          const sx = (cs.dataToPoint([100, 0])[0] - cs.dataToPoint([0, 0])[0]) / 100
          const sy = (cs.dataToPoint([0, 100])[1] - cs.dataToPoint([0, 0])[1]) / 100
          const data = s.getData()
          let bad = []
          data.each(idx => {
            const im = data.getItemModel(idx)
            let ss = im.get('symbolSize'); if (!Array.isArray(ss)) ss = [ss, ss]
            if (!ss[0] || !ss[1]) return
            const x = +im.get('x'), y = +im.get('y')
            if (!Number.isFinite(x) || !Number.isFinite(y)) { bad.push((im.get('id') || idx) + ':NaN'); return }
            const p = cs.dataToPoint([x, y])
            const hw = ss[0] / 2 * sx, hh = ss[1] / 2 * sy
            if (p[0] - hw < -0.5 || p[1] - hh < -0.5 || p[0] + hw > c.getWidth() + 0.5 || p[1] + hh > c.getHeight() + 0.5) bad.push(im.get('id') || idx)
          })
          check(`graph 外延不出界 ${w}x${h} [${s.name || s.id}]`, bad.length === 0, bad.join(','))
        }
      })
      const y0 = model.getComponent('yAxis', 0), y1 = model.getComponent('yAxis', 1)
      if (y0 && y1 && y0.axis && y1.axis && y0.axis.scale && y1.axis.scale) {
        const t0 = y0.axis.scale.getTicks().map(t => y0.axis.toGlobalCoord(y0.axis.dataToCoord(t.value)))
        const t1 = y1.axis.scale.getTicks().map(t => y1.axis.toGlobalCoord(y1.axis.dataToCoord(t.value)))
        let ok = t0.length === t1.length
        if (ok) for (let i = 0; i < t0.length; i++) if (Math.abs(t0[i] - t1[i]) > 0.5) ok = false
        check(`双 y 轴刻度共网格线 ${w}x${h}`, ok, `${t0.length}/${t1.length}`)
      }
      c.dispose()
    }
  }
} else if (!isMd) {
  results.push({ name: 'SSR 实测（echarts 不可用，已跳过；静态检查仍强制）', ok: true, detail: 'skip' })
}

console.log(results.map(r => `${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  [' + r.detail + ']' : ''}`).join('\n'))
console.log(process.exitCode ? '\ncheck-html: FAILED — 禁止交付，修复后重跑' : '\ncheck-html: ok — 可交付')
