/**
 * Point and Click Mechanic
 *
 * The base FNAF 4 style look/peek/light navigation: hover left,
 * right, or center to look that way, click to walk up and peek
 * through that door, click again to shine the light, and click the
 * bottom of the screen to back away.
 */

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

// The unlit bed, reused as a background behind the main menu and
// win screen
let bedImg;

// An array of screen regions, each one a clickable/hoverable zone
let zones = [];

// Whether debug info is currently visible (press "t" to toggle):
// the zone outlines, and the threat side/phase/timer that's standing
// in for audio cues the player would otherwise have to listen for
let debugMode = false;

// Footsteps while transitioning, the door opening once a peek
// begins, and the light switch toggling on/off
let stepsSound;
let doorSound;
let lightSound;

// Volume (0 to 1) for each sound above, tweak to balance the mix
const stepsVolume = 0.6;
const doorVolume = 0.8;
const lightVolume = 0.7;

// Which overall mode we're in ("menu", "intro", "look",
// "transitioning", "peek", or "light"), and which direction we last
// clicked into
let mode = "menu";
let direction = "center";

// Used while mode is "transitioning": where we're headed ("peek" or
// "look"), and how long we've been transitioning for
let transitionTarget = "";
let transitionTimer = 0;
const transitionDuration = 60;

/**
 * Loads every image and sound the point and click mechanic needs
 */
async function loadPointAndClickAssets() {
    const lookCenterImg = await loadImage('assets/images/Look_Center.png');
    lookImages = [
        await loadImage('assets/images/Look_Left.png'),
        lookCenterImg,
        await loadImage('assets/images/Look_Right.png'),
        lookCenterImg
    ];

    // Center has no peek/light image of its own anymore: the laptop
    // image and the code puzzle UI (code-puzzle.js) replace both.
    // Back has no light state: peeking at the bed goes straight to
    // the lit image, there's nothing left to shine the light on
    peekImages = [
        await loadImage('assets/images/Peek_Left.png'),
        null,
        await loadImage('assets/images/Peek_Right.png'),
        await loadImage('assets/images/Light_Back.png')
    ];

    lightImages = [
        await loadImage('assets/images/Light_Left.png'),
        null,
        await loadImage('assets/images/Light_Right.png'),
        null
    ];

    transitionImg = await loadImage('assets/images/Transition.png');
    bedImg = await loadImage('assets/images/Peek_Back.png');

    stepsSound = await loadSound('assets/sounds/Steps.mp3');
    stepsSound.amp(stepsVolume);
    doorSound = await loadSound('assets/sounds/Door_Open.mp3');
    doorSound.amp(doorVolume);
    lightSound = await loadSound('assets/sounds/Light.mp3');
    lightSound.amp(lightVolume);
}

/**
 * Builds the clickable/hoverable zones. The bottom strip is "back",
 * checked first so it takes priority over the left/right/center
 * zones in the corners. Each one is a rectangle: x, y is its
 * top-left corner, w, h is its size
 */
function setupZones() {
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
function drawPointAndClick() {
    if (mode === "look") {
        // "back" has no look image, so fall back to the centre one
        const hoverZone = getZoneAt(mouseX, mouseY);
        direction = (hoverZone === "back") ? "center" : hoverZone;
        image(getImageForDirection(lookImages, direction), 0, 0, width, height);
        drawBackIndicator();
    } else if (mode === "transitioning") {
        image(transitionImg, 0, 0, width, height);
        advanceTransition();
    } else if (mode === "peek") {
        if (direction === "center") {
            image(laptopImg, 0, 0, width, height);
        } else {
            image(getImageForDirection(peekImages, direction), 0, 0, width, height);
            if (direction === "back") {
                drawSleepButton();
            }
        }
        drawBackIndicator();
    } else if (mode === "light") {
        if (direction === "center") {
            drawCodePuzzle();
        } else {
            if (threatPhase === "revealed" && direction === threatSide) {
                image(revealImages[direction], 0, 0, width, height);
            } else {
                image(getImageForDirection(lightImages, direction), 0, 0, width, height);
            }
            drawBackIndicator();
        }
    }
}

/**
 * A small, mostly-transparent button-like hint with a down arrow
 * over the bottom "back" zone, so it's obvious where to click
 */
function drawBackIndicator() {
    const backZone = zones.find(zone => zone.name === "back");
    const w = 120;
    const h = 44;
    const cx = backZone.x + backZone.w / 2;
    const cy = backZone.y + backZone.h / 2;

    push();
    noStroke();
    fill(255, 255, 255, 30);
    rect(cx - w / 2, cy - h / 2, w, h, 8);

    fill(255, 255, 255, 160);
    triangle(cx - 10, cy - 6, cx + 10, cy - 6, cx, cy + 10);
    pop();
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
    stopAllSounds();
    transitionTarget = target;
    mode = "transitioning";
    transitionTimer = 0;
    stepsSound.play();
}

/**
 * Counts the transition down, then switches into whichever mode it
 * was heading toward, playing the door sound if we just arrived at
 * a real door
 */
function advanceTransition() {
    transitionTimer++;
    if (transitionTimer >= transitionDuration) {
        stopAllSounds();
        mode = transitionTarget;
        transitionTimer = 0;

        // Reached the threat's actual door: the footsteps have done
        // their job. Keep playing at center/back, since a threat
        // might still be unresolved on the other side
        if (mode === "peek" && (direction === "left" || direction === "right")) {
            footstepsSound.stop();
        }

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
        } else if (mode === "look" && puzzleFailed) {
            // Ran out of sanity on the code puzzle, catching up now
            puzzleFailed = false;
            triggerJumpscare("center");
        }
    }
}
