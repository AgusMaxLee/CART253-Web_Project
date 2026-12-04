/**
 * Code Puzzle Mechanic
 *
 * The center door is a closet with a laptop inside. Peeking shows
 * the laptop; shining the light opens a block of code with a few
 * small bugs (typos and missing semicolons). Click a broken line to
 * fix it. Progress persists even if the player leaves to deal with
 * a threat and comes back. Once every line is fixed, going back
 * skips the usual walk-away transition and a "go to sleep" button
 * appears in the main room, which wins the game.
 */

const codeLines = [
    "let score = 0;",
    "let lives = 3",
    "let playerName = \"Alex\";",
    "function startGame() {",
    "    scoer = 0;",
    "    lives = 3;",
    "}",
    "function showLives() {",
    "    console.log(lives)",
    "}",
    "if (lives > 0) {",
    "    consle.log(\"alive\");",
    "}",
    "startGame();"
];

// Which line indices still have a bug, removed as the player fixes them
let brokenLines = new Set([1, 4, 8, 11]);

// Catches a typo in the puzzle content itself (an index that doesn't
// point at a real line) instead of silently never letting it be won
for (const i of brokenLines) {
    if (i < 0 || i >= codeLines.length) {
        throw new Error(`code-puzzle: broken line index ${i} is out of range`);
    }
}

let laptopImg;
let puzzleSolved = false;
let canSleep = false;

const lineHeight = 26;
const puzzleTop = 60;
const puzzleLeft = 40;

/**
 * Loads the laptop image the center "door" shows once peeked into
 */
async function loadCodePuzzleAssets() {
    laptopImg = await loadImage('assets/images/Closet_Laptop.png');
}

/**
 * Draws the buggy code block, broken lines in red and fixed ones in
 * green, plus a hint once every line is fixed
 */
function drawCodePuzzle() {
    background(20);
    push();
    textFont('monospace');
    textSize(18);
    textAlign(LEFT, TOP);

    for (let i = 0; i < codeLines.length; i++) {
        if (brokenLines.has(i)) {
            fill(255, 80, 80);
        } else {
            fill(0, 255, 120);
        }
        text(codeLines[i], puzzleLeft, puzzleTop + i * lineHeight);
    }

    if (puzzleSolved) {
        fill(255);
        textSize(20);
        text("All fixed. Go back to bed.", puzzleLeft, puzzleTop + codeLines.length * lineHeight + 20);
    }
    pop();
}

/**
 * Fixes whichever line the player clicked, if it's still broken
 */
function tryFixLineAt(y) {
    const index = floor((y - puzzleTop) / lineHeight);
    if (!brokenLines.has(index)) {
        return;
    }
    brokenLines.delete(index);
    if (brokenLines.size === 0) {
        puzzleSolved = true;
    }
}

/**
 * The button that appears in the main room once the puzzle's solved
 */
function drawSleepButton() {
    const w = 200;
    const h = 60;
    const x = (width - w) / 2;
    const y = height / 2 - h / 2;

    push();
    fill(40, 40, 80);
    stroke(255);
    rect(x, y, w, h);
    noStroke();
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(20);
    text("Go to sleep", x + w / 2, y + h / 2);
    pop();
}

/**
 * Whether (mx, my) landed on the sleep button
 */
function isOnSleepButton(mx, my) {
    const w = 200;
    const h = 60;
    const x = (width - w) / 2;
    const y = height / 2 - h / 2;
    return isPointInRect(mx, my, x, y, w, h);
}

/**
 * The win screen once the player's clicked "go to sleep"
 */
function drawWin() {
    background(10, 10, 40);
    push();
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(32);
    text("You finished the assignment. Goodnight.", width / 2, height / 2);
    pop();
}
