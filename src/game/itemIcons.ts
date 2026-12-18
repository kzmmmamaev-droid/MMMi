import { ItemIconId, ItemMaterialId, ItemRarity } from './types';

export function getHandDrawnItemIcon(
  iconId: ItemIconId,
  _material: ItemMaterialId,
  _rarity: ItemRarity
): string {
  return `./assets/icons/${iconId}.png`;
}
