export const settlementAssets = {"bare":1,"fire":2,"palisade3":1,"gate":2,"fence":1,"palisade1":1,"trees":1,"palisade4":2,"palisade2":1,"well":1,"rock3":2,"rock4":2,"sign":1} as const;
export type SettlementAsset = keyof typeof settlementAssets;
