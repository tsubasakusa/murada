// DOM Elements
const apiKeyInput = document.getElementById('apiKey');
const toggleKeyBtn = document.getElementById('toggleKey');
const voiceSelect = document.getElementById('voiceSelect');
const speedSelect = document.getElementById('speedSelect');
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileNameDisplay = document.getElementById('fileName');
const processingStatus = document.getElementById('processingStatus');
const stepPdf = document.getElementById('stepPdf');
const stepGpt = document.getElementById('stepGpt');
const processingDetail = document.getElementById('processingDetail');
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

// Validate API Key contains only ASCII characters (valid for HTTP headers)
function validateApiKey(apiKey) {
    if (!apiKey) {
        return '請先輸入 OpenAI API Key';
    }
    for (let i = 0; i < apiKey.length; i++) {
        if (apiKey.charCodeAt(i) > 127) {
            return 'API Key 包含無效字元（例如中文或特殊符號），請確認是否正確複製貼上';
        }
    }
    if (!apiKey.startsWith('sk-')) {
        return 'API Key 格式不正確，應以 sk- 開頭';
    }
    return null;
}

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

// Update step status
function updateStep(stepElement, status, text) {
    stepElement.classList.remove('active', 'completed');
    const iconElement = stepElement.querySelector('.step-icon');
    const textElement = stepElement.querySelector('.step-text');

    if (status === 'active') {
        stepElement.classList.add('active');
        iconElement.innerHTML = '<span class="spinner-inline"></span>';
    } else if (status === 'completed') {
        stepElement.classList.add('completed');
        iconElement.textContent = '✅';
    } else if (status === 'error') {
        stepElement.classList.add('completed');
        iconElement.textContent = '❌';
    } else {
        iconElement.textContent = '⏳';
    }

    if (text) {
        textElement.textContent = text;
    }
}

// Update processing detail
function updateDetail(text) {
    processingDetail.textContent = text;
}

// Reset processing status
function resetProcessingStatus() {
    updateStep(stepPdf, 'pending', '解析文件中...');
    updateStep(stepGpt, 'pending', 'AI 擷取聽力段落中...');
    updateDetail('');
}

