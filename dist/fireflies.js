"use strict";
/**
 * Game of Light – level 0 prototype
 *
 * This script replaces the sparkle cursor with a boids-inspired firefly swarm.
 * Fireflies live on a toroidal world, seek light, coordinate short mating
 * handshakes, and react to the visitor's cursor as a controllable beacon.
 */
class FireflySimulation {
    constructor() {
        this.INITIAL_POPULATION = 12;
        this.MAX_POPULATION = 120;
        this.WORLD_MARGIN = 48;
        this.VISION_RADIUS = 180;
        this.SEPARATION_RADIUS = 28;
        this.CURSOR_ATTRACTION_RADIUS = 260;
        this.LIGHT_ATTRACTION_FORCE = 28;
        this.CURSOR_FORCE = 46;
        this.MATE_ATTRACTION = 58;
        this.MATE_DISTANCE = 26;
        this.MATE_SLOW_RADIUS = 70;
        this.MATE_APPROACH_SPEED = 22;
        this.MATE_HANDSHAKE_TIME = 0.65;
        this.MATE_ENERGY_THRESHOLD = 0.38;
        this.MATE_COST = 0.18;
        this.MATE_COOLDOWN = 4.2;
        this.MAX_SPEED = 90;
        this.WANDER_FORCE = 12;
        this.WANDER_JITTER = 6;
        this.ALIGNMENT_FORCE = 0.7;
        this.COHESION_FORCE = 4.6;
        this.SEPARATION_FORCE = 120;
        this.ENERGY_MOVE_COST = 0.035;
        this.ENERGY_DECAY = 0.0035;
        this.ENERGY_RECOVERY = 0.18;
        this.FLASH_COST = 0.22;
        this.LOW_SPEED_THRESHOLD = 18;
        this.LOW_ENERGY_THRESHOLD = 0.22;
        this.FLASH_PULSE_CENTER = 0.08;
        this.FLASH_PULSE_WIDTH = 0.07;
        this.SYNC_RADIUS = 90;
        this.SYNC_PULL = 1.5;
        this.fireflies = [];
        this.nextId = 0;
        this.births = 0;
        this.deaths = 0;
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.lastTimestamp = performance.now();
        this.cursorX = this.width / 2;
        this.cursorY = this.height / 2;
        this.cursorStrength = 0;
        this.cursorActive = false;
        this.lastCursorMove = performance.now();
        this.animationHandle = 0;
        this.glowCanvas = document.createElement('canvas');
        this.glowCanvas.width = this.width;
        this.glowCanvas.height = this.height;
        this.glowCanvas.style.position = 'fixed';
        this.glowCanvas.style.top = '0';
        this.glowCanvas.style.left = '0';
        this.glowCanvas.style.pointerEvents = 'none';
        this.glowCanvas.style.zIndex = '10';
        this.glowCanvas.style.mixBlendMode = 'screen';
        this.glowCtx = this.glowCanvas.getContext('2d', { alpha: true });
        document.body.appendChild(this.glowCanvas);
        this.canvas = document.createElement('canvas');
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.canvas.style.position = 'fixed';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.zIndex = '40';
        this.ctx = this.canvas.getContext('2d', { alpha: true });
        document.body.appendChild(this.canvas);
        this.overlay = document.createElement('div');
        this.overlay.id = 'firefly-hud';
        this.overlay.innerHTML = '<strong>Game of Light</strong>';
        document.body.appendChild(this.overlay);
        this.spawnInitialPopulation();
        this.registerEvents();
        this.animationHandle = requestAnimationFrame((timestamp) => this.tick(timestamp));
    }
    spawnInitialPopulation() {
        for (let i = 0; i < this.INITIAL_POPULATION; i++) {
            const x = this.WORLD_MARGIN + Math.random() * (this.width - this.WORLD_MARGIN * 2);
            const y = this.WORLD_MARGIN + Math.random() * (this.height - this.WORLD_MARGIN * 2);
            this.fireflies.push(this.createFirefly(x, y));
        }
    }
    createFirefly(x, y, energy = 0.6) {
        const flashPeriod = 1.6 + Math.random() * 0.8;
        return {
            id: this.nextId++,
            x,
            y,
            vx: (Math.random() - 0.5) * 20,
            vy: (Math.random() - 0.5) * 20,
            age: 0,
            maxAge: 28 + Math.random() * 18,
            energy,
            cooldown: 0,
            flashPhase: Math.random(),
            flashPeriod,
            wanderAngle: Math.random() * Math.PI * 2,
            matePartnerId: null,
            mateProgress: 0,
            desiredMateId: null,
            colorOffset: Math.random() * 20 - 10,
            maturityAge: 3 + Math.random() * 4,
            dead: false
        };
    }
    registerEvents() {
        window.addEventListener('resize', () => this.handleResize());
        window.addEventListener('mousemove', (event) => this.handlePointer(event.clientX, event.clientY));
        window.addEventListener('touchmove', (event) => {
            if (event.touches.length > 0) {
                const touch = event.touches[0];
                this.handlePointer(touch.clientX, touch.clientY);
            }
        }, { passive: true });
        window.addEventListener('touchstart', (event) => {
            if (event.touches.length > 0) {
                const touch = event.touches[0];
                this.handlePointer(touch.clientX, touch.clientY);
            }
        }, { passive: true });
    }
    handleResize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.glowCanvas.width = this.width;
        this.glowCanvas.height = this.height;
    }
    handlePointer(x, y) {
        this.cursorX = x;
        this.cursorY = y;
        this.cursorActive = true;
        this.cursorStrength = Math.min(1, this.cursorStrength + 0.2);
        this.lastCursorMove = performance.now();
    }
    tick(timestamp) {
        const dt = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000);
        this.lastTimestamp = timestamp;
        this.updateCursor(dt);
        this.updateFireflies(dt);
        this.handleMating(dt);
        this.render();
        this.updateOverlay();
        this.animationHandle = requestAnimationFrame((t) => this.tick(t));
    }
    updateCursor(dt) {
        if (!this.cursorActive) {
            this.cursorStrength = Math.max(0, this.cursorStrength - dt * 0.4);
            return;
        }
        const now = performance.now();
        if (now - this.lastCursorMove > 4000) {
            this.cursorStrength = Math.max(0, this.cursorStrength - dt * 0.2);
        }
        else {
            this.cursorStrength = Math.min(1, this.cursorStrength + dt * 0.6);
        }
    }
    updateFireflies(dt) {
        const alive = [];
        for (const firefly of this.fireflies) {
            if (firefly.dead) {
                this.deaths++;
                continue;
            }
            firefly.age += dt;
            firefly.cooldown = Math.max(0, firefly.cooldown - dt);
            firefly.flashPhase = (firefly.flashPhase + dt / firefly.flashPeriod) % 1;
            if (firefly.age >= firefly.maxAge || firefly.energy <= 0) {
                firefly.dead = true;
                this.deaths++;
                continue;
            }
            this.applyBehaviours(firefly, dt);
            alive.push(firefly);
        }
        this.fireflies = alive;
    }
    applyBehaviours(firefly, dt) {
        let ax = 0;
        let ay = 0;
        let neighborCount = 0;
        let alignmentX = 0;
        let alignmentY = 0;
        let cohesionX = 0;
        let cohesionY = 0;
        let separationX = 0;
        let separationY = 0;
        let closeNeighbors = 0;
        let bestMate = null;
        let bestMateDistance = Infinity;
        let brightestLightStrength = 0;
        let brightestLightX = 0;
        let brightestLightY = 0;
        for (const other of this.fireflies) {
            if (other === firefly || other.dead) {
                continue;
            }
            const { dx, dy, dist } = this.vectorBetween(firefly, other);
            if (dist > this.VISION_RADIUS) {
                continue;
            }
            neighborCount++;
            alignmentX += other.vx;
            alignmentY += other.vy;
            cohesionX += dx;
            cohesionY += dy;
            if (dist < this.SEPARATION_RADIUS) {
                closeNeighbors++;
                const avoidance = 1 - dist / this.SEPARATION_RADIUS;
                const safeDist = dist > 0 ? dist : 0.01;
                separationX -= (dx / safeDist) * avoidance;
                separationY -= (dy / safeDist) * avoidance;
            }
            if (this.isMateReady(firefly) && this.isMateReady(other) && dist < bestMateDistance) {
                bestMate = other;
                bestMateDistance = dist;
            }
            const pulse = this.getFlashPulse(other);
            const lightStrength = pulse * (1 - dist / this.VISION_RADIUS);
            if (lightStrength > brightestLightStrength) {
                brightestLightStrength = lightStrength;
                const safeDist = dist > 0 ? dist : 0.01;
                brightestLightX = dx / safeDist;
                brightestLightY = dy / safeDist;
            }
            if (pulse > 0.85 && dist < this.SYNC_RADIUS) {
                this.pullFlashPhaseTowards(firefly, other, dt * this.SYNC_PULL);
            }
        }
        if (closeNeighbors > 0) {
            ax += (separationX / closeNeighbors) * this.SEPARATION_FORCE;
            ay += (separationY / closeNeighbors) * this.SEPARATION_FORCE;
        }
        if (neighborCount > 0) {
            ax += (alignmentX / neighborCount - firefly.vx) * this.ALIGNMENT_FORCE;
            ay += (alignmentY / neighborCount - firefly.vy) * this.ALIGNMENT_FORCE;
            const cohDx = cohesionX / neighborCount;
            const cohDy = cohesionY / neighborCount;
            const cohDist = Math.hypot(cohDx, cohDy);
            if (cohDist > 0) {
                ax += (cohDx / cohDist) * this.COHESION_FORCE;
                ay += (cohDy / cohDist) * this.COHESION_FORCE;
            }
        }
        if (brightestLightStrength > 0) {
            ax += brightestLightX * brightestLightStrength * this.LIGHT_ATTRACTION_FORCE;
            ay += brightestLightY * brightestLightStrength * this.LIGHT_ATTRACTION_FORCE;
        }
        if (this.cursorStrength > 0) {
            const { dx, dy, dist } = this.vectorToPoint(firefly.x, firefly.y, this.cursorX, this.cursorY);
            if (dist < this.CURSOR_ATTRACTION_RADIUS) {
                const normalized = dist > 0 ? 1 - dist / this.CURSOR_ATTRACTION_RADIUS : 1;
                const attraction = this.cursorStrength * normalized * normalized * this.CURSOR_FORCE;
                const safeDist = dist > 0 ? dist : 0.01;
                ax += (dx / safeDist) * attraction;
                ay += (dy / safeDist) * attraction;
            }
        }
        firefly.desiredMateId = bestMate ? bestMate.id : null;
        if (bestMate && bestMateDistance > 0) {
            const { dx, dy, dist } = this.vectorBetween(firefly, bestMate);
            const matePull = this.MATE_ATTRACTION * (1 - Math.min(dist, this.VISION_RADIUS) / this.VISION_RADIUS);
            const safeDist = dist > 0 ? dist : 0.01;
            ax += (dx / safeDist) * matePull;
            ay += (dy / safeDist) * matePull;
            if (dist < this.MATE_SLOW_RADIUS) {
                const desiredSpeed = this.MATE_APPROACH_SPEED;
                const currentSpeed = Math.hypot(firefly.vx, firefly.vy);
                if (currentSpeed > desiredSpeed) {
                    const blend = 0.08;
                    firefly.vx = firefly.vx * (1 - blend) + (dx / safeDist) * desiredSpeed * blend;
                    firefly.vy = firefly.vy * (1 - blend) + (dy / safeDist) * desiredSpeed * blend;
                }
            }
        }
        firefly.wanderAngle += (Math.random() - 0.5) * this.WANDER_JITTER * dt;
        ax += Math.cos(firefly.wanderAngle) * this.WANDER_FORCE;
        ay += Math.sin(firefly.wanderAngle) * this.WANDER_FORCE;
        const speed = Math.hypot(firefly.vx, firefly.vy);
        const energyDrain = speed * this.ENERGY_MOVE_COST * dt + this.ENERGY_DECAY * dt;
        firefly.energy = Math.max(0, firefly.energy - energyDrain);
        const flashPulse = this.getFlashPulse(firefly);
        if (flashPulse > 0.6) {
            firefly.energy = Math.max(0, firefly.energy - this.FLASH_COST * dt * flashPulse);
        }
        if (speed < this.LOW_SPEED_THRESHOLD) {
            firefly.energy = Math.min(1, firefly.energy + this.ENERGY_RECOVERY * dt * (1 - speed / this.LOW_SPEED_THRESHOLD));
        }
        if (firefly.energy < this.LOW_ENERGY_THRESHOLD) {
            ax *= 0.6;
            ay *= 0.6;
            firefly.vx *= 0.94;
            firefly.vy *= 0.94;
        }
        firefly.vx += ax * dt;
        firefly.vy += ay * dt;
        const newSpeed = Math.hypot(firefly.vx, firefly.vy);
        if (newSpeed > this.MAX_SPEED) {
            const scale = this.MAX_SPEED / newSpeed;
            firefly.vx *= scale;
            firefly.vy *= scale;
        }
        firefly.x += firefly.vx * dt;
        firefly.y += firefly.vy * dt;
        this.wrapPosition(firefly);
    }
    handleMating(dt) {
        for (let i = 0; i < this.fireflies.length; i++) {
            const a = this.fireflies[i];
            if (!this.isMateReady(a)) {
                a.matePartnerId = null;
                a.mateProgress = 0;
                continue;
            }
            for (let j = i + 1; j < this.fireflies.length; j++) {
                const b = this.fireflies[j];
                if (!this.isMateReady(b)) {
                    continue;
                }
                const { dist } = this.vectorBetween(a, b);
                if (dist > this.MATE_DISTANCE) {
                    if (a.matePartnerId === b.id) {
                        a.matePartnerId = null;
                        a.mateProgress = 0;
                    }
                    if (b.matePartnerId === a.id) {
                        b.matePartnerId = null;
                        b.mateProgress = 0;
                    }
                    continue;
                }
                const intentMatch = (a.desiredMateId === b.id || dist < this.MATE_DISTANCE * 0.6) &&
                    (b.desiredMateId === a.id || dist < this.MATE_DISTANCE * 0.6);
                if (!intentMatch) {
                    if (a.matePartnerId === b.id) {
                        a.matePartnerId = null;
                        a.mateProgress = 0;
                    }
                    if (b.matePartnerId === a.id) {
                        b.matePartnerId = null;
                        b.mateProgress = 0;
                    }
                    continue;
                }
                if (a.matePartnerId === b.id) {
                    a.mateProgress += dt;
                }
                else {
                    a.matePartnerId = b.id;
                    a.mateProgress = dt;
                }
                if (b.matePartnerId === a.id) {
                    b.mateProgress += dt;
                }
                else {
                    b.matePartnerId = a.id;
                    b.mateProgress = dt;
                }
                if (a.mateProgress >= this.MATE_HANDSHAKE_TIME && b.mateProgress >= this.MATE_HANDSHAKE_TIME) {
                    this.spawnOffspring(a, b);
                }
            }
        }
    }
    spawnOffspring(parentA, parentB) {
        if (this.fireflies.length >= this.MAX_POPULATION) {
            parentA.matePartnerId = null;
            parentA.mateProgress = 0;
            parentB.matePartnerId = null;
            parentB.mateProgress = 0;
            return;
        }
        const midpoint = this.midpoint(parentA, parentB);
        const childEnergy = Math.min(1, (parentA.energy + parentB.energy) * 0.5);
        const child = this.createFirefly(midpoint.x, midpoint.y, childEnergy * 0.8 + 0.2);
        child.vx = (parentA.vx + parentB.vx) * 0.5 + (Math.random() - 0.5) * 12;
        child.vy = (parentA.vy + parentB.vy) * 0.5 + (Math.random() - 0.5) * 12;
        child.flashPhase = (parentA.flashPhase + parentB.flashPhase) * 0.5 % 1;
        this.fireflies.push(child);
        this.births++;
        parentA.energy = Math.max(0, parentA.energy - this.MATE_COST);
        parentB.energy = Math.max(0, parentB.energy - this.MATE_COST);
        parentA.cooldown = this.MATE_COOLDOWN;
        parentB.cooldown = this.MATE_COOLDOWN;
        parentA.matePartnerId = null;
        parentB.matePartnerId = null;
        parentA.mateProgress = 0;
        parentB.mateProgress = 0;
    }
    render() {
        this.glowCtx.fillStyle = 'rgba(8, 5, 2, 0.28)';
        this.glowCtx.fillRect(0, 0, this.width, this.height);
        this.ctx.clearRect(0, 0, this.width, this.height);
        for (const firefly of this.fireflies) {
            const pulse = this.getFlashPulse(firefly);
            const intensity = 0.25 + pulse * 0.75;
            const hue = 48 + firefly.colorOffset;
            const radius = 3 + intensity * 3;
            const glowRadius = 45 + intensity * 60;
            const alpha = 0.45 + intensity * 0.35;
            const gradient = this.glowCtx.createRadialGradient(firefly.x, firefly.y, 0, firefly.x, firefly.y, glowRadius);
            gradient.addColorStop(0, `hsla(${hue}, 100%, ${70 + intensity * 20}%, ${alpha})`);
            gradient.addColorStop(0.6, `hsla(${hue + 10}, 100%, 60%, ${alpha * 0.55})`);
            gradient.addColorStop(1, 'hsla(40, 90%, 40%, 0)');
            this.glowCtx.fillStyle = gradient;
            this.glowCtx.beginPath();
            this.glowCtx.arc(firefly.x, firefly.y, glowRadius, 0, Math.PI * 2);
            this.glowCtx.fill();
            this.ctx.beginPath();
            this.ctx.fillStyle = `hsla(${hue}, 95%, ${62 + intensity * 25}%, ${0.82})`;
            this.ctx.arc(firefly.x, firefly.y, radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.beginPath();
            this.ctx.strokeStyle = `hsla(${hue + 15}, 100%, 70%, ${0.35 + intensity * 0.4})`;
            this.ctx.lineWidth = 1.2;
            this.ctx.arc(firefly.x, firefly.y, radius + 4 + pulse * 6, 0, Math.PI * 2);
            this.ctx.stroke();
        }
    }
    updateOverlay() {
        const population = this.fireflies.length;
        const avgEnergy = population > 0
            ? this.fireflies.reduce((sum, f) => sum + f.energy, 0) / population
            : 0;
        const flashing = population > 0
            ? this.fireflies.reduce((sum, f) => sum + (this.getFlashPulse(f) > 0.7 ? 1 : 0), 0)
            : 0;
        const syncRatio = population > 0 ? Math.round((flashing / population) * 100) : 0;
        const cursorHint = this.cursorStrength > 0.05 ? 'Cursor beacon active' : 'Move your cursor to guide the swarm';
        this.overlay.innerHTML = `
      <strong>Game of Light</strong>
      <div class="hud-row"><span>Population</span><span>${population}</span></div>
      <div class="hud-row"><span>Births</span><span>${this.births}</span><span>Deaths</span><span>${this.deaths}</span></div>
      <div class="hud-row"><span>Avg energy</span><span>${avgEnergy.toFixed(2)}</span><span>Flash sync</span><span>${syncRatio}%</span></div>
      <div class="hint">${cursorHint}</div>
    `;
    }
    getFlashPulse(firefly) {
        const phase = firefly.flashPhase;
        const distanceDirect = Math.abs(phase - this.FLASH_PULSE_CENTER);
        const distanceWrapped = Math.abs((phase + 1) - this.FLASH_PULSE_CENTER);
        const distance = Math.min(distanceDirect, distanceWrapped);
        const width = this.FLASH_PULSE_WIDTH;
        const gaussian = Math.exp(-Math.pow(distance, 2) / (2 * width * width));
        return Math.min(1, gaussian);
    }
    pullFlashPhaseTowards(target, source, weight) {
        let diff = source.flashPhase - target.flashPhase;
        if (diff > 0.5) {
            diff -= 1;
        }
        else if (diff < -0.5) {
            diff += 1;
        }
        target.flashPhase = (target.flashPhase + diff * weight) % 1;
        if (target.flashPhase < 0) {
            target.flashPhase += 1;
        }
    }
    isMateReady(firefly) {
        return !firefly.dead && firefly.cooldown <= 0 && firefly.energy >= this.MATE_ENERGY_THRESHOLD && firefly.age >= firefly.maturityAge;
    }
    wrapPosition(firefly) {
        if (firefly.x < 0) {
            firefly.x += this.width;
        }
        else if (firefly.x >= this.width) {
            firefly.x -= this.width;
        }
        if (firefly.y < 0) {
            firefly.y += this.height;
        }
        else if (firefly.y >= this.height) {
            firefly.y -= this.height;
        }
    }
    vectorBetween(a, b) {
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        if (dx > this.width / 2) {
            dx -= this.width;
        }
        else if (dx < -this.width / 2) {
            dx += this.width;
        }
        if (dy > this.height / 2) {
            dy -= this.height;
        }
        else if (dy < -this.height / 2) {
            dy += this.height;
        }
        const dist = Math.hypot(dx, dy);
        return { dx, dy, dist };
    }
    vectorToPoint(x, y, px, py) {
        const dx = px - x;
        const dy = py - y;
        const dist = Math.hypot(dx, dy);
        return { dx, dy, dist };
    }
    midpoint(a, b) {
        const { dx, dy } = this.vectorBetween(a, b);
        let x = a.x + dx / 2;
        let y = a.y + dy / 2;
        if (x < 0) {
            x += this.width;
        }
        else if (x >= this.width) {
            x -= this.width;
        }
        if (y < 0) {
            y += this.height;
        }
        else if (y >= this.height) {
            y -= this.height;
        }
        return { x, y };
    }
}
document.addEventListener('DOMContentLoaded', () => {
    if (!document.body) {
        return;
    }
    new FireflySimulation();
});
