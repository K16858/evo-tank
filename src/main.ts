import { Vector } from './Vector';

const WIDTH = 800;
const HEIGHT = 600;
const FISH_COUNT = 3;
const FISH_SIZE = 5;
const FISH_SPEED = 2;
const FISH_MAX_FORCE = 0.1;
const FISH_ENERGY = 100;
const BASE_COST = 0.1;
const WALL_DISTANCE = 50;
const EAT_DISTANCE = 10;

const FOOD_COUNT = 50;
const FOOD_DETECTION = 100;

// Foodクラス
class Food {
  pos: Vector;
  energy: number;

  constructor(x: number, y: number, energy: number = 20) {
    this.pos = new Vector(x, y);
    this.energy = energy;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#ffcc00';
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Fishクラス
class Fish {
  pos: Vector;
  vel: Vector;
  acc: Vector;
  energy: number;
  maxEnergy: number;
  speed: number;
  age: number;

  constructor(x: number, y: number, energy: number = FISH_ENERGY, speed: number = FISH_SPEED) {
    this.pos = new Vector(x, y);
    this.vel = Vector.random2D();
    this.acc = new Vector();
    this.energy = energy;
    this.maxEnergy = energy;
    this.speed = speed;
    this.age = 0;
  }

  getMetabolism(): number {
    return BASE_COST + (this.speed * this.speed * 0.05);
  }

  applyForce(force: Vector) {
    this.acc.add(force);
  }

  seek(target: Vector) {
    const desired = target.copy().sub(this.pos);
    desired.normalize().mult(this.speed);
    const steer = desired.sub(this.vel);
    steer.limit(FISH_MAX_FORCE);
    this.applyForce(steer);
  }

  findNearestFood(foods: Food[]): Food | null {
    let nearest: Food | null = null;
    let minDist = FOOD_DETECTION;

    for (const food of foods) {
      const dist = this.pos.copy().sub(food.pos).mag();
      if (dist < minDist) {
        minDist = dist;
        nearest = food;
      }
    }
    return nearest;
  }

  wander() {
    const force = Vector.random2D().mult(0.1);
    this.applyForce(force);
  }

  wallAvoidance() {
    const desired = new Vector();

    if (this.pos.x < WALL_DISTANCE) desired.x = this.speed;
    if (this.pos.x > WIDTH - WALL_DISTANCE) desired.x = -this.speed;
    if (this.pos.y < WALL_DISTANCE) desired.y = this.speed;
    if (this.pos.y > HEIGHT - WALL_DISTANCE) desired.y = -this.speed;

    if (desired.mag() > 0) {
      desired.normalize().mult(this.speed);
      const steer = desired.sub(this.vel);
      steer.limit(FISH_MAX_FORCE);
      this.applyForce(steer);
    }
  }

  update(foods: Food[]) {
    const target = this.findNearestFood(foods);
    if (target) {
      this.seek(target.pos);
    } else {
      this.wander();
    }

    this.wallAvoidance();

    this.vel.add(this.acc);
    this.vel.limit(this.speed);
    this.pos.add(this.vel);
    this.acc.mult(0);

    this.energy -= this.getMetabolism();
    this.age++;
  }

  tryEat(foods: Food[]): Food | null {
    for (const food of foods) {
      const dist = this.pos.copy().sub(food.pos).mag();
      if (dist < EAT_DISTANCE) {
        if (this.energy + food.energy <= this.maxEnergy) {
          this.energy += food.energy;
        }

        return food; // 食べたFoodを返す
      }
    }
    return null;
  }

  draw(ctx: CanvasRenderingContext2D) {
    const angle = Math.atan2(this.vel.y, this.vel.x);
    
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.rotate(angle);

    ctx.fillStyle = this.energy > 50 ? '#4fc3f7' : '#ff6b6b';
    ctx.beginPath();
    ctx.moveTo(FISH_SIZE * 2, 0);
    ctx.lineTo(-FISH_SIZE, FISH_SIZE);
    ctx.lineTo(-FISH_SIZE, -FISH_SIZE);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // エネルギーバー
    ctx.fillStyle = '#fff';
    ctx.fillRect(this.pos.x - 10, this.pos.y - 15, 20, 3);
    ctx.fillStyle = '#4caf50';
    ctx.fillRect(this.pos.x - 10, this.pos.y - 15, (this.energy / FISH_ENERGY) * 20, 3);
  }

  isAlive() {
    return this.energy > 0;
  }
}

// 初期化
const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
canvas.width = WIDTH;
canvas.height = HEIGHT;

let fishes: Fish[] = [];
for (let i = 0; i < FISH_COUNT; i++) {
  fishes.push(new Fish(Math.random() * WIDTH, Math.random() * HEIGHT));
}

let foods: Food[] = [];
for (let i = 0; i < FOOD_COUNT; i++) {
  foods.push(new Food(Math.random() * WIDTH, Math.random() * HEIGHT));
}

// メインループ
function loop() {
  // 背景クリア
  ctx.fillStyle = '#0f3460';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  foods.forEach(food => food.draw(ctx));

  // Fishの更新と描画
  fishes = fishes.filter(fish => fish.isAlive());
  fishes.forEach(fish => {
    fish.update(foods);

    const eaten = fish.tryEat(foods);
    if (eaten) {
      foods = foods.filter(f => f !== eaten);
      foods.push(new Food(Math.random() * WIDTH, Math.random() * HEIGHT));
    }

    fish.draw(ctx);
  });

  // 情報表示
  ctx.fillStyle = '#fff';
  ctx.font = '16px monospace';
  ctx.fillText(`Fish: ${fishes.length}`, 10, 20);

  requestAnimationFrame(loop);
}

loop();
