// ================= CONSTANTS =================
export const CENTER = { x: 300, y: 240 };
export const RADIUS = 145; // Khớp với bán kính SVG
export const BALL_RADIUS = 9;
const GRAVITY = 0.15;
const FRICTION = 0.99;
const WALL_BOUNCE = 0.7;
const BALL_BOUNCE = 0.8;
const ROTATE_FORCE = 0.08;

// ================= HELPER =================
export function shuffleArray<T>(array: T[]): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// ================= BALL CLASS =================
export class Ball {
  id: number;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  state: "IN_CAGE" | "EXITING" | "FALLING" | "LANDED";

  constructor(id: number) {
    this.id = id;
    this.color = `hsl(${Math.random() * 360}, 80%, 55%)`;
    this.scale = 1;
    this.state = "IN_CAGE";
    this.x = CENTER.x;
    this.y = CENTER.y;
    this.vx = 0;
    this.vy = 0;
    this.reset();
  }

  reset() {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * (RADIUS - 30); 
    this.x = CENTER.x + Math.cos(angle) * r;
    this.y = CENTER.y + Math.sin(angle) * r;
    this.vx = (Math.random() - 0.5) * 5;
    this.vy = (Math.random() - 0.5) * 5;
    this.state = "IN_CAGE";
    this.scale = 1;
  }

  kick() {
    this.vx += (Math.random() - 0.5) * 35;
    this.vy += (Math.random() - 0.5) * 35;
  }

  update(gameState: string, rotationSpeed: number) {
    if (this.state === "IN_CAGE") {
      this.vy += GRAVITY;

      if (gameState === "SPINNING") {
        const dx = this.x - CENTER.x;
        const dy = this.y - CENTER.y;
        this.vx += -dy * ROTATE_FORCE * rotationSpeed * 0.1;
        this.vy += dx * ROTATE_FORCE * rotationSpeed * 0.1;
        this.vx += (Math.random() - 0.5) * 0.8;
        this.vy += (Math.random() - 0.5) * 0.8;
      }

      this.x += this.vx;
      this.y += this.vy;
      this.vx *= FRICTION;
      this.vy *= FRICTION;

      const dx = this.x - CENTER.x;
      const dy = this.y - CENTER.y;
      const d = Math.sqrt(dx * dx + dy * dy);

      if (d > RADIUS - BALL_RADIUS) {
        const nx = dx / d;
        const ny = dy / d;

        // Logic lọt lỗ
        if (gameState === "DROPPING" && dy > 0 && Math.abs(dx) < 25) {
             this.state = "EXITING";
             this.vx = (CENTER.x - this.x) * 0.1; 
             return; 
        }

        this.x = CENTER.x + nx * (RADIUS - BALL_RADIUS);
        this.y = CENTER.y + ny * (RADIUS - BALL_RADIUS);

        const dot = this.vx * nx + this.vy * ny;
        this.vx -= 2 * dot * nx;
        this.vy -= 2 * dot * ny;

        this.vx *= WALL_BOUNCE;
        this.vy *= WALL_BOUNCE;

        if (gameState === "SPINNING") {
            const tangentX = -ny;
            const tangentY = nx;
            this.vx += tangentX * rotationSpeed * 2;
            this.vy += tangentY * rotationSpeed * 2;
        }
      }
    } 
    else if (this.state === "EXITING") {
        this.vy += GRAVITY;
        this.y += this.vy;
        this.x += this.vx;
        if (this.y > CENTER.y + RADIUS + 60) {
            this.state = "FALLING"; 
        }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.scale, this.scale);

    const grad = ctx.createRadialGradient(-3, -3, 2, 0, 0, BALL_RADIUS);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.3, this.color);
    grad.addColorStop(1, "rgba(0,0,0,0.3)");

    ctx.beginPath();
    ctx.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = this.color; 
    ctx.fill();
    
    ctx.fillStyle = grad;
    ctx.globalCompositeOperation = "source-atop";
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";

    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.id.toString(), 0, 1);
    ctx.restore();
  }
}

// ================= DRAW FUNCTIONS =================
export const drawFrontLayer = (ctx: CanvasRenderingContext2D, gameState: string, isPaused: boolean) => {
    // Chỉ vẽ ống dẫn bóng (Cái phễu xám xám) đè lên
    // Không vẽ lồng nữa vì đã có SVG
    
    // Nắp chặn
    if (gameState !== "DROPPING" || isPaused) {
      ctx.save();
      ctx.translate(CENTER.x, CENTER.y + RADIUS + 5);
      ctx.fillStyle = "#34495e";
      ctx.beginPath();
      ctx.moveTo(-35, 0);
      ctx.lineTo(35, 0);
      ctx.lineTo(25, 12);
      ctx.lineTo(-25, 12);
      ctx.fill();
      ctx.restore();
    }
    
    // Ống dẫn xám mờ bên dưới
    ctx.save();
    const grad = ctx.createLinearGradient(CENTER.x - 40, 0, CENTER.x + 40, 0);
    grad.addColorStop(0, "rgba(100,100,100,0.5)");
    grad.addColorStop(0.5, "rgba(200,200,200,0.2)");
    grad.addColorStop(1, "rgba(100,100,100,0.5)");
    
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(CENTER.x - 45, CENTER.y + RADIUS + 15);
    ctx.lineTo(CENTER.x + 45, CENTER.y + RADIUS + 15);
    ctx.lineTo(CENTER.x + 35, ctx.canvas.height);
    ctx.lineTo(CENTER.x - 35, ctx.canvas.height);
    ctx.fill();
    ctx.restore();
};

export const checkCollisions = (balls: Ball[]) => {
    for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
            const b1 = balls[i];
            const b2 = balls[j];
            
            if (b1.state !== "IN_CAGE" || b2.state !== "IN_CAGE") continue;

            const dx = b2.x - b1.x;
            const dy = b2.y - b1.y;
            const distance = Math.sqrt(dx*dx + dy*dy);
            const minDist = BALL_RADIUS * 2;

            if (distance < minDist) {
                const angle = Math.atan2(dy, dx);
                const targetX = b1.x + Math.cos(angle) * minDist;
                const targetY = b1.y + Math.sin(angle) * minDist;
                const ax = (targetX - b2.x) * 0.5; 
                const ay = (targetY - b2.y) * 0.5;
                
                b1.x -= ax; b1.y -= ay;
                b2.x += ax; b2.y += ay;

                const swap = 0.1;
                b1.vx -= ax * swap; b1.vy -= ay * swap;
                b2.vx += ax * swap; b2.vy += ay * swap;

                b1.vx *= BALL_BOUNCE; b1.vy *= BALL_BOUNCE;
                b2.vx *= BALL_BOUNCE; b2.vy *= BALL_BOUNCE;
            }
        }
    }
}