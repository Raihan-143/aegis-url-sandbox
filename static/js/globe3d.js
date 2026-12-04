/* static/js/globe3d.js - 3D Earth Threat Globe, Tactical Radar & Deep Male Voice Engine */

class MaleNeuralVoiceEngine {
    constructor() {
        this.ctx = null;
        this.enabled = false;
        this.synth = typeof window !== "undefined" ? window.speechSynthesis : null;
        this.selectedMaleVoice = null;
        this.loadMaleVoice();

        if (this.synth && typeof this.synth.onvoiceschanged !== "undefined") {
            this.synth.onvoiceschanged = () => this.loadMaleVoice();
        }
    }

    loadMaleVoice() {
        if (!this.synth) return null;
        const voices = this.synth.getVoices() || [];
        if (voices.length === 0) return null;

        const maleHints = ["david", "mark", "guy", "ryan", "alex", "daniel", "male"];
        const femaleHints = ["zira", "hazel", "susan", "aria", "jenny", "female"];

        let found = voices.find((v) => {
            const n = v.name.toLowerCase();
            return maleHints.some((h) => n.includes(h)) && !femaleHints.some((f) => n.includes(f));
        });

        if (!found) {
            found = voices.find((v) => {
                const n = v.name.toLowerCase();
                return v.lang.toLowerCase().startsWith("en") && !femaleHints.some((f) => n.includes(f));
            });
        }

        this.selectedMaleVoice = found || null;
        return this.selectedMaleVoice;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
        this.enabled = true;
        this.playSystemActivation();
        this.speak("Aegis command system online.");
        return {
            enabled: true,
            voiceName: this.selectedMaleVoice ? this.selectedMaleVoice.name : "Synthesized Command Audio"
        };
    }

    toggleMute() {
        if (!this.enabled) {
            return this.init();
        }
        this.enabled = false;
        if (this.synth) {
            try { this.synth.cancel(); } catch (_) {}
        }
        const waveBox = document.getElementById("voiceWaveBox");
        if (waveBox) waveBox.classList.remove("voice-active");
        return { enabled: false, voiceName: null };
    }

    playCommandPulse(mode = "info") {
        if (!this.enabled || !this.ctx) return;
        const waveBox = document.getElementById("voiceWaveBox");
        if (waveBox) waveBox.classList.add("voice-active");

        const baseFreq = mode === "alert" ? 190 : mode === "ok" ? 150 : 130;
        const notes = [baseFreq, baseFreq * 1.25, baseFreq * 1.12, baseFreq * 1.5];

        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "sawtooth";
            const start = this.ctx.currentTime + i * 0.09;
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.055, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.085);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(start);
            osc.stop(start + 0.09);
        });

        setTimeout(() => {
            if (waveBox) waveBox.classList.remove("voice-active");
        }, 420);
    }

    speak(text, mode = "info") {
        if (!this.enabled) return;
        this.playCommandPulse(mode);

        const voice = this.loadMaleVoice();
        if (!this.synth || !voice) return;

        try {
            this.synth.cancel();
            const utter = new SpeechSynthesisUtterance(text);
            utter.voice = voice;
            utter.pitch = 0.75;
            utter.rate = 0.98;
            utter.volume = 1.0;
            this.synth.speak(utter);
        } catch (_) {}
    }

    playSystemActivation() {
        if (!this.enabled || !this.ctx) return;
        [220, 330, 440, 660].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.07);
            gain.gain.setValueAtTime(0.08, this.ctx.currentTime + i * 0.07);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + i * 0.07 + 0.14);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(this.ctx.currentTime + i * 0.07);
            osc.stop(this.ctx.currentTime + i * 0.07 + 0.14);
        });
    }

    playBlip(freq = 640, duration = 0.07) {
        if (!this.enabled || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.07, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playScanSweep() {
        if (!this.enabled || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(160, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(980, this.ctx.currentTime + 0.35);
        gain.gain.setValueAtTime(0.065, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.36);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.36);
    }

    playThreatAlert() {
        if (!this.enabled || !this.ctx) return;
        [0, 0.16, 0.32].forEach((delay, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(idx % 2 === 0 ? 460 : 280, this.ctx.currentTime + delay);
            gain.gain.setValueAtTime(0.09, this.ctx.currentTime + delay);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + 0.14);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(this.ctx.currentTime + delay);
            osc.stop(this.ctx.currentTime + delay + 0.14);
        });
    }

    playQuarantineLock() {
        if (!this.enabled || !this.ctx) return;
        [520, 260].forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "square";
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime + idx * 0.11);
            gain.gain.setValueAtTime(0.075, this.ctx.currentTime + idx * 0.11);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + idx * 0.11 + 0.11);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(this.ctx.currentTime + idx * 0.11);
            osc.stop(this.ctx.currentTime + idx * 0.11 + 0.11);
        });
    }
}
class EarthThreatGlobe3D {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext("2d");

