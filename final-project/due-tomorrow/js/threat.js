/**
 * Threat / Reaction Game Mechanic
 *
 * Running on no sleep and too much stress, the player's own mind
 * starts turning against them: a demon can show up at the left or
 * right door at any time. Check that door within 15 seconds or it's
 * game over. Checking it either gives a whimper (close blind within
 * the window, don't shine the light) or stays silent (shine the
 * light to see it, then close within the window). Closing blind
 * during a silent threat looks safe at first, but it catches up once
 * we're back in the main room.
 */

// Which door (if any) has a threat, and what stage that encounter is
// in: "growling" (not checked yet), "whimper" (listen and close
// blind), "waitingForLight" (safe to check with the light), or
// "revealed" (light's shown it, close before time runs out)
let threatSide = null;
let threatPhase = null;
let phaseTimer = 0;

// How long the player has before each phase becomes a jumpscare
const idleTimeoutFrames = 900;
const whimperWindowFrames = 120;
const revealWindowFrames = 60;

// Set when the player closes the door blind during a silent check
// without shining the light first: looks fine right now, but it
// catches up once they're back in the main room
let pendingDoom = false;

// No threat spawns before this (millis()) timestamp: gives the
// player a grace period to look around on their very first run,
// set by startGame() in menu.js
let threatGraceEnd = 0;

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
// instead of using the directions array like the point and click ones
let revealImages = {};
let doorClosedImages = {};
let jumpscareImages = {};

// Plays while growling (same sound for either side, since it's not
// supposed to say which door to check), during a whimper, when a
// door actually closes, and on any jumpscare
let footstepsSound;
let whimperSound;
let doorClosedSound;
let jumpscareSound;

// Volume (0 to 1) for each sound above, tweak to balance the mix.
const footstepsVolume = 0.2;
const whimperVolume = 0.03;
const doorClosedVolume = 0.8;
const jumpscareVolume = 1.0;

// How fast the footsteps play back (1 is normal speed)
const footstepsRate = 1.6;

/**
 * Loads every image and sound the threat mechanic needs
 */
async function loadThreatAssets() {
    revealImages.left = await loadImage('assets/images/Bonnie_Far.png');
    revealImages.right = await loadImage('assets/images/Chica_Far.png');

    doorClosedImages.left = await loadImage('assets/images/Door_Closed_Left.png');
    doorClosedImages.right = await loadImage('assets/images/Door_Closed_Right.png');

    jumpscareImages.left = await loadImage('assets/images/Jumpscare_Bonnie.gif');
        jumpscareImages.left.delay(25);
    jumpscareImages.right = await loadImage('assets/images/Jumpscare_Chica.gif');
        jumpscareImages.right.delay(75);
    jumpscareImages.idle = await loadImage('assets/images/Jumpscare_Idle.gif');
    jumpscareImages.idle.delay(20);

    footstepsSound = await loadSound('assets/sounds/Footsteps.mp3');
    footstepsSound.amp(footstepsVolume);
    footstepsSound.rate(footstepsRate);
    footstepsSound.loop(true);
    whimperSound = await loadSound('assets/sounds/Breathing.mp3');
    whimperSound.amp(whimperVolume);
    doorClosedSound = await loadSound('assets/sounds/Door_Closed.mp3');
    doorClosedSound.amp(doorClosedVolume);
    jumpscareSound = await loadSound('assets/sounds/Jumpscare_Sound.mp3');
    jumpscareSound.amp(jumpscareVolume);
}

/**
 * Plays the current jumpscare's gif, then cuts to a solid red screen
 */
function drawGameOver() {
    if (gameoverTimer >= jumpscareGifDuration) {
        background(200, 0, 0);
        push();
        textAlign(CENTER, CENTER);
        fill(0);
        textStyle(BOLD);
        textSize(32);
        text("PROJECT OVERDUE", width / 2, height / 2);
        textStyle(NORMAL);
        fill(255);
        textSize(16);
        text("Click to try again", width / 2, height - 40);
        pop();
    } else {
        image(jumpscareImages[jumpscareSide], 0, 0, width, height);
    }
    gameoverTimer++;
}

/**
 * Returns how many frames the current phase has before it turns
 * into a jumpscare, or null if that phase has no deadline
 */
function getPhaseDuration() {
    if (threatPhase === "growling") {
        return idleTimeoutFrames;
    } else if (threatPhase === "whimper") {
        return whimperWindowFrames;
    } else if (threatPhase === "revealed") {
        return revealWindowFrames;
    }
    return null;
}

/**
 * Temporary on-screen stand-in for the growl/whimper audio: shows
 * which side and phase the current threat is in, plus how long's
 * left to react, since there's no sound yet to tell the player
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

    const duration = getPhaseDuration();
    if (duration !== null) {
        const secondsLeft = max(0, (duration - phaseTimer) / 60);
        text(secondsLeft.toFixed(1) + "s to react", 20, 50);
    } else {
        text("no rush yet", 20, 50);
    }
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
 * Either starts a new threat at random, or counts down whichever
 * phase the current one is in and jumpscares the player if it runs
 * out ("waitingForLight" has no deadline, the player can take their
 * time deciding whether to shine the light or close blind)
 */
function updateThreat() {
    if (threatPhase === null) {
        // Idle in the main room, or heads-down at the computer, both
        // leave left/right unwatched enough for a threat to show up
        const atComputer = direction === "center" && (mode === "peek" || mode === "light");
        if (millis() >= threatGraceEnd && (mode === "look" || atComputer) && random() < 0.01) {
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
 * Starts a threat growling at a random door. The footsteps aren't
 * panned to either side on purpose, so the player has to check both
 */
function spawnThreat() {
    threatSide = random(["left", "right"]);
    threatPhase = "growling";
    phaseTimer = 0;
    footstepsSound.play();
}

/**
 * Called once the player actually arrives at the door with the
 * threat: randomly decides if it whimpers or stays silent
 */
function rollEncounter() {
    phaseTimer = 0;

    if (random() < 0.5) {
        threatPhase = "whimper";
        whimperSound.play();
    } else {
        threatPhase = "waitingForLight";
    }
}

/**
 * Plays the brief door-closed animation for the given side
 */
function playDoorClosedAnimation(side) {
    stopAllSounds();
    doorClosedSide = side;
    mode = "doorClosed";
    doorClosedTimer = 0;
    doorClosedSound.play();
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
    stopAllSounds();
    footstepsSound.stop();
    threatSide = null;
    threatPhase = null;
    pendingDoom = false;
    jumpscareSide = side;
    gameoverTimer = 0;
    mode = "gameover";
    jumpscareSound.play();
}
