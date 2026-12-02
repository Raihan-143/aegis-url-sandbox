/* static/js/app.js - Sandbox HUD Controller & Forensic Dossier Renderer */

let currentAnalyzedDomain = "";
let currentAnalyzedScore = 0;

function initAudio() {
    window.cyberAudio.init();
    const btn = document.getElementById("audioToggleBtn");
    btn.innerText = "[AI VOICE & SFX: ONLINE]";
    btn.style.borderColor = "var(--neon-green)";
    btn.style.color = "var(--neon-green)";
}

function setSample(url) {
    document.getElementById("targetUrlInput").value = url;
    window.cyberAudio.playBlip(820, 0.06);
}

async function runUrlSandbox() {
    const input = document.getElementById("targetUrlInput");
    const btn = document.getElementById("scanBtn");
    const laser = document.getElementById("scanLaserBar");
    const url = input.value.trim();
    if (!url) return;

    btn.innerText = "DETONATING...";
    btn.disabled = true;
    laser.classList.add("active");
    window.threatGlobe.setScanning(true);
    window.cyberAudio.playScanSweep();
    window.cyberAudio.speak("Initiating deep heuristic and T L S sandbox detonation.");

    try {
        const response = await fetch("/api/v1/scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url })
        });
        const data = await response.json();

        currentAnalyzedDomain = data.domain;
        currentAnalyzedScore = data.risk_score;

        renderScanResult(data);
        window.threatGlobe.setAlertState(data.verdict);

        if (data.verdict === "MALICIOUS") {
            window.cyberAudio.playThreatAlarm();
            window.cyberAudio.speak(`Warning! Critical threat detected on ${data.domain}. Risk score ${data.risk_score} percent.`);
        } else if (data.verdict === "SUSPICIOUS") {
            window.cyberAudio.playBlip(440, 0.15);
            window.cyberAudio.speak(`Caution. Suspicious anomalies detected on ${data.domain}.`);
        } else {
            window.cyberAudio.playBlip(680, 0.12);
            window.cyberAudio.speak(`Target verified clean. Zero malicious indicators found.`);
        }

        await loadTelemetry();
    } catch (err) {
        console.error("Sandbox detonation error:", err);
    } finally {
        btn.innerText = "DETONATE URL";
        btn.disabled = false;
        laser.classList.remove("active");
    }
}

function renderScanResult(data) {
    const box = document.getElementById("verdictBox");
    box.style.display = "block";

    document.getElementById("resDomain").innerText = data.domain || data.submitted_url;

    const ring = document.getElementById("resScoreRing");
    ring.innerText = `${data.risk_score}%`;

    const badge = document.getElementById("resVerdictBadge");
    badge.innerText = data.verdict;

    const activeStat = document.getElementById("statActiveVerdict");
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
        data.telemetry.ssl_age_days !== null ? `${data.telemetry.ssl_age_days} days` : "N/A (No SSL)";
    document.getElementById("resRedirects").innerText = `${data.telemetry.redirects_count} hops`;
    document.getElementById("resIssuer").innerText = data.telemetry.ssl_issuer || "Unverified";

    const indContainer = document.getElementById("indicatorsContainer");
    indContainer.innerHTML = "";

    if (!data.indicators || data.indicators.length === 0) {
        indContainer.innerHTML = `<div class="indicator-item">No malicious lexical or network anomalies detected.</div>`;
    } else {
        data.indicators.forEach((ind) => {
            const div = document.createElement("div");
            div.className = `indicator-item ${ind.severity}`;
            div.innerHTML = `<strong>[${ind.severity.toUpperCase()}] ${ind.category}:</strong> ${ind.detail}`;
            indContainer.appendChild(div);
        });
    }
}

async function quarantineCurrentDomain() {
    if (!currentAnalyzedDomain) return;
    window.cyberAudio.playThreatAlarm();
    window.cyberAudio.speak(`Isolating ${currentAnalyzedDomain} in active quarantine vault.`);

    await fetch("/api/v1/quarantine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            domain: currentAnalyzedDomain,
            risk_score: currentAnalyzedScore,
            reason: "SOC Analyst Sandbox Quarantine"
        })
    });

    await loadTelemetry();
}

async function openForensicDossier(scanId) {
    window.cyberAudio.playBlip(860, 0.08);
    const res = await fetch(`/api/v1/report/${scanId}`);
    const report = await res.json();

    document.getElementById("dossierIncidentId").innerText = `FORENSIC DOSSIER // ${report.report_metadata.incident_id}`;
    document.getElementById("dossierTimestamp").innerText = `GENERATED: ${report.report_metadata.generated_at_utc}`;
    document.getElementById("dossierDomain").innerText = report.target_profile.domain;

    const scoreEl = document.getElementById("dossierScore");
    const verdictEl = document.getElementById("dossierVerdict");
    scoreEl.innerText = `${report.threat_assessment.risk_score} / 100`;
    verdictEl.innerText = report.threat_assessment.verdict;

    const color = report.threat_assessment.verdict === "MALICIOUS" ? "var(--neon-red)" :
                  report.threat_assessment.verdict === "SUSPICIOUS" ? "var(--neon-amber)" : "var(--neon-green)";
    scoreEl.style.color = color;
    verdictEl.style.color = color;

    document.getElementById("dossierNetworkMeta").innerHTML = `
        <div><strong>Submitted URL:</strong> ${report.target_profile.submitted_url}</div>
        <div><strong>Final Landing URL:</strong> ${report.target_profile.final_landing_url}</div>
        <div><strong>Shannon Entropy:</strong> ${report.threat_assessment.shannon_entropy} | <strong>SSL Age:</strong> ${report.threat_assessment.ssl_certificate_age_days ?? 'N/A'} days | <strong>Redirects:</strong> ${report.threat_assessment.redirect_hops}</div>
    `;

    const iocContainer = document.getElementById("dossierIndicatorsList");
    iocContainer.innerHTML = "";
    if (!report.detected_iocs || report.detected_iocs.length === 0) {
        iocContainer.innerHTML = `<div class="indicator-item">Clean reputation profile. No IoCs triggered.</div>`;
    } else {
        report.detected_iocs.forEach(ioc => {
            const div = document.createElement("div");
            div.className = `indicator-item ${ioc.severity}`;
            div.innerHTML = `<strong>[${ioc.severity.toUpperCase()}] ${ioc.category}:</strong> ${ioc.detail}`;
            iocContainer.appendChild(div);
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

function closeDossier(e) {
    if (e.target.id === "dossierOverlay") {
        document.getElementById("dossierOverlay").style.display = "none";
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
        if (data.quarantined_list.length > 0) {
            qContainer.innerHTML = "";
            data.quarantined_list.forEach((q) => {
                const item = document.createElement("div");
                item.className = "quarantine-item";
                item.innerHTML = `
                    <div>
                        <div style="color: var(--neon-red); font-weight: 700;">${q.domain}</div>
                        <div style="font-size: 0.7rem; color: var(--text-muted);">${q.reason}</div>
                    </div>
                    <span class="status-tag" style="background: rgba(255,42,85,0.2); color: var(--neon-red);">BLOCKED</span>
                `;
                qContainer.appendChild(item);
            });
        }

        const tbody = document.getElementById("scansTableBody");
        if (data.recent_scans.length > 0) {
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
        console.error("Failed to sync telemetry:", err);
    }
}

window.addEventListener("DOMContentLoaded", loadTelemetry);