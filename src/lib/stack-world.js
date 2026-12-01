import {
    BoxGeometry,
    CanvasTexture,
    CapsuleGeometry,
    ConeGeometry,
    CylinderGeometry,
    DoubleSide,
    Group,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PlaneGeometry,
    SphereGeometry,
    SRGBColorSpace,
    TorusGeometry,
    Vector3,
} from 'three';
import { box, createStage, cylinder, smooth, span } from '@/lib/scene-engine';

const SLAB = { w: 3.2, h: 0.44, d: 2.2, gap: 0.06 };
const DROP = 7;
const IN = 1.3;
const OUT = 0.55;
const LAND = 0.45;
const TURN = -0.5;
const LIFT = 1.6;

function label(tokens, text, index, core) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 140;
    const ctx = canvas.getContext('2d');
    const font = getComputedStyle(document.body).fontFamily;
    ctx.fillStyle = core ? tokens.accent : tokens.body;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = core ? '#0a0a0a' : tokens.ink;
    ctx.font = `600 64px ${font}`;
    ctx.fillText(text, 56, 74);
    ctx.textAlign = 'right';
    ctx.fillStyle = core ? '#0a0a0a' : tokens.muted;
    ctx.font = `500 44px ${font}`;
    ctx.fillText(String(index + 1).padStart(2, '0'), canvas.width - 56, 74);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

const s01 = (v, a, b) => smooth(span(v, a, b));

function shape(d, radius, out) {
    const chin = s01(d.z, 0.2, 0.85) * s01(d.y, 0.05, -0.55);
    const rim = -0.62 - 0.14 * s01(d.z, -0.3, 0.9);
    return out.set(
        d.x * 0.86 * radius,
        Math.max(d.y * 0.94 * radius - 0.04 * chin, rim),
        d.z * 1.08 * radius + 0.17 * chin * radius,
    );
}

function helmetGeometry(radius) {
    const geometry = new SphereGeometry(1, 96, 64);
    const position = geometry.attributes.position;
    const d = new Vector3();
    for (let i = 0; i < position.count; i++) {
        shape(d.fromBufferAttribute(position, i), radius, d);
        position.setXYZ(i, d.x, d.y, d.z);
    }
    geometry.computeVertexNormals();
    return geometry;
}

function helmetPatch(radius, yaw, y, half) {
    const geometry = new PlaneGeometry(2, 2, 64, 16);
    const position = geometry.attributes.position;
    const d = new Vector3();
    for (let i = 0; i < position.count; i++) {
        const u = position.getX(i);
        const v = position.getY(i);
        const h = y + v * half * Math.max(0, 1 - u ** 4) ** 0.25;
        const ring = Math.sqrt(1 - h * h);
        d.set(ring * Math.sin(u * yaw), h, ring * Math.cos(u * yaw));
        shape(d, radius, d);
        position.setXYZ(i, d.x, d.y, d.z);
    }
    geometry.computeVertexNormals();
    return geometry;
}

function livery(tokens) {
    const W = 1024;
    const H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const rgb = (color) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return ctx.getImageData(0, 0, 1, 1).data;
    };
    const base = rgb(tokens.ink);
    const accent = rgb(tokens.accent);
    const image = ctx.createImageData(W, H);
    for (let row = 0; row < H; row++) {
        const theta = ((row + 0.5) / H) * Math.PI;
        for (let col = 0; col < W; col++) {
            const phi = ((col + 0.5) / W) * Math.PI * 2;
            const x = -Math.cos(phi) * Math.sin(theta);
            const y = Math.cos(theta);
            const z = Math.sin(phi) * Math.sin(theta);
            const stripes = y > -0.05 && Math.abs(Math.abs(x) - 0.13) < 0.045 && !(z > 0 && y < 0.42);
            const swoosh = Math.abs(x) > 0.3 && Math.abs(y - (-0.3 - 0.28 * z)) < 0.055;
            const color = stripes || swoosh ? accent : base;
            const k = (row * W + col) * 4;
            image.data[k] = color[0];
            image.data[k + 1] = color[1];
            image.data[k + 2] = color[2];
            image.data[k + 3] = 255;
        }
    }
    ctx.putImageData(image, 0, 0);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

