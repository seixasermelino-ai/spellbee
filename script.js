let dictionary = new Set();
let gameData = {
    centerLetter: '',
    outerLetters: [],
    possibleWords: [],
    foundWords: new Set(),
    score: 0,
    isGameOver: false
};

const LETTERS_TO_REMOVE = ['k', 'w', 'y'];
const MIN_LENGTH = 4;

// Elementos do DOM
const els = {
    hive: document.getElementById('hive'),
    input: document.getElementById('current-word'),
    message: document.getElementById('message-box'),
    wordList: document.getElementById('word-list'),
    scoreVal: document.getElementById('score-val'),
    foundCount: document.getElementById('found-count'),
    btnShuffle: document.getElementById('btn-shuffle'),
    btnEnter: document.getElementById('btn-enter'),
    btnDelete: document.getElementById('btn-delete'),
    btnGiveUp: document.getElementById('btn-giveup')
};

let currentInput = "";

// 1. Inicialização: Carregar o dicionário
async function loadDictionary() {
    try {
        const response = await fetch('br-utf8.txt');
        if (!response.ok) throw new Error('Não foi possível carregar o arquivo de palavras.');
        
        const text = await response.text();
        const words = text.split(/\r?\n/);
        
        words.forEach(word => {
            const w = word.trim().toLowerCase();
            // Filtrar palavras inválidas ou muito curtas
            if (w.length >= MIN_LENGTH && /^[a-zà-úç]+$/.test(w)) {
                // Verificar letras banidas
                if (!LETTERS_TO_REMOVE.some(l => w.includes(l))) {
                    dictionary.add(w);
                }
            }
        });
        
        els.message.innerText = "Dicionário carregado!";
        startNewGame();
    } catch (error) {
        els.message.innerText = "Erro: br-utf8.txt não encontrado.";
        console.error(error);
    }
}

// 2. Lógica de Geração do Jogo
function getUniqueLetters(word) {
    return new Set(word.split(''));
}

function startNewGame() {
    // Encontrar uma "Palavra Mágica" (Pangrama de 7 letras únicas)
    const magicWords = Array.from(dictionary).filter(w => getUniqueLetters(w).size === 7);
    
    if (magicWords.length === 0) {
        els.message.innerText = "Erro: Nenhuma palavra de 7 letras encontrada.";
        return;
    }

    const baseWord = magicWords[Math.floor(Math.random() * magicWords.length)];
    const uniqueLetters = Array.from(getUniqueLetters(baseWord));
    
    // Escolher letra central
    gameData.centerLetter = uniqueLetters[Math.floor(Math.random() * uniqueLetters.length)];
    gameData.outerLetters = uniqueLetters.filter(l => l !== gameData.centerLetter);
    
    // Encontrar todas as palavras possíveis
    gameData.possibleWords = Array.from(dictionary).filter(word => {
        if (!word.includes(gameData.centerLetter)) return false;
        
        const wordLetters = word.split('');
        // Verifica se todas as letras da palavra estão no conjunto permitido
        return wordLetters.every(l => 
            l === gameData.centerLetter || gameData.outerLetters.includes(l)
        );
    });

    // Resetar estado
    gameData.foundWords.clear();
    gameData.score = 0;
    gameData.isGameOver = false;
    currentInput = "";
    
    renderGame();
    showMessage("Jogo iniciado! Encontre as palavras.");
}

// 3. Renderização
function renderGame() {
    // Atualizar placar
    els.scoreVal.innerText = gameData.score;
    els.foundCount.innerText = `${gameData.foundWords.size} / ${gameData.possibleWords.length}`;
    
    // Renderizar letras (Centro + Externas)
    els.hive.innerHTML = '';
    
    // Botão Central
    const centerBtn = createLetterBtn(gameData.centerLetter, true);
    els.hive.appendChild(centerBtn);

    // Botões Externos
    gameData.outerLetters.forEach(letter => {
        els.hive.appendChild(createLetterBtn(letter, false));
    });

    updateWordList();
    updateInputDisplay();
}

function createLetterBtn(letter, isCenter) {
    const btn = document.createElement('button');
    btn.className = `letter-btn ${isCenter ? 'center' : ''}`;
    btn.innerText = letter.toUpperCase();
    btn.onclick = () => addLetter(letter);
    return btn;
}

