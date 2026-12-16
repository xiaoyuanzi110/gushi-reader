let poems = [];
let currentIndex = 0;
let isStudyMode = false;
let revealIdx = 0;
let revealState = 0;
let isAudioOn = false;
let pinyinMap = {};

let readingSession = 0;
let isReading = false;

const appDiv = document.getElementById('app');
const titleDiv = document.getElementById('title');
const authorDiv = document.getElementById('author');
const contentDiv = document.getElementById('content');
const menuDiv = document.getElementById('menu');
const menuList = document.getElementById('menu-list');

// ================= 工具 =================
function getEffectName(effectData) {
    if (Array.isArray(effectData)) return effectData[0] || 'ink';
    return effectData || 'ink';
}

function escapeHtml(s) {
    return String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getTransUnits(item) {
    const t = (item.translation || '').trim();
    if (!t) return [];

    if (item.type === 'poem' || item.type === 'quote') {
        return t.split('\n').map(s => s.trim()).filter(Boolean);
    }

    const units = [];
    t.split('\n').forEach(para => {
        para = para.trim();
        if (!para) return;
        const sents = para.match(/[^。！？；]+[。！？；]?/g) || [para];
        sents.forEach(s => {
            if (s.trim()) units.push(s.trim());
        });
    });
    return units;
}

// ================= 主题与音频开关 =================
function toggleTheme() {
    if (document.body.getAttribute('data-theme') === 'light') {
        document.body.removeAttribute('data-theme');
        localStorage.setItem('theme', 'dark');
    } else {
        document.body.setAttribute('data-theme', 'light');
        localStorage.setItem('theme', 'light');
    }
}

function toggleAudio() {
    isAudioOn = !isAudioOn;
    document.body.classList.toggle('audio-on', isAudioOn);

    if (isAudioOn) {
        const eff = getEffectName(poems[currentIndex].effect);
        playAmbient(eff);
        flashAudioTip('♪ 环境音已开启：' + eff);
    } else {
        stopAmbient();
        flashAudioTip('环境音已关闭');
    }
}

// ================= 环境音合成器 =================
let audioCtx = null;
let sourceNode = null;
let gainNode = null;
let lfoNode = null;
let lfoGainNode = null;
let filterNode = null;

function createPinkNoiseBuffer() {
    const size = 2 * audioCtx.sampleRate;
    const buffer = audioCtx.createBuffer(1, size, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
    for (let i = 0; i < size; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.6;
        b6 = white * 0.115926;
    }
    return buffer;
}

function createBrownNoiseBuffer() {
    const size = 2 * audioCtx.sampleRate;
    const buffer = audioCtx.createBuffer(1, size, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < size; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 18;
    }
    return buffer;
}

function flashAudioTip(text) {
    let tip = document.getElementById('audio-tip');
    if (!tip) {
        tip = document.createElement('div');
        tip.id = 'audio-tip';
        tip.style.cssText = `
            position: fixed; right: 20px; bottom: 90px; z-index: 99;
            padding: 6px 12px; border-radius: 6px; font-size: 0.85rem;
            background: rgba(15,20,25,0.85); color: #8fb8d8;
            border: 1px solid #556070; pointer-events: none;
            transition: opacity 0.4s ease; font-family: sans-serif;
        `;
        document.body.appendChild(tip);
    }
    tip.textContent = text;
    tip.style.opacity = '1';
    clearTimeout(tip._timer);
    tip._timer = setTimeout(() => tip.style.opacity = '0', 1600);
}

function playAmbient(effect) {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    stopAmbient();

    gainNode = audioCtx.createGain();
    filterNode = audioCtx.createBiquadFilter();
    sourceNode = audioCtx.createBufferSource();
    sourceNode.loop = true;

    let useBrown = false;
    let filterType = 'lowpass';
    let filterFreq = 1000;
    let baseGain = 0.2;
    let hasLFO = false;
    let lfoFreq = 0.15;
    let lfoDepth = 250;

    switch (effect) {
        case 'rain':
            useBrown = false;
            filterType = 'highpass';
            filterFreq = 500;
            baseGain = 0.55;
            break;
        case 'water':
            useBrown = true;
            filterType = 'lowpass';
            filterFreq = 500;
            baseGain = 0.35;
            hasLFO = true;
            lfoFreq = 0.15;
            lfoDepth = 250;
            break;
        case 'wind':
            useBrown = true;
            filterType = 'bandpass';
            filterFreq = 450;
            filterNode.Q.value = 1.5;
            baseGain = 0.4;
            hasLFO = true;
            lfoFreq = 0.25;
            lfoDepth = 180;
            break;
        case 'star':
            useBrown = false;
            filterType = 'highpass';
            filterFreq = 2500;
            baseGain = 0.12;
            break;
        case 'mountain':
            useBrown = true;
            filterType = 'lowpass';
            filterFreq = 200;
            baseGain = 0.5;
            break;
        case 'petal':
            useBrown = false;
            filterType = 'lowpass';
            filterFreq = 900;
            baseGain = 0.12;
            hasLFO = true;
            lfoFreq = 0.08;
            lfoDepth = 150;
            break;
        case 'ink':
        default:
            useBrown = false;
            filterType = 'lowpass';
            filterFreq = 700;
            baseGain = 0.1;
            break;
    }

    sourceNode.buffer = useBrown ? createBrownNoiseBuffer() : createPinkNoiseBuffer();
    filterNode.type = filterType;
    filterNode.frequency.value = filterFreq;
    gainNode.gain.value = baseGain;

    sourceNode.connect(filterNode);
    filterNode.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (hasLFO) {
        lfoNode = audioCtx.createOscillator();
        lfoNode.type = 'sine';
        lfoNode.frequency.value = lfoFreq;

        lfoGainNode = audioCtx.createGain();
        lfoGainNode.gain.value = lfoDepth;

        lfoNode.connect(lfoGainNode);
        lfoGainNode.connect(filterNode.frequency);
        lfoNode.start();
    }

    sourceNode.start();
}

function stopAmbient() {
    if (lfoNode) { try { lfoNode.stop(); } catch(e){} lfoNode.disconnect(); lfoNode = null; }
    if (lfoGainNode) { lfoGainNode.disconnect(); lfoGainNode = null; }
    if (sourceNode) { try { sourceNode.stop(); } catch(e){} sourceNode.disconnect(); sourceNode = null; }
    if (filterNode) { filterNode.disconnect(); filterNode = null; }
    if (gainNode) { gainNode.disconnect(); gainNode = null; }
}

// ================= 朗读与高亮 =================
function clearReadingHighlight() {
    contentDiv.querySelectorAll('.recitable-unit.reading').forEach(el => {
        el.classList.remove('reading');
    });
}

function stopReading() {
    readingSession++;
    isReading = false;
    document.body.classList.remove('reading-mode');
    window.speechSynthesis.cancel();
    clearReadingHighlight();
}

function cleanForSpeech(text) {
    let t = text || '';
    t = t.replace(/(.)\[([a-zA-Zv]+[1-5]?)\]/g, (match, char, py) => {
        return pinyinMap[py] ? pinyinMap[py] : char;
    });
    t = t.replace(/\[[^\]]+\]/g, '');
    t = t.replace(/\n/g, '，');
    return t;
}

function startReadingFrom(index, session) {
    if (session !== readingSession) return;

    const units = Array.from(contentDiv.querySelectorAll('.recitable-unit'));
    if (index >= units.length) {
        isReading = false;
        document.body.classList.remove('reading-mode');
        clearReadingHighlight();
        return;
    }

    const unit = units[index];
    const rawText = unit.dataset.read || unit.textContent || '';
    const speechText = cleanForSpeech(rawText).trim();

    if (!speechText) {
        startReadingFrom(index + 1, session);
        return;
    }

    clearReadingHighlight();
    unit.classList.add('reading');

    const appRect = appDiv.getBoundingClientRect();
    const r = unit.getBoundingClientRect();
    if (r.top < appRect.top + 20 || r.bottom > appRect.bottom - 20) {
        unit.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }

    const utterance = new SpeechSynthesisUtterance(speechText);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.9;

    utterance.onend = () => {
        if (session !== readingSession) return;
        startReadingFrom(index + 1, session);
    };

    utterance.onerror = () => {
        if (session !== readingSession) return;
        startReadingFrom(index + 1, session);
    };

    window.speechSynthesis.speak(utterance);
}

function toggleReading() {
    if (isReading) {
        stopReading();
        return;
    }

    window.speechSynthesis.cancel();
    clearReadingHighlight();

    readingSession++;
    isReading = true;
    document.body.classList.add('reading-mode');
    startReadingFrom(0, readingSession);
}

// ================= 数据与菜单 =================
async function loadData() {
    try {
        const response = await fetch('poems.json');
        poems = await response.json();

        try {
            const pyRes = await fetch('pinyin_map.json');
            pinyinMap = await pyRes.json();
        } catch(e) {
            console.warn("未找到 pinyin_map.json，朗读时无法精准纠音。", e);
        }

        if (poems.length > 0) {
            const savedIdx = localStorage.getItem('lastPoemIndex');
            if (savedIdx !== null && savedIdx < poems.length) currentIndex = parseInt(savedIdx);
            const savedTheme = localStorage.getItem('theme');
            if (savedTheme === 'light') document.body.setAttribute('data-theme', 'light');
            buildMenu();
            renderPoem();
        }
    } catch (error) {
        titleDiv.textContent = "数据加载失败，请确保在本地服务器环境运行";
        console.error(error);
    }
}

function buildMenu() {
    poems.forEach((item, index) => {
        const li = document.createElement('li');
        li.textContent = item.title;
        li.onclick = () => {
            if (index !== currentIndex) switchPoem(index - currentIndex);
            toggleMenu(false);
        };
        menuList.appendChild(li);
    });
}

function toggleMenu(show) {
    if (show) menuDiv.classList.remove('hidden');
    else menuDiv.classList.add('hidden');
}

// ================= 背诵模式 =================
function toggleStudyMode() {
    isStudyMode = !isStudyMode;
    if (isStudyMode) {
        document.body.classList.add('study-mode');
        document.body.classList.remove('show-trans');
    } else {
        document.body.classList.remove('study-mode');
    }
    resetRevealState();
}

function resetRevealState() {
    revealIdx = 0;
    revealState = 0;
    document.querySelectorAll('.recitable-unit').forEach(u => {
        u.classList.remove('level-1', 'level-2');
    });
}

function handleSpace(e) {
    if (!isStudyMode) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();

    const units = Array.from(contentDiv.querySelectorAll('.recitable-unit'));
    if (units.length === 0) return;

    if (revealState === 2) {
        revealIdx++;
        revealState = 0;
    }

    if (revealIdx >= units.length) {
        toggleStudyMode();
        return;
    }

    const currentUnit = units[revealIdx];
    if (revealState === 0) {
        currentUnit.classList.add('level-1');
        revealState = 1;
    } else if (revealState === 1) {
        currentUnit.classList.remove('level-1');
        currentUnit.classList.add('level-2');
        revealState = 2;
    }
}

// ================= 拼音解析 =================
function convertTone(str) {
    if (!str) return '';
    str = str.replace(/v/g, 'ü');
    const match = str.match(/([a-zA-Zü]+)([1-4]?)/);
    if (!match) return str;
    let pinyin = match[1];
    let tone = parseInt(match[2]);
    if (!tone || tone === 5) return pinyin;

    const toneMarks = {
        'a': ['ā', 'á', 'ǎ', 'à'],
        'o': ['ō', 'ó', 'ǒ', 'ò'],
        'e': ['ē', 'é', 'ě', 'è'],
        'i': ['ī', 'í', 'ǐ', 'ì'],
        'u': ['ū', 'ú', 'ǔ', 'ù'],
        'ü': ['ǖ', 'ǘ', 'ǚ', 'ǜ']
    };

    let target = '';
    if (pinyin.includes('a')) target = 'a';
    else if (pinyin.includes('o')) target = 'o';
    else if (pinyin.includes('e')) target = 'e';
    else if (pinyin.includes('iu')) target = 'u';
    else if (pinyin.includes('ui')) target = 'i';
    else if (pinyin.includes('i')) target = 'i';
    else if (pinyin.includes('u')) target = 'u';
    else if (pinyin.includes('ü')) target = 'ü';

    if (target) {
        const marked = toneMarks[target][tone - 1];
        if (target === 'u' && pinyin.includes('iu')) pinyin = pinyin.replace('iu', 'i' + marked);
        else if (target === 'i' && pinyin.includes('ui')) pinyin = pinyin.replace('ui', marked + 'u');
        else pinyin = pinyin.replace(target, marked);
    }
    return pinyin;
}

function parsePinyin(text) {
    return text.replace(/(.)\[([a-zA-Zv]+[1-5]?)\]/g, (match, char, py) => {
        return `<ruby>${char}<rt>${convertTone(py)}</rt></ruby>`;
    });
}

function splitFirstPart(part) {
    if (!part) return { first: '', rest: '' };
    const match = part.match(/^(.)(\[[a-zA-Zv]+[1-5]?\])?/);
    if (match) return { first: match[0], rest: part.slice(match[0].length) };
    return { first: part.charAt(0), rest: part.slice(1) };
}

function buildFirstCharHTML(text, extraHtml = '') {
    if (!text) return '';
    const parts = text.match(/[^，、：；。！？]+[，、：；。！？]?/g) || [text];
    let combinedHtml = '';
    parts.forEach(part => {
        if (!part) return;
        const { first, rest } = splitFirstPart(part);
        combinedHtml += `<span class="f-char">${parsePinyin(first)}</span><span class="r-char">${parsePinyin(rest)}</span>`;
    });
    return `<span class="hide-in-first-char">${parsePinyin(text)}${extraHtml}</span>` +
           `<span class="show-in-first-char">${combinedHtml}<span class="r-char">${extraHtml}</span></span>`;
}

// ================= 渲染 =================
function renderPoem() {
    stopReading();

    const item = poems[currentIndex];
    titleDiv.textContent = item.title;
    authorDiv.textContent = item.author;

    appDiv.className = '';
    contentDiv.innerHTML = '';

    const transUnits = getTransUnits(item);
    let transIdx = 0;

    if (item.type === 'poem') {
        appDiv.classList.add('poem-layout');
        const lines = item.text.split('\n');
        lines.forEach(line => {
            line = line.trim();
            if (line === '') return;
            const trans = transUnits[transIdx++] || '';
            const div = document.createElement('div');
            div.className = 'poem-line recitable-unit';
            div.dataset.read = line;
            div.innerHTML =
                `<span class="orig-text">${buildFirstCharHTML(line)}</span>` +
                (trans ? `<span class="trans-line">${escapeHtml(trans)}</span>` : '');
            contentDiv.appendChild(div);
        });
        if (item.text.length > 250) appDiv.classList.add('multi-column');

    } else if (item.type === 'quote') {
        appDiv.classList.add('quote-layout');
        const lines = item.text.split('\n').map(l => l.trim()).filter(l => l);
        lines.forEach(line => {
            const trans = transUnits[transIdx++] || '';
            const div = document.createElement('div');
            div.className = 'quote-item recitable-unit';
            const match = line.match(/^(.*?)(（《[^》]+》）)$/);
            let mainText = line, sourceText = '';
            if (match) {
                mainText = match[1];
                sourceText = ' —— ' + match[2];
            }
            div.dataset.read = mainText;
            div.innerHTML =
                `<span class="orig-text">${buildFirstCharHTML(mainText, sourceText)}</span>` +
                (trans ? `<span class="trans-line">${escapeHtml(trans)}</span>` : '');
            contentDiv.appendChild(div);
        });

    } else {
        appDiv.classList.add('prose-layout');
        const paragraphs = item.text.split('\n');
        paragraphs.forEach(para => {
            para = para.trim();
            if (para === '') return;
            const div = document.createElement('div');
            div.className = 'prose-line';

            const sentences = para.match(/[^。！？；]+[。！？；]?/g) || [para];
            let innerHtml = '';
            sentences.forEach(sent => {
                if (!sent.trim()) return;
                const trans = transUnits[transIdx++] || '';
                innerHtml += `<span class="prose-sentence-wrap">` +
                    `<span class="prose-sentence recitable-unit" data-read="${sent.replace(/"/g, '&quot;')}">${buildFirstCharHTML(sent)}</span>` +
                    (trans ? `<span class="trans-line">${escapeHtml(trans)}</span>` : '') +
                    `</span>`;
            });
            div.innerHTML = innerHtml;
            contentDiv.appendChild(div);
        });
    }

    appDiv.scrollTop = 0;
    localStorage.setItem('lastPoemIndex', currentIndex);

    if (isStudyMode) resetRevealState();

    if (item.effect && window.switchEffect) {
        window.switchEffect(item.effect);
    }

    if (isAudioOn) playAmbient(getEffectName(item.effect));
}

function switchPoem(direction) {
    if (appDiv.style.opacity === '0') return;
    appDiv.style.opacity = '0';

    setTimeout(() => {
        currentIndex += direction;
        if (currentIndex < 0) currentIndex = poems.length - 1;
        if (currentIndex >= poems.length) currentIndex = 0;
        renderPoem();
        appDiv.style.opacity = '1';
    }, 500);
}

// ================= 工具栏、目录、触摸 =================
function bindToolbar() {
    const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('click', (e) => {
            e.preventDefault();
            fn();
            el.blur();
        });
    };

    bind('btn-menu', () => toggleMenu(true));
    bind('btn-prev', () => switchPoem(-1));
    bind('btn-next', () => switchPoem(1));
    bind('btn-study', () => toggleStudyMode());
    bind('btn-space', () => handleSpace());
    bind('btn-pinyin', () => document.body.classList.toggle('show-pinyin'));
    bind('btn-trans', () => {
        document.body.classList.toggle('show-trans');
        if (document.body.classList.contains('show-trans') && isStudyMode) {
            toggleStudyMode();
        }
    });
    bind('btn-read', () => toggleReading());
    bind('btn-audio', () => toggleAudio());
    bind('btn-theme', () => toggleTheme());
}

