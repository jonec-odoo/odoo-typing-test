// typing.js — the game itself: shows the passage, checks each typed character, runs the timer.
//
// Rules:
//  - The timer starts on the first typed character and runs for TEST_SECONDS.
//  - A wrong character does not advance the cursor; type the right one to move on.
//  - After a correct Enter, the next line's indentation is filled in automatically.
//  - The timer pauses while the typing box is not focused, and resumes when it is.

export const TEST_SECONDS = 60;

export class TypingGame {
    /**
     * @param {string} text            passage to type
     * @param {HTMLElement} passageEl  element that will hold one <span> per character
     * @param {object} callbacks       { onStart(), onTick(secondsLeft), onFinish(game) }
     */
    constructor(text, passageEl, callbacks) {
        this.text = text;
        this.callbacks = callbacks;

        this.position = 0;          // index of the next character to type
        this.currentHadError = false;
        this.started = false;
        this.finished = false;
        this.timerId = null;

        // Time is counted in runs between pauses:
        // finishedRunsMs = total of earlier runs, runningSince = start of the current run (null when paused).
        this.finishedRunsMs = 0;
        this.runningSince = null;

        // Statistics, read by stats.js
        this.keystrokes = 0;
        this.mistakes = 0;
        this.expectedCount = {};    // char -> how many keystrokes were made while it was expected
        this.errorsByChar = {};     // char -> how many of those were wrong

        this.spans = renderPassage(text, passageEl);
        this.markCurrent();
    }

    /** Handle one typed character ('\n' for Enter). */
    handleChar(typed) {
        if (this.finished) return;
        if (!this.started) this.start();
        if (this.isPaused()) this.resume();

        const expected = this.text[this.position];
        this.keystrokes++;
        this.expectedCount[expected] = (this.expectedCount[expected] || 0) + 1;

        if (typed === expected) {
            this.acceptCurrent();
        } else {
            this.rejectCurrent(expected);
        }
    }

    acceptCurrent() {
        const span = this.spans[this.position];
        span.className = this.currentHadError ? 'corrected' : 'correct';
        this.currentHadError = false;

        const wasNewline = this.text[this.position] === '\n';
        this.position++;
        if (wasNewline) this.skipIndentation();

        if (this.position >= this.text.length) {
            this.finish();
        } else {
            this.markCurrent();
        }
    }

    rejectCurrent(expected) {
        this.mistakes++;
        this.errorsByChar[expected] = (this.errorsByChar[expected] || 0) + 1;
        this.currentHadError = true;
        this.spans[this.position].className = 'current wrong';
    }

    /** Auto-indent: skip the leading spaces of the line we just moved to. */
    skipIndentation() {
        while (this.text[this.position] === ' ') {
            this.spans[this.position].className = 'skipped';
            this.position++;
        }
    }

    markCurrent() {
        const span = this.spans[this.position];
        span.className = 'current';
        span.scrollIntoView({ block: 'nearest' });
    }

    start() {
        this.started = true;
        this.resume();
        this.callbacks.onStart();
    }

    /** True once typing has begun and the test is not over yet. */
    isInProgress() {
        return this.started && !this.finished;
    }

    isPaused() {
        return this.isInProgress() && this.runningSince === null;
    }

    pause() {
        if (this.runningSince === null) return; // already paused
        this.finishedRunsMs += performance.now() - this.runningSince;
        this.runningSince = null;
        clearInterval(this.timerId);
    }

    resume() {
        if (!this.isPaused()) return;
        this.runningSince = performance.now();
        this.timerId = setInterval(() => this.tick(), 100);
    }

    tick() {
        const secondsLeft = Math.ceil(TEST_SECONDS - this.elapsedMs() / 1000);
        this.callbacks.onTick(Math.max(secondsLeft, 0));
        if (secondsLeft <= 0) this.finish();
    }

    finish() {
        this.stop();
        this.callbacks.onFinish(this);
    }

    /** Stop the timer for good without reporting results (used when switching passages). */
    stop() {
        this.pause();
        this.finished = true;
    }

    /** Milliseconds spent typing (paused time excluded), capped at the test length. */
    elapsedMs() {
        let total = this.finishedRunsMs;
        if (this.runningSince !== null) {
            total += performance.now() - this.runningSince;
        }
        return Math.min(total, TEST_SECONDS * 1000);
    }
}

/** Fill passageEl with one <span> per character and return the spans. */
function renderPassage(text, passageEl) {
    passageEl.textContent = '';
    const spans = [];
    for (const char of text) {
        const span = document.createElement('span');
        // The passage uses `white-space: pre-wrap`, so '\n' inside the span breaks the line.
        span.textContent = char === '\n' ? '↵\n' : char;
        passageEl.appendChild(span);
        spans.push(span);
    }
    return spans;
}
