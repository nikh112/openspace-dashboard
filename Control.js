const statusText = document.getElementById('status');
const fleetList = document.getElementById('fleet-list');
const hudTime = document.getElementById('hud-time');
const hudSpeed = document.getElementById('hud-speed');
const hudTarget = document.getElementById('hud-target');
const hudDist = document.getElementById('hud-dist');
const hudRecording = document.getElementById('hud-recording');
const playBtn = document.getElementById('playBtn');
const recordBtn = document.getElementById('recordBtn');
const stopBtn = document.getElementById('stopBtn');

const socket = new WebSocket('ws://localhost:4682/api');

let nextTopicId = 0;
let state = 'idle';
let hasRecording = false;
let flying = false;

socket.onopen = () => {
    statusText.innerText = "Connected to Universe Node 4682";
    statusText.style.color = "#40c057";
    scanActiveFleet();
    setUI();
    setInterval(updateTelemetry, 1000);
};

socket.onclose = () => {
    statusText.innerText = "Disconnected from Universe Node 4682";
    statusText.style.color = "#fa5252";
};

socket.onerror = () => {
    statusText.innerText = "Connection error";
    statusText.style.color = "#fa5252";
};

async function callLua(cmd, wantReturn = true) {
    const topic = nextTopicId++;
    const script = wantReturn && !/^\s*return\b/.test(cmd) ? `return ${cmd}` : cmd;
    const payload = wantReturn
        ? new Promise((resolve) => {
            const listener = (e) => {
                const data = JSON.parse(e.data);
                if (data.topic === topic) {
                    socket.removeEventListener('message', listener);
                    resolve(data.payload);
                }
            };
            socket.addEventListener('message', listener);
        })
        : Promise.resolve(undefined);

    socket.send(JSON.stringify({
        topic,
        type: 'luascript',
        payload: { script, return: wantReturn }
    }));

    return payload;
}

function callLuaSafe(cmd, timeoutMs = 800) {
    return Promise.race([
        callLua(cmd, true),
        new Promise((resolve) => setTimeout(() => resolve(undefined), timeoutMs))
    ]);
}

function setFleetButtonsDisabled(disabled) {
    fleetList.querySelectorAll('button').forEach(b => b.disabled = disabled);
}

function setUI() {
    if (flying && state === 'idle') {
        recordBtn.disabled = true;
        stopBtn.disabled = true;
        playBtn.disabled = true;
        setFleetButtonsDisabled(true);
        hudRecording.innerText = "✈ Flying to target...";
        hudRecording.style.color = "#fcc419";
        return;
    }
    if (state === 'recording') {
        recordBtn.disabled = true;
        stopBtn.disabled = false;
        playBtn.disabled = true;
        setFleetButtonsDisabled(false);
        hudRecording.innerText = "● REC";
        hudRecording.style.color = "#fa5252";
    } else if (state === 'playing') {
        recordBtn.disabled = true;
        stopBtn.disabled = true;
        playBtn.disabled = true;
        setFleetButtonsDisabled(true);
        hudRecording.innerText = "▶ PLAYING";
        hudRecording.style.color = "#22b8cf";
    } else {
        recordBtn.disabled = false;
        stopBtn.disabled = true;
        playBtn.disabled = !hasRecording;
        setFleetButtonsDisabled(false);
        hudRecording.innerText = "Idle";
        hudRecording.style.color = "#868e96";
    }
}

function extractLuaValue(payload) {
    if (payload === null || payload === undefined) return null;
    if (typeof payload === 'number' || typeof payload === 'string') return payload;
    if (typeof payload === 'object') {
        if (payload['1'] !== undefined) return payload['1'];
        if (payload.value !== undefined) return payload.value;
    }
    return payload;
}

async function updateTelemetry() {
    if (socket.readyState !== WebSocket.OPEN) return;

    if (state !== 'playing') {
        try {
            const j2000 = parseFloat(extractLuaValue(await callLua("openspace.time.currentTime()")));
            if (!isNaN(j2000)) {
                hudTime.innerText = new Date((946728000 + j2000) * 1000).toISOString().split('.')[0].replace('T', ' ');
            }

            const speed = parseFloat(extractLuaValue(await callLua("openspace.time.deltaTime()")));
            if (!isNaN(speed)) hudSpeed.innerText = speed === 0 ? "PAUSED" : `${speed.toFixed(2)}x`;

            const anchorRaw = extractLuaValue(await callLua("openspace.propertyValue('NavigationHandler.OrbitalNavigator.Anchor')"));
            if (anchorRaw) hudTarget.innerText = String(anchorRaw).replace(/['"]+/g, '');
        } catch (e) {}
    }

    try {
        if (state === 'recording') {
            const recording = await callLuaSafe("openspace.sessionRecording.isRecording()");
            if (recording === false) { state = 'idle'; hasRecording = true; }
        } else if (state === 'playing') {
            const playingBack = await callLuaSafe("openspace.sessionRecording.isPlayingBack()");
            if (playingBack === false) { state = 'idle'; }
        }

        if (state === 'idle') {
            const isFlying = await callLuaSafe("openspace.navigation.isFlying()");
            flying = (isFlying === true);
        } else {
            flying = false;
        }
    } catch (e) {}

    setUI();
}

function fireLua(cmd) {
    callLua(cmd, false);
}

function startRecording() {
    if (socket.readyState !== WebSocket.OPEN || state !== 'idle' || flying) return;
    state = 'recording';
    setUI();
    fireLua("openspace.sessionRecording.startRecording()");
}

function stopRecording() {
    if (socket.readyState !== WebSocket.OPEN || state !== 'recording') return;
    fireLua("openspace.sessionRecording.stopRecording('fleet_showcase', 'Binary', true)");
    hasRecording = true;
    state = 'idle';
    setUI();
}

function playSession() {
    if (socket.readyState !== WebSocket.OPEN || state !== 'idle' || !hasRecording || flying) return;
    state = 'playing';
    setUI();
    fireLua("openspace.sessionRecording.startPlayback('fleet_showcase')");
}

function focusTarget(n) {
    if (socket.readyState !== WebSocket.OPEN || state === 'playing' || flying) return;
    fireLua(`openspace.navigation.flyTo('${n}')`);
}
function changeTime(s) { fireLua(`openspace.time.setPause(${s === 0 ? 'true' : 'false'})`); if (s !== 0) fireLua(`openspace.time.setDeltaTime(${s})`); }

function scanActiveFleet() {
    const ships = ['Earth', 'XWingSpacecraft', 'RepublicCruiserSpacecraft', 'JwstModel'];
    fleetList.innerHTML = '';
    ships.forEach(s => {
        const btn = document.createElement('button');
        btn.className = 'btn dynamic-btn';
        btn.innerText = `Jump to ${s.replace('Spacecraft', '').replace('Model', '')}`;
        btn.onclick = () => focusTarget(s);
        fleetList.appendChild(btn);
    });
}