function updateWordList() {
    els.wordList.innerHTML = '';
    // Mostrar palavras encontradas
    Array.from(gameData.foundWords).sort().forEach(word => {
        addWordToList(word, false);
    });
}

function addWordToList(word, isMissing) {
    const li = document.createElement('li');
    li.innerText = word;
    
    // Checar se é pangrama (usa as 7 letras)
    const isPangram = getUniqueLetters(word).size === 7;
    
    if (isPangram) li.classList.add('magic');
    if (isMissing) li.classList.add('missing');
    
    els.wordList.appendChild(li);
}

function updateInputDisplay() {
    els.input.innerHTML = currentInput + '<span class="cursor"></span>';
}

function showMessage(msg, type = 'neutral') {
    els.message.innerText = msg;
    els.message.style.color = type === 'error' ? 'red' : (type === 'success' ? 'green' : '#333');
    
    setTimeout(() => {
        if(els.message.innerText === msg) els.message.innerText = '';
    }, 3000);
}

// 4. Interação
function addLetter(letter) {
    if (gameData.isGameOver) return;
    currentInput += letter.toUpperCase();
    updateInputDisplay();
}

function deleteLetter() {
    if (gameData.isGameOver) return;
    currentInput = currentInput.slice(0, -1);
    updateInputDisplay();
}

function shuffleLetters() {
    // Fisher-Yates shuffle
    for (let i = gameData.outerLetters.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [gameData.outerLetters[i], gameData.outerLetters[j]] = [gameData.outerLetters[j], gameData.outerLetters[i]];
    }
    renderGame();
}

function submitWord() {
    if (gameData.isGameOver) return;
    
    const word = currentInput.toLowerCase();
    
    if (word.length < MIN_LENGTH) {
        showMessage("Muito curta!", "error");
        shakeInput();
        return;
    }
    
    if (!word.includes(gameData.centerLetter)) {
        showMessage("Precisa da letra central!", "error");
        shakeInput();
        return;
    }
    
    if (gameData.foundWords.has(word)) {
        showMessage("Já encontrada!", "neutral");
        clearInput();
        return;
    }
    
    if (gameData.possibleWords.includes(word)) {
        // Acerto!
        gameData.foundWords.add(word);
        
        // Pontuação (Simples: 1 ponto por letra, +7 se for pangrama)
        let points = word.length;
        if (getUniqueLetters(word).size === 7) points += 7;
        
        gameData.score += points;
        
        showMessage(`+${points} pontos!`, "success");
        renderGame();
        clearInput();
    } else {
        showMessage("Palavra não aceita.", "error");
        shakeInput();
    }
}

function clearInput() {
    currentInput = "";
    updateInputDisplay();
}

function shakeInput() {
    els.input.style.transform = "translateX(5px)";
    setTimeout(() => els.input.style.transform = "translateX(-5px)", 50);
    setTimeout(() => els.input.style.transform = "translateX(0)", 100);
    setTimeout(clearInput, 500);
}

function giveUp() {
    if (confirm("Tem certeza que deseja desistir e ver todas as palavras?")) {
        gameData.isGameOver = true;
        els.btnEnter.disabled = true;
        
        // Mostrar palavras que faltaram
        const missing = gameData.possibleWords.filter(w => !gameData.foundWords.has(w));
        missing.sort().forEach(word => {
            addWordToList(word, true);
        });
        
        showMessage("Jogo encerrado.", "neutral");
    }
}

// Event Listeners de Teclado
document.addEventListener('keydown', (e) => {
    if (gameData.isGameOver) return;
    
    if (e.key === "Enter") submitWord();
    else if (e.key === "Backspace") deleteLetter();
    else if (e.key === " ") shuffleLetters(); // Espaço para embaralhar
    else if (/^[a-zA-ZçÇ]$/.test(e.key)) addLetter(e.key);
});

// Event Listeners de Botão
els.btnDelete.addEventListener('click', deleteLetter);
els.btnShuffle.addEventListener('click', shuffleLetters);
els.btnEnter.addEventListener('click', submitWord);
els.btnGiveUp.addEventListener('click', giveUp);

// Iniciar
loadDictionary();