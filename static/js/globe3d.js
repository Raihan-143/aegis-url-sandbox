/* static/js/globe3d.js - Hollywood 3D Holo-Globe & AI Neural Voice Engine */

class CyberVoiceAndAudio {
    constructor() {
        this.ctx = null;
        this.enabled = false;
        this.synth = window.speechSynthesis;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
        this.enabled = true;
        this.playBootSequence();
        this.speak("Aegis U R L neural defense system online. Ready for threat detonation.");
    }

    speak(text) {
        if (!this.enabled || !this.synth) return;
        this.synth.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const voices = this.synth.getVoices();
        const preferred = voices.find(v => v.name.includes("Google UK English Male") || v.name.includes("David") || v.lang === "en-US");
        if (preferred) utter.voice = preferred;
        utter.rate = 1.05;
        utter.pitch = 0.92;

        const waveBox = document.getElementById("voiceWaveBox");
        utter.onstart = () => waveBox && waveBox.classList.add("voice-active");
        utter.onend = () => waveBox && waveBox.classList.remove("voice-active");
        this.synth.speak(utter);
    }

    playBootSequence() {
        if (!this.enabled || !this.ctx) return;
        [320, 480, 640, 960].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.06);
            gain.gain.setValueAtTime(0.07, this.ctx.currentTime + i * 0.06);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + i * 0.06 + 0.12);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(this.ctx.currentTime + i * 0.06);
            osc.stop(this.ctx.currentTime + i * 0.06 + 0.12);
        });
    }

    playBlip(freq = 780, duration = 0.07) {
        if (!this.enabled || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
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
        osc.frequency.setValueAtTime(180, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1100, this.ctx.currentTime + 0.35);
        gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.36);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.36);
    }

    playThreatAlarm() {
        if (!this.enabled || !this.ctx) return;
        [0, 0.16, 0.32].forEach((delay, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "square";
            osc.frequency.setValueAtTime(idx % 2 === 0 ? 520 : 340, this.ctx.currentTime + delay);
            gain.gain.setValueAtTime(0.08, this.ctx.currentTime + delay);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + 0.14);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(this.ctx.currentTime + delay);
            osc.stop(this.ctx.currentTime + delay + 0.14);
        });
    }
}

class ThreatGlobe3D {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext("2d");
        this.nodes = [];
        this.angleY = 0;
        this.angleX = 0.28;
        this.ringAngle = 0;
        this.mouseX = 0;
        this.mouseY = 0;
        this.threatColor = { r: 0, g: 243, b: 255 };
        this.rotationSpeed = 0.004;
        this.scanningMode = false;

        this.resize();
        window.addEventListener("resize", () => this.resize());
        window.addEventListener("mousemove", (e) => {
            this.mouseX = (e.clientX / window.innerWidth - 0.5) * 0.015;
            this.mouseY = (e.clientY / window.innerHeight - 0.5) * 0.015;
        });

        this.generateSphereNodes(210);
        this.animate();
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    generateSphereNodes(count) {
        this.nodes = [];
        const goldenRatio = (1 + Math.sqrt(5)) / 2;
        for (let i = 0; i < count; i++) {
            const theta = (2 * Math.PI * i) / goldenRatio;
            const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
            this.nodes.push({
                x: Math.cos(theta) * Math.sin(phi),
                y: Math.sin(theta) * Math.sin(phi),
                z: Math.cos(phi),
                hotspot: i % 13 === 0,
                pulseOffset: Math.random() * Math.PI * 2
            });
        }
    }

    setScanning(active) {
        this.scanningMode = active;
        if (active) this.rotationSpeed = 0.018;
    }

    setAlertState(verdict) {
        this.scanningMode = false;
        if (verdict === "MALICIOUS") {
            this.threatColor = { r: 255, g: 42, b: 85 };
            this.rotationSpeed = 0.0085;
        } else if (verdict === "SUSPICIOUS") {
            this.threatColor = { r: 255, g: 184, b: 0 };
            this.rotationSpeed = 0.006;
        } else {
            this.threatColor = { r: 0, g: 255, b: 102 };
            this.rotationSpeed = 0.004;
        }
    }

