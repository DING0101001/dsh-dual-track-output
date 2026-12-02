import assert from 'node:assert/strict'
import { renderSection, apply } from '../index.js'

const zh = renderSection({})
assert.match(zh, /^## 输出风格：文字 \+ 可视化双轨/, 'zh title')
for (const heading of [
  '### 结构与顺序',
  '### 必须出图的场景（命中其一即出图）',
  '### 图表选型',
  '### 每张图的硬性要求',
  '### 公式：一律 LaTeX 渲染',
  '### 图表尺寸与图文排版（硬性指标，违反即返工）',
  '### 构图几何：不重叠、不出界，连线落在边框上',
  '### HTML 交付（用户要文件，或图需要交互时）',
  '### 降级（环境不能渲染图表时）',
  '### 红线',
]) {
  assert.ok(zh.includes(heading), `zh block missing: ${heading}`)
}
assert.ok(zh.includes('containLabel: true'), 'zh layout block keeps the grid rule')
assert.ok(zh.includes('图表高度 min(60vh, 520px)'), 'zh layout block keeps the height rule')
assert.ok(zh.includes('**图片呈现（等比例放大到正文列宽）**'), 'zh layout block keeps the image-presentation rules')
assert.ok(zh.includes('width:100%; height:auto'), 'zh image rules forbid hard-coded height')
assert.ok(zh.includes('**图与图题的排版（违反即返工）**'), 'zh layout block keeps the caption-placement rules')
assert.ok(zh.includes('图题写在图的下方'), 'zh figure block puts the title below the figure')
assert.ok(zh.includes('禁止用表格把两张图并排'), 'zh rules forbid side-by-side figures in tables')
assert.ok(zh.includes('图片必须独占一段'), 'zh rules require a figure to own its paragraph')
assert.ok(zh.includes('把图片放进表格单元格'), 'zh rules forbid images inside table cells')
assert.ok(zh.includes('一律返工重排'), 'zh red line rejects a caption beside the figure')
assert.ok(zh.includes('并排只允许出现在 HTML 交付里'), 'zh rules keep side-by-side for HTML only')
assert.ok(zh.includes('next = prev + size + gap'), 'zh geometry block keeps the layout-constant rule')
assert.ok(zh.includes('完整外延'), 'zh self-check covers the full drawn extent')
assert.ok(zh.includes('节点中心包围盒'), 'zh geometry warns about ECharts center-only fit')
assert.ok(zh.includes('所有坐标均为有限数值'), 'zh self-check requires finite coordinates')
assert.ok(zh.includes('透明锚点节点'), 'zh geometry gives the anchor recipe for full-extent fit')
assert.ok(zh.includes('数据标签不得互相重叠'), 'zh geometry forbids overlapping data labels')
assert.ok(zh.includes('insideTop'), 'zh geometry gives the bar-label conflict remedy')
assert.ok(zh.includes('源节点中心→箭头裁剪终点'), 'zh geometry warns about edge-label midpoint inside the source node')
assert.ok(zh.includes('双 y 轴必须共用横网格线'), 'zh layout requires dual axes to share gridlines')
assert.ok(zh.includes('禁止用 Unicode 上下标字符') || zh.includes('禁止用任何 Unicode 字符拼凑数学'), 'zh math block forbids Unicode-faked formulas')
assert.ok(zh.includes('组合变音符'), 'zh math block covers combining diacritics')
assert.ok(zh.includes('ŝ'), 'zh math block names diacritic letters explicitly')
assert.ok(zh.includes('交付闸门'), 'zh html block requires the delivery gate')
assert.ok(zh.includes('scripts/check-html.mjs'), 'zh html block names the bundled checker')
assert.ok(zh.includes('未过机器验收'), 'zh red line forbids delivering unchecked HTML')
assert.ok(zh.includes('都不加 § 等前缀符号'), 'zh structure bans section signs in every output')
assert.ok(zh.includes('标题、表格、列表'), 'zh math covers headings, tables and lists')
assert.ok(zh.includes('Mermaid 与图表标签'), 'zh math covers Mermaid labels')
assert.ok(zh.includes('HTML 或 Markdown 交付文件'), 'zh gate covers Markdown deliverables')
assert.ok(zh.includes('HTML 或 Markdown 禁止交付'), 'zh red line covers Markdown deliverables')
assert.ok(zh.includes('D^{1}_{t-1}'), 'zh math block shows the LaTeX form')
assert.ok(zh.includes('不加 § 等前缀符号'), 'zh html block forbids section-sign prefixes')
assert.ok(zh.includes('图题在图下方独立成段'), 'zh html block keeps captions below')
assert.ok(zh.includes('被画布或容器裁切'), 'zh red line rejects clipped elements')
assert.ok(zh.trimEnd().endsWith('- 一句话能说清的不配图。'), 'zh ends with the last red line')

const trimmed = renderSection({ blocks: { html: false, fallback: false, layout: false, geometry: false, math: false } })
assert.ok(!trimmed.includes('### HTML 交付'), 'html block can be switched off')
assert.ok(!trimmed.includes('### 降级'), 'fallback block can be switched off')
assert.ok(!trimmed.includes('### 图表尺寸与图文排版'), 'layout block can be switched off')
assert.ok(!trimmed.includes('### 构图几何'), 'geometry block can be switched off')
assert.ok(!trimmed.includes('### 公式'), 'math block can be switched off')
assert.ok(trimmed.includes('### 红线'), 'remaining blocks stay')

const en = renderSection({ language: 'en' })
assert.match(en, /^## Output style: dual-track \(text \+ visuals\)/, 'en title')
assert.ok(en.includes('### Structure and order'), 'en block')
assert.ok(en.includes('### Chart sizing and typography (hard limits; rework if violated)'), 'en layout block')
assert.ok(en.includes('**Image presentation (scale up to the text column)**'), 'en image-presentation rules')
assert.ok(en.includes('**Figure and caption layout (rework if violated)**'), 'en caption-placement rules')
assert.ok(en.includes('never above it and never baked into the image'), 'en figure block puts the title below')
assert.ok(en.includes('never put images in table cells'), 'en rules forbid images inside table cells')
assert.ok(en.includes('is rework — lay it out again'), 'en red line rejects a caption beside the figure')
assert.ok(en.includes('### Composition geometry: no overlaps, no overflow, connectors stop on borders'), 'en geometry block')
assert.ok(en.includes('full drawn extent'), 'en self-check covers the full drawn extent')
assert.ok(en.includes('node CENTERS'), 'en geometry warns about ECharts center-only fit')
assert.ok(en.includes('### Formulas: always rendered LaTeX'), 'en math block')
assert.ok(en.includes('every coordinate is a finite number'), 'en self-check requires finite coordinates')
assert.ok(en.includes('transparent anchor nodes'), 'en geometry gives the anchor recipe')
assert.ok(en.includes('Data labels must not overlap'), 'en geometry forbids overlapping data labels')
assert.ok(en.includes('insideTop'), 'en geometry gives the bar-label conflict remedy')
assert.ok(en.includes('edge label defaults to the midpoint'), 'en geometry warns about edge-label midpoint inside the source node')
assert.ok(en.includes('share the horizontal gridlines'), 'en layout requires dual axes to share gridlines')
assert.ok(en.includes('no § or similar prefixes'), 'en html block forbids section-sign prefixes')
assert.ok(en.includes('combining marks'), 'en math block covers combining diacritics')
assert.ok(en.includes('Delivery gate'), 'en html block requires the delivery gate')
assert.ok(en.includes('check-html.mjs'), 'en html block names the bundled checker')
assert.ok(en.includes('machine gate'), 'en red line forbids delivering unchecked HTML')
assert.ok(en.includes('chat replies, Markdown files and HTML alike'), 'en structure bans section signs in every output')
assert.ok(en.includes('headings, tables and lists'), 'en math covers headings, tables and lists')
assert.ok(en.includes('Mermaid and chart labels'), 'en math covers Mermaid labels')
assert.ok(en.includes('HTML or Markdown file'), 'en gate covers Markdown deliverables')
assert.ok(en.includes('clipped by the canvas or container'), 'en red line rejects clipped elements')

const appended = renderSection({ append: 'Use the team template.' })
assert.ok(appended.trimEnd().endsWith('Use the team template.'), 'append goes last')

// A disabled row registers nothing: apply must not touch the context.
let registered = 0
apply({ systemPrompt: { section: () => (registered++, () => {}) }, effect: (fn) => fn() }, { enabled: false })
assert.equal(registered, 0, 'disabled row registers no section')

const sections = []
apply(
  {
    systemPrompt: {
      section: (definition) => {
        sections.push(definition)
        return () => {}
      },
    },
    effect: (fn) => fn(),
  },
  {},
)
assert.equal(sections.length, 1, 'enabled row registers exactly one section')
assert.equal(sections[0].name, 'output:dual-track')
assert.equal(sections[0].order, 9000)
assert.equal(sections[0].interpolate, false)
assert.equal(sections[0].text, zh)

console.log('render-check: ok')