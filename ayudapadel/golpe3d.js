// Personaje 3D que repite un golpe real: el movimiento sale de detectar la postura
// en los fotogramas del vídeo (MediaPipe), fotograma a fotograma. Nada inventado.
import * as THREE from "./lib/three.module.js";
import { GLTFLoader } from "./lib/jsm/loaders/GLTFLoader.js";

const V = () => new THREE.Vector3();
const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);

export async function crear(contenedor, { modelo, mov, color = 0x3fa8f4, onFrame } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  contenedor.prepend(r.domElement);

  const sc = new THREE.Scene();
  sc.background = new THREE.Color(0x0b1522);
  sc.fog = new THREE.Fog(0x0b1522, 6, 14);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);

  sc.add(new THREE.HemisphereLight(0xbfe0ff, 0x16263a, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(2.5, 5, 3.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -1, near: 0.5, far: 15 });
  key.shadow.bias = -0.0005;
  sc.add(key);
  const rim = new THREE.DirectionalLight(0x6cc8ff, 2.6);
  rim.position.set(-3, 3, -3);
  sc.add(rim);

  // Suelo de estudio con rejilla suave
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const g = cv.getContext("2d");
  g.fillStyle = "#101d2e"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(90,160,230,.22)"; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(24, 24); tx.anisotropy = 8; tx.colorSpace = THREE.SRGBColorSpace;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 }));
  suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; sc.add(suelo);
  const pared = new THREE.Mesh(new THREE.PlaneGeometry(24, 10), new THREE.MeshStandardMaterial({ map: tx.clone(), roughness: 1 }));
  pared.material.map.repeat.set(24, 10); pared.material.map.needsUpdate = true;
  pared.position.set(0, 5, -4); sc.add(pared);

  // ---------- personaje ----------
  const gltf = await new GLTFLoader().parseAsync(modelo, "");
  const m = gltf.scene;
  sc.add(m);
  let skin = null;
  m.traverse((o) => { if (o.isSkinnedMesh) skin = o; });
  skin.geometry.computeBoundingBox();
  const bb = skin.geometry.boundingBox;
  // Cuerpo seco: cada hueso mete su piel hacia dentro (el modelo base es muy musculoso) (se mezcla por los pesos del esqueleto)
  const BULTO = { pelvis: -0.006, spine_01: -0.008, spine_02: -0.012, spine_03: -0.014, clavicle_l: -0.01, clavicle_r: -0.01, upperarm_l: -0.012, upperarm_r: -0.012, lowerarm_l: -0.008, lowerarm_r: -0.008, thigh_l: -0.014, thigh_r: -0.014, calf_l: -0.009, calf_r: -0.009, neck_01: -0.006 };
  {
    const gm = skin.geometry, si = gm.attributes.skinIndex, sw = gm.attributes.skinWeight, nb = skin.skeleton.bones.map((b) => BULTO[b.name] || 0);
    const bulto = new Float32Array(si.count);
    for (let i = 0; i < si.count; i++) {
      let v = 0;
      for (const c of ["getX", "getY", "getZ", "getW"]) v += sw[c](i) * nb[si[c](i)];
      bulto[i] = v;
    }
    gm.setAttribute("bulto", new THREE.BufferAttribute(bulto, 1));
  }
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, emissive: 0x0a2c52, emissiveIntensity: 0.55 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uMin = { value: bb.min.y }; sh.uniforms.uMax = { value: bb.max.y };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vH;uniform float uMin;uniform float uMax;attribute float bulto;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvH=(position.y-uMin)/(uMax-uMin);transformed+=normal*bulto;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vH;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat sh=smoothstep(.40,.405,vH)*(1.-smoothstep(.585,.59,vH));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.03,.04),sh);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.07,.1),1.-smoothstep(.05,.056,vH));")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat rimF=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),2.6);totalEmissiveRadiance+=vec3(.35,.75,1.)*rimF*.9;");
  };
  skin.material = mat; skin.castShadow = true; skin.receiveShadow = true; skin.frustumCulled = false;

  const B = {};
  m.traverse((o) => { if (o.isBone) B[o.name] = o; });
  m.updateMatrixWorld(true);
  const restW = new Map();
  for (const b of Object.values(B)) restW.set(b, b.getWorldQuaternion(new THREE.Quaternion()));
  const restL = new Map();
  for (const b of Object.values(B)) restL.set(b, b.quaternion.clone());
  const pos = (n) => B[n].getWorldPosition(V());
  // ---------- cabeza: auriculares y ojos blancos (como el personaje de BlueGym) ----------
  {
    const cabeza = B.Head;
    const rc = new THREE.Raycaster();
    const caja = new THREE.Box3().setFromObject(skin);
    const hp = pos("Head"), alto = caja.max.y - hp.y, yO = hp.y + alto * 0.5;
    const toca = (o, d) => { rc.set(o, d.normalize()); const h = rc.intersectObject(skin, false)[0]; return h ? h.point : null; };
    const cara = toca(V().set(0.012, yO, 2), V().set(0, 0, -1)) || toca(V().set(-0.012, yO, 2), V().set(0, 0, -1));
    const lado = toca(V().set(2, yO, hp.z), V().set(-1, 0, 0));
    const hw = lado ? lado.x : alto * 0.4, zc = cara ? cara.z - hw : hp.z;
    const adj = (o, wp, wq) => {
      o.position.copy(wp); o.quaternion.copy(wq); o.updateMatrix();
      cabeza.add(o); o.matrixAutoUpdate = true;
      const loc = new THREE.Matrix4().copy(cabeza.matrixWorld).invert().multiply(o.matrix);
      loc.decompose(o.position, o.quaternion, o.scale);
    };
    const q0 = new THREE.Quaternion();
    // ojos: dos óvalos blancos inclinados, que brillan
    const ojo = new THREE.Shape();
    ojo.moveTo(-0.034, -0.004); ojo.quadraticCurveTo(-0.01, -0.03, 0.03, -0.012); ojo.quadraticCurveTo(0.02, 0.022, -0.034, 0.006); ojo.lineTo(-0.034, -0.004);
    const mOjo = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
    if (cara) for (const lado2 of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.ShapeGeometry(ojo, 12), mOjo);
      e.scale.set(lado2 * 1.7, 1.7, 1); // el extremo bajo mira hacia la nariz: mirada seria
      e.rotation.z = lado2 * 0.16;
      const hit = toca(V().set(lado2 * 0.042, yO + alto * 0.01, 2), V().set(0, 0, -1));
      adj(e, V().set(lado2 * 0.042, yO + alto * 0.01, (hit ? hit.z : cara.z) + 0.004), e.quaternion);
    }
    // auriculares: arco por encima y dos almohadillas
    const oscuro = new THREE.MeshStandardMaterial({ color: 0x0f1b2b, roughness: 0.45, metalness: 0.2 });
    const acento = new THREE.MeshStandardMaterial({ color: 0x5cc4ff, emissive: 0x2a9cf0, emissiveIntensity: 0.9, roughness: 0.4 });
    const top = caja.max.y, rr = hw + 0.014, ay = yO + alto * 0.02;
    const arco = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.0085, 12, 40, Math.PI), oscuro);
    arco.scale.y = Math.max(0.6, (top - ay + 0.012) / rr);
    adj(arco, V().set(0, ay, zc), q0);
    for (const l of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.038, 28), oscuro);
      cup.rotation.z = Math.PI / 2;
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.005, 10, 32), acento);
      aro.rotation.y = Math.PI / 2;
      const grp = new THREE.Group(); grp.add(cup); cup.castShadow = true; grp.add(aro); aro.position.x = l * 0.02;
      adj(grp, V().set(l * (hw + 0.012), ay - alto * 0.02, zc), q0);
    }
  }
  const base = (x, up) => {
    const X = x.clone().normalize(), Y = up.clone().addScaledVector(X, -up.dot(X)).normalize(), Z = V().crossVectors(X, Y);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  };
  const upR = V().subVectors(pos("neck_01"), pos("pelvis"));
  const restHip = base(V().subVectors(pos("thigh_l"), pos("thigh_r")), upR);
  const restChest = base(V().subVectors(pos("upperarm_l"), pos("upperarm_r")), upR);

  function ponMundo(b, q) {
    b.parent.updateWorldMatrix(true, false);
    const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
    b.quaternion.copy(pq.invert().multiply(q));
    b.updateWorldMatrix(false, true);
  }
  const tA = V(), tB = V(), q1 = new THREE.Quaternion(), wq = new THREE.Quaternion();
  function apunta(b, hijo, dir) {
    b.updateWorldMatrix(true, false);
    const a = b.getWorldPosition(tA);
    const cur = tB.copy(B[hijo].getWorldPosition(V())).sub(a).normalize();
    q1.setFromUnitVectors(cur, dir.clone().normalize());
    b.getWorldQuaternion(wq);
    ponMundo(b, q1.clone().multiply(wq));
  }
  function dobla(b, eje, ang) {
    b.updateWorldMatrix(true, false);
    const w = b.getWorldQuaternion(new THREE.Quaternion());
    ponMundo(b, new THREE.Quaternion().setFromAxisAngle(eje, ang).multiply(w));
  }

  // ---------- zapatillas (el modelo base va descalzo) ----------
  {
    const blanco = new THREE.MeshStandardMaterial({ color: 0xe9f1fa, roughness: 0.55, emissive: 0x16304f, emissiveIntensity: 0.4 });
    const suela = new THREE.MeshStandardMaterial({ color: 0x0c1626, roughness: 0.7 });
    const acento = new THREE.MeshStandardMaterial({ color: 0x5cc4ff, emissive: 0x2a9cf0, emissiveIntensity: 0.8, roughness: 0.4 });
    for (const lado of ["l", "r"]) {
      const a = pos("foot_" + lado), b = pos("ball_" + lado), len = a.distanceTo(b);
      const Z = V().subVectors(b, a); Z.y = 0; Z.normalize();
      const Y = new THREE.Vector3(0, 1, 0), X = V().crossVectors(Y, Z);
      const g = new THREE.Group();
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
      const suelo = Math.min(a.y, b.y) - 0.035; // altura del suelo en reposo
      const largo = len + 0.1;
      const ctr = V().copy(a).addScaledVector(Z, len * 0.5 - 0.005); ctr.y = suelo;
      g.position.copy(ctr);
      const arriba = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), blanco);
      arriba.scale.set(0.05, 0.06, largo / 2); arriba.position.y = 0.045; arriba.castShadow = true;
      const base = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 10), suela);
      base.scale.set(0.054, 0.016, largo / 2 + 0.004); base.position.y = 0.012;
      const franja = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.004, 8, 32, Math.PI), acento);
      franja.rotation.y = Math.PI / 2; franja.position.set(0, 0.05, 0.02); franja.scale.set(1, 0.8, 1);
      const cuello = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.049, 0.06, 24), blanco);
      cuello.position.set(0, 0.1, -len * 0.5 + 0.012); cuello.castShadow = true;
      g.add(arriba, base, franja, cuello);
      sc.add(g);
      B["foot_" + lado].attach(g);
    }
  }

  // ---------- pala (FIP: máx. 45,5 × 26 cm, 38 mm; puño máx. 20 cm) ----------
  const pala = palaReglamentaria();
  sc.add(pala);
  const bola = new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 16), new THREE.MeshStandardMaterial({ color: 0xd9f24a, roughness: 0.75 }));
  bola.castShadow = true; sc.add(bola);

  // ---------- poses ----------
  const F = mov.f.map((fr) => fr.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const N = F.length;
  // Dirección de la pala marcada en cada fotograma (de la mano al centro de la cabeza), si la hay
  const PD = mov.p ? mov.p.map((v) => new THREE.Vector3(v[0], v[1], v[2]).normalize()) : null;
  const ritmo = 0.15 / (mov.dt || 0.15);
  function palaDir(t) {
    const i = Math.max(0, Math.min(N - 1, Math.floor(t))), f = t - i, j = Math.min(N - 1, i + 1);
    return PD[i].clone().lerp(PD[j], f).normalize();
  }
  function puntos(t) {
    // interpolación suave (Catmull-Rom) entre fotogramas
    const i = Math.max(0, Math.min(N - 1, Math.floor(t))), f = t - i;
    const a = F[Math.max(0, i - 1)], b0 = F[i], c = F[Math.min(N - 1, i + 1)], d = F[Math.min(N - 1, i + 2)];
    return b0.map((_, k) => {
      const p0 = a[k], p1 = b0[k], p2 = c[k], p3 = d[k], t2 = f * f, t3 = t2 * f;
      return V().set(0, 0, 0)
        .addScaledVector(p0, -0.5 * t3 + t2 - 0.5 * f)
        .addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1)
        .addScaledVector(p2, -1.5 * t3 + 2 * t2 + 0.5 * f)
        .addScaledVector(p3, 0.5 * t3 - 0.5 * t2);
    });
  }
  const g01 = (q) => q;
  function pose(t) {
    const P = puntos(t);
    for (const [b, q] of restL) b.quaternion.copy(q);
    m.position.set(0, 0, 0);
    m.updateMatrixWorld(true);
    const up = V().subVectors(mid(P[11], P[12]), mid(P[23], P[24]));
    const Gp = base(V().subVectors(P[23], P[24]), up).multiply(restHip.clone().invert());
    const Gc = base(V().subVectors(P[11], P[12]), up).multiply(restChest.clone().invert());
    const tramo = [["pelvis", 0], ["spine_01", 0.35], ["spine_02", 0.7], ["spine_03", 1], ["neck_01", 1], ["Head", 1]];
    for (const [n, k] of tramo) ponMundo(B[n], Gp.clone().slerp(Gc, k).multiply(restW.get(B[n])));
    for (const n of ["clavicle_l", "clavicle_r"]) ponMundo(B[n], Gc.clone().multiply(restW.get(B[n])));
    const d = (a, b) => V().subVectors(P[b], P[a]);
    apunta(B.thigh_r, "calf_r", d(24, 26)); apunta(B.calf_r, "foot_r", d(26, 28)); apunta(B.foot_r, "ball_r", d(30, 32));
    apunta(B.thigh_l, "calf_l", d(23, 25)); apunta(B.calf_l, "foot_l", d(25, 27)); apunta(B.foot_l, "ball_l", d(29, 31));
    apunta(B.upperarm_r, "lowerarm_r", d(12, 14)); apunta(B.lowerarm_r, "hand_r", d(14, 16));
    if (PD) {
      // la mano se orienta hacia la pala (agarre continental: el mango sale entre el índice y el pulgar)
      const ant = V().subVectors(P[16], P[14]).normalize();
      apunta(B.hand_r, "middle_01_r", palaDir(t).clone().multiplyScalar(0.55).add(ant.multiplyScalar(0.45)));
    } else apunta(B.hand_r, "middle_01_r", V().subVectors(mid(P[18], P[20]), P[16]));
    apunta(B.upperarm_l, "lowerarm_l", d(11, 13)); apunta(B.lowerarm_l, "hand_l", d(13, 15));
    apunta(B.hand_l, "middle_01_l", V().subVectors(mid(P[17], P[19]), P[15]));
    // Mano derecha cerrada en el puño de la pala; la izquierda, relajada
    for (const [lado, cierre] of [["r", 1], ["l", 0.3]]) {
      const eje = V().subVectors(pos("index_01_" + lado), pos("pinky_01_" + lado)).normalize();
      if (lado === "r") eje.negate(); // los dedos se cierran hacia la palma
      for (const dedo of ["index", "middle", "ring", "pinky"]) {
        dobla(B[dedo + "_01_" + lado], eje, -1.15 * cierre);
        dobla(B[dedo + "_02_" + lado], eje, -1.35 * cierre);
        dobla(B[dedo + "_03_" + lado], eje, -0.9 * cierre);
      }
      dobla(B["thumb_02_" + lado], eje, -0.5 * cierre);
    }
    // Pies en el suelo
    m.updateMatrixWorld(true);
    const minY = Math.min(pos("foot_l").y, pos("foot_r").y, pos("ball_l").y, pos("ball_r").y);
    m.position.y -= minY - 0.035;
    m.updateMatrixWorld(true);
    // Pala en la mano derecha
    const mano = pos("hand_r"), dedos = pos("middle_01_r");
    const across = V().subVectors(pos("index_01_r"), pos("pinky_01_r")).normalize();
    const brazo = V().subVectors(mano, pos("lowerarm_r")).normalize();
    const eje = PD ? palaDir(t) : across.clone().multiplyScalar(0.75).add(brazo.clone().multiplyScalar(0.65)).normalize();
    // la cara de la pala mira hacia donde mira la palma (agarre continental: el canto sigue al índice)
    const palma = V().crossVectors(V().subVectors(dedos, mano).normalize(), across).normalize();
    let Z = palma.clone().addScaledVector(eje, -palma.dot(eje));
    if (Z.lengthSq() < 1e-4) Z = across.clone().addScaledVector(eje, -across.dot(eje));
    Z.normalize();
    const X = V().crossVectors(eje, Z);
    pala.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, eje, Z));
    const puño = V().add(mano).add(dedos).add(pos("middle_02_r")).add(pos("middle_03_r")).multiplyScalar(0.25).lerp(pos("thumb_02_r"), 0.15);
    pala.position.copy(puño).addScaledVector(eje, -0.09);
    return { cara: pala.localToWorld(V().set(0, 0.32, 0)) };
  }

  // Bola: baja hasta el impacto (fotograma de contacto) y sale hacia delante
  const IMP = mov.impacto ?? Math.round(N * 0.7);
  const suelta = (pose(IMP * 0.45), pos("hand_l"));
  const golpe = pose(IMP).cara;
  const ida = V().set(golpe.x, 0, golpe.z).normalize();

  let t = 0, vel = 0.35, juega = true, last = performance.now(), azimut = mov.azimut ?? 0, pausaEn = null, espera = 0.5;
  const centro = V().set(0, 0.95, 0);
  function encuadre() {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    if (r.domElement.width !== Math.round(w * r.getPixelRatio()) || r.domElement.height !== Math.round(h * r.getPixelRatio())) {
      r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    }
    const th = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const dist = Math.max(2.3 / 2 / th, 1.5 / 2 / th / cam.aspect) + 0.3;
    cam.position.set(Math.sin(azimut) * dist, 1.25, Math.cos(azimut) * dist);
    cam.lookAt(centro);
  }
  function dibuja() {
    encuadre();
    pose(t);
    const k = t - IMP;
    if (k < 0 && mov.bola === "bote") {
      // saque: la bola está en la mano izquierda, la suelta, bota en el suelo y sube hasta el golpe
      const u = Math.max(0, t / IMP), yb = 0.034;
      if (u < 0.45) bola.position.copy(pos("hand_l"));
      else {
        const w = (u - 0.45) / 0.55;
        const x = suelta.x + (golpe.x - suelta.x) * w, z = suelta.z + (golpe.z - suelta.z) * w;
        const y = w < 0.5 ? suelta.y - (suelta.y - yb) * (w / 0.5) ** 2 : yb + (golpe.y - yb) * (1 - ((1 - w) / 0.5) ** 2);
        bola.position.set(x, y, z);
      }
    } else if (k < 0) { const s = Math.max(0, -k) / IMP; bola.position.set(golpe.x, golpe.y + s * 1.6, golpe.z); }
    else { bola.position.copy(golpe).addScaledVector(ida, k * 0.9).add(V().set(0, -k * k * 0.06, -k * 0.5)); }
    bola.visible = k < 3;
    onFrame && onFrame(t, N);
    r.render(sc, cam);
  }
  function bucle(n) {
    const dt = Math.min(0.05, (n - last) / 1000); last = n;
    if (juega) {
      // reproduce todo el golpe en bucle, con una pausa corta al final y al empezar
      if (espera > 0) { espera -= dt; if (espera <= 0 && t >= N - 1) { t = 0; espera = 0.5; } }
      else {
        t += dt * vel * 10 * ritmo;
        if (pausaEn != null && t >= pausaEn) { t = pausaEn; juega = false; pausaEn = null; }
        if (t >= N - 1) { t = N - 1; espera = 1; }
      }
    }
    dibuja();
    requestAnimationFrame(bucle);
  }
  requestAnimationFrame(bucle);

  // Girar con el dedo
  let gx = null;
  r.domElement.addEventListener("pointerdown", (e) => { gx = e.clientX; });
  addEventListener("pointerup", () => { gx = null; });
  addEventListener("pointermove", (e) => { if (gx != null) { azimut -= (e.clientX - gx) * 0.01; gx = e.clientX; } });

  return {
    get t() { return t; }, N,
    ir(a, b) { t = a; pausaEn = b; juega = true; },
    set(tt) { t = Math.max(0, Math.min(N - 1, tt)); espera = 0; },
    jugar(v) { juega = v; pausaEn = null; },
    get juega() { return juega; },
    velocidad(v) { vel = v; },
    dibuja,
  };
}

