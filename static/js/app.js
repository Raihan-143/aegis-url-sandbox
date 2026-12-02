/* static/js/app.js - A.E.G.I.S. HUD Controller, Terminal Logs & Forensic Dossier */

let currentDomain = "";
let currentScore = 0;

function logTerminal(level, message) {
    const term = document.getElementById("cyberTerminal");
    if (!term) return;

    const now = new Date().toISOString().split("T")[1].slice(0, 8);
    const levelClass =
        level === "CRIT" ? "term-crit" :
        level === "WARN" ? "term-warn" :
        level === "OK" ? "term-ok" : "term-info";

    const line = document.createElement("div");
    line.className = "term-line";
    line.innerHTML = `<span class="term-time">[${now}]</span><span class="${levelClass}">[${level}]</span> ${message}`;
    term.appendChild(line);
    term.scrollTop = term.scrollHeight;
}

function clearTerminal() {
    const term = document.getElementById("cyberTerminal");
    if (term) term.innerHTML = "";
    logTerminal("INFO", "Terminal buffer cleared. Telemetry stream active.");
}

function toggleAudioSystem() {
    const active = window.cyberAudio.toggleMute();
    const btn = document.getElementById("audioToggleBtn");
    if (active) {
        btn.innerText = "[MALE VOICE & SFX: ON]";
        btn.style.borderColor = "var(--neon-green)";
        btn.style.color = "var(--neon-green)";
        logTerminal("OK", "Male neural voice synthesis and tactical SFX enabled.");
    } else {
        btn.innerText = "[MALE VOICE & SFX: OFF]";
        btn.style.borderColor = "var(--neon-cyan)";
        btn.style.color = "var(--neon-cyan)";
        logTerminal("INFO", "Audio output muted by operator.");
    }
}

function setVector(url) {
    const input = document.getElementById("targetUrlInput");
    input.value = url;
    window.cyberAudio.playBlip(760, 0.06);
    logTerminal("INFO", `Loaded test vector into detonation console: ${url}`);
}

function setPipelineStage(stageNum, state) {
    for (let i = 1; i <= 4; i++) {
        const el = document.getElementById(`stage-${i}`);
        if (!el) continue;
        el.classList.remove("active", "done");
        if (i < stageNum) el.classList.add("done");
        else if (i === stageNum && state === "active") el.classList.add("active");
        else if (i === stageNum && state === "done") el.classList.add("done");
    }
}

function resetPipelineStages() {
    for (let i = 1; i <= 4; i++) {
        const el = document.getElementById(`stage-${i}`);
        if (el) el.classList.remove("active", "done");
    }
}

function animateScoreCounter(targetScore) {
    const ring = document.getElementById("resScoreRing");
    if (!ring) return;
    let current = 0;
    const stepTime = 18;
    const totalSteps = 22;
    const increment = targetScore / totalSteps;

    const timer = setInterval(() => {
        current += increment;
        if (current >= targetScore) {
            ring.innerText = `${targetScore}%`;
            clearInterval(timer);
        } else {
            ring.innerText = `${Math.round(current)}%`;
        }
    }, stepTime);
}

async function runDetonationSequence() {
    const input = document.getElementById("targetUrlInput");
    const btn = document.getElementById("scanBtn");
    const laser = document.getElementById("scanLaserBar");
    const url = input.value.trim();
    if (!url) return;

    btn.disabled = true;
    btn.innerText = "SCANNING...";
    laser.classList.add("active");
    window.threatGlobe.setScanning(true);
    window.cyberAudio.playScanSweep();
    window.cyberAudio.speak("Initiating multi-stage threat detonation.");

    resetPipelineStages();
    setPipelineStage(1, "active");
    logTerminal("INFO", `Detonating URL in sandbox: ${url}`);
    logTerminal("INFO", "Stage 01/04: Running lexical & Shannon entropy heuristics...");

    const s2 = setTimeout(() => {
        setPipelineStage(2, "active");
        logTerminal("INFO", "Stage 02/04: Inspecting live TLS/SSL certificate age...");
    }, 240);

    const s3 = setTimeout(() => {
        setPipelineStage(3, "active");
        logTerminal("INFO", "Stage 03/04: Tracing HTTP redirect chain...");
    }, 520);

    try {
        const response = await fetch("/api/v1/scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url })
        });
        const data = await response.json();

        clearTimeout(s2);
        clearTimeout(s3);
        setPipelineStage(4, "done");
        logTerminal("INFO", "Stage 04/04: Aggregating final risk verdict...");

        currentDomain = data.domain;
        currentScore = data.risk_score;

        renderVerdict(data);
        window.threatGlobe.setThreatVerdict(data.verdict);

        const radarStatus = document.getElementById("radarStatusText");
        if (data.verdict === "MALICIOUS") {
            if (radarStatus) {
                radarStatus.innerText = "HOSTILE SIGNATURE LOCK";
                radarStatus.style.color = "var(--neon-red)";
            }
            logTerminal("CRIT", `MALICIOUS VERDICT on ${data.domain} — Risk ${data.risk_score}/100`);
            window.cyberAudio.playThreatAlert();
            window.cyberAudio.speak(`Alert. Malicious threat detected on ${data.domain}. Risk score ${data.risk_score} out of 100.`);
        } else if (data.verdict === "SUSPICIOUS") {
            if (radarStatus) {
                radarStatus.innerText = "ANOMALY DETECTED";
                radarStatus.style.color = "var(--neon-amber)";
            }
            logTerminal("WARN", `SUSPICIOUS VERDICT on ${data.domain} — Risk ${data.risk_score}/100`);
            window.cyberAudio.playBlip(420, 0.14);
            window.cyberAudio.speak(`Warning. Suspicious indicators found on ${data.domain}.`);
        } else {
            if (radarStatus) {
                radarStatus.innerText = "SECTOR CLEAR";
                radarStatus.style.color = "var(--neon-green)";
            }
            logTerminal("OK", `CLEAN VERDICT on ${data.domain} — Risk ${data.risk_score}/100`);
            window.cyberAudio.playBlip(680, 0.1);
            window.cyberAudio.speak(`Target ${data.domain} verified clean.`);
        }

        await loadTelemetry();
    } catch (err) {
        clearTimeout(s2);
        clearTimeout(s3);
        logTerminal("CRIT", `Detonation failed: ${err.message || err}`);
        window.threatGlobe.setThreatVerdict("CLEAN");
    } finally {
        btn.disabled = false;
        btn.innerText = "DETONATE URL";
        laser.classList.remove("active");
    }
}

