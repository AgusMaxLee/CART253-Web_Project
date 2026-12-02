/**
 * FNAF 4 Mechanics
 * Agustin Maximo Lee
 *
 * A FNAF 4 style point and click. Hover left, right, or center to
 * look that way. Click to walk up and peek through that door, click
 * again to shine the light, and click the bottom of the screen to
 * back away. No controls besides the mouse, everything is just
 * swapping between a handful of images.
 *
 * Bonnie (left) and Chica (right) give themselves away with a growl
 * on whichever door they're at (shown as red debug text for now,
 * until that's an actual sound). Check that door within 10 seconds
 * or it's game over. Once there, either a whimper happens (hit
 * [space] within 3 seconds, don't shine the light) or it's silent
 * (shine the light, then [space] within 2 seconds). Closing blind
 * during a silent check looks safe for now, but it catches up once
 * you're back in the room.
 *
 * The point and click mechanic lives in point-and-click.js, and the
 * threat/reaction game mechanic lives in threat.js. This file just
 * ties the two together.
 */

"use strict";

/**
 * Creates the canvas and loads everything both mechanics need
 */
async function setup() {
    createCanvas(960, 540);

    await loadPointAndClickAssets();
    setupZones();
    await loadThreatAssets();
}

/**
 * Draws whichever screen fits the current mode
 */
function draw() {
    if (mode === "gameover") {
        drawGameOver();
        return;
    }

    if (mode === "doorClosed") {
        drawDoorClosed();
        return;
    }

    updateThreat();
    drawPointAndClick();

    if (showZoneOutlines) {
        drawZoneOutlines();
    }

    drawThreatDebug();
}

/**
 * Toggles the debug zone outlines on/off when "t" is pressed, and
 * tries to close the door when space is pressed
 */
function keyPressed() {
    if (key === 't' || key === 'T') {
        showZoneOutlines = !showZoneOutlines;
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
    if (mode === "gameover" || mode === "doorClosed") {
        return;
    }

    const clickedZone = getZoneAt(mouseX, mouseY);

    if (mode === "look") {
        direction = clickedZone;
        startTransition("peek");
    } else if (mode === "peek") {
        if (clickedZone === "back") {
            startTransition("look");
        } else if (threatPhase === "whimper" && direction === threatSide) {
            // Shining the light during a whimper is the wrong move
            triggerJumpscare(threatSide);
        } else {
            mode = "light";
            lightSound.play();

            if (threatPhase === "waitingForLight" && direction === threatSide) {
                threatPhase = "revealed";
                phaseTimer = 0;
            }
        }
    } else if (mode === "light") {
        if (clickedZone === "back") {
            startTransition("look");
        } else {
            mode = "peek";
            lightSound.play();
        }
    }
}