// Handle uploaded file
async function handleFile(file) {
    const extension = file.name.split('.').pop().toLowerCase();

    if (!['txt', 'pdf'].includes(extension)) {
        alert('請上傳 .txt 或 .pdf 文件');
        return;
    }

    // Check API Key first
    const apiKey = apiKeyInput.value.trim();
    const apiKeyError = validateApiKey(apiKey);
    if (apiKeyError) {
        alert(apiKeyError);
        apiKeyInput.focus();
        return;
    }

    fileNameDisplay.textContent = `📎 ${file.name}`;
    fileNameDisplay.classList.add('show');

    // Show processing status
    resetProcessingStatus();
    processingStatus.style.display = 'block';
    previewSection.style.display = 'none';

    try {
        let textContent = '';

        // Step 1: Parse file
        updateStep(stepPdf, 'active', extension === 'pdf' ? '解析 PDF 文件中...' : '讀取文字文件中...');

        if (extension === 'pdf') {
            textContent = await extractTextFromPDF(file);
        } else {
            textContent = await readTextFile(file);
            updateDetail('文件讀取完成');
        }

        updateStep(stepPdf, 'completed', extension === 'pdf' ? 'PDF 解析完成' : '文字文件讀取完成');

        // Step 2: Extract questions with GPT
        updateStep(stepGpt, 'active', 'AI 正在分析並擷取聽力段落...');
        updateDetail('正在將文本發送給 GPT-4o 分析...');

        questions = await extractQuestionsWithGPT(apiKey, textContent);

        updateStep(stepGpt, 'completed', `AI 擷取完成，共找到 ${questions.length} 段`);
        updateDetail(`✨ 成功擷取 ${questions.length} 個聽力段落！`);

        // Short delay to show the success message
        await new Promise(resolve => setTimeout(resolve, 800));

        displayQuestions();
    } catch (error) {
        console.error('Error processing file:', error);

        // Update step status to show error
        if (stepPdf.classList.contains('active')) {
            updateStep(stepPdf, 'error', '文件解析失敗');
        } else if (stepGpt.classList.contains('active')) {
            updateStep(stepGpt, 'error', 'AI 擷取失敗');
        }
        updateDetail(`❌ 錯誤: ${error.message}`);

        // Keep showing error status for 3 seconds
        await new Promise(resolve => setTimeout(resolve, 3000));
        processingStatus.style.display = 'none';

        alert('處理文件時發生錯誤: ' + error.message);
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
    const totalPages = pdf.numPages;

    updateDetail(`PDF 共 ${totalPages} 頁，開始解析...`);

    for (let i = 1; i <= totalPages; i++) {
        updateDetail(`正在解析第 ${i}/${totalPages} 頁...`);
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        fullText += pageText + '\n\n';
    }

    updateDetail(`PDF 解析完成，共 ${totalPages} 頁`);
    return fullText;
}

// Use OpenAI GPT to extract listening passages
async function extractQuestionsWithGPT(apiKey, textContent) {
    let response;
    try {
        response = await fetch('https://api.openai.com/v1/chat/completions', {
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
                        content: `你是一個專門從英文聽力測驗文件中擷取聽力文章/段落的助手。你的任務是：
1. 從給定的文本中找出所有的「聽力文章」或「聽力段落」（Listening passages/scripts）
2. 這些是學生需要聽的內容，通常是對話、短文、演講、廣播等
3. 要包含段落的英文標題（如果有的話）
4. 不要包含：
   - 測驗題目（如 "What is the main idea?"、問句形式的題目）
   - 選項（A/B/C/D）
   - 教學補充說明（如詞彙解釋、文法說明、學習提示等）
   - 中文翻譯或註解
5. 保持文章的原始英文，不要翻譯
6. 如果有多個段落/對話，分開擷取
7. 返回 JSON 格式的陣列

返回格式範例：
[
  {"number": 1, "text": "Climate Change Lecture. Good morning, everyone. Welcome to today's lecture on climate change..."},
  {"number": 2, "text": "At the Library. A: Excuse me, could you tell me where the library is? B: Sure, go straight and turn left."}
]

只返回 JSON 陣列，不要有其他文字。`
                    },
                    {
                        role: 'user',
                        content: `請從以下英文聽力測驗文件中擷取所有「聽力文章/段落」，包含標題，但不要題目、選項、教學補充或翻譯：\n\n${textContent}`
                    }
                ],
                temperature: 0.1,
                max_tokens: 4096
            })
        });
    } catch (fetchError) {
        if (fetchError.message && fetchError.message.includes('ByteString')) {
            throw new Error('API 請求失敗：API Key 包含無效字元（例如中文或特殊符號），請重新檢查並貼上正確的 Key');
        }
        throw fetchError;
    }

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error?.message || `GPT API 錯誤: ${response.status}`);
    }

    updateDetail('GPT 回應中，正在解析結果...');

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
            text: q.text || q.passage || q.content || ''
        })).filter(q => q.text.length > 0);
    } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Content:', content);
        throw new Error('無法解析 GPT 返回的文章資料');
    }
}

