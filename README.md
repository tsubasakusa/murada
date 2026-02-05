# 英文聽力題目音檔產生器

一個靜態網頁應用，使用 AI 智能擷取考試題目並轉換成可下載的音檔。

## 功能特色

- 🔑 安全的 API Key 輸入（資料不會被儲存或傳送到其他伺服器）
- 📄 支援 .txt 和 .pdf 文件上傳
- 🤖 使用 GPT-4o 智能擷取題目（自動過濾選項 A/B/C/D）
- 🎙️ 6 種不同語音可選擇
- ⚡ 可調整語速（慢速/正常/快速）
- ✏️ 可刪除不需要的題目
- 🎵 即時預覽音檔
- 📥 單獨下載或打包下載全部音檔

## 使用方式

1. 開啟 `index.html`（或部署後的網址）
2. 輸入您的 OpenAI API Key
3. 選擇語音和語速
4. 上傳包含題目的 .txt 或 .pdf 文件
5. AI 會自動分析並擷取題目
6. 確認題目預覽（可刪除不需要的題目）
7. 點擊「產生所有音檔」
8. 下載音檔

## 支援的文件格式

### TXT 文件
```
1. What is the main topic of the conversation?
A. Weather
B. Sports
C. Music
D. Food

2. Where does this conversation take place?
A. At a restaurant
B. At a school
C. At a hospital
D. At a store
```

### PDF 文件
- 支援各種考試題目 PDF
- AI 會自動識別並擷取題目部分

## 技術細節

- 純靜態網頁，無需後端伺服器
- 使用 PDF.js 解析 PDF 文件
- 使用 OpenAI GPT-4o 智能擷取題目
- 使用 OpenAI Text-to-Speech API (tts-1 模型) 產生音檔
- 使用 JSZip 進行批量下載打包

## API 費用

使用 OpenAI API 會產生費用：
- GPT-4o：用於擷取題目
- TTS-1：用於產生音檔

請參考 [OpenAI 定價頁面](https://openai.com/pricing)。

## 部署

這是一個純靜態網頁，可以部署到任何靜態網站託管服務：
- GitHub Pages
- Netlify
- Vercel
- 或直接在本地開啟 index.html

### GitHub Pages 部署步驟

1. 將代碼推送到 GitHub 倉庫
2. 前往倉庫設定 → Pages
3. 選擇分支和根目錄
4. 儲存後等待部署完成

## 授權

MIT License
