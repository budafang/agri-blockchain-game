# 簡報產生工具

`index.html`（簡報＋遊戲）是用這裡的程式產生的，不要只改 `index.html`，否則下次重建會被蓋掉。

| 檔案 | 用途 |
|---|---|
| `build.mjs` | 以 commit `e0b8333` 的原始 52 頁簡報為底稿：換影片、加講者、依 `ORDER` 重排與刪頁、在 `BEFORE` 指定位置插入遊戲頁、重編頁碼，輸出 `index.html` 與舊檔名轉址頁 |
| `game.js`、`game.css` | 嵌進簡報的遊戲教師端（`AgriGame`） |
| `devserver.mjs` | 本機預覽：靜態檔＋用記憶體模擬 `/api/game` |
| `make_print.mjs` | 產生 PDF 用的列印版（去掉互動遊戲頁） |

```powershell
node tools/build.mjs .
```

```powershell
node tools/devserver.mjs . 8790
```

PDF（需先開 devserver）：

```powershell
node tools/make_print.mjs index.html $env:TEMP\print.html http://localhost:8790/
```

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --no-pdf-header-footer --virtual-time-budget=15000 --print-to-pdf="$env:TEMP\deck.pdf" "file:///$env:TEMP/print.html"
```

`tools/` 已列在 `.vercelignore`，不會部署到網站。
