export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

function pulse(pattern: number | number[], enabled: boolean): void {
  if (!enabled || !isHapticsSupported()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore blocked vibration errors
  }
}

export const haptics = {
  nibble(enabled: boolean) {
    pulse([60, 55, 75], enabled);
  },
  strike(enabled: boolean) {
    pulse([320, 45, 260, 40, 220], enabled);
  },
  hookset(enabled: boolean) {
    pulse([360, 40, 280, 35, 200], enabled);
  },
  fishRun(enabled: boolean) {
    pulse([180, 35, 220, 35, 260], enabled);
  },
  heavyFight(enabled: boolean) {
    pulse([280, 30, 320, 30, 340], enabled);
  },
  fishJump(enabled: boolean) {
    pulse([190, 30, 300, 40, 210], enabled);
  },
  fishThrash(enabled: boolean) {
    pulse([115, 25, 145, 25, 165], enabled);
  },
  pullBack(enabled: boolean) {
    pulse([55, 20, 75], enabled);
  },
  balanceWarn(enabled: boolean) {
    pulse([140, 35, 160, 35, 140], enabled);
  },
  fallIn(enabled: boolean) {
    // Strongest and longest dramatic splash rumble when falling into the river!
    pulse([480, 65, 380, 55, 540, 75, 280], enabled);
  },
  nearBank(enabled: boolean) {
    pulse([100, 65, 85], enabled);
  },
  slackWarning(enabled: boolean) {
    pulse([35, 85, 35], enabled);
  },
  snapWarning(enabled: boolean) {
    pulse([130, 35, 160, 35, 140], enabled);
  },
  snag(enabled: boolean) {
    pulse([150, 40, 190], enabled);
  },
  dragSlip(enabled: boolean, intensity = 0.5) {
    const ms = Math.round(52 + Math.min(1, intensity) * 78);
    pulse([ms, 24, Math.round(ms * 0.9)], enabled);
  },
  catch(enabled: boolean) {
    pulse([130, 40, 160, 40, 340], enabled);
  },
  snap(enabled: boolean) {
    pulse([420, 55, 260], enabled);
  },
  cast(enabled: boolean) {
    pulse(45, enabled);
  },
  crankTick(enabled: boolean, resistance = 0.25) {
    const ms = Math.round(16 + Math.max(0, Math.min(1, resistance)) * 24);
    pulse(ms, enabled);
  },
  dalcaShout(enabled: boolean) {
    pulse([180, 35, 210, 35, 300], enabled);
  },
  test(enabled: boolean) {
    pulse([220, 45, 320, 45, 240], enabled);
  },
};
