const WIDTH = 800;
const HEIGHT = 600;

// 初期化
const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
canvas.width = WIDTH;
canvas.height = HEIGHT;

// メインループ
function loop() {
  // 背景クリア
  ctx.fillStyle = '#0f3460';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  requestAnimationFrame(loop);
}

loop();