# 攝像頭猜拳遊戲

這個版本已改成可部署到 GitHub Pages 的瀏覽器版。

## 使用方式

1. 開啟 `index.html` 所在的 GitHub Pages 連結。
2. 按下「開啟攝像頭」。
3. 做出石頭、布、剪刀後按「出拳」。

## 部署方式

1. 把這個資料夾的檔案推送到新的 GitHub repository。
2. 到 GitHub repository 的 `Settings -> Pages`。
3. Source 選擇 `GitHub Actions`。
4. 推送 `main` 分支後，Workflow 會自動發佈頁面。

## 注意

- GitHub Pages 只能部署靜態網站，所以原本的 `app.py` 不能直接在 Pages 上執行。
- 這個前端版本使用 MediaPipe Hands 和瀏覽器攝像頭，所以手機也可以直接開啟。
