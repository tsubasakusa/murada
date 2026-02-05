// DOM Elements
const apiKeyInput = document.getElementById('apiKey');
const toggleKeyBtn = document.getElementById('toggleKey');
const voiceSelect = document.getElementById('voiceSelect');
const speedSelect = document.getElementById('speedSelect');
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileNameDisplay = document.getElementById('fileName');
const extractingStatus = document.getElementById('extractingStatus');
const previewSection = document.getElementById('previewSection');
const questionsPreview = document.getElementById('questionsPreview');
const generateBtn = document.getElementById('generateBtn');
const resultSection = document.getElementById('resultSection');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const audioList = document.getElementById('audioList');
const downloadAllBtn = document.getElementById('downloadAllBtn');

// State
let questions = [];
let audioBlobs = [];

// Toggle API Key visibility
toggleKeyBtn.addEventListener('click', () => {
    if (apiKeyInput.type === 'password') {
        apiKeyInput.type = 'text';
        toggleKeyBtn.textContent = '🙈';
    } else {
        apiKeyInput.type = 'password';
        toggleKeyBtn.textContent = '👁';
    }
});

// File Upload Handlers
uploadArea.addEventListener('click', () => fileInput.click());

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
});

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleFile(file);
});

// Handle uploaded file
async function handleFile(file) {
    const extension = file.name.split('.').pop().toLowerCase();

    if (!['txt', 'pdf'].includes(extension)) {
        alert('請上傳 .txt 或 .pdf 文件');
        return;
    }

    // Check API Key first
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
        alert('請先輸入 OpenAI API Key');
        apiKeyInput.focus();
        return;
    }

    fileNameDisplay.textContent = `📎 ${file.name}`;
    fileNameDisplay.classList.add('show');
    extractingStatus.style.display = 'flex';
    previewSection.style.display = 'none';

    try {
        let textContent = '';

        if (extension === 'pdf') {
            textContent = await extractTextFromPDF(file);
        } else {
            textContent = await readTextFile(file);
        }

        // Use GPT to extract questions
        questions = await extractQuestionsWithGPT(apiKey, textContent);
        displayQuestions();
    } catch (error) {
        console.error('Error processing file:', error);
        alert('處理文件時發生錯誤: ' + error.message);
    } finally {
        extractingStatus.style.display = 'none';
    }
}

// Read text file
function readTextFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (e) => reject(new Error('無法讀取文件'));
        reader.readAsText(file);
    });
}

// Extract text from PDF using PDF.js
async function extractTextFromPDF(file) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    let fullText = '';

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        fullText += pageText + '\n\n';
    }

    return fullText;
}

// Use OpenAI GPT to extract questions
async function extractQuestionsWithGPT(apiKey, textContent) {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            model: 'gpt-4o',
            messages: [
                {
                    role: 'system',
                    content: `你是一個專門從考試文本中擷取題目的助手。你的任務是：
1. 從給定的文本中找出所有的考試題目（問題）
2. 只擷取題目本身，不要包含選項（A/B/C/D）
3. 保持題目的原始英文，不要翻譯
4. 如果題目有編號，保留編號
5. 返回 JSON 格式的陣列

返回格式範例：
[
  {"number": 1, "text": "What is the main topic of the conversation?"},
  {"number": 2, "text": "Where does this conversation take place?"}
]

只返回 JSON 陣列，不要有其他文字。`
                },
                {
                    role: 'user',
                    content: `請從以下考試文本中擷取所有題目（只要題目，不要選項）：\n\n${textContent}`
                }
            ],
            temperature: 0.1,
            max_tokens: 4096
        })
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error?.message || `GPT API 錯誤: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0].message.content.trim();

    // Parse JSON response
    try {
        // Remove markdown code blocks if present
        let jsonStr = content;
        if (content.startsWith('```')) {
            jsonStr = content.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
        }

        const parsed = JSON.parse(jsonStr);

        if (!Array.isArray(parsed)) {
            throw new Error('GPT 返回的不是陣列格式');
        }

        return parsed.map((q, index) => ({
            number: q.number || index + 1,
            text: q.text || q.question || ''
        })).filter(q => q.text.length > 0);
    } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Content:', content);
        throw new Error('無法解析 GPT 返回的題目資料');
    }
}

// Display parsed questions
function displayQuestions() {
    if (questions.length === 0) {
        questionsPreview.innerHTML = '<p style="color: var(--error-color);">無法解析到任何題目，請確認文件格式</p>';
        previewSection.style.display = 'block';
        generateBtn.style.display = 'none';
        return;
    }

    questionsPreview.innerHTML = questions.map((q, index) => `
        <div class="question-item editable" data-index="${index}">
            <button class="delete-btn" onclick="deleteQuestion(${index})" title="刪除此題">✕</button>
            <div class="question-number">題目 ${q.number}</div>
            <div class="question-text">${escapeHtml(q.text)}</div>
        </div>
    `).join('');

    previewSection.style.display = 'block';
    generateBtn.style.display = 'block';
    resultSection.style.display = 'none';
}