        this.angleY = 0.4;
        this.angleX = 0.24;
        this.zoom = 1.0;
        this.ringAngle = 0;
        this.radarSweep = 0;

        this.isDragging = false;
        this.lastX = 0;
        this.lastY = 0;

        this.color = { r: 0, g: 243, b: 255 };
        this.autoRotateSpeed = 0.0032;
        this.scanning = false;

        this.nodes = [];
        this.arcs = [];
        this.particles = [];

        this.resize();
        this.bindEvents();
        this.initSceneData();
        this.animate();
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    bindEvents() {
        window.addEventListener("resize", () => this.resize());

        this.canvas.addEventListener("mousedown", (e) => {
            this.isDragging = true;
            this.lastX = e.clientX;
            this.lastY = e.clientY;
        });

        window.addEventListener("mousemove", (e) => {
            if (!this.isDragging) return;
            const dx = e.clientX - this.lastX;
            const dy = e.clientY - this.lastY;
            this.angleY += dx * 0.007;
            this.angleX = Math.max(-1.2, Math.min(1.2, this.angleX + dy * 0.007));
            this.lastX = e.clientX;
            this.lastY = e.clientY;
        });

        window.addEventListener("mouseup", () => {
            this.isDragging = false;
        });

        this.canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.08 : 0.08;
            this.zoom = Math.max(0.65, Math.min(1.55, this.zoom + delta));
        }, { passive: false });
    }

    initSceneData() {
        // 1. Spherical threat & telemetry nodes
        const count = 240;
        const golden = (1 + Math.sqrt(5)) / 2;
        this.nodes = [];
        for (let i = 0; i < count; i++) {
            const theta = (2 * Math.PI * i) / golden;
            const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
            this.nodes.push({
                x: Math.cos(theta) * Math.sin(phi),
                y: Math.sin(theta) * Math.sin(phi),
                z: Math.cos(phi),
                origin: i % 15 === 0,
                phase: Math.random() * Math.PI * 2
            });
        }

        // 2. Attack trajectory arcs between origin nodes
        const origins = this.nodes.filter((n) => n.origin);
        this.arcs = [];
        for (let i = 0; i < origins.length - 1; i += 2) {
            this.arcs.push({
                from: origins[i],
                to: origins[i + 1],
                progress: Math.random()
            });
        }

        // 3. Subtle ambient floating particles
        this.particles = Array.from({ length: 55 }, () => ({
            x: Math.random(),
            y: Math.random(),
            r: 0.7 + Math.random() * 1.4,
            vy: 0.00015 + Math.random() * 0.00025
        }));
    }

    setScanning(active) {
        this.scanning = active;
        this.autoRotateSpeed = active ? 0.016 : 0.0032;
    }

    setThreatVerdict(verdict) {
        this.scanning = false;
        if (verdict === "MALICIOUS") {
            this.color = { r: 255, g: 42, b: 85 };
            this.autoRotateSpeed = 0.0075;
        } else if (verdict === "SUSPICIOUS") {
            this.color = { r: 255, g: 184, b: 0 };
            this.autoRotateSpeed = 0.005;
        } else {
            this.color = { r: 0, g: 255, b: 102 };
            this.autoRotateSpeed = 0.0032;
        }
    }

    project3D(pt, cx, cy, radius, cosY, sinY, cosX, sinX) {
        const x1 = pt.x * cosY - pt.z * sinY;
        const z1 = pt.z * cosY + pt.x * sinY;
        const y2 = pt.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + pt.y * sinX;
        const perspective = 2.5 / (2.5 - z2);
        return {
            sx: cx + x1 * radius * perspective,
            sy: cy + y2 * radius * perspective,
            z: z2
        };
    }

    animate() {
        const { width, height } = this.canvas;
        this.ctx.clearRect(0, 0, width, height);

        const { r, g, b } = this.color;

        // Ambient particles
        this.particles.forEach((pt) => {
            pt.y -= pt.vy;
            if (pt.y < 0) pt.y = 1;
            this.ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.25)`;
            this.ctx.beginPath();
            this.ctx.arc(pt.x * width, pt.y * height, pt.r, 0, Math.PI * 2);
            this.ctx.fill();
        });

        const cx = width > 1080 ? width * 0.75 : width * 0.5;
        const cy = height * 0.48;
        const baseRadius = Math.min(width, height) * 0.31 * this.zoom;

        if (!this.isDragging) {
            this.angleY += this.autoRotateSpeed;
        }
        this.ringAngle += 0.009;
        this.radarSweep += this.scanning ? 0.07 : 0.025;

        // Atmospheric blue/threat halo
        const halo = this.ctx.createRadialGradient(cx, cy, baseRadius * 0.55, cx, cy, baseRadius * 1.35);
        halo.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.03)`);
        halo.addColorStop(0.75, `rgba(0, 140, 255, 0.14)`);
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
        this.ctx.fillStyle = halo;
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, baseRadius * 1.35, 0, Math.PI * 2);
        this.ctx.fill();

        // Earth sphere outline & latitude/longitude rings
        this.ctx.strokeStyle = `rgba(0, 180, 255, 0.28)`;
        this.ctx.lineWidth = 1.4;
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
        this.ctx.stroke();

        // Orbital HUD ring
        this.ctx.save();
        this.ctx.translate(cx, cy);
        this.ctx.rotate(this.ringAngle);
        this.ctx.setLineDash([16, 10, 4, 10]);
        this.ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.36)`;
        this.ctx.lineWidth = 1.1;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, baseRadius * 1.14, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
        this.ctx.restore();

        const cosY = Math.cos(this.angleY);
        const sinY = Math.sin(this.angleY);
        const cosX = Math.cos(this.angleX);
        const sinX = Math.sin(this.angleX);

        // Latitude rings in 3D
        [-0.5, 0, 0.5].forEach((latY) => {
            const ringR = Math.sqrt(Math.max(0.05, 1 - latY * latY));
            const steps = 36;
            this.ctx.strokeStyle = `rgba(0, 200, 255, 0.11)`;
            this.ctx.lineWidth = 0.8;
            this.ctx.beginPath();
            for (let s = 0; s <= steps; s++) {
                const ang = (s / steps) * Math.PI * 2;
                const p = this.project3D(
                    { x: Math.cos(ang) * ringR, y: latY, z: Math.sin(ang) * ringR },
                    cx, cy, baseRadius, cosY, sinY, cosX, sinX
                );
                if (s === 0) this.ctx.moveTo(p.sx, p.sy);
                else this.ctx.lineTo(p.sx, p.sy);
            }
            this.ctx.stroke();
        });

        // Project nodes
        const projected = this.nodes.map((n) => ({
            ...this.project3D(n, cx, cy, baseRadius, cosY, sinY, cosX, sinX),
            origin: n.origin,
            phase: n.phase
        }));

        // Network mesh lines
        for (let i = 0; i < projected.length; i++) {
            if (projected[i].z < -0.1) continue;
            for (let j = i + 1; j < projected.length; j++) {
                if (projected[j].z < -0.1) continue;
                const dist = Math.hypot(projected[i].sx - projected[j].sx, projected[i].sy - projected[j].sy);
                if (dist < baseRadius * 0.24) {
                    const alpha = (1 - dist / (baseRadius * 0.24)) * 0.2;
                    this.ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
                    this.ctx.lineWidth = 0.75;
                    this.ctx.beginPath();
                    this.ctx.moveTo(projected[i].sx, projected[i].sy);
                    this.ctx.lineTo(projected[j].sx, projected[j].sy);
                    this.ctx.stroke();
                }
            }
        }

        // Animated attack trajectory arcs
        this.arcs.forEach((arc) => {
            arc.progress = (arc.progress + 0.008) % 1;
            const p1 = this.project3D(arc.from, cx, cy, baseRadius, cosY, sinY, cosX, sinX);
            const p2 = this.project3D(arc.to, cx, cy, baseRadius, cosY, sinY, cosX, sinX);
            if (p1.z < -0.2 && p2.z < -0.2) return;

            const midX = (p1.sx + p2.sx) / 2;
            const midY = (p1.sy + p2.sy) / 2 - baseRadius * 0.22;

            this.ctx.strokeStyle = `rgba(255, 42, 85, 0.35)`;
            this.ctx.lineWidth = 1.1;
            this.ctx.beginPath();
            this.ctx.moveTo(p1.sx, p1.sy);
            this.ctx.quadraticCurveTo(midX, midY, p2.sx, p2.sy);
            this.ctx.stroke();

            // Traveling packet dot along quadratic Bezier
            const t = arc.progress;
            const inv = 1 - t;
            const px = inv * inv * p1.sx + 2 * inv * t * midX + t * t * p2.sx;
            const py = inv * inv * p1.sy + 2 * inv * t * midY + t * t * p2.sy;

            this.ctx.fillStyle = "#ff2a55";
            this.ctx.beginPath();
            this.ctx.arc(px, py, 2.6, 0, Math.PI * 2);
            this.ctx.fill();
        });

        // Nodes & pulsing threat-origin markers
        const now = Date.now() * 0.005;
        projected.forEach((p) => {
            const alpha = Math.max(0.14, (p.z + 1) / 2);
            this.ctx.fillStyle = p.origin
                ? `rgba(255, 42, 85, ${alpha})`
                : `rgba(${r}, ${g}, ${b}, ${alpha})`;

            this.ctx.beginPath();
            this.ctx.arc(p.sx, p.sy, p.origin ? 3.2 : 1.6, 0, Math.PI * 2);
            this.ctx.fill();

            if (p.origin && p.z > 0.05) {
                const pulse = 5 + Math.sin(now + p.phase) * 4;
                this.ctx.strokeStyle = `rgba(255, 42, 85, ${alpha * 0.55})`;
                this.ctx.lineWidth = 1;
                this.ctx.beginPath();
                this.ctx.arc(p.sx, p.sy, pulse, 0, Math.PI * 2);
                this.ctx.stroke();
            }
        });

        this.renderTacticalRadar(r, g, b);
        requestAnimationFrame(() => this.animate());
    }

    renderTacticalRadar(r, g, b) {
        const radarCanvas = document.getElementById("tacticalRadarCanvas");
        if (!radarCanvas) return;
        const rctx = radarCanvas.getContext("2d");
        const w = radarCanvas.width;
        const h = radarCanvas.height;
        const midX = w / 2;
        const midY = h / 2;
        const rad = w / 2 - 4;

        rctx.clearRect(0, 0, w, h);

        // Range rings & crosshairs
        rctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.25)`;
        rctx.lineWidth = 1;
        [0.35, 0.68, 1.0].forEach((scale) => {
            rctx.beginPath();
            rctx.arc(midX, midY, rad * scale, 0, Math.PI * 2);
            rctx.stroke();
        });

        rctx.beginPath();
        rctx.moveTo(midX - rad, midY);
        rctx.lineTo(midX + rad, midY);
        rctx.moveTo(midX, midY - rad);
        rctx.lineTo(midX, midY + rad);
        rctx.stroke();

        // Rotating sweep wedge
        rctx.save();
        rctx.translate(midX, midY);
        rctx.rotate(this.radarSweep);
        const grad = rctx.createLinearGradient(0, 0, rad, 0);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.55)`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.0)`);
        rctx.fillStyle = grad;
        rctx.beginPath();
        rctx.moveTo(0, 0);
        rctx.arc(0, 0, rad, -0.35, 0.05);
        rctx.closePath();
        rctx.fill();
        rctx.restore();

        // Blinking threat markers on radar
        const blips = [
            { ax: 0.45, ay: -0.35, crit: true },
            { ax: -0.52, ay: 0.28, crit: false },
            { ax: 0.22, ay: 0.58, crit: true }
        ];
        const blink = 0.4 + 0.6 * Math.abs(Math.sin(Date.now() * 0.006));
        blips.forEach((bp) => {
            rctx.fillStyle = bp.crit ? `rgba(255, 42, 85, ${blink})` : `rgba(255, 184, 0, ${blink})`;
            rctx.beginPath();
            rctx.arc(midX + bp.ax * rad, midY + bp.ay * rad, 3.2, 0, Math.PI * 2);
            rctx.fill();
        });
    }
}

window.cyberAudio = new MaleNeuralVoiceEngine();
window.addEventListener("DOMContentLoaded", () => {
    window.threatGlobe = new EarthThreatGlobe3D("threatGlobeCanvas");
});