function bindMenuClose() {
    menuDiv.addEventListener('click', (e) => {
        if (e.target === menuDiv) toggleMenu(false);
    });

    const hint = document.querySelector('.menu-hint');
    if (hint) {
        hint.addEventListener('click', () => toggleMenu(false));
    }

    const btnClose = document.getElementById('btn-menu-close');
    if (btnClose) {
        btnClose.addEventListener('click', () => toggleMenu(false));
    }
}

function initTouchSwipe() {
    let startX = 0, startY = 0, startTime = 0;

    document.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startTime = Date.now();
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
        if (e.changedTouches.length !== 1) return;
        if (!menuDiv.classList.contains('hidden')) return;

        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        const dt = Date.now() - startTime;

        if (dt > 600) return;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            if (dx < 0) switchPoem(1);
            else switchPoem(-1);
        }
    }, { passive: true });
}

function initContentClick() {
    contentDiv.addEventListener('click', (e) => {
        if (!isStudyMode) return;
        const unit = e.target.closest('.recitable-unit');
        if (!unit) return;

        const units = Array.from(contentDiv.querySelectorAll('.recitable-unit'));
        const idx = units.indexOf(unit);
        if (idx < 0) return;

        unit.classList.remove('level-1');
        unit.classList.add('level-2');

        revealIdx = idx;
        revealState = 2;
    });
}