// Delete a question
function deleteQuestion(index) {
    questions.splice(index, 1);
    // Re-number questions
    questions.forEach((q, i) => {
        q.number = i + 1;
    });
    displayQuestions();
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Generate audio files
generateBtn.addEventListener('click', async () => {
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
        alert('請輸入 OpenAI API Key');
        apiKeyInput.focus();
        return;
    }

    if (!apiKey.startsWith('sk-')) {
        alert('API Key 格式不正確，應以 sk- 開頭');
        apiKeyInput.focus();
        return;
    }

    if (questions.length === 0) {
        alert('沒有題目可以產生音檔');
        return;
    }

    generateBtn.disabled = true;
    resultSection.style.display = 'block';
    audioList.innerHTML = '';
    audioBlobs = [];
    downloadAllBtn.style.display = 'none';

    const voice = voiceSelect.value;
    const speed = parseFloat(speedSelect.value);

    for (let i = 0; i < questions.length; i++) {
        const question = questions[i];
        const progress = ((i + 1) / questions.length) * 100;

        progressFill.style.width = `${progress}%`;
        progressText.textContent = `正在產生音檔 ${i + 1}/${questions.length}...`;

        // Create placeholder item
        const itemId = `audio-item-${i}`;
        audioList.innerHTML += `
            <div class="audio-item generating" id="${itemId}">
                <span class="status-icon">⏳</span>
                <div class="audio-info">
                    <div class="audio-title">題目 ${question.number}</div>
                    <div class="audio-text">${escapeHtml(question.text.substring(0, 50))}...</div>
                </div>
            </div>
        `;

        try {
            const audioBlob = await generateSpeech(apiKey, question.text, voice, speed);
            audioBlobs.push({
                number: question.number,
                blob: audioBlob,
                text: question.text
            });

            // Update item with audio player
            const audioUrl = URL.createObjectURL(audioBlob);
            const item = document.getElementById(itemId);
            item.classList.remove('generating');
            item.innerHTML = `
                <span class="status-icon">✅</span>
                <div class="audio-info">
                    <div class="audio-title">題目 ${question.number}</div>
                    <div class="audio-text">${escapeHtml(question.text.substring(0, 50))}${question.text.length > 50 ? '...' : ''}</div>
                </div>
                <audio controls src="${audioUrl}"></audio>
                <button class="download-btn" onclick="downloadAudio(${i})">下載</button>
            `;
        } catch (error) {
            console.error('Error generating speech:', error);
            const item = document.getElementById(itemId);
            item.classList.remove('generating');
            item.classList.add('error');
            item.innerHTML = `
                <span class="status-icon">❌</span>
                <div class="audio-info">
                    <div class="audio-title">題目 ${question.number}</div>
                    <div class="audio-text">${escapeHtml(question.text.substring(0, 50))}...</div>
                    <div class="error-message">${error.message}</div>
                </div>
            `;
        }
    }

    progressText.textContent = '完成！';
    generateBtn.disabled = false;

    if (audioBlobs.length > 0) {
        downloadAllBtn.style.display = 'block';
    }
});

// Call OpenAI TTS API
async function generateSpeech(apiKey, text, voice, speed) {
    const response = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            model: 'tts-1',
            input: text,
            voice: voice,
            speed: speed,
            response_format: 'mp3'
        })
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error?.message || `API 錯誤: ${response.status}`);
    }

    return await response.blob();
}

// Download single audio
function downloadAudio(index) {
    const audio = audioBlobs[index];
    if (!audio) return;

    const url = URL.createObjectURL(audio.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `question_${audio.number}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Download all as ZIP
downloadAllBtn.addEventListener('click', async () => {
    if (audioBlobs.length === 0) return;

    downloadAllBtn.disabled = true;
    downloadAllBtn.textContent = '正在打包...';

    try {
        const zip = new JSZip();

        audioBlobs.forEach(audio => {
            zip.file(`question_${audio.number}.mp3`, audio.blob);
        });

        const content = await zip.generateAsync({ type: 'blob' });

        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'listening_questions.zip';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch (error) {
        alert('打包失敗: ' + error.message);
    }

    downloadAllBtn.disabled = false;
    downloadAllBtn.textContent = '📥 下載全部音檔 (ZIP)';
});

// Make functions available globally
window.downloadAudio = downloadAudio;
window.deleteQuestion = deleteQuestion;
