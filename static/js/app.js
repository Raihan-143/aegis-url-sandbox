/* static/js/app.js */

let currentAnalyzedDomain = "";
let currentAnalyzedScore = 0;

function initAudio() {
    window.cyberAudio.init();
    const btn = document.getElementById("audioToggleBtn");
    btn.innerText = "[SFX AUDIO: ONLINE]";
    btn.style.borderColor = "var(--neon-green)";
    btn.style.color = "var(--neon-green)";
}

function setSample(url) {
    document.getElementById("targetUrlInput").value = url;
    window.cyberAudio.playBlip(750, 0.06);
}

async function runUrlSandbox() {
    const input = document.getElementById("targetUrlInput");
    const btn = document.getElementById("scanBtn");
    const url = input.value.trim();
    if (!url) return;

    btn.innerText = "DETONATING...";
    btn.disabled = true;
    window.cyberAudio.playScanSweep();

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
        } else {
            window.cyberAudio.playBlip(520, 0.12);
        }

        await loadTelemetry();
    } catch (err) {
        console.error("Sandbox detonation error:", err);
    } finally {
        btn.innerText = "DETONATE URL";
        btn.disabled = false;
    }
}

function renderScanResult(data) {
    const box = document.getElementById("verdictBox");
    box.style.display = "block";

    document.getElementById("resDomain").innerText = data.domain || data.submitted_url;
    document.getElementById("resScore").innerText = `${data.risk_score}/100`;

    const badge = document.getElementById("resVerdictBadge");
    badge.innerText = data.verdict;

    const activeStat = document.getElementById("statActiveVerdict");
    activeStat.innerText = data.verdict;

    if (data.verdict === "MALICIOUS") {
        badge.style.background = "rgba(255, 42, 85, 0.25)";
        badge.style.color = "var(--neon-red)";
        activeStat.style.color = "var(--neon-red)";
    } else if (data.verdict === "SUSPICIOUS") {
        badge.style.background = "rgba(255, 184, 0, 0.25)";
        badge.style.color = "var(--neon-amber)";
        activeStat.style.color = "var(--neon-amber)";
    } else {
        badge.style.background = "rgba(0, 255, 102, 0.2)";
        badge.style.color = "var(--neon-green)";
        activeStat.style.color = "var(--neon-green)";
    }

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

async function loadTelemetry() {
    try {
        const res = await fetch("/api/v1/telemetry");
        const data = await res.json();

        document.getElementById("statTotalScans").innerText = data.stats.total_scans;
        document.getElementById("statMalicious").innerText = data.stats.malicious_detected;
        document.getElementById("statQuarantined").innerText = data.stats.quarantined_domains;

        // Render Quarantine List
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

        // Render Scans Table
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
                    <td><a href="/api/v1/report/${row.id}" target="_blank" class="hud-btn" style="padding: 3px 8px; font-size: 0.68rem; text-decoration: none;">JSON REPORT</a></td>
                `;
                tbody.appendChild(tr);
            });
        }
    } catch (err) {
        console.error("Failed to sync telemetry:", err);
    }
}

window.addEventListener("DOMContentLoaded", loadTelemetry);