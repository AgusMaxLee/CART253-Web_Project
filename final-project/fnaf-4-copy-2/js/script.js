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
 */

"use strict";

// The four directions, in a fixed order that matches every image array below
const directions = ["left", "center", "right", "back"];

// One array per set of images, each lined up with the directions
// array above (look has no "back" image, so it just repeats the
// centre one)
let lookImages = [];
let peekImages = [];
let lightImages = [];

// Shown briefly while switching between look and peek
let transitionImg;

// An array of screen regions, each one a clickable/hoverable zone
let zones = [];

// Whether the debug zone outlines are currently visible (press "t" to toggle)
let showZoneOutlines = false;

// Footsteps while transitioning, the door opening once a peek
// begins, and the light switch toggling on/off
let stepsSound;
let doorSound;
let lightSound;

// Which overall mode we're in ("look", "transitioning", "peek", or
// "light"), and which direction we last clicked into
let mode = "look";
let direction = "center";

// Used while mode is "transitioning": where we're headed ("peek" or
// "look"), and how long we've been transitioning for
let transitionTarget = "";
let transitionTimer = 0;
const transitionDuration = 60;

// Which door (if any) has a threat, and what stage that encounter is
// in: "growling" (not checked yet), "whimper" (listen and close
// blind), "waitingForLight" (safe to check with the light), or
// "revealed" (light's shown it, close before time runs out)
let threatSide = null;
let threatPhase = null;
let phaseTimer = 0;

// How long the player has before each phase becomes a jumpscare
const idleTimeoutFrames = 600;
const whimperWindowFrames = 120;
const revealWindowFrames = 60;

// Set when the player closes the door blind during a silent check
// without shining the light first: looks fine right now, but it
// catches up once they're back in the main room
let pendingDoom = false;

// Shown briefly after a successful close, and which side it's for
let doorClosedTimer = 0;
const doorClosedDuration = 45;
let doorClosedSide = "";

// Which jumpscare to show ("left", "right", or "idle"), and how long
// its gif has been playing before cutting to a solid red screen
let jumpscareSide = "";
let gameoverTimer = 0;
const jumpscareGifDuration = 60;

// The reveal, door-closed, and jumpscare images, keyed by side
// instead of using the directions array like the others
let revealImages = {};
let doorClosedImages = {};
let jumpscareImages = {};

/**
 * Creates the canvas and loads every image
 */
async function setup() {
    createCanvas(960, 540);

    const lookCenterImg = await loadImage('assets/images/Look_Center.png');
    lookImages = [
        await loadImage('assets/images/Look_Left.png'),
        lookCenterImg,
        await loadImage('assets/images/Look_Right.png'),
        lookCenterImg
    ];

    peekImages = [
        await loadImage('assets/images/Peek_Left.png'),
        await loadImage('assets/images/Peek_Center.png'),
        await loadImage('assets/images/Peek_Right.png'),
        await loadImage('assets/images/Peek_Back.png')
    ];

    lightImages = [
        await loadImage('assets/images/Light_Left.png'),
        await loadImage('assets/images/Light_Center.png'),
        await loadImage('assets/images/Light_Right.png'),
        await loadImage('assets/images/Light_Back.png')
    ];

    transitionImg = await loadImage('assets/images/Transition.png');

    stepsSound = await loadSound('assets/sounds/Steps.mp3');
    doorSound = await loadSound('assets/sounds/Door_Open.mp3');
    lightSound = await loadSound('assets/sounds/Light.mp3');

    revealImages.left = await loadImage('assets/images/Bonnie_Far.png');
    revealImages.right = await loadImage('assets/images/Chica_Far.png');

    doorClosedImages.left = await loadImage('assets/images/Door_Closed_Left.png');
    doorClosedImages.right = await loadImage('assets/images/Door_Closed_Right.png');

    jumpscareImages.left = await loadImage('assets/images/Jumpscare_Bonnie.gif');
    jumpscareImages.right = await loadImage('assets/images/Jumpscare_Chica.gif');
    jumpscareImages.idle = await loadImage('assets/images/Jumpscare_Idle.gif');
    jumpscareImages.idle.delay(20);

    // The bottom strip is "back", checked first so it takes priority
    // over the left/right/center zones in the corners. Each one is a
    // rectangle: x, y is its top-left corner, w, h is its size
    const backHeight = 100;
    zones = [
        { name: "back", x: 0, y: height - backHeight, w: width, h: backHeight },
        { name: "left", x: 0, y: 0, w: width / 3, h: height - backHeight },
        { name: "right", x: width * 2 / 3, y: 0, w: width / 3, h: height - backHeight },
        { name: "center", x: width / 3, y: 0, w: width / 3, h: height - backHeight }
    ];
}

