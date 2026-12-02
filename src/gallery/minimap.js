/**
 * Renders an architectural 2D minimap of the 5-room Cross-Palace Museum
 * showing all 44 painting positions, visited status, live player viewing cone,
 * and supports clicking any room to teleport directly there.
 */
export class GalleryMinimap {
  constructor(canvas, paintingEntries, onSelectHall) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.paintingEntries = paintingEntries;
    this.onSelectHall = onSelectHall;

    this.size = canvas.width;
    this.scale = (this.size - 20) / 58; // world spans [-28, 28]
    this.center = this.size / 2;

    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * this.size;
      const py = ((e.clientY - rect.top) / rect.height) * this.size;
      const wx = (px - this.center) / this.scale;
      const wz = (py - this.center) / this.scale;

      let hall = 'atrium';
      if (wz < -7 && Math.abs(wx) < 8) hall = 'renaissance_baroque';
      else if (wx > 7 && Math.abs(wz) < 8) hall = 'rococo_romantic';
      else if (wz > 7 && Math.abs(wx) < 8) hall = 'realism_preraph';
      else if (wx < -7 && Math.abs(wz) < 8) hall = 'impression_modern';
      if (this.onSelectHall) this.onSelectHall(hall);
    });
  }

  worldToMap(wx, wz) {
    return [this.center + wx * this.scale, this.center + wz * this.scale];
  }

  render(playerPos, playerYaw, currentHall) {
    const ctx = this.ctx;
    const s = this.size;
    ctx.clearRect(0, 0, s, s);

    // Subtle dark architectural backdrop
    ctx.fillStyle = '#14120f';
    ctx.fillRect(0, 0, s, s);

    const drawRoom = (x1, z1, x2, z2, hallId, accent) => {
      const [mx1, my1] = this.worldToMap(x1, z1);
      const [mx2, my2] = this.worldToMap(x2, z2);
      ctx.fillStyle = currentHall === hallId ? accent : 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = currentHall === hallId ? '#e5c686' : 'rgba(212, 176, 106, 0.32)';
      ctx.lineWidth = currentHall === hallId ? 1.5 : 1;
      ctx.fillRect(mx1, my1, mx2 - mx1, my2 - my1);
      ctx.strokeRect(mx1, my1, mx2 - mx1, my2 - my1);
    };

    // 4 Wings
    drawRoom(-6, -27, 6, -7, 'renaissance_baroque', 'rgba(130, 62, 62, 0.45)');
    drawRoom(7, -6, 27, 6, 'rococo_romantic', 'rgba(65, 92, 122, 0.45)');
    drawRoom(-6, 7, 6, 27, 'realism_preraph', 'rgba(54, 96, 78, 0.45)');
    drawRoom(-27, -6, -7, 6, 'impression_modern', 'rgba(196, 186, 168, 0.35)');
    // Central Atrium
    drawRoom(-7, -7, 7, 7, 'atrium', 'rgba(212, 176, 106, 0.24)');

    // Central pedestal dot
    const [cx, cy] = this.worldToMap(0, 0);
    ctx.fillStyle = 'rgba(212, 176, 106, 0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 44 Painting markers
    for (let i = 0; i < this.paintingEntries.length; i++) {
      const entry = this.paintingEntries[i];
      const [px, py] = this.worldToMap(entry.worldPos.x, entry.worldPos.z);
      ctx.fillStyle = entry.visited ? '#7ee0a8' : '#e5c686';
      ctx.beginPath();
      ctx.arc(px, py, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player viewing cone & dot
    const [ux, uy] = this.worldToMap(playerPos.x, playerPos.z);
    // Forward direction in world: (-sin(yaw), -cos(yaw))
    const angle = Math.atan2(-Math.cos(playerYaw), -Math.sin(playerYaw));
    ctx.save();
    ctx.translate(ux, uy);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(239, 210, 150, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 18, -0.45, 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#c9a354';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ux, uy, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
