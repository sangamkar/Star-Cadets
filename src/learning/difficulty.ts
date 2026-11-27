export const skill = () => ({
  level: 1,
  streak: 0,
  struggles: 0,
  recent: [] as boolean[],
});
export type Skill = ReturnType<typeof skill>;
export function record(s: Skill, misses: number) {
  s.recent = [...s.recent, misses === 0].slice(-12);
  s.streak = misses === 0 ? s.streak + 1 : 0;
  s.struggles = misses >= 2 ? s.struggles + 1 : 0;
  if (s.streak === 3) {
    s.level = Math.min(4, s.level + 1);
    s.streak = 0;
  }
  if (s.struggles === 2) {
    s.level = Math.max(1, s.level - 1);
    s.struggles = 0;
  }
}
