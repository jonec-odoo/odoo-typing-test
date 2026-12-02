// main.js — connects the page to the passage loader, the game, and the stats.

import { loadNextDailyPassage } from './passage.js';
import { TypingGame, TEST_SECONDS } from './typing.js';
import { computeStats, displayChar } from './stats.js';

const el = {
    source: document.getElementById('source'),
    gameCard: document.getElementById('game'),
    passage: document.getElementById('passage'),
    timer: document.getElementById('timer'),
    hint: document.getElementById('hint'),
    keyInput: document.getElementById('key-input'),
    results: document.getElementById('results'),
    nextButton: document.getElementById('next-button'),
    retryButton: document.getElementById('retry-button'),
};

let currentPassage = null;
let game = null;

// ---------- Loading and starting ----------

async function nextModel() {
    game?.stop();
    el.results.hidden = true;
    el.passage.textContent = '';
    el.source.textContent = 'Loading today’s Odoo 19.0 model from GitHub…';

    try {
        currentPassage = await loadNextDailyPassage();
    } catch (error) {
        el.source.textContent = `${error.message} Check your connection and press Esc to try again.`;
        return;
    }
    renderSourceLink(currentPassage);
    startGame();
}

function startGame() {
    game?.stop();
    el.results.hidden = true;
    el.timer.textContent = TEST_SECONDS;
    el.hint.hidden = false;

    game = new TypingGame(currentPassage.text, el.passage, {
        onStart: () => { el.hint.hidden = true; },
        onTick: (secondsLeft) => { el.timer.textContent = secondsLeft; },
        onFinish: showResults,
    });
    el.keyInput.focus();
}

// ---------- Source link ----------

/** Show which daily passage this is, and a link to the class on GitHub. */
function renderSourceLink(passage) {
    el.source.textContent = `Daily test ${passage.day} (UTC) · #${passage.number} · `;
    const link = addElement(el.source, 'a', `${passage.className} · ${passage.path} on GitHub →`);
    link.href = passage.githubUrl;
    link.target = '_blank';
    link.rel = 'noopener';
}

function addElement(parent, tag, text, className = '') {
    const child = document.createElement(tag);
    child.textContent = text;
    if (className) child.className = className;
    parent.appendChild(child);
    return child;
}

// ---------- Results ----------

function showResults(finishedGame) {
    const stats = computeStats(finishedGame);

    document.getElementById('result-wpm').textContent = stats.wpm;
    document.getElementById('result-accuracy').textContent = `${stats.accuracy}%`;
    document.getElementById('result-chars').textContent =
        `${stats.correctChars} correct characters, ${stats.mistakes} mistakes in ${stats.seconds} s`;

    const list = document.getElementById('result-struggled');
    list.textContent = '';
    if (stats.struggled.length === 0) {
        addElement(list, 'li', 'No mistakes. Nicely done!');
    }
    for (const row of stats.struggled) {
        const item = addElement(list, 'li', '');
        addElement(item, 'kbd', displayChar(row.char));
        item.append(` missed ${row.errors} of ${row.attempts} times (${Math.round(row.rate * 100)}%)`);
    }

    el.results.hidden = false;
    el.nextButton.focus();
}

// ---------- Keyboard input ----------
// Printable characters arrive through the hidden <input>'s "input" event, which works with
// physical keyboards, mobile keyboards and accent/dead keys alike. Enter and Esc use keydown.

el.keyInput.addEventListener('input', () => {
    for (const char of el.keyInput.value) {
        game?.handleChar(char);
    }
    el.keyInput.value = '';
});

el.keyInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
        event.preventDefault();
        game?.handleChar('\n');
    } else if (event.key === 'Tab') {
        event.preventDefault(); // indentation is automatic; keep focus here
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') nextModel();
});

// Clicking outside the box mid-test pauses the timer and shows the "click here" overlay.
// Before the first key and after the results appear, losing focus does nothing.
el.keyInput.addEventListener('blur', () => {
    if (game?.isInProgress()) {
        game.pause();
        el.gameCard.classList.add('paused');
    }
});
el.keyInput.addEventListener('focus', () => {
    el.gameCard.classList.remove('paused');
    game?.resume();
});
el.gameCard.addEventListener('click', () => el.keyInput.focus());

el.nextButton.addEventListener('click', nextModel);
el.retryButton.addEventListener('click', startGame);

nextModel();