    animate() {
        const { width, height } = this.canvas;
        this.ctx.clearRect(0, 0, width, height);

        const cx = width * 0.74;
        const cy = height * 0.48;
        const radius = Math.min(width, height) * 0.33;

        this.angleY += this.rotationSpeed + this.mouseX;
        this.angleX += this.mouseY * 0.25;
        this.ringAngle += 0.012;

        const { r, g, b } = this.threatColor;

        // 1. Outer HUD Radar Rings & Tick Marks
        this.ctx.save();
        this.ctx.translate(cx, cy);
        this.ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.16)`;
        this.ctx.lineWidth = 1.2;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, radius * 1.25, 0, Math.PI * 2);
        this.ctx.stroke();

        // Rotating Dashed Orbital Ring
        this.ctx.rotate(this.ringAngle);
        this.ctx.setLineDash([14, 10, 4, 10]);
        this.ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.35)`;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
        this.ctx.restore();

        // 2. Project 3D Sphere Nodes
        const cosY = Math.cos(this.angleY);
        const sinY = Math.sin(this.angleY);
        const cosX = Math.cos(this.angleX);
        const sinX = Math.sin(this.angleX);

        const projected = this.nodes.map((node) => {
            let x1 = node.x * cosY - node.z * sinY;
            let z1 = node.z * cosY + node.x * sinY;
            let y2 = node.y * cosX - z1 * sinX;
            let z2 = z1 * cosX + node.y * sinX;

            const scale = 2.4 / (2.4 - z2);
            return {
                sx: cx + x1 * radius * scale,
                sy: cy + y2 * radius * scale,
                z: z2,
                hotspot: node.hotspot,
                pulseOffset: node.pulseOffset
            };
        });

        // 3. Draw Neural Mesh Connections
        for (let i = 0; i < projected.length; i++) {
            if (projected[i].z < -0.15) continue;
            for (let j = i + 1; j < projected.length; j++) {
                if (projected[j].z < -0.15) continue;
                const dist = Math.hypot(projected[i].sx - projected[j].sx, projected[i].sy - projected[j].sy);
                if (dist < radius * 0.26) {
                    const alpha = (1 - dist / (radius * 0.26)) * 0.24;
                    this.ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
                    this.ctx.lineWidth = 0.85;
                    this.ctx.beginPath();
                    this.ctx.moveTo(projected[i].sx, projected[i].sy);
                    this.ctx.lineTo(projected[j].sx, projected[j].sy);
                    this.ctx.stroke();
                }
            }
        }

        // 4. Draw Nodes & Hotspots
        const time = Date.now() * 0.005;
        projected.forEach((p) => {
            const depthAlpha = Math.max(0.14, (p.z + 1) / 2);
            this.ctx.fillStyle = p.hotspot
                ? `rgba(255, 42, 85, ${depthAlpha})`
                : `rgba(${r}, ${g}, ${b}, ${depthAlpha})`;

            this.ctx.beginPath();
            this.ctx.arc(p.sx, p.sy, p.hotspot ? 3.2 : 1.6, 0, Math.PI * 2);
            this.ctx.fill();

            if (p.hotspot && p.z > 0.1) {
                const pulseRadius = 5 + Math.sin(time + p.pulseOffset) * 4.5;
                this.ctx.strokeStyle = `rgba(255, 42, 85, ${depthAlpha * 0.55})`;
                this.ctx.beginPath();
                this.ctx.arc(p.sx, p.sy, pulseRadius, 0, Math.PI * 2);
                this.ctx.stroke();
            }
        });

        requestAnimationFrame(() => this.animate());
    }
}

window.cyberAudio = new CyberVoiceAndAudio();
window.addEventListener("DOMContentLoaded", () => {
    window.threatGlobe = new ThreatGlobe3D("threatGlobeCanvas");
});