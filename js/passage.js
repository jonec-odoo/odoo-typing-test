// passage.js — picks today's Odoo 19.0 model (the same for everyone) and fetches its code live from GitHub.
//
// models.json lists eligible files and class names (built by tools/build_index.py).
// The code is read from the raw file on odoo/odoo, branch 19.0.

const RAW_BASE = 'https://raw.githubusercontent.com/odoo/odoo/19.0/';
const BLOB_BASE = 'https://github.com/odoo/odoo/blob/19.0/';

const PASSAGE_CHARS = 1000; // more than anyone types in one minute
const MAX_ATTEMPTS = 5;     // a file may have moved on 19.0 since models.json was built

let modelIndex = null;

// Daily sequence: passage #1, #2, #3… of today. Everyone gets the same sequence on the same day.
let currentDay = null;
let passageNumber = 0; // number of the last passage shown today

/**
 * Load the next passage of today's daily sequence.
 * Returns the passage plus { day, number }.
 */
export async function loadNextDailyPassage() {
    const index = await getModelIndex();

    const today = todayUtc();
    if (today !== currentDay) {
        currentDay = today;
        passageNumber = 0;
    }

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const number = passageNumber + attempt;
        const entry = pickEntry(index, today, number);
        try {
            const passage = await loadPassage(entry);
            passageNumber = number;
            return { ...passage, day: today, number };
        } catch (error) {
            // fetch() throws a TypeError when the network is down. Stop here instead of
            // skipping ahead, so this user stays in step with everyone else's sequence.
            if (error instanceof TypeError) throw error;
            console.warn(`Skipping ${entry.path} (${entry.class}):`, error.message);
        }
    }
    throw new Error(`Could not load a model from GitHub after ${MAX_ATTEMPTS} attempts.`);
}

/** Today's date in UTC, e.g. "2026-12-02", so the day changes at the same moment for everyone. */
function todayUtc() {
    return new Date().toISOString().slice(0, 10);
}

/** Pick the entry for passage `number` of `day`. Same day and number → same entry, on every computer. */
function pickEntry(index, day, number) {
    const seed = hashString(`${day}#${number}`);
    return index[seed % index.length];
}

/**
 * Turn a string into a whole number between 0 and 2^32 - 1 (the FNV-1a hash).
 * Tiny changes in the text ("…#1" vs "…#2") give very different numbers.
 */
function hashString(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619); // 32-bit multiply
    }
    return hash >>> 0; // read as an unsigned number
}

/**
 * Fetch one model class and return everything the page needs:
 * { text, path, className, githubUrl }
 */
async function loadPassage(entry) {
    const source = await fetchText(RAW_BASE + entry.path);
    const found = extractClass(source, entry.class);
    if (!found) {
        throw new Error(`class ${entry.class} not found in file`);
    }

    return {
        text: makePassage(found.lines),
        path: entry.path,
        className: entry.class,
        githubUrl: `${BLOB_BASE}${entry.path}#L${found.startLine}`,
    };
}

async function getModelIndex() {
    if (!modelIndex) {
        const response = await fetch('models.json');
        modelIndex = await response.json();
    }
    return modelIndex;
}

async function fetchText(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`);
    }
    return response.text();
}

/**
 * Find `class <className>(` and return its lines up to the next unindented line.
 * Returns { lines, startLine } (startLine is 1-based, for the GitHub link) or null.
 */
function extractClass(source, className) {
    const allLines = source.split('\n');
    const start = allLines.findIndex((line) => line.startsWith(`class ${className}(`));
    if (start === -1) {
        return null;
    }

    let end = start + 1;
    while (end < allLines.length && isInsideClass(allLines[end])) {
        end++;
    }
    return { lines: allLines.slice(start, end), startLine: start + 1 };
}

function isInsideClass(line) {
    const isBlank = line.trim() === '';
    const isIndented = line.startsWith(' ') || line.startsWith('\t');
    return isBlank || isIndented;
}

/**
 * Turn class lines into the text to type: whole lines up to PASSAGE_CHARS,
 * no trailing spaces, no double blank lines, and stop before any non-ASCII line
 * (characters like "é" or "→" are not on every keyboard).
 */
function makePassage(classLines) {
    const kept = [];
    let length = 0;

    for (const rawLine of classLines) {
        const line = rawLine.trimEnd();
        const previousIsBlank = kept.length > 0 && kept[kept.length - 1] === '';

        if (/[^\x00-\x7F]/.test(line)) break;
        if (line === '' && previousIsBlank) continue;
        if (length + line.length > PASSAGE_CHARS && kept.length > 0) break;

        kept.push(line);
        length += line.length + 1; // +1 for the newline
    }

    while (kept.length > 0 && kept[kept.length - 1] === '') {
        kept.pop();
    }
    return kept.join('\n');
}
