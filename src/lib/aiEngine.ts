import { Card, Field, Player, BreadType, BREAD_TYPES, AiPersonality, AiDifficulty } from '../types';

/**
 * Calculates the current gold value of a field based on its bread type and count.
 */
export function calculateFieldGold(breadId: string, count: number): number {
  const bread = BREAD_TYPES.find(b => b.id === breadId);
  if (!bread || count === 0) return 0;
  
  let earnedGold = 0;
  for (const ratio of bread.harvestRatios) {
    if (count >= ratio.cardsRequired) {
      earnedGold = Math.max(earnedGold, ratio.goldAwarded);
    }
  }
  return earnedGold;
}

/**
 * Checks if a field can be harvested according to Bohnanza rules.
 * Rule: A 1-card field is protected if another field has 2+ cards.
 */
export function canHarvestField(fields: Field[], indexToHarvest: number): boolean {
  const targetField = fields[indexToHarvest];
  if (!targetField.breadId || targetField.cards.length === 0) return false;
  
  if (targetField.cards.length > 1) return true;
  
  // Target field has exactly 1 card.
  // Check if there is any OTHER field with 2 or more cards.
  const hasLargerField = fields.some((field, idx) => 
    idx !== indexToHarvest && field.breadId && field.cards.length >= 2
  );
  
  // If there's a field with 2+ cards, then this 1-card field is protected (cannot harvest).
  return !hasLargerField;
}

/**
 * Calculates card utility for an AI player.
 * High utility means the AI really wants this card.
 * Negative utility means the AI wants to get rid of this card (e.g. it's blocking their hand).
 */
export function getCardUtility(
  player: Player,
  breadId: string,
  handPosition: number = -1 // -1 means we don't know/it's a general check
): number {
  const personality = player.personality || 'friendly';
  const difficulty = player.difficulty || 'intermediate';
  
  // Base utility starts at 2
  let utility = 2;
  
  // 1. Check if we already have this bread planted in our fields
  const fieldIndex = player.fields.findIndex(f => f.breadId === breadId);
  const hasField = fieldIndex !== -1;
  
  if (hasField) {
    const fieldSize = player.fields[fieldIndex].cards.length;
    utility += 8; // high utility since we can stack it!
    
    // If it's close to a gold threshold, increase utility
    const currentGold = calculateFieldGold(breadId, fieldSize);
    const nextGold = calculateFieldGold(breadId, fieldSize + 1);
    if (nextGold > currentGold) {
      utility += 3; // extra boost to reach next gold level!
    }
  } else {
    // 2. We don't have it planted. Do we have an empty field?
    const hasEmptyField = player.fields.some(f => f.breadId === null);
    if (hasEmptyField) {
      utility += 4; // decent utility, can plant
    } else {
      // No empty field. We would have to harvest something to plant this.
      utility -= 4; // penalty
    }
  }
  
  // 3. Hand cards analysis (Advanced and Intermediate AIs look ahead)
  if (difficulty !== 'beginner') {
    // If we have more of this card type in our hand, utility increases!
    const countInHand = player.hand.filter(c => c.breadId === breadId).length;
    utility += countInHand * 2.5;
    
    // Hand order factor:
    // If this bread is at the very FRONT of our hand, and we don't have a field for it,
    // and we have no empty fields, it's blocking us!
    // In advanced mode, the AI wants to get rid of blocking cards.
    if (handPosition === 0) {
      if (!hasField && !player.fields.some(f => f.breadId === null)) {
        // Highly blocking card! AI wants to trade/gift it away.
        utility -= 3;
      } else {
        // We can plant it easily, so it's good to get more of it
        utility += 2;
      }
    }
  }
  
  // 4. Adjust based on bread rarity (fewer total cards means higher gold per card usually)
  const bread = BREAD_TYPES.find(b => b.id === breadId);
  if (bread) {
    // Rarity bonus: Garlic (6 total) gets more bonus than White bread (20 total)
    const rarityBonus = (22 - bread.totalCards) / 4;
    utility += rarityBonus;
  }
  
  // 5. Personality adjustments
  if (personality === 'aggressive') {
    // Aggressive AI values rare cards much higher
    const bread = BREAD_TYPES.find(b => b.id === breadId);
    if (bread && bread.totalCards <= 10) {
      utility += 3;
    }
  } else if (personality === 'conservative') {
    // Conservative AI values extending existing fields even more, and dislikes starting new ones
    if (hasField) {
      utility += 4;
    } else {
      utility -= 2;
    }
  }
  
  return utility;
}

