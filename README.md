# 英文聽力題目音檔產生器

一個靜態網頁應用，可以將英文聽力測驗的題目文本轉換成可下載的音檔。

## 功能特色

- 🔑 安全的 API Key 輸入（資料不會被儲存或傳送到其他伺服器）
- 📄 支援 .txt 文件上傳
- 🎯 智能擷取題目（自動過濾選項 A/B/C/D）
- 🎙️ 6 種不同語音可選擇
- ⚡ 可調整語速（慢速/正常/快速）
- 🎵 即時預覽音檔
- 📥 單獨下載或打包下載全部音檔

## 使用方式

1. 開啟 `index.html`
2. 輸入您的 OpenAI API Key
3. 選擇語音和語速
4. 上傳包含題目的 .txt 文件
5. 確認題目預覽
6. 點擊「產生所有音檔」
7. 下載音檔

## 支援的題目格式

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

或其他常見格式：
- `1) Question text?`
- `Q1. Question text?`
- `第1題 Question text?`

## 技術細節

- 純靜態網頁，無需後端伺服器
- 使用 OpenAI Text-to-Speech API (tts-1 模型)
- 使用 JSZip 進行批量下載打包

## API 費用

使用 OpenAI TTS API 會產生費用，請參考 [OpenAI 定價頁面](https://openai.com/pricing)。

## 部署

這是一個純靜態網頁，可以部署到任何靜態網站託管服務：
- GitHub Pages
- Netlify
- Vercel
- 或直接在本地開啟 index.html

## 授權

MIT License
