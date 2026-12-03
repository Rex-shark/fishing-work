// 畫師工具列（殼層的 toolbar 插槽；DESIGN.md §5 畫師工具列、§6「圖示按鈕」「滑桿」「顏色面板」「工具提示」）。
// 目前顏色鈕（開顏色面板，Epic 11）、10 個 16px 預設色塊（PALETTE；點了選基本色並展開色階列 ShadeRow，Epic 22）、
// 粗細滑桿（1–64）、背景色／橡皮擦／復原／清空／放棄。
// 只在「自己是畫師且 phase = drawing」時渲染。選色（色塊或顏色面板）即切回畫筆；橡皮擦再按一次也切回畫筆。
// 視窗寬度小於殼層給的斷點（ShellViews.toolbar.compactBelowPx；省略時用 DEFAULT_TOOLBAR_VIEW）時粗細滑桿收進「⋯」彈出面板
// （portal 到 body，不被外層的 overflow 容器裁掉；開關與定位同顏色面板，共用 useFloatingPanel）。
// 「放棄」開啟確認對話框（CancelConfirm），不用 window.confirm。
// 按下狀態（bg-active）的字色與選中色塊外框用 --fg-on-active（深色主題為白、淺色主題為深色字），不借用狀態列的 --fg-statusbar。
// 色塊、目前色的顏色是遊戲資料（畫筆色），以 style 帶入，不是樣式 token（DESIGN §10 只約束介面色）。
import { useCallback, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { PALETTE, type DrawOp } from '@fishing-work/shared'
import { EllipsisIcon, EraserIcon, FillIcon, StopIcon, TrashIcon, UndoIcon } from '../../layout/icons'
import { tip } from '../../layout/tooltipPlacement'
import { useUiStore } from '../../layout/uiStore'
import { useMediaQuery } from '../../layout/useElementSize'
import { isOpsFull, sendDrawOp } from '../../socket/client'
import { useToolbarView } from '../../shells/views'
import { selectCanDraw, useGameStore } from '../../store/game'
import { backgroundLabel, backgroundOp, colorButtonLabel, hexToHsv, shadeGroupOf, swatchLabel } from './brush'
import { ColorPanel } from './ColorPanel'
import { ShadeRow } from './ShadeRow'
import { SizeSlider } from './Slider'
import { fullToolbarQuery } from './toolbarLayout'
import { useFloatingPanel } from './useFloatingPanel'

/**
 * 歷史中最後一筆仍存在的 strokeId（ops 已正規化、本回合全由畫師產生，因此就是「自己最後一筆」）。
 * 可連續 undo：每撤一筆，ops 移除該筆，下一次就指向前一筆（architecture §5「draw:op 驗證」）
 */
function lastStrokeId(ops: readonly DrawOp[]): string | null {
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = ops[i]
    if (op.type === 'begin') return op.strokeId
  }
  return null
}

export function ToolBar() {
  const canDraw = useGameStore(selectCanDraw)
  const tool = useGameStore((s) => s.brush.tool)
  const setBrush = useGameStore((s) => s.setBrush)
  const undoTarget = useGameStore((s) => lastStrokeId(s.ops))
  // 有筆跡才能清空（background 不算筆跡：clear 只清筆跡、保留背景，Epic 7）
  const hasOps = useGameStore((s) => s.ops.some((o) => o.type !== 'background'))
  const color = useGameStore((s) => s.brush.color)
  const opsFull = useGameStore((s) => isOpsFull(s.ops.length))
  const confirming = useUiStore((s) => s.cancelConfirmOpen)
  const setConfirming = useUiStore((s) => s.setCancelConfirmOpen)
  const { compactBelowPx } = useToolbarView()
  const full = useMediaQuery(fullToolbarQuery(compactBelowPx))

  if (!canDraw) return null

  function handleUndo() {
    if (undoTarget !== null) sendDrawOp({ type: 'undo', strokeId: undoTarget })
  }

  function handleClear() {
    if (hasOps) sendDrawOp({ type: 'clear' })
  }

  // 背景色＝目前筆色（橡皮擦模式也用目前筆色；目前背景已是該色時照送，無害）；Epic 7 決策 5
  function handleBackground() {
    sendDrawOp(backgroundOp(color))
  }

  return (
    <div role="toolbar" aria-label="畫師工具列" className="flex h-full shrink-0 items-center gap-[2px]">
      {opsFull && (
        <span className="mr-2 max-w-[220px] truncate text-sem-warning" role="status" {...tip('筆跡已達上限，請復原或清空後再畫')}>
          筆跡已達上限，請復原或清空
        </span>
      )}

      <CurrentColor />
      <Swatches />

      {full ? (
        <>
          <Separator />
          <SizeControl />
        </>
      ) : (
        <MoreBrushMenu />
      )}

      <Separator />

      <IconButton label={backgroundLabel(color)} onClick={handleBackground}>
        <FillIcon />
      </IconButton>
      <IconButton label="橡皮擦" pressed={tool === 'eraser'} onClick={() => setBrush({ tool: tool === 'eraser' ? 'pen' : 'eraser' })}>
        <EraserIcon />
      </IconButton>
      <IconButton label="復原" disabled={undoTarget === null} onClick={handleUndo}>
        <UndoIcon />
      </IconButton>
      <IconButton label="清空畫布" disabled={!hasOps} onClick={handleClear}>
        <TrashIcon />
      </IconButton>
      <IconButton label="放棄本回合" pressed={confirming} onClick={() => setConfirming(!confirming)}>
        <StopIcon />
      </IconButton>
    </div>
  )
}

