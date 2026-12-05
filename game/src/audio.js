export function createFlightAudio() {
  let audio;
  let master;
  let engine;
  let undertone;
  let engineLevel;
  let muted = false;
  let nextNote = 0;
  let note = 0;
  const motif = [110, 164.81, 130.81, 196, 110, 146.83, 130.81, 164.81];

  function arm() {
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain();
      master.gain.value = muted ? 0 : .42;
      master.connect(audio.destination);
      engine = audio.createOscillator();
      engine.type = 'triangle';
      undertone = audio.createOscillator();
      const undertoneLevel = audio.createGain();
      undertoneLevel.gain.value = .36;
      engineLevel = audio.createGain();
      engineLevel.gain.value = 0;
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      engine.connect(filter).connect(engineLevel).connect(master);
      undertone.connect(undertoneLevel).connect(engineLevel);
      engine.start();
      undertone.start();
    }
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  }

  function tone(from, to, duration, amplitude, delay = 0, shape = 'sine') {
    if (!audio || muted) return;
    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
    envelope.gain.value = .0001;
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(amplitude, start + Math.min(.08, duration / 4));
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(envelope).connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
  }

  return {
    arm,
    toggle() {
      arm();
      muted = !muted;
      master.gain.setTargetAtTime(muted ? 0 : .42, audio.currentTime, .03);
      return muted;
    },
    update(flying, thrust, speed) {
      if (!audio) return;
      const now = audio.currentTime;
      const pitch = 39 + thrust * 29 + speed * .22;
      engine.frequency.setTargetAtTime(pitch, now, .09);
      undertone.frequency.setTargetAtTime(pitch * .506, now, .13);
      engineLevel.gain.setTargetAtTime(flying ? .027 + thrust * .12 : 0, now, .14);
      if (flying && now >= nextNote) {
        const pitch = motif[note++ % motif.length];
        tone(pitch, pitch, 2.2, .035);
        nextNote = now + 1.55;
      }
    },
    scan() { tone(510, 1100, .24, .14); },
    discovery() {
      [392, 523.25, 659.25, 783.99].forEach((pitch, index) => tone(pitch, pitch, .62, .071, .13 + index * .09));
    },
    land() { tone(108, 32, .34, .24, 0, 'triangle'); },
    impact() { tone(120, 39, .37, .17, 0, 'sawtooth'); },
    dock() { [293.66, 369.99, 440].forEach((pitch, index) => tone(pitch, pitch, .7, .08, index * .12)); },
  };
}
