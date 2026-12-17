(() => {
  const canvas = document.getElementById('eye-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const centerX = 80;
  const centerY = 56;
  const aimX = { position: 0, target: 0, velocity: 0 };
  const aimY = { position: 0, target: 0, velocity: 0 };
  let frame = 0;
  let previousTime;
  let idleSince;

  const rim = new Path2D('M7 57 Q42 26 80 27 Q118 26 153 57 Q118 86 80 87 Q42 86 7 57Z');
  const opening = new Path2D('M14 57 Q46 34 80 33 Q114 34 146 57 Q114 81 80 82 Q46 81 14 57Z');
  const upperEdge = new Path2D('M7 57 Q42 26 80 27 Q118 26 153 57');
  const lowerEdge = new Path2D('M20 62 Q49 84 80 84 Q113 83 140 63');
  const slit = new Path2D('M0 -21 Q-8 -5 -3 11 L0 22 Q8 5 3 -12Z');

  // Uneven shards around the iris give it texture using solid colors.
  const shardColors = ['#f6a641', '#d75a20', '#7b251d', '#ec782a', '#aa3120'];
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

    ctx.setTransform(canvas.width / 160, 0, 0, canvas.height / 112, 0, 0);
    ctx.clearRect(0, 0, 160, 112);
    ctx.save();
    ctx.translate(0, centerY);
    ctx.scale(1, lidScale(elapsed));
    ctx.translate(0, -centerY);
    ctx.fillStyle = '#64241d';
    ctx.fill(rim);
    ctx.strokeStyle = '#b14c2c';
    ctx.lineWidth = 1.5;
    ctx.stroke(upperEdge);
    ctx.fillStyle = '#190e13';
    ctx.fill(opening);

    ctx.save();
    ctx.clip(opening);
    ctx.translate(centerX + x, centerY + y + 1);
    ctx.fillStyle = '#b74123';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    shards.forEach((shard, index) => {
      ctx.fillStyle = shardColors[index % shardColors.length];
      ctx.fill(shard);
    });

    // Let the aperture breathe slowly between blinks.
    ctx.scale(1 + 0.22 * Math.sin(elapsed * 1.7), 1);
    ctx.strokeStyle = '#ffbd57';
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.stroke(slit);
    ctx.fillStyle = '#120b12';
    ctx.fill(slit);
    ctx.restore();

    ctx.strokeStyle = '#ed9350';
    ctx.lineWidth = 1.25;
    ctx.stroke(lowerEdge);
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
