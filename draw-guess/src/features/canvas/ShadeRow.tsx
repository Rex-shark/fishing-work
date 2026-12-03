// 色階列（Epic 22；plan/palette-shades.md 決策 1、3–5；DESIGN.md §6「色階列」；spec/architecture.md §6「色塊色階」）：
// 點預設色塊後在該色塊正下方展開的浮動列，5 格同色系色（PALETTE_SHADES 該組，淺 → 深）。
// 外觀同顏色面板（--bg-quickinput、1px --border、圓角 3px、--quickinput-shadow），portal 到 body、position: fixed；
// 定位（靠色塊左緣、超出右緣向左收）與關閉（列外 pointerdown、視窗縮放、Esc 焦點回色塊）共用 useFloatingPanel。
// 鍵盤：←／→ 在格間移動焦點（頭尾循環）、Home／End 到兩端（與繪圖比賽一致，plan 決策 9）、Enter／Space 選色並關閉（原生按鈕 click）、Esc 關閉。
// 色格 hover 為 1px --fg-muted 外框（outline，不蓋掉目前色那格的 2px --border-focus 邊框；決策 10，同繪圖比賽）。
// 色格的顏色是遊戲資料（PALETTE_SHADES），以 style 帶入；其餘一律用 token。
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { PALETTE, PALETTE_SHADES } from '@fishing-work/shared'
import { tip } from '../../layout/tooltipPlacement'
import { shadeLabel, shadeRowLabel } from './brush'
import { useFloatingPanel } from './useFloatingPanel'

export function ShadeRow({
  group,
  current,
  focusRequest,
  anchorRef,
  close,
  onPick,
}: {
  /** 第幾組（PALETTE_SHADES／PALETTE 的索引） */
  group: number
  /** 目前筆色（大寫 #RRGGBB）；等於某格時該格 2px --border-focus 外框、aria-checked */
  current: string
  /** 大於 0 且變動時把焦點移到目前色那格（色塊上按 ↓；目前色不在本組時移到基本色那格） */
  focusRequest: number
  /** 開啟本列的色塊（定位錨點；點它自己切換開關，不算列外） */
  anchorRef: RefObject<HTMLButtonElement | null>
  close: () => void
  /** 選了某格的色（呼叫端負責寫回 brush 與關閉） */
  onPick: (color: string) => void
}) {
  const rowRef = useRef<HTMLDivElement>(null)
  const { onKeyDown: onEscape } = useFloatingPanel(true, close, anchorRef, rowRef, 'start')
  const shades = PALETTE_SHADES[group] ?? []
  const checkedIndex = shades.indexOf(current)
  // 目前色不在本組時，Tab 停留與 ↓ 的焦點落在基本色那格
  const tabIndexAt = checkedIndex >= 0 ? checkedIndex : Math.max(0, shades.indexOf(PALETTE[group] ?? ''))

  const cells = () => [...(rowRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [])]

  useLayoutEffect(() => {
    if (focusRequest > 0) cells()[tabIndexAt]?.focus({ preventScroll: true })
    // 只在焦點請求變動時移焦點（選色後 current 變動不搶焦點）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest])

  // 焦點不在色塊也不在列內時（例如 Safari 點按鈕不給焦點）的 Esc 也要能關；色塊與列內的 Esc 已由各自的 handler 處理（preventDefault）
  useEffect(() => {
    function onDocKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented) close()
    }
    document.addEventListener('keydown', onDocKeyDown)
    return () => document.removeEventListener('keydown', onDocKeyDown)
  }, [close])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      const list = cells()
      const at = list.findIndex((el) => el === document.activeElement)
      let next: number
      if (e.key === 'Home') next = 0
      else if (e.key === 'End') next = list.length - 1
      else {
        const step = e.key === 'ArrowRight' ? 1 : -1
        next = at < 0 ? tabIndexAt : (at + step + list.length) % list.length
      }
      list[next]?.focus({ preventScroll: true })
      return
    }
    onEscape(e)
  }

  return createPortal(
    <div
      ref={rowRef}
      role="radiogroup"
      aria-label={shadeRowLabel(group)}
      onKeyDown={onKeyDown}
      className="fixed top-0 left-0 z-50 flex items-center gap-[4px] rounded-[3px] border border-border bg-quickinput p-[6px] shadow-quickinput"
    >
      {shades.map((color, i) => {
        const checked = i === checkedIndex
        const label = shadeLabel(group, i)
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={label}
            {...tip(label)}
            tabIndex={i === tabIndexAt ? 0 : -1}
            onClick={() => onPick(color)}
            className={`h-[20px] w-[20px] shrink-0 cursor-pointer rounded-[2px] transition-[outline-color] duration-100 hover:outline-1 hover:outline-offset-1 hover:outline-fg-muted focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-border-focus ${
              checked ? 'border-2 border-border-focus' : 'border border-border'
            }`}
            style={{ backgroundColor: color }}
          />
        )
      })}
    </div>,
    document.body,
  )
}