// ================= 键盘事件 =================
document.addEventListener('keydown', (e) => {
    if (!menuDiv.classList.contains('hidden')) {
        if (e.key === 'Escape') toggleMenu(false);
        return;
    }

    switch (e.key) {
        case 'ArrowLeft': switchPoem(-1); break;
        case 'ArrowRight': switchPoem(1); break;
        case 'ArrowUp': appDiv.scrollTop -= 50; e.preventDefault(); break;
        case 'ArrowDown': appDiv.scrollTop += 50; e.preventDefault(); break;

        case 'd': case 'D':
            toggleTheme();
            break;

        case 'p': case 'P':
            document.body.classList.toggle('show-pinyin');
            break;

        case 't': case 'T':
            document.body.classList.toggle('show-trans');
            if (document.body.classList.contains('show-trans') && isStudyMode) {
                toggleStudyMode();
            }
            break;

        case 'm': case 'M':
            toggleStudyMode();
            break;

        case ' ':
            handleSpace(e);
            break;

        case 'l': case 'L':
            toggleReading();
            break;

        case 'a': case 'A':
            toggleAudio();
            break;

        case 'Escape':
            toggleMenu(true);
            break;
    }
});

bindToolbar();
bindMenuClose();
initTouchSwipe();
initContentClick();
loadData();

// ================= 字体切换 =================
(function () {
    const FONTS = [
        { key: 'kai', label: '楷', title: '字体：楷体（默认）' },
        { key: 'song', label: '宋', title: '字体：宋体（小字更清晰）' },
        { key: 'hei', label: '黑', title: '字体：黑体（最清晰）' }
    ];
    const btn = document.getElementById('btn-font');
    if (!btn) return;

    let idx = FONTS.findIndex(f => f.key === localStorage.getItem('font'));
    if (idx < 0) idx = 0;

    function apply() {
        const f = FONTS[idx];
        if (f.key === 'kai') {
            document.body.removeAttribute('data-font');
        } else {
            document.body.setAttribute('data-font', f.key);
        }
        btn.textContent = f.label;
        btn.title = f.title + ' (F)';
        localStorage.setItem('font', f.key);
    }

    function next() {
        idx = (idx + 1) % FONTS.length;
        apply();
    }

    btn.addEventListener('click', (e) => {
        e.preventDefault();
        next();
        btn.blur();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'f' && e.key !== 'F') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const menu = document.getElementById('menu');
        if (menu && !menu.classList.contains('hidden')) return;
        next();
    });

    apply();
})();