/**
 * 目前顏色鈕（決策 1；DESIGN §5）：22×22 圖示按鈕，內為 14px 目前色圓點（1px --border 外框）；點擊開關顏色面板。
 * 橡皮擦中仍顯示切回畫筆後的顏色
 */
function CurrentColor() {
  const color = useGameStore((s) => s.brush.color)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <IconButton label={colorButtonLabel(color)} pressed={open} expanded={open} buttonRef={buttonRef} onClick={() => setOpen((v) => !v)}>
        <span className="block h-[14px] w-[14px] rounded-full border border-border" style={{ backgroundColor: color }} />
      </IconButton>
      <ColorPanel open={open} close={close} buttonRef={buttonRef} />
    </>
  )
}

/**
 * 10 個預設色塊（spec §4 PALETTE）：選色即切回畫筆。
 * Epic 22（plan/palette-shades.md 決策 1、4、5）：點色塊＝立即選基本色並在下方展開色階列（再點同一色塊關閉）；
 * 目前筆色屬於某組任一色階時該組色塊為選取狀態（填色永遠是基本色）。色塊的 role／aria-label 不變（事務長腳本依賴），
 * 另加 aria-haspopup、aria-expanded；右下角 4px 小三角（--fg-muted）表示可展開。
 * 鍵盤：Enter／Space 選色並展開、↓ 展開並把焦點移到目前色那格、Esc 關閉。
 * 色階列展開期間所有色塊不顯示工具提示（決策 10）
 */
