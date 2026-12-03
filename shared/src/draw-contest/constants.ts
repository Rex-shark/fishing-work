// 常數來源：spec/draw-contest/architecture.md §4「常數」表

/** 作畫時間（秒）；唯一來源，README／說明文字由此推導 */
export const DRAW_SECONDS = 120;
/** 出題期限（秒） */
export const CHOOSING_SECONDS = 60;
/** endsAt 後仍接受交卷的寬限（秒；自動交卷在途） */
export const SUBMIT_GRACE_SECONDS = 5;
/** 我出題所需在線人數 */
export const MIN_PLAYERS = 2;
/** 房間人數上限（含寬限期中的玩家）；達上限的新玩家回 ROOM_FULL */
export const MAX_PLAYERS = 50;
/** 暱稱最長（去頭尾空白後） */
export const NICKNAME_MAX = 12;
/** 題目最長 */
export const TOPIC_MAX = 20;
/** 聊天訊息最長 */
export const CHAT_MAX = 200;
/** 快照帶的聊天則數 */
export const CHAT_HISTORY = 100;
/** 每人聊天最短間隔（毫秒） */
export const CHAT_MIN_INTERVAL_MS = 300;
/** 已綁定玩家的 socket 重複 player:join 的最短間隔（毫秒；Epic 21）：不足 → RATE_LIMITED；受理時只回快照、不重送二進位事件 */
export const JOIN_MIN_INTERVAL_MS = 1000;
/** 斷線後保留玩家（總分、出題者／參賽者身分）的寬限期（秒），逾時才視為離開 */
export const RECONNECT_GRACE_SECONDS = 15;
/** 邏輯畫布尺寸（16:9）；交卷 PNG 即此尺寸 */
export const CANVAS_LOGICAL = { width: 1280, height: 720 } as const;
/**
 * 畫布預設底色（與我畫你猜一致）。
 * 繪圖比賽的畫布是每人自己的本機畫布（不中繼筆跡），此為各人畫布的預設底色
 */
export const CANVAS_BACKGROUND = '#1E1E1E';
/** 交卷 PNG 上限（bytes，2 MiB；線條畫通常 < 100 KB）；Socket.IO maxHttpBufferSize 設為此值 + 64 KiB */
export const MAX_SUBMISSION_BYTES = 2_097_152;
/** Epic 20 參考圖 JPEG 上限（bytes，2 MiB；客戶端已縮到長邊 ≤ 1280、品質 0.9，通常 100～400 KB） */
export const MAX_REFERENCE_BYTES = 2_097_152;
/** 單回合滿分 */
export const SCORE_MAX = 100;
/**
 * 評審名稱（Epic 15 評語；揭曉卡片評語行前綴）；揭曉卡片前綴、產生中文字、aria-label、說明對話框都讀它。
 * 2026-10-21 由 'メスガキ' 改為 'ミオ'（Rex 選定的評審名，只做字串替換）；
 * server 提示詞的人設不讀它，寫死在 commentary/ollamaChat.ts（雌小鬼人格不變）。
 */
export const COMMENT_PERSONA_NAME = 'ミオ';
/** 筆刷粗細下限（邏輯像素，整數；同我畫你猜） */
export const BRUSH_MIN = 1;
/** 筆刷粗細上限（邏輯像素，整數；同我畫你猜） */
export const BRUSH_MAX = 64;
/** 筆刷預設粗細（邏輯像素；同我畫你猜） */
export const BRUSH_DEFAULT = 4;
/**
 * 預設色塊（快速選色）：白、黑、膚色、灰、紅、橘、黃、綠、藍、紫；索引 0 為預設（所有主題一致，同我畫你猜）。
 * 黑與膚色緊接白：搭配可換的本機畫布底色使用。
 * 不是合法色的白名單：任意符合 COLOR_PATTERN 的色碼皆合法
 */
export const PALETTE = ['#FFFFFF', '#000000', '#FFECEA', '#9E9E9E', '#F44747', '#FF8C00', '#FFD700', '#6A9955', '#569CD6', '#C586C0'] as const;
/**
 * 色階（Epic 22，plan/palette-shades.md 決策 2）：點預設色塊時展開的同色系 5 色，索引與 PALETTE 對齊、每組由淺到深且含該組基本色。
 * 資料常數（同 PALETTE，不是主題 token）；中文色名 PALETTE_SHADE_NAMES 在客戶端 features/canvas/brush.ts。兩款遊戲逐字相同
 */
export const PALETTE_SHADES: readonly (readonly [string, string, string, string, string])[] = [
  ['#FFFFFF', '#F5F5F5', '#FFF8E1', '#FFECB3', '#E0E0E0'],
  ['#424242', '#263238', '#3E2723', '#212121', '#000000'],
  ['#FFECEA', '#FFDBAC', '#F1C27D', '#C68642', '#8D5524'],
  ['#CFD8DC', '#BDBDBD', '#9E9E9E', '#757575', '#607D8B'],
  ['#FFC1CC', '#F44747', '#E91E63', '#C62828', '#7F1D1D'],
  ['#FFD8A8', '#FFB347', '#FF8C00', '#E65100', '#8B4513'],
  ['#FFF9C4', '#FFEB3B', '#FFD700', '#FBC02D', '#B8860B'],
  ['#C8E6C9', '#8BC34A', '#6A9955', '#2E7D32', '#1B5E20'],
  ['#BBDEFB', '#4FC3F7', '#569CD6', '#1565C0', '#0D2B6B'],
  ['#E1BEE7', '#C586C0', '#9C27B0', '#6A1B9A', '#4A148C'],
];
/** 合法色碼格式（#RRGGBB）；客戶端一律正規化為大寫 6 位（同我畫你猜） */
export const COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;