/**
 * Decides whether an AI player accepts a trade offer.
 * Returns { accept: boolean, reason: string }
 */
export function evaluateTradeOffer(
  receiver: Player,
  proposerName: string,
  offeredBreadIds: string[],
  requestedBreadIds: string[],
  isGift: boolean
): { accept: boolean; reason: string; utilityChange: number } {
  const personality = receiver.personality || 'friendly';
  const difficulty = receiver.difficulty || 'intermediate';
  
  // If it's a gift (offered cards are given for free, requested is empty)
  if (isGift) {
    // Usually gifts are accepted unless they would clog fields
    // Let's calculate the utility of the gifted cards
    let totalGiftUtility = 0;
    for (const breadId of offeredBreadIds) {
      totalGiftUtility += getCardUtility(receiver, breadId);
    }
    
    // If utility is positive, or if we are Friendly, accept
    if (totalGiftUtility > -2 || personality === 'friendly') {
      return { 
        accept: true, 
        reason: "Thank you so much! I'll happily take that!", 
        utilityChange: totalGiftUtility 
      };
    } else {
      return { 
        accept: false, 
        reason: "No thank you, I don't have a place to plant that right now.", 
        utilityChange: totalGiftUtility 
      };
    }
  }
  
  // Calculate gain utility
  let gainUtility = 0;
  for (const bId of offeredBreadIds) {
    gainUtility += getCardUtility(receiver, bId);
  }
  
  // Calculate loss utility (cards we give away)
  let lossUtility = 0;
  for (const bId of requestedBreadIds) {
    // Find where it is in hand
    const handIndex = receiver.hand.findIndex(c => c.breadId === bId);
    lossUtility += getCardUtility(receiver, bId, handIndex);
  }
  
  const netUtility = gainUtility - lossUtility;
  
  // Determine threshold based on personality
  let acceptThreshold = 1.0; // standard intermediate threshold
  
  if (personality === 'friendly') {
    acceptThreshold = -1.5; // very generous, will accept minor losses
  } else if (personality === 'aggressive') {
    acceptThreshold = 4.0; // wants a big win, hard to please
  } else if (personality === 'conservative') {
    acceptThreshold = 2.0; // wants a clear benefit, cautious
  }
  
  // Difficulty multiplier
  if (difficulty === 'beginner') {
    acceptThreshold -= 1.0; // accepts more easily due to poor math
  } else if (difficulty === 'advanced') {
    acceptThreshold += 0.5; // slightly smarter/stricter
  }
  
  const accepted = netUtility >= acceptThreshold;
  
  let reason = '';
  if (accepted) {
    if (personality === 'friendly') {
      reason = "Sure, that sounds like a lovely trade! Let's do it! 🥐";
    } else if (personality === 'aggressive') {
      reason = "Fine, that's a reasonable deal for me. Let's make it quick.";
    } else {
      reason = "Yes, that trade works for me. Deal!";
    }
  } else {
    if (personality === 'friendly') {
      reason = "I'd love to, but I really need to keep those cards for my bakery right now!";
    } else if (personality === 'aggressive') {
      reason = "No way, that's a terrible deal for me! Offer something better.";
    } else if (personality === 'conservative') {
      reason = "No thank you, I'll stick to my current plans.";
    } else {
      reason = "Sorry, that doesn't fit my current fields.";
    }
  }
  
  return { accept: accepted, reason, utilityChange: netUtility };
}

/**
 * AI decides which field to harvest when forced to make space.
 * Returns the index of the field (0, 1, or 2).
 */