export function palaReglamentaria() {
  const L = 0.455, W = 0.26, T = 0.036, HL = 0.15;
  const g = new THREE.Group();
  const cy = HL + 0.17, hw = W / 2;
  const s = new THREE.Shape();
  s.moveTo(-0.02, HL);
  s.bezierCurveTo(-0.055, HL + 0.03, -hw, cy - 0.1, -hw, cy + 0.005);
  s.bezierCurveTo(-hw, cy + 0.12, -0.075, L, 0, L);
  s.bezierCurveTo(0.075, L, hw, cy + 0.12, hw, cy + 0.005);
  s.bezierCurveTo(hw, cy - 0.1, 0.055, HL + 0.03, 0.02, HL);
  s.lineTo(-0.02, HL);
  const ojo = new THREE.Path();
  ojo.moveTo(0, HL + 0.025);
  ojo.bezierCurveTo(-0.05, HL + 0.06, -0.055, HL + 0.095, -0.03, HL + 0.105);
  ojo.bezierCurveTo(-0.012, HL + 0.112, 0.012, HL + 0.112, 0.03, HL + 0.105);
  ojo.bezierCurveTo(0.055, HL + 0.095, 0.05, HL + 0.06, 0, HL + 0.025);
  s.holes.push(ojo);
  let fila = 0;
  for (let y = HL + 0.145; y < L - 0.03; y += 0.019, fila++) {
    for (let x = -hw + 0.03; x < hw - 0.025; x += 0.019) {
      const ox = x + (fila % 2 ? 0.0095 : 0);
      const ex = ox / (hw - 0.035), ey = (y - cy - 0.01) / (y > cy ? L - cy - 0.04 : cy - HL - 0.13);
      if (ex * ex + ey * ey > 1) continue;
      const h = new THREE.Path(); h.absarc(ox, y, 0.0048, 0, Math.PI * 2, true); s.holes.push(h);
    }
  }
  // Cara: carbono con una franja de color (dibujado propio, sin marcas)
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d");
  x.fillStyle = "#17191c"; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i += 8) for (let j = 0; j < 512; j += 8) { x.fillStyle = (i / 8 + j / 8) % 2 ? "#202328" : "#141618"; x.fillRect(i, j, 8, 8); }
  x.fillStyle = "#c8f04a"; x.beginPath(); x.moveTo(0, 330); x.lineTo(512, 250); x.lineTo(512, 290); x.lineTo(0, 370); x.fill();
  x.fillStyle = "#ff7a45"; x.beginPath(); x.moveTo(0, 380); x.lineTo(512, 300); x.lineTo(512, 312); x.lineTo(0, 392); x.fill();
  const cara = new THREE.CanvasTexture(c); cara.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.ExtrudeGeometry(s, { depth: T - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 4, curveSegments: 28 });
  geo.translate(0, 0, -(T - 0.008) / 2);
  // UV de la cara a lo ancho/alto de la pala
  const uv = geo.attributes.uv, ps = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i) + hw) / W, (ps.getY(i) - HL) / (L - HL));
  const cuerpo = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ map: cara, roughness: 0.35, metalness: 0.2 }), new THREE.MeshStandardMaterial({ color: 0x0e1012, roughness: 0.5 })]);
  // Protector del marco
  const borde = s.getPoints(80).filter((p) => p.y > cy - 0.04);
  const curva = new THREE.CatmullRomCurve3(borde.map((p) => new THREE.Vector3(p.x, p.y, 0)));
  const prot = new THREE.Mesh(new THREE.TubeGeometry(curva, 80, T / 2 + 0.002, 10, false), new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.6 }));
  // Puño con overgrip blanco en espiral
  const gc = document.createElement("canvas"); gc.width = 64; gc.height = 256;
  const gx = gc.getContext("2d"); gx.fillStyle = "#f4f4f1"; gx.fillRect(0, 0, 64, 256);
  gx.strokeStyle = "#cfd0cb"; gx.lineWidth = 3;
  for (let y = -64; y < 320; y += 22) { gx.beginPath(); gx.moveTo(0, y); gx.lineTo(64, y + 22); gx.stroke(); }
  const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace;
  const puno = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0195, HL, 24), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.9 }));
  puno.position.y = HL / 2;
  const tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.021, 0.014, 24), new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.5 }));
  tapa.position.y = 0.007;
  g.add(cuerpo, prot, puno, tapa);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
