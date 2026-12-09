// Shared UI helpers.
let toastEl;
export function toast(message, accent = "var(--lime)", ms = 2600) {
  toastEl?.remove();
  toastEl = Object.assign(document.createElement("div"), { className: "toast", textContent: message });
  toastEl.setAttribute("role", "status");
  toastEl.style.setProperty("--accent", accent);
  document.body.append(toastEl);
  const el = toastEl;
  setTimeout(() => el.remove(), ms);
}
