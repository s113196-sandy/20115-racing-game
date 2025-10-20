const scoreElement = document.getElementById('score');
const canvas = document.getElementById('game-canvas');

let score = 0;

// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ canvas: canvas });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(0, 10, 5);
directionalLight.castShadow = true;
scene.add(directionalLight);

// Fog
scene.fog = new THREE.Fog(0xcccccc, 100, 300);

// Skydome
const textureLoader = new THREE.TextureLoader();
textureLoader.load('https://i.imgur.com/v7BqK3Y.jpeg', function(texture) {
    const skyboxGeometry = new THREE.SphereGeometry(500, 60, 40);
    const skyboxMaterial = new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide });
    const skybox = new THREE.Mesh(skyboxGeometry, skyboxMaterial);
    scene.add(skybox);
});

// Track
const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 200),
    new THREE.Vector3(0, 0, 100),
    new THREE.Vector3(50, 0, 50),
    new THREE.Vector3(50, 0, 0),
    new THREE.Vector3(0, 0, -50),
    new THREE.Vector3(-50, 0, -100),
    new THREE.Vector3(-50, 0, -150),
    new THREE.Vector3(0, 0, -200),
    new THREE.Vector3(0, 0, -300)
]);

const trackShape = new THREE.Shape();
trackShape.moveTo(0, -5);
trackShape.lineTo(0, 5);

const extrudeSettings = {
    steps: 200,
    bevelEnabled: false,
    extrudePath: curve
};

const trackGeometry = new THREE.ExtrudeGeometry(trackShape, extrudeSettings);
const trackMaterial = new THREE.MeshStandardMaterial({ color: 0x333333 });
const track = new THREE.Mesh(trackGeometry, trackMaterial);
track.receiveShadow = true;
scene.add(track);

// Car
const car = new THREE.Group();
car.castShadow = true;
scene.add(car);

const carBody = new THREE.Mesh(
    new THREE.BoxGeometry(2, 1, 4),
    new THREE.MeshStandardMaterial({ color: 0xff0000 })
);
carBody.castShadow = true;
car.add(carBody);

const carCabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.8, 2),
    new THREE.MeshStandardMaterial({ color: 0xcccccc })
);
carCabin.castShadow = true;
carCabin.position.y = 0.9;
car.add(carCabin);

// AI Cars
const aiCars = [];
const aiCarCount = 5;
const colors = [0x0000ff, 0x00ff00, 0xffff00, 0xffa500, 0x800080];

for (let i = 0; i < aiCarCount; i++) {
    const aiCar = car.clone();
    aiCar.children[0].material = new THREE.MeshStandardMaterial({ color: colors[i] });
    aiCar.progress = Math.random() * 0.1;
    aiCar.lateralOffset = (Math.random() - 0.5) * 8;
    aiCar.speed = 0.0015 + Math.random() * 0.0005;
    aiCars.push(aiCar);
    scene.add(aiCar);
}

// Car state
let carProgress = 0;
let lateralOffset = 0;
let gameSpeed = 0.002;

// Input
const keys = {};
document.addEventListener('keydown', (e) => { keys[e.key] = true; });
document.addEventListener('keyup', (e) => { keys[e.key] = false; });

function updateCar() {
    // Update lateral offset based on input
    if (keys['ArrowLeft']) {
        lateralOffset -= 0.1;
    }
    if (keys['ArrowRight']) {
        lateralOffset += 0.1;
    }
    lateralOffset = THREE.MathUtils.clamp(lateralOffset, -4, 4);

    // Move car along the curve
    carProgress = (carProgress + gameSpeed) % 1;

    // Get position and orientation from the curve
    const point = curve.getPointAt(carProgress);
    const tangent = curve.getTangentAt(carProgress);

    // Position the car
    const up = new THREE.Vector3(0, 1, 0);
    const offset = new THREE.Vector3().crossVectors(tangent, up).normalize().multiplyScalar(lateralOffset);
    car.position.copy(point).add(offset);

    // Orient the car
    const lookAtPoint = curve.getPointAt((carProgress + 0.01) % 1);
    car.lookAt(lookAtPoint.add(offset));

    // Update camera
    const cameraOffset = new THREE.Vector3(0, 5, -10);
    const cameraPosition = cameraOffset.applyMatrix4(car.matrixWorld);
    camera.position.copy(cameraPosition);
    camera.lookAt(car.position);
}

const bombs = [];
const stars = [];
const rainbowTrail = [];