/**
 * Draws whichever image matches the current mode and direction
 */
function draw() {
    if (mode === "gameover") {
        if (gameoverTimer >= jumpscareGifDuration) {
            background(200, 0, 0);
        } else {
            image(jumpscareImages[jumpscareSide], 0, 0, width, height);
        }
        gameoverTimer++;
        return;
    }

    if (mode === "doorClosed") {
        drawDoorClosed();
        return;
    }

    updateThreat();

    if (mode === "look") {
        // "back" has no look image, so fall back to the centre one
        const hoverZone = getZoneAt(mouseX, mouseY);
        direction = (hoverZone === "back") ? "center" : hoverZone;
        image(getImageForDirection(lookImages, direction), 0, 0, width, height);
    } else if (mode === "transitioning") {
        image(transitionImg, 0, 0, width, height);
        advanceTransition();
    } else if (mode === "peek") {
        image(getImageForDirection(peekImages, direction), 0, 0, width, height);
    } else if (mode === "light") {
        if (threatPhase === "revealed" && direction === threatSide) {
            image(revealImages[direction], 0, 0, width, height);
        } else {
            image(getImageForDirection(lightImages, direction), 0, 0, width, height);
        }
    }

    if (showZoneOutlines) {
        drawZoneOutlines();
    }

    drawThreatDebug();
}

/**
 * Temporary on-screen stand-in for the growl/whimper audio: shows
 * which side and phase the current threat is in, since there's no
 * sound yet to tell the player
 */
function drawThreatDebug() {
    if (threatPhase === null) {
        return;
    }

    push();
    noStroke();
    fill(255, 0, 0);
    textAlign(LEFT, TOP);
    textSize(24);
    text(threatSide.toUpperCase() + ": " + threatPhase, 20, 20);
    pop();
}

/**
 * Shows the door-closed image for a moment, then walks back to look
 * like normal (same transition and footstep sound as backing away
 * from any door)
 */
function drawDoorClosed() {
    image(doorClosedImages[doorClosedSide], 0, 0, width, height);

    doorClosedTimer++;
    if (doorClosedTimer >= doorClosedDuration) {
        startTransition("look");
    }
}

/**
 * Draws every zone's rectangle outline and name, so all 4 regions
 * (including back) are visible on screen for testing
 */
