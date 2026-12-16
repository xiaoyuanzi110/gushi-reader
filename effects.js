const canvas = document.getElementById('bg-canvas');
const ctx = canvas.getContext('2d');

let width, height;
let particles = [];
let animationFrameId;
let currentEffect = 'ink';
let currentParams = { density: 1, speed: 1, brightness: 1 };

function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const bgGradientsDark = {
    star: 'radial-gradient(circle at 50% 50%, #1a2b4c 0%, #0f1419 100%)',
    petal: 'radial-gradient(circle at 50% 50%, #2c1a22 0%, #0f1419 100%)',
    water: 'radial-gradient(circle at 50% 50%, #1a3038 0%, #0f1419 100%)',
    rain: 'radial-gradient(circle at 50% 50%, #1a2330 0%, #0f1419 100%)',
    mountain: 'radial-gradient(circle at 50% 100%, #252d33 0%, #0f1419 100%)',
    ink: 'radial-gradient(circle at 50% 50%, #2a3036 0%, #0f1419 100%)',
    wind: 'radial-gradient(circle at 50% 50%, #2a261c 0%, #0f1419 100%)'
};

const bgGradientsLight = {
    star: 'radial-gradient(circle at 50% 50%, #f5f2eb 0%, #e8e4d9 100%)',
    petal: 'radial-gradient(circle at 50% 50%, #fcf0f2 0%, #f5f2eb 100%)',
    water: 'radial-gradient(circle at 50% 50%, #e6f0f2 0%, #f5f2eb 100%)',
    rain: 'radial-gradient(circle at 50% 50%, #e8ecf0 0%, #f5f2eb 100%)',
    mountain: 'radial-gradient(circle at 50% 100%, #e0e2e6 0%, #f5f2eb 100%)',
    ink: 'radial-gradient(circle at 50% 50%, #ebe9e4 0%, #f5f2eb 100%)',
    wind: 'radial-gradient(circle at 50% 50%, #f2ede0 0%, #f5f2eb 100%)'
};

const colorsDark = {
    star: ['#ffffff', '#8fb8d8', '#ffd700'],
    petal: ['#e08b9e', '#f2a6b5', '#d17389', '#88c999'],
    water: ['#5a9aaa', '#6caabc', '#8fb8d8'],
    rain: ['#8fb8d8', '#a0c0d0', '#c0d0e0'],
    mountain: ['#4a5a6a', '#5a6a7a', '#6a7a8a'],
    ink: ['#6a7a8a', '#8a9aaa', '#aabaca'],
    wind: ['#d0c8b0', '#b0a890', '#e0d8c0']
};

const colorsLight = {
    star: ['#8c4356', '#556070', '#b0a890'],
    petal: ['#e08b9e', '#d17389', '#88c999'],
    water: ['#4a7a8c', '#5c8a9d', '#8fb8d8'],
    rain: ['#7a9aaa', '#90b0c0', '#a0c0d0'],
    mountain: ['#6a7a8a', '#7a8a9a', '#8a9aaa'],
    ink: ['#4a5a6a', '#5a6a7a', '#7a8a9a'],
    wind: ['#c0b8a0', '#a0a080', '#d0c8b0']
};

function applyBackground() {
    const isLight = document.body.getAttribute('data-theme') === 'light';
    const bgDict = isLight ? bgGradientsLight : bgGradientsDark;
    document.body.style.background = bgDict[currentEffect];
}

const observer = new MutationObserver(() => applyBackground());
observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });

class Particle {
    constructor(effect, speedMult = 1, brightnessMult = 1) {
        this.effect = effect;
        this.speedMult = speedMult;
        this.brightnessMult = brightnessMult;
        this.reset(true);
    }

    reset(init = false) {
        this.x = Math.random() * width;
        this.y = init ? Math.random() * height : -20;
        this.vx = 0; this.vy = 0; this.size = 1; this.alpha = 1;

        const isLight = document.body.getAttribute('data-theme') === 'light';
        const palette = isLight ? colorsLight[this.effect] : colorsDark[this.effect];
        this.color = palette[Math.floor(Math.random() * palette.length)];

        if (this.effect === 'star') {
            this.size = Math.random() * 2 + 0.5;
            this.vx = (Math.random() - 0.5) * 0.2;
            this.vy = (Math.random() - 0.5) * 0.2;
            this.alpha = Math.random() * 0.8 + 0.2;
        } else if (this.effect === 'petal') {
            this.size = Math.random() * 6 + 3;
            this.vx = (Math.random() - 0.5) * 1.5;
            this.vy = Math.random() * 1.5 + 0.5;
            this.alpha = Math.random() * 0.6 + 0.2;
            this.angle = Math.random() * Math.PI * 2;
        } else if (this.effect === 'water') {
            this.size = Math.random() * 3 + 1;
            this.y = init ? Math.random() * height : height + 20;
            this.vy = -(Math.random() * 0.5 + 0.2);
            this.alpha = Math.random() * 0.5 + 0.1;
        } else if (this.effect === 'rain') {
            this.size = Math.random() * 20 + 10;
            this.y = init ? Math.random() * height : -this.size;
            this.vx = -2;
            this.vy = Math.random() * 15 + 15;
            this.alpha = Math.random() * 0.4 + 0.1;
        } else if (this.effect === 'mountain') {
            this.size = Math.random() * 100 + 50;
            this.y = height - Math.random() * 100 + 20;
            this.vx = (Math.random() - 0.5) * 0.5;
            this.vy = 0;
            this.alpha = Math.random() * 0.2 + 0.1;
        } else if (this.effect === 'ink') {
            this.size = Math.random() * 80 + 30;
            this.vx = (Math.random() - 0.5) * 0.3;
            this.vy = (Math.random() - 0.5) * 0.3;
            this.alpha = Math.random() * 0.2 + 0.1;
        } else if (this.effect === 'wind') {
            this.size = Math.random() * 2 + 1;
            this.y = Math.random() * height;
            this.vx = Math.random() * 10 + 5;
            this.vy = 0;
            this.alpha = Math.random() * 0.5 + 0.2;
            this.tail = Math.random() * 100 + 40;
        }
    }