function createBomb() {
    const bomb = new THREE.Group();
    const bombBody = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xff0000 })
    );
    bomb.add(bombBody);
    const fuse = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x888888 })
    );
    fuse.position.y = 0.5;
    bomb.add(fuse);

    const progress = (carProgress + 0.1 + Math.random() * 0.1) % 1;
    const point = curve.getPointAt(progress);
    const tangent = curve.getTangentAt(progress);
    const offset = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar((Math.random() - 0.5) * 8);
    bomb.position.copy(point).add(offset);
    bomb.progress = progress;
    bombs.push(bomb);
    scene.add(bomb);
}

function updateBombs() {
    const time = Date.now() * 0.005;
    bombs.forEach(bomb => {
        const scale = Math.sin(time) * 0.1 + 1;
        bomb.scale.set(scale, scale, scale);
    });
}

function createStar() {
    const starTexture = new THREE.TextureLoader().load('https://i.imgur.com/s28i732.png');
    const starMaterial = new THREE.SpriteMaterial({ map: starTexture });
    const star = new THREE.Sprite(starMaterial);
    star.scale.set(2, 2, 2);

    const progress = (carProgress + 0.1 + Math.random() * 0.1) % 1;
    const point = curve.getPointAt(progress);
    const tangent = curve.getTangentAt(progress);
    const offset = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar((Math.random() - 0.5) * 8);
    star.position.copy(point).add(offset);
    star.progress = progress;
    stars.push(star);
    scene.add(star);
}

function updateObjects() {
    bombs.forEach((bomb, index) => {
        if (car.position.distanceTo(bomb.position) < 2) {
            alert("Game Over!");
            location.reload();
        }
        if (bomb.progress < carProgress - 0.01) {
            scene.remove(bomb);
            bombs.splice(index, 1);
            score++;
            scoreElement.innerText = "Score: " + score;
        }
    });

    stars.forEach((star, index) => {
        if (car.position.distanceTo(star.position) < 2) {
            scene.remove(star);
            stars.splice(index, 1);
            gameSpeed = 0.004;
            setTimeout(() => {
                gameSpeed = 0.002;
            }, 2000);
        }
        if (star.progress < carProgress - 0.01) {
            scene.remove(star);
            stars.splice(index, 1);
        }
    });
}

function createRainbowTrail() {
    const colors = [0xff0000, 0xffa500, 0xffff00, 0x00ff00, 0x0000ff, 0x4b0082, 0xee82ee];
    const trailMaterial = new THREE.MeshBasicMaterial({ color: colors[Math.floor(Math.random() * colors.length)], transparent: true });
    const trailGeometry = new THREE.PlaneGeometry(0.5, 0.5);
    const trailSegment = new THREE.Mesh(trailGeometry, trailMaterial);
    trailSegment.position.copy(car.position);
    trailSegment.lifetime = 100;
    rainbowTrail.push(trailSegment);
    scene.add(trailSegment);
}

function updateRainbowTrail() {
    rainbowTrail.forEach((segment, index) => {
        segment.lifetime--;
        segment.material.opacity = segment.lifetime / 100;
        if (segment.lifetime <= 0) {
            scene.remove(segment);
            rainbowTrail.splice(index, 1);
        }
    });
}

function updateAICars() {
    aiCars.forEach(aiCar => {
        aiCar.progress = (aiCar.progress + aiCar.speed) % 1;
        aiCar.lateralOffset += (Math.random() - 0.5) * 0.1;
        aiCar.lateralOffset = THREE.MathUtils.clamp(aiCar.lateralOffset, -4, 4);

        const point = curve.getPointAt(aiCar.progress);
        const tangent = curve.getTangentAt(aiCar.progress);

        const up = new THREE.Vector3(0, 1, 0);
        const offset = new THREE.Vector3().crossVectors(tangent, up).normalize().multiplyScalar(aiCar.lateralOffset);
        aiCar.position.copy(point).add(offset);

        const lookAtPoint = curve.getPointAt((aiCar.progress + 0.01) % 1);
        aiCar.lookAt(lookAtPoint.add(offset));
    });
}

// Animation loop
function animate() {
    requestAnimationFrame(animate);

    updateCar();
    updateAICars();
    updateObjects();
    updateBombs();

    if (gameSpeed > 0.002) {
        createRainbowTrail();
    }
    updateRainbowTrail();

    renderer.render(scene, camera);
}

setInterval(createBomb, 3000);
setInterval(createStar, 5000);
animate();
