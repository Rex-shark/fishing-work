// 色塊色階（Epic 22；plan/palette-shades.md 決策 1–6；spec/architecture.md §6「色塊色階」；DESIGN.md §6「色階列」）。
//   一、PALETTE_SHADE_NAMES 與 brush 的純函式（形狀、基本色名＝PALETTE_NAMES、與 plan 決策 2 的表逐字一致）。
//   二、工具列互動：ToolBar 掛在假 DOM 上（本專案的 Vitest 沒有 jsdom／happy-dom，作法同 busyFocus.test.tsx），
//       元件與 store 是真的；事件不經瀏覽器，直接呼叫 React 交給節點的 handler，document／window 的監聽器由假 DOM 收集後手動觸發。
//   真正的版面（不被 overflow 裁切、375px 不溢出）以瀏覽器實測為準。
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { PALETTE, PALETTE_SHADES } from '@fishing-work/shared'
import { PALETTE_NAMES, PALETTE_SHADE_NAMES, hexToHsv, shadeGroupOf, shadeLabel, shadeRowLabel, swatchLabel } from '../src/features/canvas/brush'
import { ToolBar } from '../src/features/canvas/ToolBar'
import { placeFloating } from '../src/layout/tooltipPlacement'
import { initialGameState, useGameStore } from '../src/store/game'

// 工具列只用到這兩個；不載入真的 socket
vi.mock('../src/socket/client', () => ({ isOpsFull: () => false, sendDrawOp: vi.fn() }))

