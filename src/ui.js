// Shared UI helpers. Nothing here writes to any storage.

let toastEl;
export function toast(message, accent = "var(--lime)", ms = 2800) {
  toastEl?.remove();
  toastEl = Object.assign(document.createElement("div"), { className: "toast", textContent: message });
  toastEl.setAttribute("role", "status");
  toastEl.style.setProperty("--accent", accent);
  document.body.append(toastEl);
  const el = toastEl;
  setTimeout(() => el.remove(), ms);
}

// Keeps each slider's filled track and its <output> in step with its value.
export function bindSliders(root = document) {
  for (const s of root.querySelectorAll(".slider")) {
    const out = s.id && root.querySelector(`output[for="${s.id}"]`);
    const sync = () => {
      s.style.setProperty("--fill", `${((s.value - s.min) / (s.max - s.min)) * 100}%`);
      if (out) out.value = s.value;
    };
    s.addEventListener("input", sync);
    sync();
  }
}

// Bytes this origin holds in web storage and cookies. Reads only, so the privacy meter shows a real number.
export function storedBytes() {
  let n = document.cookie.length;
  for (const store of [localStorage, sessionStorage]) {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      n += k.length + (store.getItem(k) ?? "").length;
    }
  }
  return n;
}

// Line icons for the three senses, drawn on a 24 grid, 2px stroke, square caps to match Silkscreen.
const ICON = {
  camera: '<rect x="3" y="7" width="18" height="13" rx="1"/><path d="M8 7l2-3h4l2 3"/><circle cx="12" cy="13.5" r="3.5"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
  tilt: '<rect x="7" y="3" width="10" height="18" rx="1" transform="rotate(-18 12 12)"/><path d="M2 17c1.5 2 3.5 3.3 6 4M22 7c-1.5-2-3.5-3.3-6-4"/>',
  empty: '<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 3"/><path d="M12 9v6M9 12h6"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  robot: '<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M12 7V4M9 19v2M15 19v2M2 12v3M22 12v3"/><rect x="8" y="11" width="2" height="2"/><rect x="14" y="11" width="2" height="2"/><path d="M9 16h6"/>',
};
export const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">${ICON[name]}</svg>`;

// Joystick for the cabinet deck: black base, chrome shaft, red ball. Fixed colours, it is an object.
export const stick = () =>
  `<svg class="stick" viewBox="0 0 40 40" aria-hidden="true">
    <ellipse cx="20" cy="34" rx="15" ry="5" fill="#000"/><ellipse cx="20" cy="32.5" rx="12" ry="3.5" fill="#3B2A78"/>
    <rect x="18" y="14" width="4" height="19" fill="#BFF4FF" stroke="#000" stroke-width="1.5"/>
    <circle cx="20" cy="12" r="9" fill="#FF4D5E" stroke="#000" stroke-width="2"/><circle cx="17" cy="9" r="2.5" fill="#fff" opacity=".85"/>
  </svg>`;

// Poster starburst, uses currentColor.
export const burst = () =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12.0,0.0 13.3,7.2 18.0,1.6 16.6,7.4 22.4,6.0 16.8,10.7 24.0,12.0 18.3,13.7 22.4,18.0 15.5,15.5 18.0,22.4 13.7,18.3 12.0,24.0 10.7,16.8 6.0,22.4 7.4,16.6 1.6,18.0 7.2,13.3 0.0,12.0 5.7,10.3 1.6,6.0 8.5,8.5 6.0,1.6 10.3,5.7" fill="currentColor" stroke="#000" stroke-width=".6" stroke-linejoin="round"/></svg>`;
