// 色階列（Epic 22，plan/palette-shades.md 決策 1、5；spec/architecture.md §6「色塊色階」）的開關與鍵盤純邏輯。
// 元件在 ShadeRow.tsx（檔名不可只差大小寫：macOS 不分大小寫，所以本檔不叫 shadeRow.ts）。
// 不依賴 React 與 DOM，方便 Vitest 測試（本專案的 Vitest 沒有 DOM 環境）。
import { PALETTE, PALETTE_SHADES } from '@fishing-work/shared/draw-contest'

/** 色階格的屬性名（值＝格子索引；方向鍵移動焦點時用來找格子） */
export const SHADE_CELL_ATTR = 'data-shade-index'

/** 每組色階的格數 */
export const SHADE_COUNT = 5

/** 色階列的開啟狀態：展開哪一組、開啟時是否把焦點移到列裡（鍵盤 ↓ 開啟才移；滑鼠點擊不移） */
export interface ShadeOpen {
  group: number
  focus: boolean
}

/**
 * 滑鼠點色塊：同一組已展開 → 關閉；否則展開該組（決策 1）。
 * 選基本色由呼叫端另外做（每次點都選，展開或關閉都一樣）。鍵盤的 Enter／Space 不走這裡（見 swatchKeyAction）
 */
export function toggleShadeRow(open: ShadeOpen | null, group: number): ShadeOpen | null {
  return open !== null && open.group === group ? null : { group, focus: false }
}

/** 色塊上按鍵的結果：新的開啟狀態、是否同時選該組基本色 */
export interface SwatchKeyResult {
  open: ShadeOpen | null
  pick: boolean
}

/**
 * 色塊上的按鍵（決策 5）：
 * - Enter／Space：選基本色並展開（一律展開、不切換收起；呼叫端在 keydown 處理並 preventDefault 擋掉原生 click，一次按鍵只觸發一次）
 * - ↓：展開該組並把焦點移到目前色那格（不選色）
 * - Esc：有展開中的色階列就關閉
 * 不處理的按鍵回 undefined（呼叫端不要 preventDefault）
 */
export function swatchKeyAction(open: ShadeOpen | null, group: number, key: string): SwatchKeyResult | undefined {
  if (key === 'Enter' || key === ' ') return { open: { group, focus: false }, pick: true }
  if (key === 'ArrowDown') return { open: { group, focus: true }, pick: false }
  if (key === 'Escape' && open !== null) return { open: null, pick: false }
  return undefined
}

/** 該組基本色（PALETTE[group]）在色階裡的位置；找不到回 0 */
export function baseShadeIndex(group: number): number {
  const i = PALETTE_SHADES[group]?.indexOf(PALETTE[group] ?? '') ?? -1
  return i < 0 ? 0 : i
}

/** 色階列開啟時可 Tab 進入、↓ 開啟時取得焦點的那格：目前筆色在這組就是它，否則是基本色（大小寫皆可） */
export function shadeFocusIndex(group: number, color: string): number {
  const i = PALETTE_SHADES[group]?.indexOf(color.toUpperCase()) ?? -1
  return i < 0 ? baseShadeIndex(group) : i
}

/**
 * 色階列內的方向鍵（決策 5）：←／→ 移動焦點（兩端循環），Home／End 到兩端。
 * 回傳新位置；不處理的按鍵回 null（Enter／Space 由按鈕原生 click 處理，Esc 由 useFloatingPanel 處理）
 */
export function shadeKeyIndex(key: string, index: number, count = SHADE_COUNT): number | null {
  switch (key) {
    case 'ArrowRight':
      return (index + 1) % count
    case 'ArrowLeft':
      return (index - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}
