// ===================== НАБОРЫ СИМВОЛОВ =====================
const CHAR_SETS = {
	uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
	lowercase: 'abcdefghijklmnopqrstuvwxyz',
	numbers: '0123456789',
	symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?/~`',
}

const AMBIGUOUS = new Set(['l', '1', 'I', 'O', '0'])

// ===================== ЭЛЕМЕНТЫ DOM =====================
const passwordInput = document.getElementById('password')
const copyBtn = document.getElementById('copyBtn')
const refreshBtn = document.getElementById('refreshBtn')
const generateBtn = document.getElementById('generateBtn')
const lengthSlider = document.getElementById('lengthSlider')
const lengthValue = document.getElementById('lengthValue')
const lengthDown = document.getElementById('lengthDown')
const lengthUp = document.getElementById('lengthUp')
const strengthFill = document.getElementById('strengthFill')
const strengthText = document.getElementById('strengthText')
const strengthTime = document.getElementById('strengthTime')
const copyIcon = document.getElementById('copyIcon')
const checkIcon = document.getElementById('checkIcon')
const toast = document.getElementById('toast')
const toastText = document.getElementById('toastText')
const historyList = document.getElementById('historyList')
const clearHistory = document.getElementById('clearHistory')

const toggles = {
	uppercase: document.getElementById('uppercase'),
	lowercase: document.getElementById('lowercase'),
	numbers: document.getElementById('numbers'),
	symbols: document.getElementById('symbols'),
}

const excludeAmbiguous = document.getElementById('excludeAmbiguous')
const requireAll = document.getElementById('requireAll')

// ===================== ИСТОРИЯ =====================
let history = JSON.parse(localStorage.getItem('pwHistory') || '[]')
renderHistory()

// ===================== КРИПТОГРАФИЧЕСКИ СТОЙКИЙ RNG =====================
function secureRandom(max) {
	const array = new Uint32Array(1)
	crypto.getRandomValues(array)
	return array[0] % max
}

function shuffleArray(arr) {
	for (let i = arr.length - 1; i > 0; i--) {
		const j = secureRandom(i + 1)
		;[arr[i], arr[j]] = [arr[j], arr[i]]
	}
	return arr
}

// ===================== ГЕНЕРАЦИЯ ПАРОЛЯ =====================
function generatePassword() {
	// Собираем пул символов
	const enabledSets = []
	for (const [key, set] of Object.entries(CHAR_SETS)) {
		if (toggles[key].checked) {
			enabledSets.push({ key, chars: set })
		}
	}

	// Проверка: хотя бы один набор включён
	if (enabledSets.length === 0) {
		showToast('⚠️ Включите хотя бы один набор символов')
		return
	}

	let pool = ''
	for (const s of enabledSets) {
		pool += s.chars
	}

	// Исключаем похожие символы
	if (excludeAmbiguous.checked) {
		pool = [...pool].filter(c => !AMBIGUOUS.has(c)).join('')
		// Также убираем из отдельных наборов
		for (const s of enabledSets) {
			s.chars = [...s.chars].filter(c => !AMBIGUOUS.has(c)).join('')
		}
	}

	if (pool.length === 0) {
		showToast('⚠️ Нет доступных символов')
		return
	}

	const length = parseInt(lengthSlider.value)

	// Если нужно обязательно по одному каждого типа
	if (
		requireAll.checked &&
		enabledSets.length > 0 &&
		length >= enabledSets.length
	) {
		const password = []
		// Гарантируем минимум по одному символу из каждого набора
		for (const s of enabledSets) {
			password.push(s.chars[secureRandom(s.chars.length)])
		}
		// Заполняем остаток случайными из общего пула
		while (password.length < length) {
			password.push(pool[secureRandom(pool.length)])
		}
		// Перемешиваем
		shuffleArray(password)
		return password.join('')
	}

	// Обычная генерация
	const password = []
	for (let i = 0; i < length; i++) {
		password.push(pool[secureRandom(pool.length)])
	}
	return password.join('')
}

// ===================== ОЦЕНКА СЛОЖНОСТИ =====================
function evaluateStrength(pw) {
	if (!pw) return { score: 0, label: '—', color: '#555570', time: '' }

	const len = pw.length
	let charsetSize = 0
	if (/[a-z]/.test(pw)) charsetSize += 26
	if (/[A-Z]/.test(pw)) charsetSize += 26
	if (/[0-9]/.test(pw)) charsetSize += 10
	if (/[^a-zA-Z0-9]/.test(pw)) charsetSize += 30

	const entropy = len * Math.log2(charsetSize || 1)

	// Время взлома (перебор 10 млрд/сек)
	const attemptsPerSecond = 1e10
	const seconds = Math.pow(2, entropy) / attemptsPerSecond
	let timeStr = ''

	if (seconds < 0.001) timeStr = 'мгновенно'
	else if (seconds < 1) timeStr = 'менее секунды'
	else if (seconds < 60) timeStr = Math.round(seconds) + ' сек'
	else if (seconds < 3600) timeStr = Math.round(seconds / 60) + ' мин'
	else if (seconds < 86400) timeStr = Math.round(seconds / 3600) + ' ч'
	else if (seconds < 3.154e7) timeStr = Math.round(seconds / 86400) + ' дн'
	else if (seconds < 3.154e9) timeStr = Math.round(seconds / 3.154e7) + ' г'
	else if (seconds < 3.154e12)
		timeStr = Math.round(seconds / 3.154e9) + ' тыс. лет'
	else if (seconds < 3.154e15)
		timeStr = Math.round(seconds / 3.154e12) + ' млн лет'
	else timeStr = '∞ (практически невозможно)'

	let score, label, color

	if (entropy < 30) {
		score = 10
		label = 'Очень слабый'
		color = '#ff1744'
	} else if (entropy < 45) {
		score = 25
		label = 'Слабый'
		color = '#ff5722'
	} else if (entropy < 60) {
		score = 50
		label = 'Средний'
		color = '#ffd600'
	} else if (entropy < 80) {
		score = 75
		label = 'Сильный'
		color = '#00c853'
	} else {
		score = 100
		label = 'Отличный'
		color = '#00e676'
	}

	return { score, label, color, time: '~' + timeStr }
}

function updateStrength(pw) {
	const { score, label, color, time } = evaluateStrength(pw)
	strengthFill.style.width = score + '%'
	strengthFill.style.background = color
	strengthText.textContent = label
	strengthText.style.color = color
	strengthTime.textContent = time
}

// ===================== ОБРАБОТЧИКИ СОБЫТИЙ =====================

// Генерация
function doGenerate() {
	const pw = generatePassword()
	if (pw) {
		passwordInput.value = pw
		updateStrength(pw)
		addToHistory(pw)
		// Анимация кнопки
		copyIcon.classList.remove('hidden')
		checkIcon.classList.add('hidden')
	}
}

generateBtn.addEventListener('click', doGenerate)
refreshBtn.addEventListener('click', doGenerate)

// Слайдер длины
lengthSlider.addEventListener('input', () => {
	lengthValue.textContent = lengthSlider.value
	if (passwordInput.value) {
		doGenerate()
	}
})

lengthDown.addEventListener('click', () => {
	lengthSlider.value = Math.max(4, parseInt(lengthSlider.value) - 1)
	lengthValue.textContent = lengthSlider.value
	if (passwordInput.value) doGenerate()
})

lengthUp.addEventListener('click', () => {
	lengthSlider.value = Math.min(64, parseInt(lengthSlider.value) + 1)
	lengthValue.textContent = lengthSlider.value
	if (passwordInput.value) doGenerate()
})

// При переключении любого тогла — перегенерировать
Object.values(toggles).forEach(t => {
	t.addEventListener('change', () => {
		if (passwordInput.value) doGenerate()
	})
})

excludeAmbiguous.addEventListener('change', () => {
	if (passwordInput.value) doGenerate()
})

requireAll.addEventListener('change', () => {
	if (passwordInput.value) doGenerate()
})

// Копирование
async function copyToClipboard(text, btn) {
	try {
		await navigator.clipboard.writeText(text)
		if (btn === copyBtn) {
			copyIcon.classList.add('hidden')
			checkIcon.classList.remove('hidden')
			setTimeout(() => {
				copyIcon.classList.remove('hidden')
				checkIcon.classList.add('hidden')
			}, 2000)
		}
		showToast('✅ Пароль скопирован в буфер обмена')
	} catch {
		// Фоллбэк
		const ta = document.createElement('textarea')
		ta.value = text
		ta.style.position = 'fixed'
		ta.style.opacity = '0'
		document.body.appendChild(ta)
		ta.select()
		document.execCommand('copy')
		document.body.removeChild(ta)
		showToast('✅ Пароль скопирован')
	}
}

copyBtn.addEventListener('click', () => {
	if (passwordInput.value) {
		copyToClipboard(passwordInput.value, copyBtn)
	} else {
		showToast('⚠️ Сначала сгенерируйте пароль')
	}
})

// ===================== ИСТОРИЯ =====================
function addToHistory(pw) {
	const now = new Date()
	const time = now.toLocaleTimeString('ru-RU', {
		hour: '2-digit',
		minute: '2-digit',
	})

	history.unshift({ pw, time })
	if (history.length > 20) history.pop()

	localStorage.setItem('pwHistory', JSON.stringify(history))
	renderHistory()
}

function renderHistory() {
	if (history.length === 0) {
		historyList.innerHTML =
			'<p class="history-empty">История пуста — сгенерируйте первый пароль</p>'
		return
	}

	historyList.innerHTML = history
		.map(
			(item, i) => `
        <div class="history-item">
            <span class="pw-text" title="${escapeHtml(item.pw)}">${escapeHtml(item.pw)}</span>
            <span class="pw-time">${item.time}</span>
            <button class="copy-small" data-index="${i}" title="Копировать">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"
                     viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
            </button>
        </div>
    `,
		)
		.join('')

	// Кнопки копирования из истории
	historyList.querySelectorAll('.copy-small').forEach(btn => {
		btn.addEventListener('click', () => {
			const idx = parseInt(btn.dataset.index)
			copyToClipboard(history[idx].pw, null)
		})
	})
}

function escapeHtml(str) {
	const div = document.createElement('div')
	div.textContent = str
	return div.innerHTML
}

clearHistory.addEventListener('click', () => {
	history = []
	localStorage.removeItem('pwHistory')
	renderHistory()
	showToast('🗑️ История очищена')
})

// ===================== УВЕДОМЛЕНИЯ =====================
let toastTimeout
function showToast(message) {
	toastText.textContent = message
	toast.classList.add('show')
	clearTimeout(toastTimeout)
	toastTimeout = setTimeout(() => {
		toast.classList.remove('show')
	}, 2500)
}

// ===================== ГОРЯЧИЕ КЛАВИШИ =====================
document.addEventListener('keydown', e => {
	// Ctrl+G / Cmd+G — сгенерировать
	if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
		e.preventDefault()
		doGenerate()
	}
	// Ctrl+Shift+C — копировать
	if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') {
		e.preventDefault()
		if (passwordInput.value) {
			copyToClipboard(passwordInput.value, copyBtn)
		}
	}
	// Ctrl+Shift+P — показать/скрыть (select-all для удобства)
	if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'P') {
		e.preventDefault()
		passwordInput.select()
	}
})
// ===================== СПРАВКА: СКРЫТЬ/ПОКАЗАТЬ =====================
const toggleHelp = document.getElementById('toggleHelp');
const shortcutsGrid = document.getElementById('shortcutsGrid');

if (toggleHelp && shortcutsGrid) {
    toggleHelp.addEventListener('click', () => {
        const isCollapsed = shortcutsGrid.classList.toggle('collapsed');
        toggleHelp.textContent = isCollapsed ? 'Развернуть' : 'Свернуть';
    });
}
