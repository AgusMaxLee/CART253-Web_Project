/**
 * Code Puzzle Mechanic
 *
 * The center door is a closet with a laptop inside. Peeking shows
 * the laptop; shining the light opens a block of code with a few
 * small bugs (typos and missing semicolons), all drawn in the same
 * neutral color so nothing gives them away up front. Click a line:
 * guess right and it turns green and stays fixed, guess wrong and it
 * turns red and costs a sanity point. Progress (and mistakes)
 * persist even if the player leaves to deal with a threat and comes
 * back. Run out of sanity and the next trip back to the main room
 * triggers a jumpscare. Fix every bug and going back skips the
 * usual walk-away transition, unlocking a "go to sleep" button.
 */

const codeLines = [
    "let score = 0;",
    "let lives = 3",
    "let playerName = \"Alex\";",
    "let isGameOver = false;",
    "function startGame() {",
    "    scoer = 0;",
    "    lives = 3;",
    "    isGameOver = false;",
    "}",
    "function loseLife() {",
    "    lives = lives - 1",
    "    if (lives <= 0) {",
    "        isGameOver = true;",
    "    }",
    "}",
    "function addScore(points) {",
    "    score = score + ponits;",
    "}",
    "function showStatus() {",
    "    consle.log(score);",
    "    console.log(lives)",
    "}"
];

// Which line indices actually have a bug (stays constant, used to
// check whether a click guessed right)
const brokenLines = new Set([1, 5, 10, 16, 19, 20]);

// Catches a typo in the puzzle content itself (an index that doesn't
// point at a real line) instead of silently never letting it be won
for (const i of brokenLines) {
    if (i < 0 || i >= codeLines.length) {
        throw new Error(`code-puzzle: broken line index ${i} is out of range`);
    }
}

// Lines the player has already clicked, right or wrong
let fixedLines = new Set();
let wrongLines = new Set();

let sanity = 3;
const maxSanity = 3;

let laptopImg;
let puzzleSolved = false;
let puzzleFailed = false;

// Plays once on hitting 0 sanity, once on fixing every bug, and once
// on actually falling asleep
let errorSound;
let successSound;
let winSound;
const errorVolume = 0.8;
const successVolume = 0.8;
const winVolume = 0.8;

// The error buzzes a bit quicker than its recorded speed
const errorRate = 1.3;

const lineHeight = 18;
const puzzleTop = 40;
const puzzleLeft = 40;

/**
 * Loads the laptop image the center "door" shows once peeked into,
 * plus the jumpscare that plays if sanity runs out
 */
async function loadCodePuzzleAssets() {
    laptopImg = await loadImage('assets/images/Closet_Laptop.png');

    // shortcut: falls back to the idle jumpscare until this asset
    // exists, so a missing file doesn't crash the whole game's setup
    try {
        jumpscareImages.center = await loadImage('assets/images/Jumpscare_Center.gif');
        jumpscareImages.center.delay(75);
    } catch (e) {
        jumpscareImages.center = jumpscareImages.idle;
    }

    errorSound = await loadSound('assets/sounds/Error.mp3');
    errorSound.amp(errorVolume);
    errorSound.rate(errorRate);
    successSound = await loadSound('assets/sounds/Success.mp3');
    successSound.amp(successVolume);
    winSound = await loadSound('assets/sounds/Win.mp3');
    winSound.amp(winVolume);
}

/**
 * Draws the buggy code block: lines are neutral until clicked, then
 * green (guessed right) or red (guessed wrong), plus the sanity
 * count and a hint once every bug is fixed
 */
function drawCodePuzzle() {
    if (puzzleFailed) {
        drawComputerCrashed();
        return;
    }

    if (puzzleSolved) {
        drawCodeSuccess();
        return;
    }

    background(20);
    push();
    textFont('monospace');
    textAlign(LEFT, TOP);

    fill(180);
    textSize(12);
    text("Click the lines that have an error", puzzleLeft, 12);

    textSize(14);
    for (let i = 0; i < codeLines.length; i++) {
        if (fixedLines.has(i)) {
            fill(0, 255, 120);
        } else if (wrongLines.has(i)) {
            fill(255, 80, 80);
        } else {
            fill(230);
        }
        text(codeLines[i], puzzleLeft, puzzleTop + i * lineHeight);
    }

    fill(230);
    textSize(16);
    textAlign(CENTER, TOP);
    text("Sanity: " + sanity + "/" + maxSanity, width / 2, 12);

    pop();
    drawBackIndicator();
}

/**
 * Shown once sanity runs out: the screen goes black like the
 * computer crashed, with the jumpscare still waiting back at idle
 */
function drawComputerCrashed() {
    background(0);
    push();
    fill(200, 0, 0);
    textAlign(CENTER, CENTER);
    textSize(28);
    text("SYSTEM ERROR\nRestart required", width / 2, height / 2);
    pop();
    drawBackIndicator();
}

/**
 * Shown once every bug's fixed: a green "it runs" screen instead of
 * the code block, since there's nothing left to click
 */
function drawCodeSuccess() {
    background(0, 150, 0);
    push();
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(28);
    text("All bugs fixed.\nCode runs successfully.", width / 2, height / 2);
    pop();
    drawBackIndicator();
}

/**
 * Resolves a click on whichever line the player picked: fixes it if
 * it was actually broken, otherwise costs a sanity point. Already
 * resolved lines (fixed or wrong) don't do anything on another click
 */
function tryFixLineAt(y) {
    if (puzzleFailed) {
        // Already out of sanity, no more clicks can save it
        return;
    }

    const index = floor((y - puzzleTop) / lineHeight);
    if (index < 0 || index >= codeLines.length) {
        return;
    }
    if (fixedLines.has(index) || wrongLines.has(index)) {
        return;
    }

    if (brokenLines.has(index)) {
        fixedLines.add(index);
        if (fixedLines.size === brokenLines.size) {
            puzzleSolved = true;
            successSound.play();
        }
    } else {
        wrongLines.add(index);
        sanity--;
        if (sanity <= 0) {
            puzzleFailed = true;
            errorSound.play();
        }
    }
}

/**
 * The button shown over the bed (direction "back"): greyed out and
 * unclickable until the puzzle's solved
 */
function drawSleepButton() {
    const w = 260;
    const h = 60;
    const x = (width - w) / 2;
    const y = height / 2 - h / 2;

    push();
    if (puzzleSolved) {
        fill(40, 40, 80);
        stroke(255);
    } else {
        fill(80);
        stroke(150);
    }
    rect(x, y, w, h);
    noStroke();
    fill(puzzleSolved ? 255 : 180);
    textAlign(CENTER, CENTER);
    textSize(14);
    const label = puzzleSolved ? "Go to sleep" : "Can't sleep yet, I have a project due tomorrow...";
    text(label, x, y, w, h);
    pop();
}

/**
 * Whether (mx, my) landed on the sleep button
 */
function isOnSleepButton(mx, my) {
    const w = 260;
    const h = 60;
    const x = (width - w) / 2;
    const y = height / 2 - h / 2;
    return isPointInRect(mx, my, x, y, w, h);
}

/**
 * The win screen once the player's clicked "go to sleep"
 */
function drawWin() {
    image(bedImg, 0, 0, width, height);
    push();
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(32);
    text("You finished the assignment. Goodnight.", width / 2, height / 2 - 20);
    textSize(20);
    text("Time: " + formatTime(finalTime), width / 2, height / 2 + 30);
    textSize(14);
    fill(200);
    text("Click to play again", width / 2, height / 2 + 70);
    pop();
}