function renderVerdict(data) {
    const box = document.getElementById("verdictBox");
    box.style.display = "block";

    document.getElementById("resDomain").innerText = data.domain || data.submitted_url;
    animateScoreCounter(data.risk_score);

    const badge = document.getElementById("resVerdictBadge");
    const ring = document.getElementById("resScoreRing");
    const activeStat = document.getElementById("statActiveVerdict");

    badge.innerText = data.verdict;
    activeStat.innerText = data.verdict;

    let colorVar = "var(--neon-green)";
    let bgTint = "rgba(0, 255, 102, 0.18)";
    if (data.verdict === "MALICIOUS") {
        colorVar = "var(--neon-red)";
        bgTint = "rgba(255, 42, 85, 0.24)";
    } else if (data.verdict === "SUSPICIOUS") {
        colorVar = "var(--neon-amber)";
        bgTint = "rgba(255, 184, 0, 0.22)";
    }

    badge.style.background = bgTint;
    badge.style.color = colorVar;
    activeStat.style.color = colorVar;
    ring.style.borderColor = colorVar;
    ring.style.color = colorVar;

    document.getElementById("resEntropy").innerText = data.telemetry.entropy;
    document.getElementById("resSslAge").innerText =
        data.telemetry.ssl_age_days !== null ? `${data.telemetry.ssl_age_days} days` : "N/A";
    document.getElementById("resRedirects").innerText = `${data.telemetry.redirects_count} hops`;
    document.getElementById("resIssuer").innerText = data.telemetry.ssl_issuer || "Unverified";

    const indContainer = document.getElementById("indicatorsContainer");
    indContainer.innerHTML = "";

    if (!data.indicators || data.indicators.length === 0) {
        indContainer.innerHTML = `<div class="indicator-item">No lexical, SSL, or redirect anomalies detected.</div>`;
    } else {
        data.indicators.forEach((ind) => {
            const div = document.createElement("div");
            div.className = `indicator-item ${ind.severity}`;
            div.innerHTML = `<strong>[${ind.severity.toUpperCase()}] ${ind.category}:</strong> ${ind.detail}`;
            indContainer.appendChild(div);
        });
    }
}

async function quarantineTarget() {
    if (!currentDomain) return;
    window.cyberAudio.playQuarantineLock();
    window.cyberAudio.speak(`Domain ${currentDomain} locked inside quarantine vault.`);
    logTerminal("CRIT", `QUARANTINE ENGAGED: Isolating host ${currentDomain}`);

    await fetch("/api/v1/quarantine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            domain: currentDomain,
            risk_score: currentScore,
            reason: "A.E.G.I.S. Command Quarantine"
        })
    });

    await loadTelemetry();
}