function Swatches() {
  const tool = useGameStore((s) => s.brush.tool)
  const current = useGameStore((s) => s.brush.color)
  const setBrush = useGameStore((s) => s.setBrush)
  // 展開中的組與焦點請求（↓ 每按一次加 1）；同時只有一列
  const [open, setOpen] = useState<{ group: number; focusRequest: number } | null>(null)
  const swatchRefs = useRef<(HTMLButtonElement | null)[]>([])
  // 色階列的定位錨點＝展開它的那個色塊（開啟前設定）
  const anchorRef = useRef<HTMLButtonElement | null>(null)
  const close = useCallback(() => setOpen(null), [])
  const selectedGroup = tool === 'pen' ? shadeGroupOf(current) : -1

  // 反推 HSV 寫回（灰階保留原色相；決策 3），顏色面板的把手才會在對應位置
  function pick(color: string) {
    setBrush({ color, ...hexToHsv(color, useGameStore.getState().brush.hue), tool: 'pen' })
  }

  function expand(i: number, focusRequest = 0) {
    anchorRef.current = swatchRefs.current[i] ?? null
    setOpen({ group: i, focusRequest })
  }

  function onSwatchClick(i: number, color: string) {
    pick(color)
    if (open?.group === i) close()
    else expand(i)
  }

  function onSwatchKeyDown(e: KeyboardEvent<HTMLButtonElement>, i: number, color: string) {
    if (e.key === 'Enter' || e.key === ' ') {
      // 鍵盤一律「選色並展開」（不像滑鼠再按一次是關閉）；擋掉原生 click 以免又切換一次
      e.preventDefault()
      pick(color)
      expand(i)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      expand(i, (open?.group === i ? open.focusRequest : 0) + 1)
    } else if (e.key === 'Escape' && open !== null) {
      e.preventDefault()
      close()
    }
  }

  // 列內選色：寫回 brush、關閉、焦點回色塊（鍵盤選完可接著操作工具列）
  function onShadePick(color: string) {
    const anchor = anchorRef.current
    pick(color)
    close()
    anchor?.focus({ preventScroll: true })
  }

  return (
    <div role="radiogroup" aria-label="預設顏色" className="flex items-center gap-[4px] px-1">
      {PALETTE.map((color, i) => {
        const selected = i === selectedGroup
        const expanded = open?.group === i
        const label = swatchLabel(color, i)
        return (
          <button
            key={color}
            ref={(el) => {
              swatchRefs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            aria-haspopup="true"
            aria-expanded={expanded}
            // 色階列展開期間所有色塊都不帶提示（決策 10：提示在色塊正下方、z-index 較高，會蓋住色階列）；
            // 屬性一拿掉，TooltipLayer 的 MutationObserver 就把顯示中的提示收掉。關閉後恢復
            {...(open === null ? tip(label) : {})}
            onClick={() => onSwatchClick(i, color)}
            onKeyDown={(e) => onSwatchKeyDown(e, i, color)}
            className={`relative h-4 w-4 shrink-0 cursor-pointer rounded-[2px] border border-border transition-[outline-color] duration-100 hover:outline-1 hover:outline-offset-1 hover:outline-fg-muted focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-border-focus ${
              selected ? 'outline-1 outline-offset-1 outline-fg-on-active hover:outline-fg-on-active' : ''
            }`}
            style={{ backgroundColor: color }}
          >
            <span aria-hidden="true" className="absolute right-0 bottom-0 block h-[4px] w-[4px] bg-fg-muted [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
          </button>
        )
      })}
      {open !== null && (
        <ShadeRow
          key={open.group}
          group={open.group}
          current={current}
          focusRequest={open.focusRequest}
          anchorRef={anchorRef}
          close={close}
          onPick={onShadePick}
        />
      )}
    </div>
  )
}

/** 粗細滑桿：不改變目前工具（橡皮擦也能調粗細） */
function SizeControl() {
  const size = useGameStore((s) => s.brush.size)
  const setBrush = useGameStore((s) => s.setBrush)
  return <SizeSlider value={size} onChange={(v) => setBrush({ size: v })} />
}

/**
 * 窄版「⋯」：彈出面板只放粗細滑桿（Epic 11 起色相改在顏色面板）。
 * 面板 portal 到 body、position: fixed，定位在按鈕下方；點面板外、Esc（focus 回到按鈕）、視窗縮放時關閉（useFloatingPanel）。
 */
function MoreBrushMenu() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const { onKeyDown } = useFloatingPanel(open, close, buttonRef, panelRef)

  return (
    <>
      <Separator />
      <IconButton label="更多畫筆設定（粗細）" pressed={open} expanded={open} buttonRef={buttonRef} onClick={() => setOpen((v) => !v)}>
        <EllipsisIcon />
      </IconButton>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="畫筆設定"
            onKeyDown={onKeyDown}
            className="fixed top-0 left-0 z-50 flex flex-col gap-1 rounded-[3px] border border-border bg-quickinput px-2 py-1 font-mono text-[13px] text-fg shadow-quickinput"
          >
            <div className="flex items-center gap-1">
              <span className="w-[3em] shrink-0">粗細</span>
              <SizeControl />
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

function Separator() {
  return <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-border" />
}

/** 圖示按鈕（DESIGN §6：22×22、hover 底 --bg-hover、圓角 3px；focus 外框 outset；一律有工具提示與 aria-label） */
function IconButton(props: {
  label: string
  onClick: () => void
  children: ReactNode
  pressed?: boolean
  expanded?: boolean
  disabled?: boolean
  buttonRef?: Ref<HTMLButtonElement>
}) {
  const { label, onClick, children, pressed, expanded, disabled, buttonRef } = props
  const stateProps =
    expanded !== undefined
      ? { 'aria-expanded': expanded, 'aria-haspopup': 'dialog' as const }
      : pressed !== undefined
        ? { 'aria-pressed': pressed }
        : {}
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      {...tip(label)}
      disabled={disabled}
      onClick={onClick}
      {...stateProps}
      className={`flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-[3px] transition-colors duration-100 focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-border-focus disabled:cursor-default disabled:opacity-40 ${
        pressed ? 'bg-active text-fg-on-active' : 'text-fg hover:bg-hover disabled:hover:bg-transparent'
      }`}
    >
      {children}
    </button>
  )
}
