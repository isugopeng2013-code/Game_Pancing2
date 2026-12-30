import { FishSpecies } from './types';

/**
 * Computes leaderboard score (Mata) earned for a landed fish/creature.
 * Rewards weight, difficulty, ecological value, and personal bests.
 */
export function calculateCatchPoints(
  species: FishSpecies,
  weightKg: number,
  released: boolean,
  isPersonalBestWeight: boolean,
  isPersonalBestLength: boolean
): number {
  const difficultyBase = species.difficulty === 3 ? 120 : species.difficulty === 2 ? 75 : 40;
  const weightBonus = Math.round(Math.pow(Math.max(0.1, weightKg), 0.72) * 38);
  const ecoBonus =
    species.ecoStatus === 'bonus'
      ? 140
      : species.ecoStatus === 'terancam'
        ? 95
        : species.ecoStatus === 'invasif'
          ? 60
          : 25;
  const actionBonus =
    released && (species.ecoStatus === 'terancam' || (species.ecoStatus === 'bonus' && species.id !== 'udang_galah'))
      ? 60
      : !released && (species.ecoStatus === 'invasif' || species.id === 'udang_galah')
        ? 45
        : released
          ? 20
          : 0;
  const pbBonus = (isPersonalBestWeight ? 40 : 0) + (isPersonalBestLength ? 25 : 0);
  return Math.max(10, difficultyBase + weightBonus + ecoBonus + actionBonus + pbBonus);
}
