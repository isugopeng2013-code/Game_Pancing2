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
    pulse([45, 65, 55], enabled);
  },
  strike(enabled: boolean) {
    pulse([220, 45, 180, 40, 120], enabled);
  },
  hookset(enabled: boolean) {
    pulse([260, 40, 200, 35, 140], enabled);
  },
  fishRun(enabled: boolean) {
    pulse([120, 35, 160, 35, 200], enabled);
  },
  heavyFight(enabled: boolean) {
    pulse([190, 30, 220, 30, 240], enabled);
  },
  fishJump(enabled: boolean) {
    pulse([130, 30, 220, 40, 140], enabled);
  },
  fishThrash(enabled: boolean) {
    pulse([75, 25, 95, 25, 110], enabled);
  },
  nearBank(enabled: boolean) {
    pulse([80, 75, 65], enabled);
  },
  slackWarning(enabled: boolean) {
    pulse([30, 90, 30], enabled);
  },
  snapWarning(enabled: boolean) {
    pulse([90, 35, 110, 35, 90], enabled);
  },
  snag(enabled: boolean) {
    pulse([110, 40, 140], enabled);
  },
  dragSlip(enabled: boolean, intensity = 0.5) {
    const ms = Math.round(38 + Math.min(1, intensity) * 52);
    pulse([ms, 28, Math.round(ms * 0.85)], enabled);
  },
  catch(enabled: boolean) {
    pulse([95, 40, 120, 40, 260], enabled);
  },
  snap(enabled: boolean) {
    pulse([320, 50, 180], enabled);
  },
  cast(enabled: boolean) {
    pulse(35, enabled);
  },
  crankTick(enabled: boolean, resistance = 0.25) {
    const ms = Math.round(12 + Math.max(0, Math.min(1, resistance)) * 18);
    pulse(ms, enabled);
  },
  test(enabled: boolean) {
    pulse([120, 45, 180, 45, 120], enabled);
  },
};
