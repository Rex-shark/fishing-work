// 色塊色階（Epic 22）：PALETTE_SHADES（spec/architecture.md §4、spec/draw-contest/architecture.md §4；plan/palette-shades.md 決策 2）
// 色值逐字等於 plan 決策 2 的表（解析 plan 原文比對）；兩款遊戲逐字相同。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as dc from '../src/draw-contest/constants';
import * as dg from '../src/draw-guess/constants';
import * as root from '../src/index';
import * as dcEntry from '../src/draw-contest/index';

const PLAN = new URL('../../plan/palette-shades.md', import.meta.url);

/** 解析決策 2 的表：| 組名 | 色階（`#RRGGBB` 色名、…，粗體＝基本色） | → 每列 5 個色碼（依序） */
function planShades(): string[][] {
  const text = readFileSync(PLAN, 'utf8');
  const rows = [...text.matchAll(/^\s*\| (白|黑|膚色|灰|紅|橘|黃|綠|藍|紫) \| (.+) \|$/gm)];
  return rows.map((m) => [...(m[2] ?? '').matchAll(/`(#[0-9A-Fa-f]{6})`/g)].map((c) => c[1] ?? ''));
}

describe('PALETTE_SHADES（決策 2）', () => {
  const shades = dg.PALETTE_SHADES;

  it('10 組、索引與 PALETTE 對齊，每組 5 色且含該組基本色', () => {
    expect(shades).toHaveLength(dg.PALETTE.length);
    shades.forEach((group, i) => {
      expect(group, `第 ${i} 組`).toHaveLength(5);
      expect(group, `第 ${i} 組`).toContain(dg.PALETTE[i]);
    });
  });

  it('全部符合 COLOR_PATTERN 且為大寫 6 位', () => {
    for (const c of shades.flat()) {
      expect(dg.COLOR_PATTERN.test(c), c).toBe(true);
      expect(c, c).toBe(c.toUpperCase());
    }
  });

  it('50 色不重複（任一色只屬於一組，色塊選取狀態才不會兩組同亮）', () => {
    const all = shades.flat();
    expect(all).toHaveLength(50);
    expect(new Set(all).size).toBe(50);
  });

  it('與 plan/palette-shades.md 決策 2 的表逐字一致（組序、色序）', () => {
    const plan = planShades();
    expect(plan).toHaveLength(10);
    expect(shades.map((g) => [...g])).toEqual(plan);
  });

  it('兩款遊戲（我畫你猜、繪圖比賽）逐字相同，且從各自入口匯出', () => {
    expect(dc.PALETTE_SHADES.map((g) => [...g])).toEqual(shades.map((g) => [...g]));
    expect(root.PALETTE_SHADES).toBe(dg.PALETTE_SHADES);
    expect(dcEntry.PALETTE_SHADES).toBe(dc.PALETTE_SHADES);
  });
});