    update() {
        const s = this.speedMult;

        if (this.effect === 'star') {
            this.x += this.vx * s;
            this.y += this.vy * s;
            this.alpha = 0.2 + Math.abs(Math.sin(Date.now() * 0.001 + this.x)) * 0.8;
        } else if (this.effect === 'petal') {
            this.x += (this.vx + Math.sin(Date.now() * 0.001 + this.angle) * 0.5) * s;
            this.y += this.vy * s;
            this.angle += 0.02 * s;
            if (this.y > height + this.size) this.reset();
        } else if (this.effect === 'water') {
            this.y += this.vy * s;
            if (this.y < -this.size) this.reset();
        } else if (this.effect === 'rain') {
            this.x += this.vx * s;
            this.y += this.vy * s;
            if (this.y > height || this.x < 0) this.reset();
        } else if (this.effect === 'mountain') {
            this.x += this.vx * s;
            if (this.x < -this.size) this.x = width + this.size;
            if (this.x > width + this.size) this.x = -this.size;
        } else if (this.effect === 'ink') {
            this.x += this.vx * s;
            this.y += this.vy * s;
            if (this.x < 0 || this.x > width) this.vx *= -1;
            if (this.y < 0 || this.y > height) this.vy *= -1;
        } else if (this.effect === 'wind') {
            this.x += this.vx * s;
            if (this.x > width + this.tail) {
                this.x = -this.tail;
                this.y = Math.random() * height;
            }
        }
    }

    draw() {
        ctx.globalAlpha = Math.min(1, this.alpha * this.brightnessMult);

        if (this.effect === 'star' || this.effect === 'water' || this.effect === 'ink') {
            ctx.shadowBlur = 15;
            ctx.shadowColor = this.color;
        } else {
            ctx.shadowBlur = 0;
        }

        if (this.effect === 'rain') {
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x + this.vx * this.speedMult, this.y + this.size);
            ctx.stroke();
        } else if (this.effect === 'wind') {
            ctx.strokeStyle = this.color;
            ctx.lineWidth = this.size;
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x - this.tail, this.y);
            ctx.stroke();
        } else if (this.effect === 'petal') {
            ctx.fillStyle = this.color;
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.angle);
            ctx.beginPath();
            ctx.ellipse(0, 0, this.size, this.size * 0.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else {
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function initParticles(effect, params = {}) {
    const density = params.density ?? 1;
    const speed = params.speed ?? 1;
    const brightness = params.brightness ?? 1;

    particles = [];
    let baseCount = 50;
    if (effect === 'star') baseCount = 150;
    else if (effect === 'petal') baseCount = 50;
    else if (effect === 'water') baseCount = 60;
    else if (effect === 'rain') baseCount = 150;
    else if (effect === 'mountain') baseCount = 20;
    else if (effect === 'ink') baseCount = 60;
    else if (effect === 'wind') baseCount = 80;

    const count = Math.max(1, Math.round(baseCount * density));
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(effect, speed, brightness));
    }
}

function loop() {
    ctx.clearRect(0, 0, width, height);
    for (let p of particles) {
        p.update();
        p.draw();
    }
    animationFrameId = requestAnimationFrame(loop);
}

window.switchEffect = function(effectData) {
    let name = 'ink', density = 1, speed = 1, brightness = 1;

    if (Array.isArray(effectData)) {
        name = effectData[0] || 'ink';
        if (effectData[1] !== undefined && !isNaN(Number(effectData[1]))) density = Number(effectData[1]);
        if (effectData[2] !== undefined && !isNaN(Number(effectData[2]))) speed = Number(effectData[2]);
        if (effectData[3] !== undefined && !isNaN(Number(effectData[3]))) brightness = Number(effectData[3]);
    } else if (typeof effectData === 'string') {
        name = effectData;
    }

    const valid = ['star', 'petal', 'water', 'rain', 'mountain', 'ink', 'wind'];
    currentEffect = valid.includes(name) ? name : 'ink';
    currentParams = { density, speed, brightness };
    initParticles(currentEffect, currentParams);
    applyBackground();
};

// 启动默认
initParticles(currentEffect, currentParams);
applyBackground();
loop();