function drawZoneOutlines() {
    push();
    noFill();
    stroke(255, 0, 0);
    strokeWeight(2);
    textAlign(CENTER, CENTER);
    textSize(16);

    for (let i = 0; i < zones.length; i++) {
        const zone = zones[i];
        rect(zone.x, zone.y, zone.w, zone.h);
        noStroke();
        fill(255, 0, 0);
        text(zone.name, zone.x + zone.w / 2, zone.y + zone.h / 2);
        noFill();
        stroke(255, 0, 0);
    }

    pop();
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
 * Either starts a new threat at random, or counts down whichever
 * phase the current one is in and jumpscares the player if it runs
 * out ("waitingForLight" has no deadline, the player can take their
 * time deciding whether to shine the light or close blind)
 */
function updateThreat() {
    if (threatPhase === null) {
        if (mode === "look" && random() < 0.01) {
            spawnThreat();
        }
        return;
    }

    phaseTimer++;

    if (threatPhase === "growling" && phaseTimer >= idleTimeoutFrames) {
        triggerJumpscare("idle");
    } else if (threatPhase === "whimper" && phaseTimer >= whimperWindowFrames) {
        triggerJumpscare(threatSide);
    } else if (threatPhase === "revealed" && phaseTimer >= revealWindowFrames) {
        triggerJumpscare(threatSide);
    }
}

/**
 * Starts a threat growling at a random door, panned hard to that side
 */
function spawnThreat() {
    threatSide = random(["left", "right"]);
    threatPhase = "growling";
    phaseTimer = 0;
}

/**
 * Called once the player actually arrives at the door with the
 * threat: randomly decides if it whimpers or stays silent
 */
function rollEncounter() {
    phaseTimer = 0;

    if (random() < 0.5) {
        threatPhase = "whimper";
    } else {
        threatPhase = "waitingForLight";
    }
}

/**
 * Plays the brief door-closed animation for the given side
 */
function playDoorClosedAnimation(side) {
    doorClosedSide = side;
    mode = "doorClosed";
    doorClosedTimer = 0;
}

/**
 * Successfully closes the door on the current threat
 */
function resolveThreat() {
    playDoorClosedAnimation(threatSide);
    threatSide = null;
    threatPhase = null;
}

/**
 * Closes whichever door we're currently at. If there's a threat
 * there, this is how you deal with it; if not, it just closes with
 * nothing to show for it
 */
function closeDoor() {
    const atDoor = mode === "peek" || mode === "light";
    const isRealDoor = direction === "left" || direction === "right";
    if (!atDoor || !isRealDoor) {
        return;
    }

    if (direction !== threatSide) {
        playDoorClosedAnimation(direction);
        return;
    }

    if (threatPhase === "whimper" || threatPhase === "revealed") {
        resolveThreat();
    } else if (threatPhase === "waitingForLight") {
        // Looks like a normal safe close for now, but it's not
        pendingDoom = true;
        resolveThreat();
    }
}

/**
 * Ends the night with whichever jumpscare fits: "left"/"right" for
 * getting caught at that door, or "idle" for not checking in time
 */
function triggerJumpscare(side) {
    threatSide = null;
    threatPhase = null;
    pendingDoom = false;
    jumpscareSide = side;
    gameoverTimer = 0;
    mode = "gameover";
}

/**
 * Counts the transition down, then switches into whichever mode it
 * was heading toward, playing the door sound if we just arrived at
 * a real door
 */
function advanceTransition() {
    transitionTimer++;
    if (transitionTimer >= transitionDuration) {
        mode = transitionTarget;
        transitionTimer = 0;

        // Arrived at a door (not the bottom "back" direction or the
        // centre one, since neither of those is a real door)
        if (mode === "peek" && direction !== "back" && direction !== "center") {
            doorSound.play();

            // This is the door the threat is actually at, so find
            // out if it whimpers or stays silent
            if (threatPhase === "growling" && direction === threatSide) {
                rollEncounter();
            }
        } else if (mode === "look" && pendingDoom) {
            // Made it back to the room, but a blind close earlier is
            // catching up with us right now
            pendingDoom = false;
            triggerJumpscare("idle");
        }
    }
}

/**
 * Returns the image for a given direction out of an images array,
 * using the directions array to line the two up
 */
function getImageForDirection(imagesArray, dir) {
    const index = directions.indexOf(dir);
    return imagesArray[index];
}

/**
 * Returns true if the point (px, py) overlaps the rectangle
 * described by x, y, w, h
 */
function isPointInRect(px, py, x, y, w, h) {
    return px >= x && px < x + w && py >= y && py < y + h;
}

/**
 * Returns the name of whichever zone overlaps the given point
 */
function getZoneAt(x, y) {
    for (let i = 0; i < zones.length; i++) {
        const zone = zones[i];
        if (isPointInRect(x, y, zone.x, zone.y, zone.w, zone.h)) {
            return zone.name;
        }
    }
    return "center";
}

/**
 * Starts a transition toward the given mode ("peek" or "look"),
 * playing the footstep sound as we start walking
 */
function startTransition(target) {
    transitionTarget = target;
    mode = "transitioning";
    transitionTimer = 0;
    stepsSound.play();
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