// Display parsed passages
function displayQuestions() {
    processingStatus.style.display = 'none';

    if (questions.length === 0) {
        questionsPreview.innerHTML = '<p style="color: var(--error-color);">無法解析到任何聽力段落，請確認文件格式</p>';
        previewSection.style.display = 'block';
        generateBtn.style.display = 'none';
        return;
    }

    questionsPreview.innerHTML = questions.map((q, index) => `
        <div class="question-item editable" data-index="${index}">
            <button class="delete-btn" onclick="deleteQuestion(${index})" title="刪除此段">✕</button>
            <div class="question-number">段落 ${q.number}</div>
            <textarea class="question-textarea" data-index="${index}" rows="4">${escapeHtml(q.text)}</textarea>
        </div>
    `).join('');

    // Add event listeners for textarea changes
    document.querySelectorAll('.question-textarea').forEach(textarea => {
        textarea.addEventListener('input', (e) => {
            const index = parseInt(e.target.dataset.index);
            questions[index].text = e.target.value;
        });
    });

    previewSection.style.display = 'block';
    generateBtn.style.display = 'block';
    generateBtn.textContent = `🎵 產生所有音檔 (${questions.length} 段)`;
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
    const apiKeyError = validateApiKey(apiKey);
    if (apiKeyError) {
        alert(apiKeyError);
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
    const totalQuestions = questions.length;

    // Scroll to result section
    resultSection.scrollIntoView({ behavior: 'smooth' });

    for (let i = 0; i < totalQuestions; i++) {
        const question = questions[i];
        const progress = ((i + 1) / totalQuestions) * 100;

        progressFill.style.width = `${progress}%`;
        progressText.textContent = `正在產生音檔：第 ${i + 1} 段 / 共 ${totalQuestions} 段 (${Math.round(progress)}%)`;

        // Create placeholder item
        const itemId = `audio-item-${i}`;
        const placeholderHtml = `
            <div class="audio-item generating" id="${itemId}">
                <span class="status-icon">⏳</span>
                <div class="audio-info">
                    <div class="audio-title">段落 ${question.number} - 產生中...</div>
                    <div class="audio-text">${escapeHtml(question.text.substring(0, 60))}${question.text.length > 60 ? '...' : ''}</div>
                </div>
            </div>
        `;

        if (i === 0) {
            audioList.innerHTML = placeholderHtml;
        } else {
            audioList.insertAdjacentHTML('beforeend', placeholderHtml);
        }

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
                    <div class="audio-title">段落 ${question.number}</div>
                    <div class="audio-text">${escapeHtml(question.text.substring(0, 60))}${question.text.length > 60 ? '...' : ''}</div>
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
                    <div class="audio-title">段落 ${question.number} - 產生失敗</div>
                    <div class="audio-text">${escapeHtml(question.text.substring(0, 60))}${question.text.length > 60 ? '...' : ''}</div>
                    <div class="error-message">${error.message}</div>
                </div>
            `;
        }
    }

    const successCount = audioBlobs.length;
    const failCount = totalQuestions - successCount;

    if (failCount > 0) {
        progressText.textContent = `完成！成功 ${successCount} 段，失敗 ${failCount} 段`;
    } else {
        progressText.textContent = `🎉 全部完成！共 ${successCount} 個音檔`;
    }

    generateBtn.disabled = false;

    if (audioBlobs.length > 0) {
        downloadAllBtn.style.display = 'block';
    }
});

// Call OpenAI TTS API
async function generateSpeech(apiKey, text, voice, speed) {
    let response;
    try {
        response = await fetch('https://api.openai.com/v1/audio/speech', {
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
    } catch (fetchError) {
        if (fetchError.message && fetchError.message.includes('ByteString')) {
            throw new Error('API 請求失敗：API Key 包含無效字元（例如中文或特殊符號），請重新檢查並貼上正確的 Key');
        }
        throw fetchError;
    }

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
    a.download = `passage_${audio.number}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Download all as ZIP
downloadAllBtn.addEventListener('click', async () => {
    if (audioBlobs.length === 0) return;

    downloadAllBtn.disabled = true;
    downloadAllBtn.textContent = '📦 正在打包中...';

    try {
        const zip = new JSZip();

        audioBlobs.forEach(audio => {
            zip.file(`passage_${audio.number}.mp3`, audio.blob);
        });

        const content = await zip.generateAsync({ type: 'blob' });

        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'listening_passages.zip';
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
