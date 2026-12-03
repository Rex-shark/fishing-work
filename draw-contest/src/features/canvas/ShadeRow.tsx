// 色階列（Epic 22；plan/palette-shades.md 決策 1、3–6；DESIGN.md §6「色階列」；spec/architecture.md §6「色塊色階」）：
// 點預設色塊時在該色塊正下方展開同色系 5 色（PALETTE_SHADES 該組，由淺到深、含基本色）；點一格 → 選該色並關閉。
// 外觀同顏色面板（--bg-quickinput、1px --border、圓角 3px、--quickinput-shadow），portal 到 body、position: fixed；
// 定位（靠左對齊、超出視窗右緣向左收）與關閉（列外 pointerdown、Esc 焦點回色塊、視窗縮放）共用 useFloatingPanel；
// 焦點不在色塊也不在列內時的 Esc 由 document 層備援關閉。
// 再點同一色塊關閉由工具列的色塊處理（shadeNav.toggleShadeRow）。
// 無障礙（決策 5）：role="radiogroup"、aria-label「{組名}色階」；每格 role="radio"、aria-label 與工具提示「顏色 #RRGGBB（色名）」；
// ←／→ 移動（兩端循環）、Home／End 到兩端、Enter／Space（按鈕原生 click）選色並關閉、Esc 關閉且焦點回色塊。
// 色格的顏色是遊戲資料（畫筆色），以 style 帶入（DESIGN §10 例外）；其餘一律用 token。
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type Ref, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { PALETTE_SHADES } from '@fishing-work/shared/draw-contest'
import { tip } from '../../layout/tooltipPlacement'
import { shadeRowLabel, shadeLabel } from './brush'
import { SHADE_CELL_ATTR, shadeFocusIndex, shadeKeyIndex, type ShadeOpen } from './shadeNav'
import { useFloatingPanel } from './useFloatingPanel'

/**
 * 展開中的色階列（只在展開時渲染；工具列以 key＝組別掛載，換組時重新掛載與定位）。
 * request 是開啟狀態本身：每次鍵盤 ↓ 都是新物件，焦點才會再移進列裡
 */
export function ShadeRow({
  request,
  current,
  anchorRef,
  close,
  onPick,
}: {
  request: ShadeOpen
  /** 目前筆色（橡皮擦中也傳：列內標示只看筆色是否相同，決策 9、10） */
  current: string
  /** 被點的色塊（定位錨點、Esc 後焦點回這裡） */
  anchorRef: RefObject<HTMLButtonElement | null>
  close: () => void
  /** 選一格：選色、關閉、焦點回色塊（由工具列處理） */
  onPick: (color: string) => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const { onKeyDown: onPanelKeyDown } = useFloatingPanel(true, close, anchorRef, panelRef, 'start')

  // 鍵盤 ↓ 開啟：定位完成後（useFloatingPanel 的 layout effect 先跑）把焦點移到目前色那格
  useLayoutEffect(() => {
    if (!request.focus) return
    panelRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true })
  }, [request])

  // Esc 備援：焦點不在色塊也不在列內時（例如 Safari 點按鈕不給焦點）也能關閉；
  // 色塊與列內的 Esc 已由各自的 handler 處理並 preventDefault（React 的事件在 root 先處理，document 的 bubble 監聽在後），不重複處理
  useEffect(() => {
    function onDocKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented) close()
    }
    document.addEventListener('keydown', onDocKeyDown)
    return () => document.removeEventListener('keydown', onDocKeyDown)
  }, [close])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const cells = [...(panelRef.current?.querySelectorAll<HTMLElement>(`[${SHADE_CELL_ATTR}]`) ?? [])]
    const at = cells.findIndex((c) => c === document.activeElement)
    const next = at < 0 ? null : shadeKeyIndex(e.key, at, cells.length)
    if (next !== null) {
      e.preventDefault()
      cells[next]?.focus()
      return
    }
    onPanelKeyDown(e)
  }

  return createPortal(
    <ShadeRowView group={request.group} current={current} panelRef={panelRef} onKeyDown={onKeyDown} onPick={onPick} />,
    document.body,
  )
}

/** 色階列的外觀（無 hook、無 portal，供靜態渲染測試） */
export function ShadeRowView({
  group,
  current,
  panelRef,
  onKeyDown,
  onPick,
}: {
  group: number
  current: string
  panelRef?: Ref<HTMLDivElement>
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void
  onPick: (color: string) => void
}) {
  const shades = PALETTE_SHADES[group] ?? []
  const checked = current.toUpperCase()
  // 可 Tab 進入的那格：目前色在這組就是它，否則是基本色（roving tabindex）
  const focusIndex = shadeFocusIndex(group, current)
  return (
    <div
      ref={panelRef}
      role="radiogroup"
      aria-label={shadeRowLabel(group)}
      onKeyDown={onKeyDown}
      className="fixed top-0 left-0 z-50 flex items-center gap-[4px] rounded-[3px] border border-border bg-quickinput p-[6px] shadow-quickinput"
    >
      {shades.map((color, i) => {
        const selected = color === checked
        const label = shadeLabel(group, i)
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            {...tip(label)}
            {...{ [SHADE_CELL_ATTR]: i }}
            tabIndex={i === focusIndex ? 0 : -1}
            onClick={() => onPick(color)}
            className={`h-[20px] w-[20px] shrink-0 cursor-pointer rounded-[2px] transition-[outline-color] duration-100 hover:outline-1 hover:outline-offset-1 hover:outline-fg-muted focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-border-focus ${
              selected ? 'border-2 border-border-focus' : 'border border-border'
            }`}
            style={{ backgroundColor: color }}
          />
        )
      })}
    </div>
  )
}