export function chooseFieldToHarvest(player: Player): number {
  const fields = player.fields;
  
  // Filter fields that CAN be harvested under harvest protection
  const harvestableIndices: number[] = [];
  for (let i = 0; i < fields.length; i++) {
    if (canHarvestField(fields, i)) {
      harvestableIndices.push(i);
    }
  }
  
  // In the rare case that NO fields can be harvested (e.g. all empty, which shouldn't happen if forced)
  // or if all are 1-card fields and thus none has 2+ cards, then all 1-card fields can actually be harvested.
  if (harvestableIndices.length === 0) {
    for (let i = 0; i < fields.length; i++) {
      if (fields[i].breadId && fields[i].cards.length > 0) {
        harvestableIndices.push(i);
      }
    }
  }
  
  if (harvestableIndices.length === 1) {
    return harvestableIndices[0];
  }
  
  if (harvestableIndices.length === 0) {
    return 0; // fallback
  }
  
  // Let's score each harvestable field. We want the LOWEST score to harvest!
  let bestFieldIndex = harvestableIndices[0];
  let lowestScore = Infinity;
  
  for (const idx of harvestableIndices) {
    const field = fields[idx];
    const breadId = field.breadId!;
    const count = field.cards.length;
    
    const goldEarned = calculateFieldGold(breadId, count);
    
    // A harvest score is based on:
    // 1. Current gold vs max possible gold of this type
    const bread = BREAD_TYPES.find(b => b.id === breadId)!;
    const maxGoldRatio = bread.harvestRatios[bread.harvestRatios.length - 1];
    const potentialGoldLeft = maxGoldRatio.goldAwarded - goldEarned;
    
    // 2. Future potential: Do we have more in hand?
    const handCount = player.hand.filter(c => c.breadId === breadId).length;
    
    // Score formula:
    // - We want to harvest fields that have:
    //   - Already hit their maximum gold capacity (so continuing is useless) -> high score for harvesting
    //   - Or very low count and we have 0 in hand -> excellent to harvest
    //   - Or fields that are difficult to get more cards of (rare ones where we have no hope)
    let score = count * 2; // more cards = harder to discard, but let's look at gold
    
    if (goldEarned > 0) {
      // If we are at max gold, let's harvest it to cash out!
      if (goldEarned === maxGoldRatio.goldAwarded) {
        score = -50; // VERY high priority to harvest and cash out!
      } else {
        // We have some gold.
        score += goldEarned * 10; // we have valuable gold here, maybe keep growing it if we have cards in hand
      }
    } else {
      // 0 gold. This is a waste harvest, but if it has only 1 card, it's very cheap to discard.
      score -= 10; // cheap to discard
    }
    
    // Hand cards offset: if we have cards of this type in hand, we want to KEEP this field!
    score += handCount * 15;
    
    if (score < lowestScore) {
      lowestScore = score;
      bestFieldIndex = idx;
    }
  }
  
  return bestFieldIndex;
}

/**
 * Generates natural dialog messages for AI trading offers.
 */
export function getTradeMessage(
  aiName: string,
  offered: string[],
  requested: string[],
  isGift: boolean,
  personality: AiPersonality
): string {
  const offNames = offered.map(id => BREAD_TYPES.find(b => b.id === id)?.name || id).join(', ');
  const reqNames = requested.map(id => BREAD_TYPES.find(b => b.id === id)?.name || id).join(', ');
  
  if (isGift) {
    if (personality === 'friendly') {
      return `Hey there! I don't need this [${offNames}], would anyone like it as a gift? 🎁`;
    } else if (personality === 'aggressive') {
      return `Taking up space in my hand... I'll give away [${offNames}]. Any takers?`;
    } else {
      return `I can gift this [${offNames}] if anyone has a field for it.`;
    }
  }
  
  // Normal trade
  if (personality === 'friendly') {
    return `Hello! I have [${offNames}] and I'm looking for [${reqNames}]. Anyone interested in a friendly trade? 😊`;
  } else if (personality === 'aggressive') {
    return `Looking to trade [${offNames}] for [${reqNames}]. Make it quick!`;
  } else if (personality === 'conservative') {
    return `I would like to trade my [${offNames}] for [${reqNames}]. Fits my bakery's plans.`;
  } else {
    return `Trading [${offNames}] for [${reqNames}]. Let me know!`;
  }
}
