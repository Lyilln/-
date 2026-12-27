# LIFE ∞

私人單人人生沙盒。iPhone 直向網頁，不用付費服務。

目前：第 1 步（世界時間、存檔、物品狀態）。畫面是測試用的餐桌，正式場景在第 2 步。

- `src/core/clock.js` 世界時間：現實同步、自己走、加速、暫停、離線
- `src/core/world.js` 世界狀態與動作紀錄；`stateAt()` 是之後時間回溯的底層
- `src/core/processes.js` 物品變化規則；`src/data/items.js` 物品種類
- `src/core/save.js` 存檔、備份、版本升級
- `src/npc/` 人物：人格（`data/people`）、外觀（`data/looks`）、演出分開；素材可以是靜態圖、逐幀或切格
- `src/ui/` 畫面，只照世界狀態顯示
- `npm test` 引擎檢查；`tests/saves/` 每一版的存檔樣本，更新後都要打得開

規則：玩家存檔、私人資料、API 金鑰不放進這個專案。改存檔格式一定要把 `SAVE_V` 加 1 並寫升級方式。
