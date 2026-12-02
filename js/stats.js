// stats.js — turns a finished TypingGame into the numbers shown on the results panel.

const CHARS_PER_WORD = 5; // the standard definition of a "word" for WPM
const STRUGGLED_COUNT = 5;

/**
 * @param {TypingGame} game  a finished game
 * @returns {{ wpm, accuracy, correctChars, mistakes, seconds, struggled }}
 */
export function computeStats(game) {
    const correctChars = game.keystrokes - game.mistakes;
    const minutes = game.elapsedMs() / 60000;

    const wpm = minutes > 0 ? correctChars / CHARS_PER_WORD / minutes : 0;
    const accuracy = game.keystrokes > 0 ? (correctChars / game.keystrokes) * 100 : 100;

    return {
        wpm: Math.round(wpm),
        accuracy: Math.round(accuracy * 10) / 10,
        correctChars,
        mistakes: game.mistakes,
        seconds: Math.round(minutes * 60),
        struggled: findStruggledChars(game),
    };
}

/** Characters with the most mistakes, with how often each was missed. */
function findStruggledChars(game) {
    const rows = Object.entries(game.errorsByChar).map(([char, errors]) => ({
        char,
        errors,
        attempts: game.expectedCount[char],
        rate: errors / game.expectedCount[char],
    }));

    // Most mistakes first; on a tie, the higher miss rate first.
    rows.sort((a, b) => b.errors - a.errors || b.rate - a.rate);
    return rows.slice(0, STRUGGLED_COUNT);
}

/** Make invisible characters visible in the results. */
export function displayChar(char) {
    if (char === ' ') return '␣';
    if (char === '\n') return '↵';
    return char;
}