async function openForensicDossier(scanId) {
    window.cyberAudio.playBlip(840, 0.07);
    logTerminal("INFO", `Opening forensic incident dossier for scan ID #${scanId}`);

    const res = await fetch(`/api/v1/report/${scanId}`);
    const report = await res.json();

    document.getElementById("dossierIncidentId").innerText = `FORENSIC DOSSIER // ${report.report_metadata.incident_id}`;
    document.getElementById("dossierTimestamp").innerText = `GENERATED UTC: ${report.report_metadata.generated_at_utc}`;
    document.getElementById("dossierDomain").innerText = report.target_profile.domain;

    const scoreEl = document.getElementById("dossierScore");
    const verdictEl = document.getElementById("dossierVerdict");
    scoreEl.innerText = `${report.threat_assessment.risk_score} / 100`;
    verdictEl.innerText = report.threat_assessment.verdict;

    const color =
        report.threat_assessment.verdict === "MALICIOUS" ? "var(--neon-red)" :
        report.threat_assessment.verdict === "SUSPICIOUS" ? "var(--neon-amber)" : "var(--neon-green)";
    scoreEl.style.color = color;
    verdictEl.style.color = color;

    document.getElementById("dossierNetworkMeta").innerHTML = `
        <div><strong>Submitted URL:</strong> ${report.target_profile.submitted_url}</div>
        <div><strong>Final Landing URL:</strong> ${report.target_profile.final_landing_url}</div>
        <div><strong>Shannon Entropy:</strong> ${report.threat_assessment.shannon_entropy} | <strong>SSL Age:</strong> ${report.threat_assessment.ssl_certificate_age_days ?? "N/A"} days | <strong>Redirect Hops:</strong> ${report.threat_assessment.redirect_hops}</div>
    `;

    const iocList = document.getElementById("dossierIndicatorsList");
    iocList.innerHTML = "";
    if (!report.detected_iocs || report.detected_iocs.length === 0) {
        iocList.innerHTML = `<div class="indicator-item">No threat indicators triggered during sandbox execution.</div>`;
    } else {
        report.detected_iocs.forEach((ioc) => {
            const div = document.createElement("div");
            div.className = `indicator-item ${ioc.severity}`;
            div.innerHTML = `<strong>[${ioc.severity.toUpperCase()}] ${ioc.category}:</strong> ${ioc.detail}`;
            iocList.appendChild(div);
        });
    }

    const rawPre = document.getElementById("dossierRawJson");
    rawPre.innerText = JSON.stringify(report, null, 2);
    rawPre.style.display = "none";

    document.getElementById("dossierOverlay").style.display = "flex";
}

function toggleRawJson() {
    const rawPre = document.getElementById("dossierRawJson");
    rawPre.style.display = rawPre.style.display === "none" ? "block" : "none";
}

function closeDossierModal() {
    document.getElementById("dossierOverlay").style.display = "none";
}

function closeDossier(e) {
    if (e.target.id === "dossierOverlay") {
        closeDossierModal();
    }
}

async function loadTelemetry() {
    try {
        const res = await fetch("/api/v1/telemetry");
        const data = await res.json();

        document.getElementById("statTotalScans").innerText = data.stats.total_scans;
        document.getElementById("statMalicious").innerText = data.stats.malicious_detected;
        document.getElementById("statQuarantined").innerText = data.stats.quarantined_domains;

        const qContainer = document.getElementById("quarantineListContainer");
        if (data.quarantined_list && data.quarantined_list.length > 0) {
            qContainer.innerHTML = "";
            data.quarantined_list.forEach((q) => {
                const item = document.createElement("div");
                item.className = "quarantine-item";
                item.innerHTML = `
                    <div>
                        <div style="color: var(--neon-red); font-weight: 700;">${q.domain}</div>
                        <div style="font-size: 0.68rem; color: var(--text-muted);">${q.reason}</div>
                    </div>
                    <span class="status-tag" style="background: rgba(255,42,85,0.2); color: var(--neon-red);">BLOCKED</span>
                `;
                qContainer.appendChild(item);
            });
        }

        const tbody = document.getElementById("scansTableBody");
        if (data.recent_scans && data.recent_scans.length > 0) {
            tbody.innerHTML = "";
            data.recent_scans.forEach((row) => {
                const color =
                    row.verdict === "MALICIOUS" ? "var(--neon-red)" :
                    row.verdict === "SUSPICIOUS" ? "var(--neon-amber)" : "var(--neon-green)";

                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td style="color: var(--text-muted);">${row.timestamp}</td>
                    <td style="color: var(--neon-cyan); font-weight: 600;">${row.domain}</td>
                    <td style="font-weight: 700;">${row.risk_score}/100</td>
                    <td><span class="status-tag" style="color: ${color}; border: 1px solid ${color};">${row.verdict}</span></td>
                    <td>${row.entropy}</td>
                    <td>${row.ssl_age_days !== null ? row.ssl_age_days + "d" : "N/A"}</td>
                    <td><button onclick="openForensicDossier(${row.id})" class="hud-btn" style="padding: 4px 10px; font-size: 0.65rem;">OPEN DOSSIER</button></td>
                `;
                tbody.appendChild(tr);
            });
        }
    } catch (err) {
        logTerminal("WARN", `Telemetry sync warning: ${err.message || err}`);
    }
}

window.addEventListener("DOMContentLoaded", () => {
    logTerminal("OK", "A.E.G.I.S. Threat Intelligence HUD initialized.");
    logTerminal("INFO", "3D Earth visualizer, tactical radar, and SQLite telemetry connected.");
    loadTelemetry();
});