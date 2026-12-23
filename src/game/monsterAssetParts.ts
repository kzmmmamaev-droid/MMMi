export const monsterAssetParts = {
  "bear": 7,
  "demon": 4,
  "ghoul": 4,
  "goblin": 4,
  "golem": 4,
  "lich": 8,
  "lich2": 4,
  "orc": 4,
  "spider": 4,
  "wolf": 4
} as const;
export const monsterAssetRevision = (kind:keyof typeof monsterAssetParts) => kind==='goblin'?'v4':kind==='ghoul'||kind==='spider'?'v2':'v3';