const fs = (await import('node:fs' as string)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const plan = fs.readFileSync(new URL('../../plan/palette-shades.md', import.meta.url), 'utf8')
const sources = import.meta.glob<string>(['../src/features/canvas/ShadeRow.tsx', '../src/features/canvas/ToolBar.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** plan 決策 2 的表：每列 → [{ color, name }]×5（去掉粗體記號） */
const planTable = [...plan.matchAll(/^\s*\| (白|黑|膚色|灰|紅|橘|黃|綠|藍|紫) \| (.+) \|$/gm)].map((m) => ({
  group: m[1] ?? '',
  cells: (m[2] ?? '')
    .split('、')
    .map((cell) => cell.replace(/\*\*/g, '').trim())
    .map((cell) => {
      const hit = /^`(#[0-9A-F]{6})` (.+)$/.exec(cell)
      return { color: hit?.[1] ?? '', name: hit?.[2] ?? '' }
    }),
}))

// ─── 一、色名與純函式 ─────────────────────────────────────────────────

describe('PALETTE_SHADE_NAMES（決策 2）', () => {
  it('形狀同 PALETTE_SHADES：10 組 × 5', () => {
    expect(PALETTE_SHADE_NAMES).toHaveLength(PALETTE_SHADES.length)
    for (const names of PALETTE_SHADE_NAMES) expect(names).toHaveLength(5)
  })

  it('每組基本色那格的名稱＝PALETTE_NAMES（膚色組基本色叫「膚色」、其右一格叫「暖膚」）', () => {
    PALETTE.forEach((base, i) => {
      const at = PALETTE_SHADES[i]!.indexOf(base)
      expect(at, `第 ${i} 組`).toBeGreaterThanOrEqual(0)
      expect(PALETTE_SHADE_NAMES[i]![at], `第 ${i} 組`).toBe(PALETTE_NAMES[i])
    })
    expect(PALETTE_SHADE_NAMES[2]!.slice(0, 2)).toEqual(['膚色', '暖膚'])
  })

  it('與 plan/palette-shades.md 決策 2 的表逐字一致（組名、色碼、色名、順序）', () => {
    expect(planTable).toHaveLength(10)
    expect(planTable.map((r) => r.group)).toEqual([...PALETTE_NAMES])
    expect(planTable.map((r) => r.cells.map((c) => c.name))).toEqual(PALETTE_SHADE_NAMES.map((g) => [...g]))
    expect(planTable.map((r) => r.cells.map((c) => c.color))).toEqual(PALETTE_SHADES.map((g) => [...g]))
  })

  it('色名不重複', () => {
    const all = PALETTE_SHADE_NAMES.flat()
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('色階純函式', () => {
  it('shadeGroupOf：色碼屬於哪一組（大小寫不拘），不屬於任何一組回 -1', () => {
    expect(shadeGroupOf('#F44747')).toBe(4)
    expect(shadeGroupOf('#c62828')).toBe(4)
    expect(shadeGroupOf('#000000')).toBe(1)
    expect(shadeGroupOf('#FFDBAC')).toBe(2)
    expect(shadeGroupOf('#123456')).toBe(-1)
    PALETTE_SHADES.forEach((g, i) => g.forEach((c) => expect(shadeGroupOf(c)).toBe(i)))
  })

  it('shadeLabel：「顏色 #RRGGBB（色名）」；基本色那格與色塊的 swatchLabel 逐字相同', () => {
    expect(shadeLabel(4, 3)).toBe('顏色 #C62828（深紅）')
    expect(shadeLabel(2, 1)).toBe('顏色 #FFDBAC（暖膚）')
    PALETTE.forEach((base, i) => expect(shadeLabel(i, PALETTE_SHADES[i]!.indexOf(base))).toBe(swatchLabel(base, i)))
  })

  it('shadeRowLabel：「{組名}色階」', () => {
    expect(shadeRowLabel(4)).toBe('紅色階')
    expect(shadeRowLabel(2)).toBe('膚色色階')
    expect(PALETTE.map((_, i) => shadeRowLabel(i))).toEqual(PALETTE_NAMES.map((n) => `${n}色階`))
  })

  it("placeFloating align 'start'：靠錨點左緣、在下方 4px；超出視窗右緣向左收（留 4px）", () => {
    const size = { width: 130, height: 34 }
    const viewport = { width: 1280, height: 800 }
    expect(placeFloating({ left: 300, top: 10, width: 16, height: 16 }, size, viewport, 'bottom', 'start')).toEqual({ left: 300, top: 30, placement: 'bottom' })
    expect(placeFloating({ left: 1250, top: 10, width: 16, height: 16 }, size, viewport, 'bottom', 'start')).toEqual({ left: 1146, top: 30, placement: 'bottom' })
    // 預設仍是置中（既有面板不受影響）
    expect(placeFloating({ left: 300, top: 10, width: 16, height: 16 }, size, viewport, 'bottom').left).toBe(243)
  })

  it('原始碼：色碼只來自常數（ShadeRow／ToolBar 不寫死 #RRGGBB），樣式用 token', () => {
    for (const [file, src] of Object.entries(sources)) {
      const code = src.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
      expect(code, file).not.toMatch(/#[0-9A-Fa-f]{6}\b/)
    }
    const row = Object.entries(sources).find(([f]) => f.endsWith('ShadeRow.tsx'))?.[1] ?? ''
    for (const cls of ['bg-quickinput', 'border-border', 'shadow-quickinput', 'rounded-[3px]', 'p-[6px]', 'gap-[4px]', 'h-[20px] w-[20px]', 'border-2 border-border-focus', 'createPortal']) {
      expect(row).toContain(cls)
    }
  })
})

// ─── 二、工具列互動（假 DOM） ─────────────────────────────────────────

type Listener = (e: Record<string, unknown>) => void

interface FakeNode {
  nodeType: 1
  tagName: string
  parentNode: FakeNode | null
  childNodes: (FakeNode | FakeText)[]
  attrs: Record<string, string>
  style: Record<string, unknown>
  rect: { left: number; top: number; width: number; height: number }
  focus(): void
  appendChild(child: FakeNode | FakeText): FakeNode | FakeText
  [key: string]: unknown
}
interface FakeText {
  nodeType: 3
  nodeValue: string
  parentNode: FakeNode | null
}

const noop = () => {}

function fakeDom() {
  const docListeners: Record<string, Listener[]> = {}
  const winListeners: Record<string, Listener[]> = {}
  const doc: Record<string, unknown> = {
    nodeType: 9,
    activeElement: null,
    addEventListener: (type: string, fn: Listener) => (docListeners[type] ??= []).push(fn),
    removeEventListener: (type: string, fn: Listener) => {
      docListeners[type] = (docListeners[type] ?? []).filter((f) => f !== fn)
    },
  }
  const contains = (root: FakeNode, other: unknown) => {
    for (let n = other as FakeNode | null; n !== null && n !== undefined; n = n.parentNode) if (n === root) return true
    return false
  }
  const descendants = (node: FakeNode): FakeNode[] =>
    node.childNodes.flatMap((c) => (c.nodeType === 1 ? [c, ...descendants(c)] : []))
  /** 只支援 [attr="value"] 這種選擇器（hook 與元件用到的） */
  const matches = (node: FakeNode, selector: string) => {
    const m = /^\[([a-z-]+)="([^"]*)"\]$/.exec(selector)
    return m !== null && node.attrs[m[1]!] === m[2]
  }
  const make = (tag: string, namespaceURI = 'http://www.w3.org/1999/xhtml'): FakeNode => {
    const node: FakeNode = {
      nodeType: 1,
      nodeName: tag.toUpperCase(),
      tagName: tag.toUpperCase(),
      namespaceURI,
      ownerDocument: doc,
      parentNode: null,
      childNodes: [],
      attrs: {},
      style: { setProperty: noop },
      rect: { left: 0, top: 0, width: 0, height: 0 },
      offsetWidth: 136,
      offsetHeight: 34,
      get firstChild() {
        return node.childNodes[0] ?? null
      },
      get lastChild() {
        return node.childNodes.at(-1) ?? null
      },
      setAttribute(name: string, value: unknown) {
        node.attrs[name.toLowerCase()] = String(value)
      },
      removeAttribute(name: string) {
        delete node.attrs[name.toLowerCase()]
      },
      getAttribute: (name: string) => node.attrs[name.toLowerCase()] ?? null,
      hasAttribute: (name: string) => name.toLowerCase() in node.attrs,
      addEventListener: noop,
      removeEventListener: noop,
      getBoundingClientRect: () => node.rect,
      appendChild(child: FakeNode | FakeText) {
        return (node.insertBefore as (c: FakeNode | FakeText, b: null) => unknown)(child, null)
      },
      insertBefore(child: FakeNode | FakeText, before: FakeNode | FakeText | null) {
        ;(child.parentNode?.removeChild as ((c: unknown) => void) | undefined)?.(child)
        child.parentNode = node
        const at = before === null ? -1 : node.childNodes.indexOf(before)
        if (at < 0) node.childNodes.push(child)
        else node.childNodes.splice(at, 0, child)
        return child
      },
      removeChild(child: FakeNode | FakeText) {
        node.childNodes = node.childNodes.filter((c) => c !== child)
        child.parentNode = null
        if (child.nodeType === 1 && contains(child, doc.activeElement)) doc.activeElement = doc.body
        return child
      },
      contains: (other: unknown) => contains(node, other),
      querySelector: (sel: string) => descendants(node).find((n) => matches(n, sel)) ?? null,
      querySelectorAll: (sel: string) => descendants(node).filter((n) => matches(n, sel)),
      focus() {
        doc.activeElement = node
      },
    } as FakeNode
    return node
  }
  doc.createElement = (tag: string) => make(tag)
  doc.createElementNS = (ns: string, tag: string) => make(tag, ns)
  doc.createTextNode = (text: string): FakeText => ({ nodeType: 3, nodeValue: text, parentNode: null })
  const body = make('body')
  const container = make('div')
  body.appendChild(container)
  doc.body = body
  doc.documentElement = body
  const win = {
    document: doc,
    event: undefined,
    innerWidth: 1280,
    innerHeight: 800,
    HTMLIFrameElement: class {},
    matchMedia: () => ({ matches: true, addEventListener: noop, removeEventListener: noop }),
    addEventListener: (type: string, fn: Listener) => (winListeners[type] ??= []).push(fn),
    removeEventListener: (type: string, fn: Listener) => {
      winListeners[type] = (winListeners[type] ?? []).filter((f) => f !== fn)
    },
  }
  doc.defaultView = win
  return { doc, win, body, container, docListeners, winListeners, descendants }
}

const handlersOf = (node: FakeNode): Record<string, (...args: unknown[]) => void> => {
  const key = Object.keys(node).find((k) => k.startsWith('__reactProps$'))
  if (key === undefined) throw new Error('節點不是 React 掛上的')
  return node[key] as Record<string, (...args: unknown[]) => void>
}

const mounted: Root[] = []

afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => root.unmount())
  vi.unstubAllGlobals()
  useGameStore.setState({ ...initialGameState })
})

/** 掛上畫師工具列（自己是畫師、作畫中）；回傳查節點、觸發事件的工具 */
async function mountToolBar() {
  const dom = fakeDom()
  vi.stubGlobal('window', dom.win)
  vi.stubGlobal('document', dom.doc)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  // useFloatingPanel 以 instanceof Node 判斷 pointerdown 目標
  vi.stubGlobal(
    'Node',
    class {
      static [Symbol.hasInstance](x: unknown) {
        return typeof x === 'object' && x !== null && 'nodeType' in x
      }
    },
  )
  useGameStore.setState({ me: 'a', round: { ...initialGameState.round, phase: 'drawing', drawerId: 'a' } })
  const root = createRoot(dom.container as unknown as Element)
  mounted.push(root)
  await act(async () => root.render(<ToolBar />))

  const all = () => dom.descendants(dom.body)
  const swatches = () => all().filter((n) => n.attrs.role === 'radio' && dom.descendants(dom.container).includes(n))
  const swatch = (i: number) => swatches()[i]!
  // 色塊位置（定位錨點）：左緣 100 + 20i、上緣 10、16×16
  swatches().forEach((n, i) => {
    n.rect = { left: 100 + 20 * i, top: 10, width: 16, height: 16 }
  })
  const row = () => all().find((n) => n.attrs.role === 'radiogroup' && n.attrs['aria-label']?.endsWith('色階')) ?? null
  const cells = () => (row() === null ? [] : dom.descendants(row()!).filter((n) => n.attrs.role === 'radio'))
  /** 按鍵；回傳是否 preventDefault（act 的 thenable 不能接 .then 鏈，所以用 async） */
  const key = async (node: FakeNode, k: string) => {
    let prevented = false
    const e = { key: k, shiftKey: false, preventDefault: () => (prevented = true), stopPropagation: noop, nativeEvent: {} }
    await act(async () => handlersOf(node).onKeyDown?.(e))
    return prevented
  }
  return {
    ...dom,
    all,
    swatches,
    swatch,
    row,
    cells,
    get active() {
      return dom.doc.activeElement as FakeNode | null
    },
    click: (node: FakeNode) => act(async () => handlersOf(node).onClick?.({ preventDefault: noop, stopPropagation: noop })),
    /** 指標按下（document capture 監聽器，同瀏覽器的 pointerdown 在 click 之前） */
    pointerDown: (target: unknown) => act(async () => (dom.docListeners.pointerdown ?? []).forEach((fn) => fn({ target }))),
    /** 先 pointerdown 再 click，模擬真的滑鼠點擊 */
    press: async (node: FakeNode) => {
      await act(async () => (dom.docListeners.pointerdown ?? []).forEach((fn) => fn({ target: node })))
      await act(async () => handlersOf(node).onClick?.({ preventDefault: noop, stopPropagation: noop }))
    },
    key,
    /** document 層的 keydown（焦點不在色塊也不在列內） */
    docKey: (k: string) => act(async () => (dom.docListeners.keydown ?? []).forEach((fn) => fn({ key: k, defaultPrevented: false }))),
    resize: () => act(async () => (dom.winListeners.resize ?? []).forEach((fn) => fn({}))),
  }
}

const RED = 4
const brush = () => useGameStore.getState().brush

describe('點色塊（決策 1、4、6）', () => {
  it('色塊維持 role="radio" 與 aria-label「顏色 #RRGGBB（色名）」，加 aria-haspopup、aria-expanded（關閉時 false）', async () => {
    const t = await mountToolBar()
    expect(t.swatches()).toHaveLength(10)
    t.swatches().forEach((n, i) => {
      expect(n.attrs['aria-label']).toBe(swatchLabel(PALETTE[i], i))
      expect(n.attrs['data-tooltip']).toBe(swatchLabel(PALETTE[i], i))
      expect(n.attrs['aria-haspopup']).toBe('true')
      expect(n.attrs['aria-expanded']).toBe('false')
    })
    expect(t.row()).toBeNull()
  })

  it('點色塊：筆色＝基本色（HSV 反推）、切回畫筆，並在色塊正下方靠左展開該組 5 格色階列（portal 到 body）', async () => {
    const t = await mountToolBar()
    useGameStore.getState().setBrush({ tool: 'eraser' })
    await t.press(t.swatch(RED))
    expect(brush()).toMatchObject({ color: '#F44747', tool: 'pen', ...hexToHsv('#F44747') })
    expect(t.swatch(RED).attrs['aria-expanded']).toBe('true')
    expect(t.swatch(RED).attrs['aria-checked']).toBe('true')
    const row = t.row()!
    expect(row.parentNode).toBe(t.body)
    expect(row.attrs['aria-label']).toBe('紅色階')
    expect(t.cells().map((c) => c.attrs['aria-label'])).toEqual([0, 1, 2, 3, 4].map((i) => shadeLabel(RED, i)))
    expect(t.cells().map((c) => c.attrs['data-tooltip'])).toEqual([0, 1, 2, 3, 4].map((i) => shadeLabel(RED, i)))
    expect(t.cells().map((c) => c.style.backgroundColor)).toEqual([...PALETTE_SHADES[RED]!])
    // 目前筆色（基本色）那格 checked、2px --border-focus；其他格 1px --border
    expect(t.cells().map((c) => c.attrs['aria-checked'])).toEqual(['false', 'true', 'false', 'false', 'false'])
    expect(t.cells()[1]!.attrs.class).toContain('border-2 border-border-focus')
    expect(t.cells()[0]!.attrs.class).toContain('border border-border')
    // 靠色塊左緣（100 + 20×4）、在色塊下方 4px（10 + 16 + 4）
    expect(row.style).toMatchObject({ left: '180px', top: '30px' })
  })

  it('點色階：筆色與 HSV 更新、切回畫筆、列關閉、焦點回色塊；紅色塊仍是選取狀態（填色仍是基本色）', async () => {
    const t = await mountToolBar()
    await t.press(t.swatch(RED))
    const hueBefore = brush().hue
    await t.press(t.cells()[3]!) // 深紅
    expect(brush()).toMatchObject({ color: '#C62828', tool: 'pen', ...hexToHsv('#C62828', hueBefore) })
    expect(t.row()).toBeNull()
    expect(t.swatch(RED).attrs['aria-expanded']).toBe('false')
    expect(t.swatch(RED).attrs['aria-checked']).toBe('true')
    expect(t.swatch(RED).style.backgroundColor).toBe('#F44747')
    expect(t.swatches().filter((n) => n.attrs['aria-checked'] === 'true')).toEqual([t.swatch(RED)])
    expect(t.active).toBe(t.swatch(RED))
    // 再展開：深紅那格是目前色
    await t.press(t.swatch(RED))
    expect(brush().color).toBe('#F44747') // 點色塊一律選基本色
  })

  it('選取狀態：筆色是某組任一色階 → 該組色塊 aria-checked；橡皮擦中或不屬於任何組 → 沒有色塊選取', async () => {
    const t = await mountToolBar()
    await act(async () => useGameStore.getState().setBrush({ color: '#7F1D1D', tool: 'pen' }))
    expect(t.swatches().map((n) => n.attrs['aria-checked'])).toEqual(PALETTE.map((_, i) => String(i === RED)))
    await act(async () => useGameStore.getState().setBrush({ color: '#FFDBAC' }))
    expect(t.swatches().map((n) => n.attrs['aria-checked'])).toEqual(PALETTE.map((_, i) => String(i === 2)))
    await act(async () => useGameStore.getState().setBrush({ tool: 'eraser' }))
    expect(t.swatches().every((n) => n.attrs['aria-checked'] === 'false')).toBe(true)
    await act(async () => useGameStore.getState().setBrush({ color: '#123456', tool: 'pen' }))
    expect(t.swatches().every((n) => n.attrs['aria-checked'] === 'false')).toBe(true)
  })
})

describe('關閉規則（決策 1）', () => {
  it('再點同一色塊：關閉（筆色仍是基本色）', async () => {
    const t = await mountToolBar()
    await t.press(t.swatch(RED))
    await t.press(t.swatch(RED))
    expect(t.row()).toBeNull()
    expect(t.swatch(RED).attrs['aria-expanded']).toBe('false')
    expect(brush().color).toBe('#F44747')
  })

  it('色階列外的 pointerdown（畫布等）關閉；列內與開啟它的色塊上的 pointerdown 不關', async () => {
    const t = await mountToolBar()
    await t.press(t.swatch(RED))
    await t.pointerDown(t.cells()[0]!)
    await t.pointerDown(t.row()!)
    await t.pointerDown(t.swatch(RED))
    expect(t.row()).not.toBeNull()
    await t.pointerDown(t.container) // 畫布或任何列外元素
    expect(t.row()).toBeNull()
  })

  it('點另一個色塊：先關舊列、再選該色並展開新列', async () => {
    const t = await mountToolBar()
    await t.press(t.swatch(RED))
    await t.press(t.swatch(8))
    expect(brush().color).toBe('#569CD6')
    expect(t.row()!.attrs['aria-label']).toBe('藍色階')
    expect(t.swatch(RED).attrs['aria-expanded']).toBe('false')
    expect(t.swatch(8).attrs['aria-expanded']).toBe('true')
    expect(t.row()!.style.left).toBe('260px')
  })

  it('Esc：列內 → 關閉且焦點回色塊；色塊上 → 關閉；焦點在別處（document）→ 關閉；視窗縮放 → 關閉', async () => {
    const t = await mountToolBar()
    await t.press(t.swatch(RED))
    t.cells()[2]!.focus()
    expect(await t.key(t.row()!, 'Escape')).toBe(true)
    expect(t.row()).toBeNull()
    expect(t.active).toBe(t.swatch(RED))

    await t.press(t.swatch(RED))
    expect(await t.key(t.swatch(RED), 'Escape')).toBe(true)
    expect(t.row()).toBeNull()

    await t.press(t.swatch(RED))
    await t.docKey('Escape')
    expect(t.row()).toBeNull()

    await t.press(t.swatch(RED))
    await t.resize()
    expect(t.row()).toBeNull()
  })
})

describe('鍵盤（決策 5）', () => {
  it('色塊上 Enter／Space：選色並展開（不是切換：再按仍展開），擋掉原生 click', async () => {
    const t = await mountToolBar()
    expect(await t.key(t.swatch(RED), 'Enter')).toBe(true)
    expect(brush().color).toBe('#F44747')
    expect(t.row()!.attrs['aria-label']).toBe('紅色階')
    expect(await t.key(t.swatch(RED), ' ')).toBe(true)
    expect(t.row()).not.toBeNull()
    expect(await t.key(t.swatch(7), ' ')).toBe(true)
    expect(brush().color).toBe('#6A9955')
    expect(t.row()!.attrs['aria-label']).toBe('綠色階')
  })

  it('色塊上 ↓：展開並把焦點移到目前色那格（目前色不在本組 → 基本色那格），不改筆色', async () => {
    const t = await mountToolBar()
    await act(async () => useGameStore.getState().setBrush({ color: '#C62828', tool: 'pen' }))
    expect(await t.key(t.swatch(RED), 'ArrowDown')).toBe(true)
    expect(t.row()!.attrs['aria-label']).toBe('紅色階')
    expect(t.active).toBe(t.cells()[3])
    expect(brush().color).toBe('#C62828')
    // 目前色不在藍組：焦點到藍組基本色（#569CD6，第 3 格）
    t.swatch(8).focus()
    expect(await t.key(t.swatch(8), 'ArrowDown')).toBe(true)
    expect(t.row()!.attrs['aria-label']).toBe('藍色階')
    expect(t.active).toBe(t.cells()[2])
    // 已展開時再按 ↓ 仍把焦點移進列
    t.swatch(8).focus()
    await t.key(t.swatch(8), 'ArrowDown')
    expect(t.active).toBe(t.cells()[2])
  })

  it('列內 ←／→ 移動焦點（頭尾循環）；Enter／Space＝原生按鈕 click → 選色並關閉；roving tabindex 在目前色那格', async () => {
    const t = await mountToolBar()
    await t.key(t.swatch(RED), 'ArrowDown') // 目前色白不在紅組 → 紅（第 2 格）
    expect(t.cells().map((c) => c.attrs.tabindex)).toEqual(['-1', '0', '-1', '-1', '-1'])
    expect(t.active).toBe(t.cells()[1])
    await t.key(t.row()!, 'ArrowRight')
    expect(t.active).toBe(t.cells()[2])
    await t.key(t.row()!, 'ArrowLeft')
    await t.key(t.row()!, 'ArrowLeft')
    expect(t.active).toBe(t.cells()[0])
    await t.key(t.row()!, 'ArrowLeft')
    expect(t.active).toBe(t.cells()[4])
    await t.key(t.row()!, 'ArrowRight')
    expect(t.active).toBe(t.cells()[0])
    // Enter／Space 在 <button> 上由瀏覽器轉成 click
    await t.click(t.active!)
    expect(brush().color).toBe('#FFC1CC')
    expect(t.row()).toBeNull()
    expect(t.active).toBe(t.swatch(RED))
  })

  it('列內 Home／End 到兩端（與繪圖比賽一致，plan 決策 9）；不改筆色', async () => {
    const t = await mountToolBar()
    await t.key(t.swatch(RED), 'ArrowDown') // 焦點在紅（第 2 格）
    expect(t.active).toBe(t.cells()[1])
    await t.key(t.row()!, 'End')
    expect(t.active).toBe(t.cells()[4])
    await t.key(t.row()!, 'Home')
    expect(t.active).toBe(t.cells()[0])
    await t.key(t.row()!, 'End')
    expect(t.active).toBe(t.cells()[4])
    expect(brush().color).toBe('#FFFFFF')
    expect(t.row()).not.toBeNull()
  })
})

describe('既有行為不退化', () => {
  it('目前顏色鈕照舊顯示實際筆色（色階色），顏色面板仍可開', async () => {
    const t = await mountToolBar()
    await t.press(t.swatch(RED))
    await t.press(t.cells()[4]!)
    const colorButton = t.all().find((n) => n.attrs['aria-label']?.startsWith('選擇顏色'))!
    expect(colorButton.attrs['aria-label']).toBe('選擇顏色（目前 #7F1D1D）')
    await t.press(colorButton)
    expect(t.all().some((n) => n.attrs.role === 'dialog' && n.attrs['aria-label'] === '顏色面板')).toBe(true)
  })

  it('事務長腳本的選擇器：文件順序第一個 [role="radio"][aria-label^="顏色 #F44747"] 是色塊本身（色階列在 body 尾端）', async () => {
    const t = await mountToolBar()
    await t.press(t.swatch(RED))
    const hits = t.all().filter((n) => n.attrs.role === 'radio' && n.attrs['aria-label']?.startsWith('顏色 #F44747'))
    expect(hits).toHaveLength(2)
    expect(hits[0]).toBe(t.swatch(RED))
  })
})

describe('決策 10：工具提示與 hover', () => {
  it('色階列展開期間所有預設色塊都沒有工具提示（role／aria-label 不變），其他按鈕照舊；關閉後恢復', async () => {
    const t = await mountToolBar()
    const colorButton = () => t.all().find((n) => n.attrs['aria-label']?.startsWith('選擇顏色'))!
    await t.press(t.swatch(RED))
    expect(t.row()).not.toBeNull()
    t.swatches().forEach((n, i) => {
      expect(n.attrs, `第 ${i} 個色塊`).not.toHaveProperty('data-tooltip')
      expect(n.attrs.role).toBe('radio')
      expect(n.attrs['aria-label']).toBe(swatchLabel(PALETTE[i], i))
    })
    // 列內色格與工具列其他按鈕的提示不受影響
    expect(t.cells().every((c) => c.attrs['data-tooltip'] === c.attrs['aria-label'])).toBe(true)
    expect(colorButton().attrs['data-tooltip']).toBe(colorButton().attrs['aria-label'])
    expect(t.all().find((n) => n.attrs['aria-label'] === '橡皮擦')?.attrs['data-tooltip']).toBe('橡皮擦')

    // 選色階關閉 → 恢復
    await t.press(t.cells()[3]!)
    expect(t.row()).toBeNull()
    t.swatches().forEach((n, i) => expect(n.attrs['data-tooltip']).toBe(swatchLabel(PALETTE[i], i)))
    // Esc 關閉、外點關閉 → 也恢復
    await t.press(t.swatch(2))
    expect(t.swatch(2).attrs).not.toHaveProperty('data-tooltip')
    await t.docKey('Escape')
    expect(t.swatch(2).attrs['data-tooltip']).toBe(swatchLabel(PALETTE[2], 2))
    await t.press(t.swatch(2))
    await t.pointerDown(t.container)
    expect(t.swatches().every((n) => typeof n.attrs['data-tooltip'] === 'string')).toBe(true)
  })

  it('色階格 hover 為 1px --fg-muted 外框（outline）；目前色那格仍是 2px --border-focus 邊框（hover 只動 outline，不蓋掉它）', async () => {
    const t = await mountToolBar()
    await t.press(t.swatch(RED))
    const hover = ['hover:outline-1', 'hover:outline-offset-1', 'hover:outline-fg-muted']
    for (const c of t.cells()) for (const cls of hover) expect(c.attrs.class).toContain(cls)
    const current = t.cells()[1]!
    expect(current.attrs['aria-checked']).toBe('true')
    expect(current.attrs.class).toContain('border-2 border-border-focus')
    // hover 不改 border：沒有任何 hover:border-* class
    for (const c of t.cells()) expect(c.attrs.class).not.toMatch(/hover:border/)
  })
})
