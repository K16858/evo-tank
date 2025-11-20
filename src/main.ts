import { Vector } from './Vector';

const WIDTH = 800;
const HEIGHT = 600;
const FISH_COUNT = 10;
const FISH_SIZE = 5;
const FISH_SPEED = 2;
const FISH_MAX_FORCE = 0.1;
const FISH_ENERGY = 100;
const BASE_COST = 0.05;
const WALL_DISTANCE = 50;
const EAT_DISTANCE = 10;
const MAX_AGE = 2000;
const FOOD_DETECTION = 100;

const BASE_REPRODUCE_ENERGY = 80;
const BASE_REPRODUCE_COST = 40;
const MIN_AGE_TO_REPRODUCE = 200;
const MUTATION_RATE = 0.1;
const SPEED_MIN = 1;
const SPEED_MAX = 4;
const FOV_MIN = 50;
const FOV_MAX = 200;
const SIZE_MIN = 3;
const SIZE_MAX = 8;

const FOODSPOT_COUNT = 6;
const FOODSPOT_RADIUS = 80;
const FOODSPOT_SPAWN_RATE = 0.05;
const FOODSPOT_MAX_FOOD = 10;

const PREDATION_SIZE_RATIO = 1.5;
const PREDATION_DETECTION_RANGE = 120;
const PREDATION_ENERGY_GAIN_RATIO = 0.8; 

const popHistory: number[] = [];
const speedHistory: number[] = [];
const fovHistory: number[] = [];
const sizeHistory: number[] = [];
const MAX_HISTORY = 200;

let currentStatMode: 'speed' | 'fov' | 'size' = 'speed';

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

// FoodSpotクラス
class FoodSpot {
  pos: Vector;
  radius: number;
  foods: Food[] = [];
  maxFood: number;

  constructor(x: number, y: number, radius: number = FOODSPOT_RADIUS, maxFood: number = FOODSPOT_MAX_FOOD) {
    this.pos = new Vector(x, y);
    this.radius = radius;
    this.maxFood = maxFood;
  }

