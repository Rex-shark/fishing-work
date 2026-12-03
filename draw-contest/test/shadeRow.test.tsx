// 色塊色階（Epic 22；plan/palette-shades.md 決策 1、3–6；spec/architecture.md §6「色塊色階」）：
// 開關與鍵盤的純邏輯（shadeNav）、色塊與色階列的靜態渲染（aria、標籤、選取狀態、roving tabindex）、
// 點色塊／點色階寫回 store 的內容（筆色、HSV、切回畫筆）、工具列的接線（原始碼守門）。
// 測試環境的限制（同 dialogBusy.test.tsx）：本專案的 Vitest 沒有 DOM 環境，真正的點擊、焦點、portal 與定位測不到，
// 這裡以純邏輯＋靜態渲染＋原始碼守門驗；實際的展開、關閉與不被裁切要靠瀏覽器實測。
import { afterEach, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { PALETTE, PALETTE_SHADES } from '@fishing-work/shared/draw-contest'
import { hsvToHex, pickedBrush, shadeGroupOf, swatchLabel } from '../src/features/canvas/brush'
import { ShadeRowView } from '../src/features/canvas/ShadeRow'
import {
  SHADE_CELL_ATTR,
  baseShadeIndex,
  shadeFocusIndex,
  shadeKeyIndex,
  swatchKeyAction,
  toggleShadeRow,
  type ShadeOpen,
} from '../src/features/canvas/shadeNav'
import { SwatchButton } from '../src/features/canvas/ToolBar'
import { initialGameState, useGameStore } from '../src/store/game'

const sources = import.meta.glob<string>(['../src/features/canvas/ToolBar.tsx', '../src/features/canvas/ShadeRow.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const sourceOf = (name: string) => Object.entries(sources).find(([f]) => f.endsWith(name))?.[1] ?? ''

const noop = () => {}
const RED = 4
const DEEP_RED = '#C62828'

afterEach(() => {
  useGameStore.setState({ ...initialGameState })
})

/** 色塊的事件處理（同 ToolBar 的 Swatches）：選基本色並切換展開 */
function clickSwatch(open: ShadeOpen | null, group: number): ShadeOpen | null {
  const color = PALETTE[group] ?? ''
  useGameStore.getState().setBrush(pickedBrush(color, useGameStore.getState().brush.hue))
  return toggleShadeRow(open, group)
}

/** 色階格的事件處理（同 ToolBar 的 pickShade）：選該色並關閉 */
function clickShade(color: string): ShadeOpen | null {
  useGameStore.getState().setBrush(pickedBrush(color, useGameStore.getState().brush.hue))
  return null
}

describe('開關（決策 1）', () => {
  it('點色塊 → 筆色＝基本色、切回畫筆、色階列展開', () => {
    useGameStore.getState().setBrush({ tool: 'eraser' })
    const open = clickSwatch(null, RED)
    expect(open).toEqual({ group: RED, focus: false })
    expect(useGameStore.getState().brush.color).toBe(PALETTE[RED])
    expect(useGameStore.getState().brush.tool).toBe('pen')
  })

  it('點色階 → 筆色與 HSV 更新、列關閉', () => {
    expect(clickSwatch(null, RED)).toEqual({ group: RED, focus: false })
    expect(clickShade(DEEP_RED)).toBeNull()
    const b = useGameStore.getState().brush
    expect(b.color).toBe(DEEP_RED)
    expect(hsvToHex(b.hue, b.sat, b.val)).toBe(DEEP_RED)
    expect(b.tool).toBe('pen')
  })

  it('再點同一色塊 → 關閉（仍選基本色）；點別的色塊 → 換成那一組', () => {
    let open = clickSwatch(null, RED)
    open = clickSwatch(open, RED)
    expect(open).toBeNull()
    expect(useGameStore.getState().brush.color).toBe(PALETTE[RED])
    expect(clickSwatch(null, RED)).toEqual({ group: RED, focus: false })
    // 點別的色塊：列外 pointerdown 先關（useFloatingPanel），click 再展開那一組
    expect(clickSwatch(null, 8)).toEqual({ group: 8, focus: false })
  })

  it('色塊上的鍵盤：Enter／Space 選基本色並一律展開（不切換收起）；↓ 展開並要求焦點（不選色）；Esc 關閉展開中的列；其他鍵不處理', () => {
    const openRed: ShadeOpen = { group: RED, focus: false }
    for (const key of ['Enter', ' ']) {
      expect(swatchKeyAction(null, RED, key)).toEqual({ open: { group: RED, focus: false }, pick: true })
      // 已展開同一組再按一次：仍展開（滑鼠再點同色塊才收起）
      expect(swatchKeyAction(openRed, RED, key)).toEqual({ open: { group: RED, focus: false }, pick: true })
      expect(swatchKeyAction({ group: 8, focus: false }, RED, key)).toEqual({ open: { group: RED, focus: false }, pick: true })
    }
    expect(swatchKeyAction(null, RED, 'ArrowDown')).toEqual({ open: { group: RED, focus: true }, pick: false })
    expect(swatchKeyAction(openRed, RED, 'ArrowDown')).toEqual({ open: { group: RED, focus: true }, pick: false })
    expect(swatchKeyAction(openRed, RED, 'Escape')).toEqual({ open: null, pick: false })
    expect(swatchKeyAction({ group: 8, focus: false }, RED, 'Escape')).toEqual({ open: null, pick: false })
    expect(swatchKeyAction(null, RED, 'Escape')).toBeUndefined()
    expect(swatchKeyAction(null, RED, 'Tab')).toBeUndefined()
    expect(swatchKeyAction(null, RED, 'ArrowRight')).toBeUndefined()
  })

  it('Space 連按兩次（keydown 處理、擋掉原生 click）：仍展開、筆色＝基本色；滑鼠再點同色塊才收起', () => {
    useGameStore.getState().setBrush(pickedBrush(DEEP_RED, 0))
    let open: ShadeOpen | null = null
    for (let n = 0; n < 2; n++) {
      const action = swatchKeyAction(open, RED, ' ')
      if (action === undefined) throw new Error('Space 應被處理')
      if (action.pick) useGameStore.getState().setBrush(pickedBrush(PALETTE[RED] ?? '', useGameStore.getState().brush.hue))
      open = action.open
      expect(open).toEqual({ group: RED, focus: false })
    }
    expect(useGameStore.getState().brush.color).toBe(PALETTE[RED])
    expect(toggleShadeRow(open, RED)).toBeNull()
  })

  it('色階列內 ←／→ 循環移動、Home／End 到兩端；其他鍵不處理', () => {
    expect(shadeKeyIndex('ArrowRight', 0)).toBe(1)
    expect(shadeKeyIndex('ArrowRight', 4)).toBe(0)
    expect(shadeKeyIndex('ArrowLeft', 0)).toBe(4)
    expect(shadeKeyIndex('ArrowLeft', 3)).toBe(2)
    expect(shadeKeyIndex('Home', 3)).toBe(0)
    expect(shadeKeyIndex('End', 1)).toBe(4)
    expect(shadeKeyIndex('Enter', 1)).toBeNull()
    expect(shadeKeyIndex('Escape', 1)).toBeNull()
  })

  it('焦點格：目前色在這組就是它，否則是基本色', () => {
    expect(shadeFocusIndex(RED, DEEP_RED)).toBe(3)
    expect(shadeFocusIndex(RED, '#c62828')).toBe(3)
    expect(shadeFocusIndex(RED, '#123456')).toBe(baseShadeIndex(RED))
    PALETTE.forEach((base, g) => expect(PALETTE_SHADES[g]?.[baseShadeIndex(g)]).toBe(base))
  })
})

describe('色塊（決策 4、5）', () => {
  const render = (checked: boolean, expanded: boolean) =>
    renderToStaticMarkup(
      <SwatchButton color={PALETTE[RED]} label={swatchLabel(PALETTE[RED], RED)} checked={checked} expanded={expanded} showTip onClick={noop} />,
    )

  it('role="radio" 與 aria-label「顏色 #RRGGBB（色名）」不變，加 aria-haspopup="true"、aria-expanded；填色是基本色', () => {
    const html = render(false, false)
    expect(html).toContain('role="radio"')
    expect(html).toContain('aria-label="顏色 #F44747（紅）"')
    expect(html).toContain('data-tooltip="顏色 #F44747（紅）"')
    expect(html).toContain('aria-haspopup="true"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('background-color:#F44747')
    expect(render(false, true)).toContain('aria-expanded="true"')
  })

  it('右下角 4px 小三角（--fg-muted），不擋點擊、不被唸出', () => {
    const html = render(false, false)
    expect(html).toMatch(/<span aria-hidden="true" class="[^"]*pointer-events-none[^"]*border-b-\[4px\][^"]*border-b-fg-muted/)
  })

  it('色階列展開期間色塊不帶工具提示（決策 10），關閉後恢復；role 與 aria-label 不變', () => {
    const label = swatchLabel(PALETTE[RED], RED)
    const hidden = renderToStaticMarkup(<SwatchButton color={PALETTE[RED]} label={label} checked={false} expanded showTip={false} onClick={noop} />)
    expect(hidden).not.toContain('data-tooltip')
    expect(hidden).toContain('role="radio"')
    expect(hidden).toContain(`aria-label="${label}"`)
    const shown = renderToStaticMarkup(<SwatchButton color={PALETTE[RED]} label={label} checked={false} expanded={false} showTip onClick={noop} />)
    expect(shown).toContain(`data-tooltip="${label}"`)
  })

  it('原始碼：任何一組展開時所有色塊都不帶提示（showTip＝open === null）；顏色面板等其他按鈕照常', () => {
    const src = sourceOf('ToolBar.tsx')
    expect(src).toContain('showTip={open === null}')
    expect(src).toContain('{...(showTip ? tip(label) : {})}')
    // 其他圖示按鈕仍無條件帶提示
    expect(src).toMatch(/aria-label=\{label\}\s+\{\.\.\.tip\(label\)\}\s+disabled=\{disabled\}/)
  })

  it('選了深紅 → 紅色塊 aria-checked="true"（選取外框）；色塊填色仍是基本色', () => {
    const checked = shadeGroupOf(DEEP_RED) === RED
    expect(checked).toBe(true)
    const html = render(checked, false)
    expect(html).toContain('aria-checked="true"')
    expect(html).toContain('outline-fg-on-active')
    expect(html).toContain('background-color:#F44747')
    expect(render(false, false)).toContain('aria-checked="false"')
  })

  it('原始碼：選取狀態＝畫筆模式且目前筆色屬於該組任一色階', () => {
    const src = sourceOf('ToolBar.tsx')
    expect(src).toContain("const checkedGroup = tool === 'pen' ? shadeGroupOf(current) : -1")
    expect(src).toContain('checked={checkedGroup === i}')
  })
})

describe('色階列（決策 3、5）', () => {
  const html = renderToStaticMarkup(<ShadeRowView group={RED} current={DEEP_RED} onPick={noop} />)

  it('role="radiogroup"、aria-label「紅色階」；5 格 radio，aria-label 與工具提示「顏色 #RRGGBB（色名）」，由淺到深', () => {
    expect(html).toContain('role="radiogroup" aria-label="紅色階"')
    expect(html.match(/role="radio"/g)).toHaveLength(5)
    const labels = [...html.matchAll(/aria-label="(顏色 [^"]+)"/g)].map((m) => m[1])
    expect(labels).toEqual(['顏色 #FFC1CC（粉紅）', '顏色 #F44747（紅）', '顏色 #E91E63（洋紅）', '顏色 #C62828（深紅）', '顏色 #7F1D1D（暗紅）'])
    for (const l of labels) expect(html).toContain(`data-tooltip="${l}"`)
    expect(html.match(new RegExp(`${SHADE_CELL_ATTR}="\\d"`, 'g'))).toHaveLength(5)
  })

  it('目前筆色那格 aria-checked、2px --border-focus 外框、可 Tab（tabindex 0）；其餘 1px --border、tabindex -1', () => {
    const cells = html.match(/<button[^>]*>/g) ?? []
    expect(cells).toHaveLength(5)
    cells.forEach((cell, i) => {
      const on = i === 3
      expect(cell.includes('aria-checked="true"'), String(i)).toBe(on)
      expect(cell.includes('border-2 border-border-focus'), String(i)).toBe(on)
      expect(cell.includes('tabindex="0"'), String(i)).toBe(on)
      if (!on) expect(cell).toContain('border border-border')
      expect(cell).toContain('h-[20px] w-[20px]')
    })
  })

  it('外觀同顏色面板：--bg-quickinput、1px --border、圓角 3px、--quickinput-shadow；內距 6px、間距 4px', () => {
    const root = html.match(/<div[^>]*>/)?.[0] ?? ''
    for (const cls of ['fixed', 'bg-quickinput', 'border border-border', 'rounded-[3px]', 'shadow-quickinput', 'p-[6px]', 'gap-[4px]']) {
      expect(root).toContain(cls)
    }
  })

  it('橡皮擦模式（決策 9、10）：列內目前色那格仍 aria-checked＋2px focus 外框；色塊本身不勾選', () => {
    useGameStore.getState().setBrush({ ...pickedBrush(DEEP_RED, 0), tool: 'eraser' })
    const { tool, color } = useGameStore.getState().brush
    expect(tool).toBe('eraser')
    // 列內：只看筆色是否相同（工具列一律傳目前筆色）
    const cells = renderToStaticMarkup(<ShadeRowView group={RED} current={color} onPick={noop} />).match(/<button[^>]*>/g) ?? []
    expect(cells[3]).toContain('aria-checked="true"')
    expect(cells[3]).toContain('border-2 border-border-focus')
    expect(cells.filter((c) => c.includes('aria-checked="true"'))).toHaveLength(1)
    // 色塊：選取外框只在畫筆模式下算（同 ToolBar 的 checkedGroup）
    const checkedGroup = tool === 'pen' ? shadeGroupOf(color) : -1
    const swatch = renderToStaticMarkup(
      <SwatchButton color={PALETTE[RED]} label={swatchLabel(PALETTE[RED], RED)} checked={checkedGroup === RED} expanded showTip={false} onClick={noop} />,
    )
    expect(swatch).toContain('aria-checked="false"')
    expect(swatch).not.toContain('outline-fg-on-active')
  })

  it('原始碼：工具列一律把目前筆色傳給色階列（不因橡皮擦改成 null）', () => {
    expect(sourceOf('ToolBar.tsx')).toMatch(/<ShadeRow[^>]*current=\{current\}/)
    expect(sourceOf('ToolBar.tsx')).not.toContain("tool === 'pen' ? current : null")
  })

  it('色值只來自 PALETTE_SHADES；元件不寫死色碼', () => {
    for (const name of ['ShadeRow.tsx', 'ToolBar.tsx']) expect(sourceOf(name).match(/#[0-9A-Fa-f]{6}\b/g), name).toBeNull()
  })
})

describe('接線（原始碼守門）', () => {
  const toolbar = sourceOf('ToolBar.tsx')
  const row = sourceOf('ShadeRow.tsx')

  it('色階列 portal 到 body、靠左對齊，定位與關閉共用 useFloatingPanel；鍵盤 ↓ 開啟才移焦點', () => {
    expect(row).toContain("useFloatingPanel(true, close, anchorRef, panelRef, 'start')")
    expect(row).toContain('document.body')
    expect(row).toContain('if (!request.focus) return')
  })

  it('色塊 keydown：處理的鍵一律 preventDefault（擋掉 Enter／Space 的原生 click，一次按鍵只觸發一次）；Enter／Space 才選色', () => {
    expect(toolbar).toMatch(/const action = swatchKeyAction\(open, i, e\.key\)\s+if \(action === undefined\) return[^]*?e\.preventDefault\(\)[^]*?if \(action\.pick\) pick\(color\)\s+setOpen\(action\.open\)/)
  })

  it('document 層 Esc 備援：焦點不在色塊也不在列內時關閉；色塊與列內已處理（defaultPrevented）的不重複處理', () => {
    expect(row).toContain("document.addEventListener('keydown', onDocKeyDown)")
    expect(row).toContain("document.removeEventListener('keydown', onDocKeyDown)")
    expect(row).toContain("if (e.key === 'Escape' && !e.defaultPrevented) close()")
  })

  it('色塊點擊：先選基本色再切換展開；色階選色後關閉並把焦點還給色塊；換組重新掛載', () => {
    expect(toolbar).toMatch(/pick\(color\)\s+setOpen\(\(prev\) => toggleShadeRow\(prev, i\)\)/)
    expect(toolbar).toMatch(/function pickShade\(color: string\) \{\s+pick\(color\)\s+setOpen\(null\)\s+anchorRef\.current\?\.focus/)
    expect(toolbar).toContain('key={open.group}')
    // 選色沿用色塊現況：反推 HSV、切回畫筆
    expect(toolbar).toContain('setBrush(pickedBrush(color, useGameStore.getState().brush.hue))')
  })
})
