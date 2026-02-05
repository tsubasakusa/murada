// DOM Elements
const apiKeyInput = document.getElementById('apiKey');
const toggleKeyBtn = document.getElementById('toggleKey');
const voiceSelect = document.getElementById('voiceSelect');
const speedSelect = document.getElementById('speedSelect');
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileNameDisplay = document.getElementById('fileName');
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
function handleFile(file) {
    if (!file.name.endsWith('.txt')) {
        alert('請上傳 .txt 文件');
        return;
    }

    fileNameDisplay.textContent = `📎 ${file.name}`;
    fileNameDisplay.classList.add('show');

    const reader = new FileReader();
    reader.onload = (e) => {
        const content = e.target.result;
        questions = parseQuestions(content);
        displayQuestions();
    };
    reader.readAsText(file);
}

// Parse questions from text content
function parseQuestions(content) {
    const lines = content.split('\n');
    const extractedQuestions = [];
    let currentQuestion = '';
    let questionNumber = 0;

    // Common question patterns
    const questionPatterns = [
        /^(\d+)[.、)]\s*(.+)/,           // 1. Question or 1、Question or 1) Question
        /^Q(\d+)[.:]?\s*(.+)/i,          // Q1. Question or Q1: Question
        /^Question\s*(\d+)[.:]?\s*(.+)/i, // Question 1. or Question 1:
        /^第(\d+)題[.:]?\s*(.+)/,         // 第1題
        /^(\d+)\s+(.+\?)\s*$/,           // 1 What is...?
    ];

    // Option patterns to exclude
    const optionPatterns = [
        /^[A-D][.、)]\s*/i,              // A. or A、or A)
        /^\([A-D]\)\s*/i,                // (A)
        /^[A-D]:\s*/i,                   // A:
    ];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();

        if (!line) continue;

        // Skip if it's an option
        const isOption = optionPatterns.some(pattern => pattern.test(line));
        if (isOption) continue;

        // Check if it's a question
        let matched = false;
        for (const pattern of questionPatterns) {
            const match = line.match(pattern);
            if (match) {
                // Save previous question if exists
                if (currentQuestion) {
                    extractedQuestions.push({
                        number: questionNumber,
                        text: currentQuestion.trim()
                    });
                }
                questionNumber = parseInt(match[1]) || extractedQuestions.length + 1;
                currentQuestion = match[2] || '';
                matched = true;
                break;
            }
        }

        // If line contains a question mark and we have a current question, it might be continuation
        if (!matched && currentQuestion && !isOption) {
            // Check if this line is a continuation of the question
            // (doesn't start with option letter and current question doesn't end with ?)
            if (!currentQuestion.endsWith('?') && line.includes('?')) {
                currentQuestion += ' ' + line;
            } else if (!currentQuestion.endsWith('?') && !line.match(/^[A-D]/i)) {
                // Continue if question is not complete
                currentQuestion += ' ' + line;
            }
        }
    }

    // Don't forget the last question
    if (currentQuestion) {
        extractedQuestions.push({
            number: questionNumber || extractedQuestions.length + 1,
            text: currentQuestion.trim()
        });
    }

    // If no questions found with patterns, try to extract sentences ending with ?
    if (extractedQuestions.length === 0) {
        const questionSentences = content.match(/[^.!?\n]*\?/g);
        if (questionSentences) {
            questionSentences.forEach((q, index) => {
                const cleaned = q.trim();
                if (cleaned.length > 10) { // Filter out very short matches
                    extractedQuestions.push({
                        number: index + 1,
                        text: cleaned
                    });
                }
            });
        }
    }

    return extractedQuestions;
}

// Display parsed questions
function displayQuestions() {
    if (questions.length === 0) {
        questionsPreview.innerHTML = '<p style="color: var(--error-color);">無法解析到任何題目，請確認文件格式</p>';
        previewSection.style.display = 'block';
        generateBtn.style.display = 'none';
        return;
    }

    questionsPreview.innerHTML = questions.map(q => `
        <div class="question-item">
            <div class="question-number">題目 ${q.number}</div>
            <div class="question-text">${escapeHtml(q.text)}</div>
        </div>
    `).join('');

    previewSection.style.display = 'block';
    generateBtn.style.display = 'block';
    resultSection.style.display = 'none';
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

// Make downloadAudio available globally
window.downloadAudio = downloadAudio;