  trySpawnFood() {
    if (this.foods.length < this.maxFood && Math.random() < FOODSPOT_SPAWN_RATE) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * this.radius;
      const x = this.pos.x + Math.cos(angle) * dist;
      const y = this.pos.y + Math.sin(angle) * dist;
      this.foods.push(new Food(x, y));
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = 'rgba(255, 204, 0, 0.1)';
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 204, 0, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  getFoods(): Food[] {
    return this.foods;
  }

  removeFood(food: Food) {
    this.foods = this.foods.filter(f => f !== food);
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
  fov: number;
  size: number;
  age: number;
  generation: number;

  constructor(x: number, y: number, energy: number = FISH_ENERGY, speed: number = FISH_SPEED, fov: number = FOOD_DETECTION, size: number = FISH_SIZE, generation: number = 0) {
    this.pos = new Vector(x, y);
    this.vel = Vector.random2D();
    this.acc = new Vector();
    this.energy = energy;
    this.maxEnergy = energy;
    this.speed = speed;
    this.fov = fov;
    this.size = size;
    this.age = 0;
    this.generation = generation;
  }

  reproduce(): Fish | null {
    const sizeRatio = this.size / FISH_SIZE;
    const baseRatio = BASE_REPRODUCE_ENERGY / FISH_ENERGY;
    const reproduceEnergy = Math.min(this.maxEnergy * baseRatio * sizeRatio, this.maxEnergy * 0.8);
    const reproduceCost = Math.min(this.maxEnergy * (BASE_REPRODUCE_COST / FISH_ENERGY) * sizeRatio, this.maxEnergy * 0.8);
    
    if (this.energy < reproduceEnergy || this.age < MIN_AGE_TO_REPRODUCE) {
      return null;
    }

    this.energy -= reproduceCost;

    // 親の能力を継承 + 変異
    let childSpeed = this.speed;
    if (Math.random() < MUTATION_RATE) {
      childSpeed += (Math.random() - 0.5) * 0.5; // ±0.25の変異
      childSpeed = Math.max(SPEED_MIN, Math.min(SPEED_MAX, childSpeed)); // 範囲制限
    }

    let childFov = this.fov;
    if (Math.random() < MUTATION_RATE) {
      childFov += (Math.random() - 0.5) * 20; // ±10の変異
      childFov = Math.max(FOV_MIN, Math.min(FOV_MAX, childFov));
    }

    let childSize = this.size;
    if (Math.random() < MUTATION_RATE) {
      childSize += (Math.random() - 0.5) * 5; // ±2.5の変異
      childSize = Math.max(SIZE_MIN, Math.min(SIZE_MAX, childSize));
    }

    const childX = this.pos.x + (Math.random() - 0.5) * 50;
    const childY = this.pos.y + (Math.random() - 0.5) * 50;

    return new Fish(childX, childY, FISH_ENERGY, childSpeed, childFov, childSize, this.generation + 1);
  }

  getMetabolism(): number {
    return BASE_COST + 
           (this.speed * this.speed * 0.025) + 
           (this.fov * 0.001) + 
           (this.size * this.size * 0.001);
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
    let minDist = this.fov;

    for (const food of foods) {
      const dist = this.pos.copy().sub(food.pos).mag();
      if (dist < minDist) {
        minDist = dist;
        nearest = food;
      }
    }
    return nearest;
  }

  canEat(target: Fish): boolean {
    return this.size > target.size * PREDATION_SIZE_RATIO;
  }

  findNearestPrey(fishes: Fish[]): Fish | null {
    let nearest: Fish | null = null;
    let minDist = PREDATION_DETECTION_RANGE;

    for (const fish of fishes) {
      if (fish === this) continue;
      if (!this.canEat(fish)) continue;

      const dist = this.pos.copy().sub(fish.pos).mag();
      if (dist < minDist) {
        minDist = dist;
        nearest = fish;
      }
    }
    return nearest;
  }

  findNearestPredator(fishes: Fish[]): Fish | null {
    let nearest: Fish | null = null;
    let minDist = this.fov;

    for (const fish of fishes) {
      if (fish === this) continue;
      if (!fish.canEat(this)) continue;

      const dist = this.pos.copy().sub(fish.pos).mag();
      if (dist < minDist) {
        minDist = dist;
        nearest = fish;
      }
    }
    return nearest;
  }

  flee(target: Vector) {
    const desired = this.pos.copy().sub(target);
    desired.normalize().mult(this.speed);
    const steer = desired.sub(this.vel);
    steer.limit(FISH_MAX_FORCE);
    this.applyForce(steer);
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

  update(foods: Food[], fishes: Fish[]) {
    const predator = this.findNearestPredator(fishes);
    if (predator) {
      this.flee(predator.pos);
    } else {
      const prey = this.findNearestPrey(fishes);
      if (prey) {
        this.seek(prey.pos);
      } else {
        const food = this.findNearestFood(foods);
        if (food) {
          this.seek(food.pos);
        } else {
          this.wander();
        }
      }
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
      const eatRange = EAT_DISTANCE + (this.size - FISH_SIZE);
      if (dist < eatRange) {
        if (this.energy + food.energy <= this.maxEnergy) {
          this.energy += food.energy;
        }

        return food;
      }
    }
    return null;
  }

  tryEatFish(fishes: Fish[]): Fish | null {
    for (const fish of fishes) {
      if (fish === this) continue;
      if (!this.canEat(fish)) continue;

      const dist = this.pos.copy().sub(fish.pos).mag();
      const eatRange = EAT_DISTANCE + (this.size - FISH_SIZE);
      if (dist < eatRange) {
        const energyGain = fish.size * 10 * PREDATION_ENERGY_GAIN_RATIO;
        this.energy = Math.min(this.energy + energyGain, this.maxEnergy);
        return fish;
      }
    }
    return null;
  }

  draw(ctx: CanvasRenderingContext2D) {
    const angle = Math.atan2(this.vel.y, this.vel.x);

    // ctx.fillStyle = 'rgba(100, 200, 255, 0.05)';
    // ctx.beginPath();
    // ctx.arc(this.pos.x, this.pos.y, this.fov, 0, Math.PI * 2);
    // ctx.fill();
    
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.rotate(angle);

    const speedRatio = (this.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN);
    const r = Math.floor(255 * speedRatio);
    const b = Math.floor(255 * (1 - speedRatio));
    ctx.fillStyle = `rgb(${r}, 150, ${b})`;

    ctx.beginPath();
    ctx.moveTo(this.size * 2, 0);
    ctx.lineTo(-this.size, this.size);
    ctx.lineTo(-this.size, -this.size);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // エネルギーバー
    ctx.fillStyle = '#fff';
    ctx.fillRect(this.pos.x - 10, this.pos.y - 15, 20, 3);
    ctx.fillStyle = this.energy > this.maxEnergy * 0.3 ? '#4caf50' : '#f44336';
    ctx.fillRect(this.pos.x - 10, this.pos.y - 15, (this.energy / FISH_ENERGY) * 20, 3);
  }

  isAlive() {
    return this.energy > 0 && this.age < MAX_AGE;
  }
}

function drawGraph(canvas: HTMLCanvasElement, data: number[], color: string, maxValue: number) {
  const ctx = canvas.getContext('2d')!;
  canvas.width = 300;
  canvas.height = 150;
  
  ctx.fillStyle = '#0f3460';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  if (data.length < 2) return;
  
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  
  const step = canvas.width / MAX_HISTORY;
  const startIndex = Math.max(0, data.length - MAX_HISTORY);
  
  for (let i = 0; i < data.length - startIndex; i++) {
    const value = data[startIndex + i];
    const x = i * step;
    const y = canvas.height - (value / maxValue) * canvas.height;
    
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  
  ctx.stroke();
}

// 初期化
const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
canvas.width = WIDTH;
canvas.height = HEIGHT;

const popGraphCanvas = document.getElementById('popGraph') as HTMLCanvasElement;
const speedGraphCanvas = document.getElementById('speedGraph') as HTMLCanvasElement;

let fishes: Fish[] = [];
for (let i = 0; i < FISH_COUNT; i++) {
  fishes.push(new Fish(Math.random() * WIDTH, Math.random() * HEIGHT));
}

const foodSpots: FoodSpot[] = [];
for (let i = 0; i < FOODSPOT_COUNT; i++) {
  const x = (WIDTH / (FOODSPOT_COUNT + 1)) * (i + 1); // 均等配置
  const y = HEIGHT / 2 + (Math.random() - 0.5) * 200; // 中央付近にランダム配置
  foodSpots.push(new FoodSpot(x, y));
}

let totalBorn = FISH_COUNT;
let totalPredated = 0;
let frameCount = 0;

// メインループ
function loop() {
  // 背景クリア
  ctx.fillStyle = '#0f3460';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  foodSpots.forEach(spot => {
    spot.draw(ctx);
    spot.trySpawnFood();
  });

  const allFoods: Food[] = [];
  foodSpots.forEach(spot => {
    allFoods.push(...spot.getFoods());
  });

  allFoods.forEach(food => food.draw(ctx));

  // Fishの更新と描画
  fishes = fishes.filter(fish => fish.isAlive());
  const newFishes: Fish[] = [];

  fishes.forEach(fish => {
    fish.update(allFoods, fishes);

    const eatenFood = fish.tryEat(allFoods);
    if (eatenFood) {
      foodSpots.forEach(spot => spot.removeFood(eatenFood));
    }

    const eatenFish = fish.tryEatFish(fishes);
    if (eatenFish) {
      fishes = fishes.filter(f => f !== eatenFish);
      totalPredated++;
    }

    const child = fish.reproduce();
    if (child) {
      newFishes.push(child);
      totalBorn++;
    }

    fish.draw(ctx);
  });

  fishes.push(...newFishes);

  // 統計情報表示
  const avgSpeed = fishes.length > 0 
    ? fishes.reduce((sum, f) => sum + f.speed, 0) / fishes.length
    : 0;
  const avgFov = fishes.length > 0 
    ? fishes.reduce((sum, f) => sum + f.fov, 0) / fishes.length
    : 0;
  const avgSize = fishes.length > 0
    ? fishes.reduce((sum, f) => sum + f.size, 0) / fishes.length
    : 0;
  const maxGen = fishes.length > 0 ? Math.max(...fishes.map(f => f.generation)) : 0;

  frameCount++;
  if (frameCount % 10 === 0) {
    popHistory.push(fishes.length);
    speedHistory.push(avgSpeed);
    fovHistory.push(avgFov);
    sizeHistory.push(avgSize);
    
    if (popHistory.length > MAX_HISTORY) popHistory.shift();
    if (speedHistory.length > MAX_HISTORY) speedHistory.shift();
    if (fovHistory.length > MAX_HISTORY) fovHistory.shift();
    
    drawGraph(popGraphCanvas, popHistory, '#4fc3f7', 50);

    if (currentStatMode === 'speed') {
      drawGraph(speedGraphCanvas, speedHistory, '#ff6b6b', SPEED_MAX);
    } else if (currentStatMode === 'fov') {
      drawGraph(speedGraphCanvas, fovHistory, '#00ff88', FOV_MAX);
    } else if (currentStatMode === 'size') {
      drawGraph(speedGraphCanvas, sizeHistory, '#ffaa00', SIZE_MAX);
    }
  }

  document.getElementById('population')!.textContent = fishes.length.toString();
  document.getElementById('totalBorn')!.textContent = totalBorn.toString();
  document.getElementById('maxGen')!.textContent = maxGen.toString();

  const statElement = document.getElementById('avgSpeed')!;
  if (currentStatMode === 'speed') {
    statElement.textContent = avgSpeed.toFixed(2);
  } else if (currentStatMode === 'fov') {
    statElement.textContent = avgFov.toFixed(1);
  } else if (currentStatMode === 'size') {
    statElement.textContent = avgSize.toFixed(1);
  }

  requestAnimationFrame(loop);
}

document.getElementById('avgSpeed')!.parentElement!.addEventListener('click', () => {
  const labelElement = document.getElementById('statLabel')!; 
  const graphTitleElement = document.getElementById('paramGraphTitle')!;
  
  if (currentStatMode === 'speed') {
    currentStatMode = 'fov';
    labelElement.textContent = 'Avg Fov:';
    graphTitleElement.textContent = 'Average Fov History';
  } else if (currentStatMode === 'fov') {
    currentStatMode = 'size';
    labelElement.textContent = 'Avg Size:';
    graphTitleElement.textContent = 'Average Size History';
  } else {
    currentStatMode = 'speed';
    labelElement.textContent = 'Avg Speed:';
    graphTitleElement.textContent = 'Average Speed History';
  }
});

loop();
