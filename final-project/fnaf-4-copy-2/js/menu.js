/**
 * Menu / Intro / Restart
 *
 * The title screen, a short bit of dialogue that sets up the
 * situation before the player can actually move, and the restart
 * flow once a run ends (win or game over).
 */

// Lines shown one at a time on the intro screen, click to advance
const introLines = [
    "Ugh... I still have to finish this project.",
    "I just need to find the remaining bugs, or I won't be able to sleep...",
    "I do my best coding on the laptop, in the closet. No reason, it just feels comfortable there.",
    "Wait... did I hear something?",
    "I keep hearing footsteps. I'd better check both doors whenever I do."
];
let introIndex = 0;

// Only the very first run gets a grace period before threats can
// spawn; restarting after that skips it
let hasStartedOnce = false;
const firstRunGraceMs = 15000;

/**
 * The title screen
 */
function drawMenu() {
    image(bedImg, 0, 0, width, height);
    push();
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(40);
    text("Due Tomorrow", width / 2, height / 2 - 40);
    textSize(16);
    text("Click to start", width / 2, height / 2 + 20);
    pop();
    drawControlsHint();
    drawHowToPlayHint();
}

/**
 * A small translucent box in the bottom right listing the controls
 */
function drawControlsHint() {
    const w = 260;
    const h = 90;
    const x = width - w - 20;
    const y = height - h - 20;

    push();
    noStroke();
    fill(255, 255, 255, 20);
    rect(x, y, w, h, 8);

    fill(255, 255, 255, 220);
    textAlign(LEFT, TOP);
    textSize(14);
    text("CONTROLS", x + 14, y + 12);
    textSize(12);
    text("Click: look, peek, shine the light\nClick the bottom: back away\nSpace: close a door", x + 14, y + 36);
    pop();
}

/**
 * A small translucent box in the bottom left explaining the goal
 */
function drawHowToPlayHint() {
    const w = 260;
    const h = 60;
    const x = 20;
    const y = height - h - 20;

    push();
    noStroke();
    fill(255, 255, 255, 20);
    rect(x, y, w, h, 8);

    fill(255, 255, 255, 220);
    textAlign(LEFT, TOP);
    textSize(14);
    text("HOW TO PLAY", x + 14, y + 12);
    textSize(12);
    text("Trial and error :)", x + 14, y + 36);
    pop();
}

/**
 * The short dialogue before the game actually starts
 */
function drawIntro() {
    image(bedImg, 0, 0, width, height);
    push();
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(18);
    text(introLines[introIndex], width / 2, height / 2);

    fill(180);
    textSize(12);
    text("Click to continue", width / 2, height - 40);
    pop();
}

/**
 * Leaves the intro and actually starts the game, with the elapsed
 * timer starting from here instead of from page load
 */
function startGame() {
    gameStartTime = millis();
    threatGraceEnd = hasStartedOnce ? 0 : gameStartTime + firstRunGraceMs;
    hasStartedOnce = true;
    mode = "look";
}

/**
 * Resets every mechanic's state and goes back to the main menu,
 * called after clicking through a win or game over screen
 */
function resetGame() {
    stopAllSounds();

    threatSide = null;
    threatPhase = null;
    phaseTimer = 0;
    pendingDoom = false;
    doorClosedTimer = 0;
    doorClosedSide = "";
    jumpscareSide = "";
    gameoverTimer = 0;

    fixedLines = new Set();
    wrongLines = new Set();
    sanity = maxSanity;
    puzzleSolved = false;
    puzzleFailed = false;

    direction = "center";
    transitionTarget = "";
    transitionTimer = 0;

    finalTime = null;
    introIndex = 0;
    mode = "menu";
}
