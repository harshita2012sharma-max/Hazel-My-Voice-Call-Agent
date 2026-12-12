// state.js — Hazel ka "mood" (state machine). Ek waqt pe ek hi state.
// setState('listening') → face badlo + pill text + caption + animations (CSS body[data-state] se).

export const FACES = ['sleeping', 'idle', 'listening', 'speaking', 'speaking-base', 'surprised', 'thinking',
  'confused', 'bye', 'happy', 'excited'];

// state → { face image, pill pe kya likha ho }
export const STATES = {
  sleeping: { face: 'sleeping', label: 'Sleeping' },
  surprised: { face: 'surprised', label: 'Yes?' },
  listening: { face: 'listening', label: 'Listening…' },
  thinking: { face: 'thinking', label: 'Thinking…' },
  speaking: { face: 'speaking-base', label: 'Speaking' },   // bina mouth wala face + upar SVG mouth
  idle: { face: 'idle', label: 'Awake' },
  happy: { face: 'happy', label: 'Done!' },
  confused: { face: 'confused', label: 'Hmm?' },
  calling: { face: 'speaking', label: 'Calling…' },
  excited: { face: 'excited', label: 'Yay!' },
  sad: { face: 'confused', label: 'Oh no' },      // sad image nahi hai → confused + CSS (aansu, halka rang)
  bye: { face: 'bye', label: 'Bye bye' },
};

const faceUrl = (f) => `assets/faces/${f}.webp`;
let current = 'sleeping';
let el = null;

/** Saari images pehle se load kar lo, taaki face badalte waqt jhatka na lage */
export function preloadFaces() {
  for (const f of FACES) { const img = new Image(); img.src = faceUrl(f); }
}

function dom() {
  if (!el) {
    el = { body: document.body, face: document.getElementById('face'), mascot: document.getElementById('mascot'),
      pill: document.getElementById('statePill'), caption: document.getElementById('caption'),
      calling: document.getElementById('calling'), callingName: document.getElementById('callingName'),
      callingSub: document.getElementById('callingSub'), depth: buildDepth() };
  }
  return el;
}

/**
 * 3D motai: face ki DEPTH_LAYERS copies, har ek thodi peeche (translateZ) aur thodi gehri (brown).
 * Ghoomne pe side se ye parten dikhti hain = Hazel ek mota khilona lagti hai, kaagaz nahi.
 */
export const DEPTH_LAYERS = 12;
function buildDepth() {
  const box = document.getElementById('depth');
  if (!box) return [];
  const src = document.getElementById('face').getAttribute('src');
  box.innerHTML = '';
  const layers = [];
  for (let i = 1; i <= DEPTH_LAYERS; i++) {
    const img = document.createElement('img');
    img.src = src; img.alt = ''; img.draggable = false;
    img.style.setProperty('--i', i);
    box.append(img);
    layers.push(img);
  }
  return layers;
}

export function getState() { return current; }

/** Caption bubble mein text dikhao */
export function setCaption(text) { if (text != null) dom().caption.textContent = text; }

/**
 * State badlo.
 * @param {keyof STATES} name
 * @param {{text?: string, contact?: string, sub?: string}} opts
 */
export function setState(name, opts = {}) {
  const s = STATES[name];
  if (!s) throw new Error(`Unknown state: ${name}`);
  const d = dom();
  const changedFace = d.face.dataset.face !== s.face;
  current = name;
  d.body.dataset.state = name;
  d.pill.textContent = s.label;
  setCaption(opts.text);

  if (changedFace) {
    // chhota fade-out → naya face → pop bounce
    d.mascot.classList.add('swap');
    setTimeout(() => {
      d.face.src = faceUrl(s.face);
      d.face.dataset.face = s.face;
      for (const layer of d.depth) layer.src = faceUrl(s.face);
      d.mascot.style.setProperty('--face', `url("${new URL(faceUrl(s.face), location.href).href}")`);
      d.mascot.classList.remove('swap', 'pop');
      void d.mascot.offsetWidth;          // animation dobara chalane ki trick
      d.mascot.classList.add('pop');
    }, 120);
  }

  d.calling.hidden = name !== 'calling';
  if (name === 'calling') {
    d.callingName.textContent = opts.contact || '';
    d.callingSub.textContent = opts.sub || 'Hazel is delivering your message';
  }
  document.dispatchEvent(new CustomEvent('hazel:state', { detail: { name } }));
}

/** Calling screen ka neeche wala text badlo (ringing / baat ho rahi hai) */
export function setCallingSub(text) { dom().callingSub.textContent = text; }
