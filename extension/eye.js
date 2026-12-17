(() => {
  const canvas = document.getElementById('eye-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const gold = getComputedStyle(canvas).getPropertyValue('--accent-gold').trim();
  const centerX = 80;
  const centerY = 56;
  const aimX = { position: 0, target: 0, velocity: 0 };
  const aimY = { position: 0, target: 0, velocity: 0 };
  let frame = 0;
  let previousTime;
  let idleSince;

  const slit = new Path2D('M0 -21 Q-8 -5 -3 11 L0 22 Q8 5 3 -12Z');
  const iris = new Path2D();
  iris.ellipse(0, 0, 23, 28, 0, 0, Math.PI * 2);

  // Uneven shards around the iris give it texture using solid colors.
  const shardColors = ['#a34c29', '#863721', '#57201b', '#b85127', '#75281e'];
  const shards = Array.from({ length: 22 }, (_, index) => {
    const angle = index * Math.PI / 11;
    const inner = 0.35 + 0.11 * Math.cos(index * 3.1);
    const tip = 0.93 + 0.06 * Math.sin(index * 2.4);
    const path = new Path2D();
    path.moveTo(22 * inner * Math.cos(angle), 27 * inner * Math.sin(angle));
    path.lineTo(22 * tip * Math.cos(angle - 0.09), 27 * tip * Math.sin(angle - 0.09));
    path.lineTo(22 * tip * Math.cos(angle + 0.09), 27 * tip * Math.sin(angle + 0.09));
    path.closePath();
    return path;
  });

  const flameColors = ['#a23d24', '#df732f', '#efa64e', gold];
  const flames = Array.from({ length: 17 }, (_, index) => ({
    x: ((index * 7) % 17 - 8) * 2.6,
    phase: (index * 0.618) % 1,
    life: 1.05 + (index % 5) * 0.23,
    width: 2.3 + (index % 4) * 0.85,
    height: 11 + (index % 6) * 2.4,
    curl: index % 2 === 0 ? 1 : -1,
    color: flameColors[index % flameColors.length],
  }));

  const ribbons = [
    { lane: 0, width: 29, reach: 1, color: '#772b21' },
    { lane: -0.54, width: 13, reach: 0.94, color: '#bb4827' },
    { lane: 0.53, width: 13, reach: 0.88, color: '#a43a24' },
    { lane: 0.04, width: 10, reach: 0.96, color: '#dc692e' },
    { lane: -0.39, width: 7, reach: 0.82, color: '#f19a48' },
    { lane: 0.42, width: 6, reach: 0.75, color: '#e8873c' },
    { lane: -0.07, width: 4, reach: 0.7, color: gold },
  ];

  function flameEnvelope(progress) {
    return Math.pow(1 - progress, 0.82);
  }

  function drawFlameWings(elapsed, gazeX) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      const reach = 70 - side * gazeX;
      const phase = side === 1 ? 1.7 : 0;

      ribbons.forEach((ribbon, index) => {
        const ripplePhase = elapsed * 12 + phase + index * 0.9;
        const tip = (reach + 5 * Math.sin(elapsed * 5.2 + phase + index * 1.4)) * ribbon.reach;
        const points = Array.from({ length: 26 }, (_, step) => {
          const progress = step / 25;
          const envelope = flameEnvelope(progress);
          const x = 8 + (tip - 8) * progress;
          // Crests travel outward as the phase advances, then taper to a point.
          const wave = Math.sin(x * 0.23 - ripplePhase);
          const curl = Math.sin(x * 0.41 - ripplePhase * 1.37) * 3.5;
          const y = envelope * (ribbon.lane * 29 + wave * 7 + curl);
          const width = envelope * ribbon.width * (0.8 + wave * 0.25);
          return { x, top: y - width, bottom: y + width };
        });
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].top);
        for (const point of points) ctx.lineTo(point.x, point.top);
        for (let i = points.length - 1; i >= 0; i--) ctx.lineTo(points[i].x, points[i].bottom);
        ctx.closePath();
        ctx.fillStyle = ribbon.color;
        ctx.fill();
      });

      // Bright tongues accelerate outward and curl as they stretch and cool.
      for (let i = 0; i < 10; i++) {
        const age = (elapsed / (0.58 + (i % 4) * 0.14) + i * 0.618 + phase) % 1;
        const travel = age * (0.55 + 0.45 * age);
        const heat = Math.sin(Math.PI * age);
        const x = 16 + (reach - 7) * travel;
        const lane = ((i * 7) % 10 - 4.5) * 4.6;
        const y = (lane + 10 * Math.sin(age * 6 + i)) * flameEnvelope(travel);
        const tail = 9 + 21 * age;
        const curl = Math.sin(age * 8 + i) * 11;
        const width = 5 * heat;
        ctx.globalAlpha = 0.95 * heat;
        ctx.fillStyle = i % 3 === 0 ? gold : '#ff984d';
        ctx.beginPath();
        ctx.moveTo(x - tail, y - curl);
        ctx.bezierCurveTo(x - tail * 0.65, y - curl, x - tail * 0.3, y - width, x, y);
        ctx.bezierCurveTo(x - tail * 0.4, y + width * 2, x - tail * 0.7, y - curl + width, x - tail, y - curl);
        ctx.fill();
      }

      ctx.fillStyle = '#ffd99a';
      for (let i = 0; i < 7; i++) {
        const age = (elapsed / (0.8 + i * 0.07) + i * 0.37 + phase) % 1;
        const x = 20 + (reach - 13) * age;
        const y = ((i % 4) - 1.5) * 8 * (1 - age) + Math.sin(age * 4 + i) * 5;
        ctx.globalAlpha = 0.95 * Math.sin(Math.PI * age);
        ctx.beginPath();
        ctx.ellipse(x, y, 1.15 + age * 0.7, 0.55, 0.15 * Math.cos(i), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawFire(elapsed) {
    ctx.save();
    ctx.clip(iris);
    for (const flame of flames) {
      const age = (elapsed / flame.life + flame.phase) % 1;
      const heat = Math.sin(Math.PI * age);
      const base = 29 - age * 59;
      const sway = Math.sin(elapsed * 3.8 + flame.phase * 12);
      const x = flame.x + sway * (1 + 4 * age);
      const width = flame.width * (1 - age * 0.68);
      const height = flame.height * (0.65 + heat * 0.55);
      const curl = flame.curl * (1 + 6 * age) + sway * 3;

      // Each ribbon climbs and narrows as its tip curls away from the base.
      ctx.globalAlpha = heat * 0.88;
      ctx.fillStyle = flame.color;
      ctx.beginPath();
      ctx.moveTo(x - width, base);
      ctx.bezierCurveTo(x - width * 2, base - height * 0.6, x + curl, base - height * 0.65, x + curl, base - height);
      ctx.bezierCurveTo(x + curl + width * 1.6, base - height * 0.47, x + width, base - height * 0.25, x + width, base);
      ctx.quadraticCurveTo(x, base + width, x - width, base);
      ctx.fill();

      ctx.globalAlpha = heat * (1 - age) * 0.65;
      ctx.strokeStyle = gold;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(x + width * 0.2, base - 1);
      ctx.quadraticCurveTo(x - width * 0.5, base - height * 0.35, x + curl * 0.72, base - height * 0.7);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffe3a4';
    for (let i = 0; i < 6; i++) {
      const age = (elapsed / (1.15 + i * 0.13) + i * 0.37) % 1;
      const x = (i - 2.5) * 6.8 + Math.sin(age * 5 + i) * 3;
      const y = 24 - age * 52;
      ctx.globalAlpha = 0.85 * Math.sin(Math.PI * age);
      ctx.beginPath();
      ctx.ellipse(x, y, 0.45 + (i % 3) * 0.2, 0.95, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function advance(axis, dt, speed) {
    if (motion.matches) {
      axis.position = axis.target;
      axis.velocity = 0;
      return axis.position;
    }
    // A critically damped spring eases in and settles without overshooting a fixed target.
    const offset = axis.position - axis.target;
    const slope = axis.velocity + speed * offset;
    const decay = Math.exp(-speed * dt);
    axis.position = axis.target + (offset + slope * dt) * decay;
    axis.velocity = (axis.velocity - speed * slope * dt) * decay;
    return axis.position;
  }

  function lidScale(elapsed) {
    const phase = elapsed % 8.4;
    const blinkTime = phase - 7.65;
    if (blinkTime <= 0 || blinkTime >= 0.68) return 1;
    const progress = blinkTime < 0.15 ? blinkTime / 0.15 : Math.max(0, (0.68 - blinkTime) / 0.45);
    const closed = Math.min(1, progress);
    return 1 - 0.93 * closed * closed * (3 - 2 * closed);
  }

  function draw(time) {
    idleSince ??= time;
    const elapsed = motion.matches ? 0 : (time - idleSince) / 1000;
    const dt = previousTime === undefined ? 0 : (time - previousTime) / 1000;
    previousTime = time;
    const returning = aimX.target === 0 && aimY.target === 0;
    const x = advance(aimX, dt, returning ? 7 : 10);
    const y = advance(aimY, dt, returning ? 7 : 10);
    const hover = 10 * Math.sin(elapsed * 2.1);

    ctx.setTransform(canvas.width / 160, 0, 0, canvas.height / 112, 0, 0);
    ctx.clearRect(0, 0, 160, 112);
    ctx.save();
    ctx.translate(0, centerY + hover);
    ctx.scale(1, lidScale(elapsed));
    ctx.translate(0, -centerY);
    ctx.translate(centerX + x, centerY + y + 1);
    drawFlameWings(elapsed, x);
    ctx.fillStyle = '#743020';
    ctx.fill(iris);
    shards.forEach((shard, index) => {
      ctx.fillStyle = shardColors[index % shardColors.length];
      ctx.fill(shard);
    });
    drawFire(elapsed);

    // Let the aperture breathe slowly between blinks.
    ctx.scale(1 + 0.22 * Math.sin(elapsed * 1.7), 1);
    ctx.fillStyle = '#120b12';
    ctx.fill(slit);
    ctx.restore();
    if (!motion.matches) frame = requestAnimationFrame(draw);
  }

  function updateMotion() {
    cancelAnimationFrame(frame);
    previousTime = idleSince = undefined;
    if (motion.matches) draw(performance.now());
    else frame = requestAnimationFrame(draw);
  }

  document.addEventListener('pointermove', event => {
    const bounds = canvas.getBoundingClientRect();
    const dx = event.clientX - (bounds.left + bounds.width / 2);
    const dy = event.clientY - (bounds.top + bounds.height / 2);
    const distance = Math.max(140, Math.hypot(dx, dy));
    aimX.target = 14 * dx / distance;
    aimY.target = 5 * dy / distance;
    if (motion.matches) draw(performance.now());
  });
  document.addEventListener('pointerleave', () => {
    aimX.target = aimY.target = 0;
    if (motion.matches) draw(performance.now());
  });
  motion.addEventListener('change', updateMotion);
  updateMotion();
})();