const TOPPERS = {
    pin({ mats }) {
        const group = new Group();
        const tip = new Mesh(new ConeGeometry(0.3, 0.9, 32), mats.accent);
        tip.rotation.x = Math.PI;
        tip.position.y = 0.45;
        const head = new Mesh(new SphereGeometry(0.4, 32, 16), mats.accent);
        head.position.y = 1.05;
        const dot = new Mesh(new SphereGeometry(0.13, 16, 8), mats.ink);
        dot.position.set(0, 1.05, 0.33);
        tip.castShadow = head.castShadow = true;
        group.add(tip, head, dot);
        return { group, tick: (t) => { group.position.y = 0.12 + Math.sin(t * 1.6) * 0.08; } };
    },

    greenhouse({ mats }) {
        const group = new Group();
        const walls = box(1.8, 0.6, 1.2, mats.body);
        walls.position.y = 0.3;
        const roofGeometry = new CylinderGeometry(1.04, 1.04, 1.2, 3);
        roofGeometry.rotateX(-Math.PI / 2);
        const roof = new Mesh(roofGeometry, mats.accent);
        roof.scale.y = 0.5;
        roof.position.y = 0.6 + 0.26;
        roof.castShadow = true;
        const door = box(0.32, 0.42, 0.04, mats.dim);
        door.position.set(0, 0.21, 0.61);
        group.add(walls, roof, door);
        return { group };
    },

    chat({ mats }) {
        const group = new Group();
        const bubble = box(1.6, 0.95, 0.3, mats.accent);
        bubble.position.y = 0.78;
        const tail = new Mesh(new ConeGeometry(0.2, 0.4, 4), mats.accent);
        tail.position.set(-0.45, 0.24, 0);
        tail.rotation.z = 0.6;
        const dots = [-0.38, 0, 0.38].map((x) => {
            const dot = new Mesh(new SphereGeometry(0.1, 16, 8), mats.ink);
            dot.position.set(x, 0.78, 0.16);
            group.add(dot);
            return dot;
        });
        group.add(bubble, tail);
        return {
            group,
            tick: (t) => dots.forEach((dot, i) => { dot.position.y = 0.78 + Math.max(0, Math.sin(t * 4 - i * 0.9)) * 0.1; }),
        };
    },

    helmet({ mats, own, tokens }) {
        const group = new Group();
        const helmet = new Group();
        helmet.scale.setScalar(0.95);
        helmet.position.y = 0.95 * 0.76 + 0.02;
        helmet.rotation.y = 1.45;
        group.add(helmet);

        const shell = new Mesh(helmetGeometry(1), new MeshStandardMaterial({ map: livery(tokens), roughness: 0.3, metalness: 0.1 }));
        const portMat = new MeshStandardMaterial({ color: '#060606', roughness: 0.8 });
        const port = new Mesh(helmetPatch(1.005, 0.9, 0.1, 0.2), portMat);
        const glassMat = new MeshStandardMaterial({ color: tokens.accent, roughness: 0.12, metalness: 0.6, side: DoubleSide });
        own.push(shell.geometry, shell.material, shell.material.map, port.geometry, portMat, glassMat);
        shell.castShadow = true;

        const PIVOT = 0.1;
        const visor = new Group();
        visor.position.y = PIVOT;
        const glass = new Mesh(helmetPatch(1.03, 1.45, 0.11, 0.27), glassMat);
        glass.position.y = -PIVOT;
        glass.castShadow = true;
        own.push(glass.geometry);
        visor.add(glass);
        for (const side of [-1, 1]) {
            const screw = cylinder(0.09, 0.05, mats.dim);
            screw.rotation.z = Math.PI / 2;
            screw.position.set(side * 0.88, PIVOT, 0.02);
            helmet.add(screw);
        }

        for (const y of [-0.46, -0.56]) {
            const vent = box(0.32, 0.05, 0.08, mats.dim);
            vent.position.set(0, y, 1.13);
            vent.rotation.x = 0.5;
            helmet.add(vent);
        }
        const scoop = box(0.26, 0.08, 0.3, mats.dim);
        scoop.position.set(0, 0.86, 0.36);
        scoop.rotation.x = 0.4;
        const wing = box(0.8, 0.05, 0.34, mats.accent);
        wing.position.set(0, 0.7, -0.9);
        wing.rotation.x = -0.75;
        helmet.add(shell, port, visor, scoop, wing);

        return {
            group,
            tick: (t) => { visor.rotation.x = -0.85 * smooth(span(Math.sin(t * 0.7), -0.35, 0.35)); },
        };
    },

    tooth({ mats }) {
        const group = new Group();
        const crown = new Mesh(new SphereGeometry(0.55, 32, 16), mats.ink);
        crown.scale.set(1.1, 0.75, 0.95);
        crown.position.y = 0.98;
        crown.castShadow = true;
        for (const [x, z] of [[-0.2, -0.16], [0.2, -0.16], [-0.2, 0.18], [0.2, 0.18]]) {
            const cusp = new Mesh(new SphereGeometry(0.27, 16, 8), mats.ink);
            cusp.scale.y = 0.8;
            cusp.position.set(x, 1.2, z);
            group.add(cusp);
        }
        for (const side of [-1, 1]) {
            const root = new Mesh(new CylinderGeometry(0.21, 0.09, 0.7, 16), mats.ink);
            root.rotation.z = side * 0.14;
            root.position.set(side * 0.24, 0.45, 0);
            root.castShadow = true;
            group.add(root);
        }
        group.add(crown);
        return { group, tick: (t) => { group.rotation.y = Math.sin(t * 0.6) * 0.35; } };
    },

    guide({ mats }) {
        const group = new Group();
        const board = box(1.5, 0.08, 1.9, mats.dim);
        board.position.y = 0.04;
        const paper = box(1.3, 0.02, 1.6, mats.ink);
        paper.position.set(0, 0.09, 0.08);
        const clip = box(0.6, 0.1, 0.22, mats.body);
        clip.position.set(0, 0.12, -0.88);
        group.add(board, paper, clip);
        for (let row = 0; row < 4; row++) {
            const line = box(row === 3 ? 0.5 : 0.95, 0.01, 0.06, mats.dim);
            line.position.set(row === 3 ? -0.3 : -0.08, 0.105, -0.5 + row * 0.24);
            group.add(line);
        }
        const check = new Group();
        check.position.set(0.3, 0.11, 0.48);
        const short = box(0.08, 0.02, 0.26, mats.accent);
        short.position.set(-0.1, 0, -0.02);
        short.rotation.y = 0.8;
        const long = box(0.08, 0.02, 0.5, mats.accent);
        long.position.set(0.1, 0, -0.1);
        long.rotation.y = -0.6;
        check.add(short, long);
        const stamp = new Group();
        const handle = cylinder(0.08, 0.4, mats.body);
        handle.position.y = 0.36;
        const knob = new Mesh(new SphereGeometry(0.14, 16, 8), mats.body);
        knob.position.y = 0.6;
        const pad = cylinder(0.3, 0.14, mats.accent);
        pad.position.y = 0.08;
        stamp.add(handle, knob, pad);
        stamp.position.set(0.3, 0, 0.48);
        group.add(check, stamp);
        return {
            group,
            tick: (t) => {
                const phase = (t % 3.2) / 3.2;
                const down = smooth(span(phase, 0.2, 0.32)) * (1 - smooth(span(phase, 0.42, 0.7)));
                stamp.position.y = 0.12 + (1 - down) * 0.75;
                check.visible = phase > 0.3 || phase < 0.05;
            },
        };
    },

    bag({ mats }) {
        const group = new Group();
        const body = box(1.3, 1.25, 0.6, mats.accent);
        body.position.y = 0.63;
        const fold = box(1.32, 0.06, 0.62, mats.ink);
        fold.position.y = 1.2;
        group.add(body, fold);
        for (const z of [-0.18, 0.18]) {
            const handle = new Mesh(new TorusGeometry(0.3, 0.035, 8, 32, Math.PI), mats.ink);
            handle.position.set(0, 1.25, z);
            handle.castShadow = true;
            group.add(handle);
        }
        return { group, tick: (t) => { group.rotation.z = Math.sin(t * 1.2) * 0.035; group.rotation.y = Math.sin(t * 0.5) * 0.25; } };
    },

    tug({ mats, own }) {
        const group = new Group();
        const chassis = box(1.2, 0.3, 2.0, mats.accent);
        chassis.position.y = 0.33;
        const cab = box(0.9, 0.45, 0.6, mats.body);
        cab.position.set(0, 0.7, -0.55);
        const glass = box(0.8, 0.22, 0.02, mats.dim);
        glass.position.set(0, 0.78, -0.24);
        group.add(chassis, cab, glass);
        for (const x of [-0.62, 0.62]) {
            for (const z of [-0.6, 0.6]) {
                const wheel = cylinder(0.2, 0.16, mats.ink);
                wheel.rotation.z = Math.PI / 2;
                wheel.position.set(x, 0.2, z);
                group.add(wheel);
            }
        }
        const bar = box(0.1, 0.08, 0.9, mats.dim);
        bar.position.set(0, 0.3, 1.4);
        const hitch = cylinder(0.12, 0.08, mats.dim);
        hitch.position.set(0, 0.3, 1.85);
        group.add(bar, hitch);
        const lampOn = new MeshBasicMaterial({ color: '#f5a524' });
        const lampOff = new MeshStandardMaterial({ color: '#5a4a2a', roughness: 0.5 });
        own.push(lampOn, lampOff);
        const lamp = new Mesh(new SphereGeometry(0.1, 16, 8), lampOn);
        lamp.position.set(0, 1.0, -0.55);
        group.add(lamp);
        group.position.z = -0.15;
        return { group, tick: (t) => { lamp.material = (t * 2.2) % 1 < 0.45 ? lampOn : lampOff; } };
    },

    aircon({ mats }) {
        const group = new Group();
        const wall = box(2.4, 1.7, 0.1, mats.dim);
        wall.position.set(0, 0.85, -0.35);
        const unit = box(1.9, 0.62, 0.55, mats.ink);
        unit.position.y = 1.05;
        const panel = box(1.7, 0.02, 0.4, mats.dim);
        panel.position.set(0, 0.73, 0.02);
        const led = box(0.12, 0.04, 0.02, mats.accent);
        led.position.set(0.7, 1.15, 0.28);
        group.add(wall, unit, panel, led);
        const louver = new Group();
        louver.position.set(0, 0.76, 0.24);
        const blade = box(1.6, 0.03, 0.22, mats.accent);
        blade.position.z = 0.1;
        louver.add(blade);
        group.add(louver);
        const gusts = [0, 1, 2].map((i) => {
            const gust = box(1.2 - i * 0.2, 0.03, 0.05, mats.accent);
            group.add(gust);
            return gust;
        });
        return {
            group,
            tick: (t) => {
                louver.rotation.x = 0.5 + Math.sin(t * 0.9) * 0.25;
                gusts.forEach((gust, i) => {
                    const k = (t * 0.45 + i / 3) % 1;
                    gust.position.set(0, 0.62 - k * 0.5, 0.45 + k * 0.9);
                    gust.scale.x = 1 - k * 0.5;
                    gust.visible = k < 0.85;
                });
            },
        };
    },

    notch({ mats, own, tokens }) {
        const group = new Group();
        const screenMat = new MeshStandardMaterial({ color: tokens.paper, roughness: 0.3 });
        const islandMat = new MeshStandardMaterial({ color: '#050505', roughness: 0.4 });
        own.push(screenMat, islandMat);
        const base = box(2.4, 0.06, 1.5, mats.body);
        base.position.y = 0.03;
        const hinge = new Group();
        hinge.position.set(0, 0.06, -0.72);
        hinge.rotation.x = -0.18;
        const lid = box(2.4, 1.5, 0.06, mats.body);
        lid.position.y = 0.75;
        const screen = box(2.24, 1.36, 0.02, screenMat);
        screen.position.set(0, 0.75, 0.035);
        const island = new Mesh(new CapsuleGeometry(0.07, 0.22, 8, 16), islandMat);
        island.rotation.z = Math.PI / 2;
        island.position.set(0, 1.32, 0.05);
        hinge.add(lid, screen, island);
        group.add(base, hinge);
        return {
            group,
            tick: (t) => { island.scale.y = 1 + 2.2 * smooth(0.5 + 0.5 * Math.sin(t * 1.1)); },
        };
    },

    atoll({ mats }) {
        const group = new Group();
        const lagoon = cylinder(0.7, 0.1, mats.accent);
        lagoon.position.y = 0.05;
        const ring = new Mesh(new TorusGeometry(0.85, 0.24, 16, 64), mats.ink);
        ring.rotation.x = -Math.PI / 2;
        ring.scale.z = 0.4;
        ring.position.y = 0.1;
        ring.castShadow = true;
        const palm = new Group();
        palm.position.set(0.62, 0.15, 0.55);
        const trunk = cylinder(0.045, 0.85, mats.body);
        trunk.position.y = 0.42;
        palm.add(trunk);
        for (let i = 0; i < 5; i++) {
            const arm = new Group();
            arm.position.y = 0.84;
            arm.rotation.y = (i / 5) * Math.PI * 2;
            const leaf = box(0.55, 0.03, 0.14, mats.dim);
            leaf.position.x = 0.24;
            leaf.rotation.z = -0.45;
            arm.add(leaf);
            palm.add(arm);
        }
        group.add(lagoon, ring, palm);
        return { group, tick: (t) => { palm.rotation.z = 0.16 + Math.sin(t * 1.3) * 0.05; } };
    },
};

