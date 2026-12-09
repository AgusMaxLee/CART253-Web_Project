/**
 * Due Tomorrow
 * Agustin Maximo Lee
 *
 * It's the night before an assignment is due, and there's no
 * sleeping until the code actually runs. Running on no sleep and too
 * much stress starts turning the player's own mind against them.
 * Hover left, right, or center to look that way, click to walk up
 * and peek through that door, click again to shine the light, and
 * click the bottom of the screen to back away. No controls besides
 * the mouse, everything is just swapping between a handful of
 * images.
 *
 * A demon can show up at the left or right door at any time, giving
 * itself away with a growl. Check that door within 15 seconds or
 * it's game over. Once there, either a whimper happens (hit [space]
 * within 3 seconds, don't shine the light) or it's silent (shine the
 * light, then [space] within 2 seconds). Closing blind during a
 * silent check looks safe for now, but it catches up once you're
 * back in the room.
 *
 * The center door is a closet with a laptop instead of a demon:
 * shine the light to open a block of buggy code, click the broken
 * lines to fix them, then go back to bed and click "go to sleep" to
 * finally win.
 *
 * The point and click mechanic lives in point-and-click.js, the
 * threat/reaction game mechanic lives in threat.js, and the code
 * puzzle mechanic lives in code-puzzle.js. This file just ties them
 * together.
 */

"use strict";

// Set once the player wins, so the win screen shows a frozen time
// instead of one that keeps ticking up
let finalTime = null;

// When the actual game (not the menu or intro dialogue) started,
// so the elapsed timer doesn't count time spent reading the intro
let gameStartTime = 0;

/**
 * Formats milliseconds as "m:ss"
 */
function formatTime(ms) {
    const totalSeconds = floor(ms / 1000);
    const minutes = floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return minutes + ":" + (seconds < 10 ? "0" : "") + seconds;
}

/**
 * Cuts off every sound currently playing, so switching states never
 * lets two sounds bleed into each other. The footsteps aren't included:
 * it's meant to persist across states and only stops once the
 * player actually reaches a door (see advanceTransition and the
 * instant bed entry in mousePressed)
 */
function stopAllSounds() {
    stepsSound.stop();
    doorSound.stop();
    lightSound.stop();
    whimperSound.stop();
    doorClosedSound.stop();
    jumpscareSound.stop();
    errorSound.stop();
    successSound.stop();
    winSound.stop();
}

/**
 * The running game clock, top right corner
 */
function drawElapsedTimer() {
    const w = 160;
    const h = 60;
    const x = width - w;
    const y = 0;

    push();
    noStroke();
    fill(0);
    rect(x, y, w, h);
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(32);
    text(formatTime(millis() - gameStartTime), x + w / 2, y + h / 2);
    pop();
}

/**
 * Creates the canvas and loads everything both mechanics need
 */
async function setup() {
    createCanvas(960, 540);

    await loadPointAndClickAssets();
    setupZones();
    await loadThreatAssets();
    await loadCodePuzzleAssets();
}

/**
 * Draws whichever screen fits the current mode
 */
function draw() {
    if (mode === "menu") {
        drawMenu();
        return;
    }

    if (mode === "intro") {
        drawIntro();
        return;
    }

    if (mode === "gameover") {
        drawGameOver();
        return;
    }

    if (mode === "win") {
        drawWin();
        return;
    }

    if (mode === "doorClosed") {
        drawDoorClosed();
        return;
    }

    updateThreat();
    drawPointAndClick();
    drawElapsedTimer();

    if (debugMode) {
        drawZoneOutlines();
        drawThreatDebug();
    }
}

/**
 * Toggles debug mode on/off when "t" is pressed, and tries to close
 * the door when space is pressed
 */
function keyPressed() {
    if (key === 't' || key === 'T') {
        debugMode = !debugMode;
    }

    if (key === ' ') {
        closeDoor();
    }
}

/**
 * Handles a click depending on the current mode: enters a peek from
 * look, exits back to look from the bottom zone, or toggles the
 * light (unless that would mean shining it during a whimper)
 */
function mousePressed() {
    if (mode === "menu") {
        mode = "intro";
        introIndex = 0;
        return;
    }

    if (mode === "intro") {
        introIndex++;
        if (introIndex >= introLines.length) {
            startGame();
        }
        return;
    }

    if (mode === "gameover" || mode === "win") {
        resetGame();
        return;
    }

    if (mode === "doorClosed") {
        return;
    }

    if (direction === "back" && (mode === "peek" || mode === "light") &&
        puzzleSolved && isOnSleepButton(mouseX, mouseY)) {
        stopAllSounds();
        footstepsSound.stop();
        mode = "win";
        finalTime = millis() - gameStartTime;
        winSound.play();
        return;
    }

    const clickedZone = getZoneAt(mouseX, mouseY);

    if (mode === "look") {
        direction = clickedZone;
        if (direction === "back") {
            // The bed is right there, no need to walk up to it.
            // Footsteps keep playing: the bed isn't a threat door
            stopAllSounds();
            mode = "peek";
        } else {
            startTransition("peek");
        }
    } else if (mode === "peek") {
        if (clickedZone === "back") {
            if (direction === "back") {
                stopAllSounds();
                mode = "look";
            } else {
                if (threatPhase === "waitingForLight" && direction === threatSide) {
                    // Walked away from a silent threat instead of
                    // shining the light or closing on it: looks safe
                    // for now, but it catches up once we're back in
                    // the room
                    pendingDoom = true;
                    threatSide = null;
                    threatPhase = null;
                }
                startTransition("look");
            }
        } else if (direction === "back") {
            // No light state for the bed: peeking already shows it
            // lit, there's nothing else to do here
        } else if (threatPhase === "whimper" && direction === threatSide) {
            // Shining the light during a whimper is the wrong move
            triggerJumpscare(threatSide);
        } else {
            stopAllSounds();
            mode = "light";
            lightSound.play();

            if (threatPhase === "waitingForLight" && direction === threatSide) {
                threatPhase = "revealed";
                phaseTimer = 0;
            }
        }
    } else if (mode === "light") {
        if (clickedZone === "back") {
            if (direction === "center" && puzzleSolved) {
                // Puzzle's done: no need to walk away slowly
                stopAllSounds();
                mode = "look";
            } else {
                startTransition("look");
            }
        } else if (direction === "center") {
            tryFixLineAt(mouseY);
        } else {
            stopAllSounds();
            mode = "peek";
            lightSound.play();
        }
    }
}
