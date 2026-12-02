/* static/js/globe3d.js */

class CyberAudioEngine {
    constructor() {
        this.ctx = null;
        this.enabled = false;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
        this.enabled = true;
        this.playScanSweep();
    }

    playBlip(freq = 680, duration = 0.08) {
        if (!this.enabled || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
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
        osc.frequency.setValueAtTime(220, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.25);
        gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.26);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.26);
    }

    playThreatAlarm() {
        if (!this.enabled || !this.ctx) return;
        [0, 0.14].forEach((delay, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "square";
            osc.frequency.setValueAtTime(idx === 0 ? 440 : 310, this.ctx.currentTime + delay);
            gain.gain.setValueAtTime(0.09, this.ctx.currentTime + delay);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + 0.12);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(this.ctx.currentTime + delay);
            osc.stop(this.ctx.currentTime + delay + 0.12);
        });
    }
}

class ThreatGlobe3D {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext("2d");
        this.nodes = [];
        this.angleY = 0;
        this.angleX = 0.25;
        this.mouseX = 0;
        this.mouseY = 0;
        this.threatColor = { r: 0, g: 243, b: 255 }; // Default Cyan
        this.rotationSpeed = 0.0035;

        this.resize();
        window.addEventListener("resize", () => this.resize());
        window.addEventListener("mousemove", (e) => {
            this.mouseX = (e.clientX / window.innerWidth - 0.5) * 0.015;
            this.mouseY = (e.clientY / window.innerHeight - 0.5) * 0.015;
        });

        this.generateSphereNodes(170);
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
            const isHotspot = i % 11 === 0;
            this.nodes.push({
                x: Math.cos(theta) * Math.sin(phi),
                y: Math.sin(theta) * Math.sin(phi),
                z: Math.cos(phi),
                hotspot: isHotspot,
                pulseOffset: Math.random() * Math.PI * 2
            });
        }
    }

    setAlertState(verdict) {
        if (verdict === "MALICIOUS") {
            this.threatColor = { r: 255, g: 42, b: 85 };
            this.rotationSpeed = 0.009;
        } else if (verdict === "SUSPICIOUS") {
            this.threatColor = { r: 255, g: 184, b: 0 };
            this.rotationSpeed = 0.006;
        } else {
            this.threatColor = { r: 0, g: 255, b: 102 };
            this.rotationSpeed = 0.0035;
        }
    }

    animate() {
        const { width, height } = this.canvas;
        this.ctx.clearRect(0, 0, width, height);

        const cx = width * 0.72;
        const cy = height * 0.48;
        const radius = Math.min(width, height) * 0.34;

        this.angleY += this.rotationSpeed + this.mouseX;
        this.angleX += this.mouseY * 0.3;

        const cosY = Math.cos(this.angleY);
        const sinY = Math.sin(this.angleY);
        const cosX = Math.cos(this.angleX);
        const sinX = Math.sin(this.angleX);

        const projected = this.nodes.map((node) => {
            // Rotate Y
            let x1 = node.x * cosY - node.z * sinY;
            let z1 = node.z * cosY + node.x * sinY;
            // Rotate X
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

        const { r, g, b } = this.threatColor;

        // Draw wireframe connections
        for (let i = 0; i < projected.length; i++) {
            if (projected[i].z < -0.2) continue;
            for (let j = i + 1; j < projected.length; j++) {
                if (projected[j].z < -0.2) continue;
                const dx = projected[i].sx - projected[j].sx;
                const dy = projected[i].sy - projected[j].sy;
                const dist = Math.hypot(dx, dy);
                if (dist < radius * 0.28) {
                    const alpha = (1 - dist / (radius * 0.28)) * 0.22;
                    this.ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
                    this.ctx.lineWidth = 0.8;
                    this.ctx.beginPath();
                    this.ctx.moveTo(projected[i].sx, projected[i].sy);
                    this.ctx.lineTo(projected[j].sx, projected[j].sy);
                    this.ctx.stroke();
                }
            }
        }

        // Draw nodes & threat origin hotspots
        const time = Date.now() * 0.005;
        projected.forEach((p) => {
            const depthAlpha = Math.max(0.12, (p.z + 1) / 2);
            this.ctx.fillStyle = p.hotspot
                ? `rgba(255, 42, 85, ${depthAlpha})`
                : `rgba(${r}, ${g}, ${b}, ${depthAlpha})`;

            this.ctx.beginPath();
            this.ctx.arc(p.sx, p.sy, p.hotspot ? 3.2 : 1.7, 0, Math.PI * 2);
            this.ctx.fill();

            if (p.hotspot && p.z > 0.1) {
                const pulseRadius = 5 + Math.sin(time + p.pulseOffset) * 4;
                this.ctx.strokeStyle = `rgba(255, 42, 85, ${depthAlpha * 0.5})`;
                this.ctx.beginPath();
                this.ctx.arc(p.sx, p.sy, pulseRadius, 0, Math.PI * 2);
                this.ctx.stroke();
            }
        });

        requestAnimationFrame(() => this.animate());
    }
}

window.cyberAudio = new CyberAudioEngine();
window.addEventListener("DOMContentLoaded", () => {
    window.threatGlobe = new ThreatGlobe3D("threatGlobeCanvas");
});