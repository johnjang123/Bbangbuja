import { Player, ChatMessage, TradeOffer, BREAD_TYPES } from '../types';

export interface AiAiNegotiationResult {
  shouldTrade: boolean;
  proposerId: number;
  receiverId: number;
  offeredCards: string[];
  requestedCards: string[];
  message: string;
}

/**
 * Evaluates whether two AI players want to trade with each other.
 * This runs automatically during AI turns or phase transitions to create lively AI-to-AI interaction.
 */
export async function evaluateAiAiTrade(
  aiProposer: Player,
  aiReceiver: Player,
  marketCards: { breadId: string; id: string }[]
): Promise<AiAiNegotiationResult | null> {
  // Check if both AIs have hands or market cards available to trade
  if (aiProposer.hand.length === 0 && marketCards.length === 0) return null;
  if (aiReceiver.hand.length === 0) return null;

  // Pick a random card from proposer (or market) and receiver
  const availableProposerOffers = [
    ...(marketCards.length > 0 ? [marketCards[Math.floor(Math.random() * marketCards.length)].breadId] : []),
    ...(aiProposer.hand.length > 0 ? [aiProposer.hand[Math.floor(Math.random() * aiProposer.hand.length)].breadId] : [])
  ];

  if (availableProposerOffers.length === 0) return null;
  const offeredBread = availableProposerOffers[Math.floor(Math.random() * availableProposerOffers.length)];

  const requestedBread = aiReceiver.hand[Math.floor(Math.random() * aiReceiver.hand.length)].breadId;

  if (offeredBread === requestedBread) return null;

  // AI personality and willingness check
  const proposerPers = aiProposer.personality || 'friendly';
  const receiverPers = aiReceiver.personality || 'friendly';

  // Check if receiver has any field matching offeredBread or if receiver is friendly
  const receiverHasField = receiverPers === 'friendly' || aiReceiver.fields.some(f => f.breadId === offeredBread || f.breadId === null);

  if (receiverHasField && Math.random() < 0.55) {
    const offName = BREAD_TYPES.find(b => b.id === offeredBread)?.name || offeredBread;
    const reqName = BREAD_TYPES.find(b => b.id === requestedBread)?.name || requestedBread;

    let message = `[${aiProposer.name}] "헤이 ${aiReceiver.name}! 내 [${offName}]이랑 너의 [${reqName}]이랑 서로 교환 어때?"\n[${aiReceiver.name}] "오, 마침 그 빵이 필요했는데 콜! 좋은 거래네요! 🤝"`;

    return {
      shouldTrade: true,
      proposerId: aiProposer.id,
      receiverId: aiReceiver.id,
      offeredCards: [offeredBread],
      requestedCards: [requestedBread],
      message
    };
  }

  return null;
}
