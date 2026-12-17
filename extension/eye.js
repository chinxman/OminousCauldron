(() => {
  const canvas = document.getElementById('eye-canvas');
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const target = { x: 0, y: 0 };
  const gaze = { x: 0, y: 0 };
  let frame = 0;

  function draw(time) {
    const t = motion.matches ? 0 : time / 1000;
    const blend = motion.matches ? 1 : 0.17;
    gaze.x += (target.x - gaze.x) * blend;
    gaze.y += (target.y - gaze.y) * blend;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 160, 112);

    // Three broad, translucent shapes give the flame a softer abstract motion.
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(t * (1.7 + i * .4) + i * 2) * 5;
      const height = 22 + i * 5 + Math.sin(t * 2.1 + i) * 3;
      const x = 47 + i * 25;
      const gradient = ctx.createLinearGradient(0, 60, 0, 18);
      gradient.addColorStop(0, i === 1 ? '#ffb751' : '#dd652f');
      gradient.addColorStop(1, '#e66e2800');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(x - 18, 57);
      ctx.quadraticCurveTo(x - 22, 40, x + sway, 57 - height);
      ctx.quadraticCurveTo(x - 3 + sway, 43, x + 18, 57);
      ctx.closePath();
      ctx.fill();
    }

    const blinkPhase = t % 7;
    const blink = motion.matches ? 1 : blinkPhase > 6.7 && blinkPhase < 6.95
      ? Math.max(.08, Math.abs(blinkPhase - 6.825) / .125) : 1;
    ctx.save();
    ctx.translate(80, 66);
    ctx.scale(1, blink);
    ctx.translate(-80, -66);
    ctx.beginPath();
    ctx.moveTo(12, 66);
    ctx.quadraticCurveTo(80, 17, 148, 66);
    ctx.quadraticCurveTo(80, 115, 12, 66);
    ctx.closePath();
    ctx.fillStyle = '#1b100e';
    ctx.fill();
    ctx.strokeStyle = '#e0a25f';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.translate(gaze.x, gaze.y);
    ctx.fillStyle = '#e78c38';
    ctx.beginPath(); ctx.ellipse(80, 66, 15, 23, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#24120e';
    ctx.beginPath(); ctx.ellipse(80, 66, 3, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
    if (!motion.matches) frame = requestAnimationFrame(draw);
  }
  function updateMotion() {
    cancelAnimationFrame(frame);
    if (motion.matches) draw(0);
    else frame = requestAnimationFrame(draw);
  }
  document.addEventListener('pointermove', event => {
    const bounds = canvas.getBoundingClientRect();
    const dx = event.clientX - (bounds.left + bounds.width / 2);
    const dy = event.clientY - (bounds.top + bounds.height / 2);
    const distance = Math.max(140, Math.hypot(dx, dy));
    target.x = 6 * dx / distance;
    target.y = 3 * dy / distance;
    if (motion.matches) draw(0);
  });
  document.addEventListener('pointerleave', () => {
    target.x = target.y = 0;
    if (motion.matches) draw(0);
  });
  motion.addEventListener('change', updateMotion);
  updateMotion();
})();
