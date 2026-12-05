const commands = new Map([
  ['Enter', 'confirm'], ['KeyE', 'scan'], ['Space', 'scan'], ['KeyF', 'land'],
  ['KeyR', 'restart'], ['KeyM', 'mute'], ['Tab', 'target'], ['KeyH', 'home'],
]);
const steering = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);

export function bindControls(onCommand, isFlying) {
  const held = new Set();
  const active = (...codes) => codes.some((code) => held.has(code));
  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (steering.has(code) && isFlying()) {
      held.add(code);
      event.preventDefault();
      return;
    }
    if (!isFlying()) {
      if (code === 'Tab') return;
      if ((code === 'Enter' || code === 'Space') && event.target instanceof HTMLButtonElement) return;
    }
    const command = commands.get(code);
    if (!command) return;
    event.preventDefault();
    if (!event.repeat) onCommand(command, event.shiftKey);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  return {
    reset: () => held.clear(),
    flight: () => ({
      thrust: active('KeyW', 'ArrowUp'),
      brake: active('KeyS', 'ArrowDown'),
      turn: Number(active('KeyD', 'ArrowRight')) - Number(active('KeyA', 'ArrowLeft')),
    }),
  };
}