function build(ctx, projects, still) {
    const { scene, mats, tokens, invalidate } = ctx;
    const own = [];

    const tower = new Group();
    tower.rotation.y = TURN;
    scene.add(tower);

    const stacks = projects.map(({ layers, core, topper }) => {
        const group = new Group();
        const heart = core >= 0 ? core : layers.length - 1;
        const items = layers.map((text, i) => {
            const isCore = i === core;
            const map = label(tokens, text, i, isCore);
            const front = new MeshStandardMaterial({ map, roughness: isCore ? 0.4 : 0.55, metalness: isCore ? 0 : 0.08 });
            own.push(map, front);
            const side = isCore ? mats.accent : mats.body;
            const slab = new Mesh(new BoxGeometry(SLAB.w, SLAB.h, SLAB.d), [side, side, side, side, front, side]);
            slab.castShadow = slab.receiveShadow = true;
            const holder = new Group();
            holder.position.y = SLAB.h / 2 + i * (SLAB.h + SLAB.gap);
            holder.add(slab);
            group.add(holder);
            return { holder, rest: holder.position.y, above: i > heart };
        });

        let tick = null;
        if (TOPPERS[topper]) {
            const piece = TOPPERS[topper]({ mats, own, tokens });
            const holder = new Group();
            holder.position.y = layers.length * (SLAB.h + SLAB.gap);
            holder.add(piece.group);
            group.add(holder);
            items.push({ holder, rest: holder.position.y, above: true });
            tick = piece.tick;
        }

        group.visible = false;
        tower.add(group);
        return { group, items, tick, progress: 0, heartY: SLAB.h / 2 + heart * (SLAB.h + SLAB.gap) };
    });

    const look = new Vector3(0, 1.75, 0);
    const pos = new Vector3(0, 4.2, 8.8);
    const diveLook = new Vector3();
    const divePos = new Vector3();
    const aim = (i) => {
        const facing = new Vector3(Math.sin(TURN), 0, Math.cos(TURN));
        diveLook.copy(facing).multiplyScalar(SLAB.d / 2).setY(stacks[i].heartY);
        divePos.copy(diveLook).addScaledVector(facing, 0.85).add(new Vector3(0, 0.03, 0));
    };
    aim(0);

    let current = 0;
    let last = null;

    function update(s, time) {
        const dt = last === null ? 0 : Math.min(time - last, 0.1);
        last = time;

        const clear = stacks.every((stack, i) => i === current || stack.progress === 0);
        stacks.forEach((stack, i) => {
            if (still) stack.progress = i === current ? 1 : 0;
            else if (i !== current) stack.progress = Math.max(stack.progress - dt / OUT, 0);
            else if (clear) stack.progress = Math.min(stack.progress + dt / IN, 1);

            stack.group.visible = stack.progress > 0;
            if (!stack.group.visible) return;
            const step = (1 - LAND) / Math.max(stack.items.length - 1, 1);
            const lift = smooth(span(s, 0, 0.55)) * LIFT;
            stack.items.forEach((item, k) => {
                const f = smooth(span(stack.progress, k * step, k * step + LAND));
                item.holder.visible = f > 0;
                item.holder.position.y = item.rest + (1 - f) * DROP + (item.above ? lift : 0);
            });
            stack.tick?.(time);
        });

        if (!still) tower.rotation.y = TURN + Math.sin(time * 0.45) * 0.16 * (1 - smooth(span(s, 0, 0.35)));
        return !still;
    }

    return {
        beats: 1,
        keys: [
            { s: 0, pos, look, hold: true },
            { s: 1, pos: divePos, look: diveLook, hold: true },
        ],
        holdWindow: [0, 1],
        centered: true,
        stackedZoom: 0.78,
        shadow: { center: new Vector3(0, 0, 0), size: 4 },
        update,
        api: {
            setProject(i) {
                current = Math.min(Math.max(i, 0), stacks.length - 1);
                aim(current);
                invalidate();
            },
        },
        dispose() {
            own.forEach((item) => item.dispose());
        },
    };
}

export function createWorld(canvas, { projects, still, onReady }) {
    return createStage(canvas, { build: (ctx) => build(ctx, projects, still), onReady, transparent: true });
}
