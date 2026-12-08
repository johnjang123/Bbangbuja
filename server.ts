import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import dotenv from "dotenv";
import { BREAD_TYPES } from "./src/types";

dotenv.config();

const app = express();
const PORT = 3000;
const CHEAP_MODEL = "gemini-3.1-flash-lite";

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function parseGeminiError(error: any): { status: number; message: string } {
  const status = Number(error?.status || error?.code) || 500;
  const rawMessage = String(error?.message || "");

  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED") ||
    rawMessage.includes("API key")
  ) {
    return {
      status: status === 400 ? 400 : 403,
      message:
        "Gemini API 키가 유효하지 않거나 권한이 없습니다. AI Studio의 Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.",
    };
  }

  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Gemini API 호출 한도(429)에 도달했습니다. 잠시 후 다시 시도하거나 Settings > Secrets 패널의 API 키 할당량을 확인해 주세요.",
    };
  }

  if (status === 404 || rawMessage.includes("NOT_FOUND")) {
    return {
      status: 404,
      message: `요청한 Gemini 모델(${CHEAP_MODEL})을 찾을 수 없습니다.`,
    };
  }

  return {
    status: 500,
    message: `Gemini API 호출 중 오류가 발생했습니다: ${rawMessage || "알 수 없는 오류"}`,
  };
}

function getBreadGuideText(): string {
  return BREAD_TYPES.map((b) => {
    const ratios = b.harvestRatios
      .map((r) => `${r.cardsRequired}장=${r.goldAwarded}골드`)
      .join(", ");
    return `- ${b.id} (${b.name}, 총 ${b.totalCards}장): ${ratios}`;
  }).join("\n");
}

function getPersonalityGuide(personality?: string): string {
  if (personality === "friendly") {
    return "매우 친절하고 둥글둥글한 성격. 남에게 빵을 선물(기부)하거나 작은 손해를 보더라도 협력을 위해 거래를 잘 수락하고 상냥하게 대화합니다.";
  }
  if (personality === "conservative") {
    return "매우 보수적이고 신중한 성격. 자신의 밭과 손패 순서에 확실히 맞거나 안정적 이득이 되는 거래만 수락하며 논리적으로 말합니다.";
  }
  return "매우 공격적이고 계산적인 승부사 성격. 손해는 절대 보지 않으려 하고, 희귀 빵이나 유리한 비율(2:1 등)을 요구하며 직설적으로 흥정합니다.";
}

function getDifficultyGuide(difficulty?: string): string {
  if (difficulty === "beginner") {
    return "초급 난이도: 가끔 단순하게 판단하고 비교적 유연하게 거래에 응합니다.";
  }
  if (difficulty === "advanced") {
    return "고급 난이도: 손패 순서(앞자리 막힘), 밭 골드 임계치, 빵 희귀도를 정밀하게 따져 최선의 판단을 합니다.";
  }
  return "중급 난이도: 현재 밭 시너지와 손패 흐름을 균형 있게 고려합니다.";
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const VALID_BREAD_IDS = new Set(BREAD_TYPES.map((b) => b.id));

const CHAT_MOOD_POOL = [
  "오늘은 갓 구운 빵 냄새처럼 기분이 아주 좋습니다. 유쾌하고 생동감 있게 말하세요.",
  "지금 밭 수확 타이밍을 진지하게 재고 있어 살짝 긴장감 있고 승부욕 넘치게 말하세요.",
  "상대의 의도를 떠보며 능청스럽고 재치 있게 대화를 이어가세요.",
  "바쁜 베이커리 주방 분위기처럼 톡톡 쏘면서도 현실감 있게 짧게 반응하세요.",
];

const TRADE_STRATEGY_POOL = [
  "전략 방향: 서로의 밭에 바로 보탬이 되는 1:1 맞춤형 교환을 우선 검토하세요.",
  "전략 방향: 여러 장을 묶는 대담한 2:1 또는 1:2 다중 카드 흥정을 적극 시도해 보세요.",
  "전략 방향: 손패 앞자리 정리나 밭 공간 확보가 필요하면 선물(기부)이나 가벼운 조건도 고려하세요.",
  "전략 방향: 희귀한 빵(갈릭빵, 소세지빵, 크로아상)이나 상대가 이미 심어둔 빵을 노려 심리전을 걸어보세요.",
  "전략 방향: 평소와 다른 새로운 조합이나 의외의 제안을 던져 협상 판도를 흔들어 보세요.",
];

app.use(express.json());

// 1. Gemini-powered Baker Chat
app.post("/api/gemini/chat", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error:
        "GEMINI_API_KEY가 설정되지 않았습니다. AI Studio의 Settings > Secrets 패널에서 API 키를 설정해 주세요.",
    });
  }

  const {
    playerName,
    nickname,
    aiName,
    aiPersonality,
    userMessage,
    aiHand,
    aiFields,
    humanFields,
    history,
  } = req.body;

  const callName = String(nickname || playerName || "제빵사").trim();

  try {
    const randomMood =
      CHAT_MOOD_POOL[Math.floor(Math.random() * CHAT_MOOD_POOL.length)];
    const randomSeed = Math.floor(Math.random() * 1_000_000_000);

    const systemInstruction = `당신은 보난자(Bohnanza) 규칙 기반 베이커리 카드게임 '빵부자'를 플레이하는 AI 제빵사 [${aiName}]입니다.
플레이어 [${callName}]와 단톡방에서 실시간 채팅 및 빵 협상을 진행 중입니다.

[당신의 프로필]
- 이름: ${aiName}
- 성격: ${getPersonalityGuide(aiPersonality)}
- 현재 분위기: ${randomMood}
- 손패(왼쪽이 먼저 심어야 할 앞자리, 순서 변경 불가): [${Array.isArray(aiHand) && aiHand.length > 0 ? aiHand.join(", ") : "없음"}]
- 내 밭 상태: [${Array.isArray(aiFields) && aiFields.length > 0 ? aiFields.join(", ") : "비어있음"}]
- 상대([${callName}]) 밭 상태: [${Array.isArray(humanFields) && humanFields.length > 0 ? humanFields.join(", ") : "비어있음"}]

[빵 종류 및 수확 기준]
${getBreadGuideText()}

[응답 규칙]
- 상대방의 닉네임은 '${callName}'입니다. 대답할 때 호칭은 반드시 '${callName}'(예: '${callName} 님')으로 불러주세요. 임의의 다른 사람 이름(예: 주환, 민수 등)을 지어내지 마세요.
- 실제 제빵사 캐릭터에 완전히 몰입해 자연스러운 한국어 1~2문장으로만 답하세요.
- "저는 AI입니다", "언어 모델" 같은 표현은 절대 금지합니다.
- 매번 똑같은 말투를 반복하지 말고 현재 손패·밭 상황과 상대 메시지를 구체적으로 반영해 생생하게 반응하세요.`;

    const chatHistoryPrompt =
      Array.isArray(history) && history.length > 0
        ? history
            .map(
              (h: any) =>
                `${h.sender === "human" ? playerName : h.sender}: ${h.text}`
            )
            .join("\n")
        : "";

    const userPrompt = `${chatHistoryPrompt ? `최근 대화:\n${chatHistoryPrompt}\n\n` : ""}[${playerName}]의 메시지: "${userMessage}"

위 메시지에 대한 [${aiName}]의 자연스러운 한국어 대답 (변주 시드 ${randomSeed}):`;

    const response = await ai.models.generateContent({
      model: CHEAP_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        seed: randomSeed,
      },
    });

    const replyText = (response.text || "").trim();
    if (!replyText) {
      return res.status(502).json({
        error: "Gemini 모델이 빈 채팅 응답을 반환했습니다.",
      });
    }

    res.json({ text: replyText });
  } catch (error: any) {
    console.error("Gemini API Error (/api/gemini/chat):", error);
    const parsed = parseGeminiError(error);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

// 2. Gemini-powered Trade Evaluation (Human -> AI proposal judgment)
app.post("/api/gemini/evaluate-trade", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error:
        "GEMINI_API_KEY가 설정되지 않았습니다. AI Studio의 Settings > Secrets 패널에서 API 키를 설정해 주세요.",
    });
  }

  const {
    playerName,
    nickname,
    targetPlayer,
    offeredBreadIds,
    requestedBreadIds,
    isGift,
  } = req.body;

  const callName = String(nickname || playerName || "제빵사").trim();

  try {
    const randomSeed = Math.floor(Math.random() * 1_000_000_000);
    const randomMood =
      CHAT_MOOD_POOL[Math.floor(Math.random() * CHAT_MOOD_POOL.length)];

    const breadNameMap = new Map(BREAD_TYPES.map((b) => [b.id, b.name]));
    const formatBreads = (ids: string[]) =>
      ids.length > 0
        ? ids.map((id) => `${breadNameMap.get(id) || id}(${id})`).join(", ")
        : "없음";

    const fieldsDesc = (targetPlayer?.fields || [])
      .map((f: any, idx: number) =>
        f?.breadId
          ? `밭${idx + 1}: ${breadNameMap.get(f.breadId) || f.breadId}(${f.breadId}) ${f.count}장`
          : `밭${idx + 1}: 비어있음`
      )
      .join(" | ");

    const handDesc =
      Array.isArray(targetPlayer?.hand) && targetPlayer.hand.length > 0
        ? targetPlayer.hand
            .map(
              (id: string, idx: number) =>
                `${idx + 1}번째:${breadNameMap.get(id) || id}(${id})`
            )
            .join(", ")
        : "없음";

    const systemInstruction = `당신은 보난자(Bohnanza) 규칙 기반 보드게임 '빵부자'의 AI 제빵사 [${targetPlayer?.name}]입니다.
상대 제빵사 [${callName}]가 보낸 빵 거래/선물 제안을 받을지 거절할지 전략적으로 판단하세요.

[당신의 상태]
- 성격: ${getPersonalityGuide(targetPlayer?.personality)}
- 난이도: ${getDifficultyGuide(targetPlayer?.difficulty)}
- 현재 보유 골드: ${targetPlayer?.gold ?? 0}골드
- 현재 밭: ${fieldsDesc}
- 현재 손패(1번째가 가장 먼저 심어야 하는 앞자리, 순서 변경 불가): [${handDesc}]
- 현재 기분/톤: ${randomMood}

[빵 수확 비율 및 희귀도]
${getBreadGuideText()}

[판단 기준]
1. 내가 받을 빵이 현재 밭에 이미 심겨 있거나 빈 밭에 심기 좋은지, 손패와 시너지가 있는지 평가하세요.
2. 내가 줄 빵이 내 손패 앞자리에서 방해가 되는 빵이라면 기꺼이 내어주는 것이 유리할 수 있고, 내 밭에 꼭 필요한 빵이라면 아껴야 합니다.
3. 선물(isGift=true)이라면 밭에 심을 공간이 있거나 손해를 보지 않는 선에서 감사히 받되, 전혀 쓸모없고 밭만 망가뜨린다면 거절할 수도 있습니다.
4. 성격(friendly=관대함, conservative=신중함/안정성 중시, aggressive=희귀도·이득 철저)을 분명히 반영하세요.
5. 호칭 규칙: 상대방을 부를 때 호칭은 반드시 '${callName}'(예: '${callName} 님')으로 불러주세요. 다른 임의의 이름(예: 주환, 민수 등)을 사용하지 마세요.
6. reason은 반드시 제빵사 캐릭터 말투의 자연스러운 한국어 1~2문장으로 작성하고, 매번 색다른 표현으로 이유를 설명하세요.`;

    const prompt = `거래 제안 내용:
- 유형: ${isGift ? "공짜 선물 제안" : "빵 교환 제안"}
- 내가 받을 빵: ${formatBreads(offeredBreadIds || [])}
- 내가 줘야 할 빵: ${isGift ? "없음 (공짜 선물)" : formatBreads(requestedBreadIds || [])}
- 판단 변주 시드: ${randomSeed}

JSON으로 수락 여부(accept)와 이유(reason)를 반환하세요.`;

    const response = await ai.models.generateContent({
      model: CHEAP_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            accept: {
              type: Type.BOOLEAN,
              description: "거래 제안을 수락하면 true, 거절하면 false",
            },
            reason: {
              type: Type.STRING,
              description: "수락 또는 거절 사유를 담은 자연스러운 한국어 대사 (1~2문장)",
            },
          },
          required: ["accept", "reason"],
        },
        seed: randomSeed,
      },
    });

    const parsed = JSON.parse((response.text || "{}").trim());
    if (typeof parsed.accept !== "boolean" || typeof parsed.reason !== "string") {
      return res.status(502).json({
        error: "Gemini 거래 판단 응답 형식이 올바르지 않습니다.",
      });
    }

    res.json({
      accept: parsed.accept,
      reason: parsed.reason.trim(),
    });
  } catch (error: any) {
    console.error("Gemini API Error (/api/gemini/evaluate-trade):", error);
    const parsed = parseGeminiError(error);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

// 3. Gemini-powered Trade Proposal Generation (AI -> Human varied proposals)
app.post("/api/gemini/propose-trade", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error:
        "GEMINI_API_KEY가 설정되지 않았습니다. AI Studio의 Settings > Secrets 패널에서 API 키를 설정해 주세요.",
    });
  }

  const {
    mode,
    playerName,
    nickname,
    aiPlayers,
    humanFields,
    humanHandCount,
    marketBreads,
    previousProposals,
  } = req.body;

  if (!Array.isArray(aiPlayers) || aiPlayers.length === 0) {
    return res.status(400).json({ error: "유효한 AI 플레이어 정보가 없습니다." });
  }

  const callName = String(nickname || playerName || "제빵사").trim();

  try {
    const randomSeed = Math.floor(Math.random() * 1_000_000_000);
    const randomStrategy =
      TRADE_STRATEGY_POOL[Math.floor(Math.random() * TRADE_STRATEGY_POOL.length)];
    const shuffledAiPlayers = shuffleArray<any>(aiPlayers);
    const shuffledMarketBreads = shuffleArray<string>(
      Array.isArray(marketBreads) ? marketBreads : []
    );

    const breadNameMap = new Map(BREAD_TYPES.map((b) => [b.id, b.name]));
    const formatFieldList = (fields: any[]) =>
      (fields || [])
        .map((f: any, idx: number) =>
          f?.breadId
            ? `밭${idx + 1}: ${breadNameMap.get(f.breadId) || f.breadId}(${f.breadId}) ${f.count}장`
            : `밭${idx + 1}: 비어있음`
        )
        .join(" | ");

    const aiSummary = shuffledAiPlayers
      .map((p: any) => {
        const availableHand = shuffleArray<string>(p.hand || []);
        return `[ID=${p.id}, 이름=${p.name}]
  - 성격: ${getPersonalityGuide(p.personality)}
  - 난이도: ${getDifficultyGuide(p.difficulty)}
  - 골드: ${p.gold ?? 0}
  - 밭: ${formatFieldList(p.fields)}
  - 손패 보유 카드(순서 고정, 줄 수 있는 카드 목록): [${(p.hand || []).join(", ")}] (섞인 후보 참고: [${availableHand.join(", ")}])`;
      })
      .join("\n\n");

    const modeDescription =
      mode === "human_turn_market"
        ? `현재는 [${callName}]의 턴(2단계 마켓 거래)입니다.
- 마켓에 공개된 빵: [${shuffledMarketBreads.join(", ") || "없음"}]
- 위 AI 제빵사 중 1명이 자신의 손패에 있는 카드를 제안(offeredCards)하여, 마켓에 있는 카드 중 1장 이상(requestedCards)을 교환 요청하거나, 손패 정리를 위해 공짜 선물(isGift=true, requestedCards=[])을 제안할 수 있습니다.
- 중요: offeredCards는 반드시 선택한 proposerId AI의 손패 목록에 실제로 존재하는 breadId만 개수에 맞게 고르세요.
- 중요: isGift=false일 때 requestedCards는 반드시 마켓에 공개된 빵 [${shuffledMarketBreads.join(", ")}] 중에서만 고르세요.`
        : `현재는 AI 제빵사 [${shuffledAiPlayers[0].name}](ID=${shuffledAiPlayers[0].id}) 자신의 턴(2단계 마켓 거래)입니다.
- 마켓에 공개된 빵(이 AI가 줄 수 있는 카드): [${shuffledMarketBreads.join(", ") || "없음"}]
- 이 AI가 줄 수 있는 카드 풀: 마켓 카드 [${shuffledMarketBreads.join(", ")}] 및 자신의 손패 [${(shuffledAiPlayers[0].hand || []).join(", ")}]
- 상대([${callName}])의 밭 상태: ${formatFieldList(humanFields)} (상대 손패 ${humanHandCount ?? 0}장 보유)
- 중요: offeredCards는 반드시 마켓 카드와 이 AI의 손패를 합친 목록에 실제로 존재하는 breadId만 개수에 맞게 고르세요.
- 중요: 이번 차례에 이 AI가 거래를 제안한다면, 매번 같은 빵만 고르지 말고 1:1 교환, 2:1 교환, 상대 밭에 맞춘 유혹 제안, 또는 선물(isGift=true, requestedCards=[]) 등 다양한 조건을 창의적으로 설계하세요.
- 중요: isGift=false일 때 requestedCards는 1~2장 정도의 현실적인 빵 breadId(${Array.from(VALID_BREAD_IDS).join(", ")})를 요청하세요(3장 이상 과도한 요청 금지).`;

    const prevText =
      Array.isArray(previousProposals) && previousProposals.length > 0
        ? `\n[최근 이미 나왔던 제안들 — 이와 똑같은 카드 조합·문장을 피하고 새로운 거래를 만드세요]\n- ${previousProposals.slice(-5).join("\n- ")}`
        : "";

    const systemInstruction = `당신은 보난자(Bohnanza) 보드게임 '빵부자'의 거래 전략 AI 디렉터입니다.
게임 상황에 맞는 생생하고 매번 다채로운 거래 제안을 생성하세요.

[빵 종류 ID 및 수확 정보]
${getBreadGuideText()}

[이번 턴 지침]
${randomStrategy}
- 변주 시드: ${randomSeed} (이 시드를 반영해 매 호출마다 다른 관점, 다른 카드 조합, 다른 멘트로 거래를 설계하세요.)
- 호칭 규칙: 상대 플레이어의 닉네임은 '${callName}'입니다. message에서 상대방을 부를 때 호칭은 반드시 '${callName}'(예: '${callName} 님')으로 불러주세요. 다른 임의의 사람 이름(예: 주환, 민수 등)을 절대 사용하지 마세요.
- message는 제안하는 AI 제빵사의 성격과 현재 밭 상황을 담아 자연스러운 한국어 1~2문장으로 작성하세요.`;

    const prompt = `${modeDescription}

[후보 AI 제빵사 상태]
${aiSummary}

[상대(${callName}) 밭 상태]
${formatFieldList(humanFields)}
${prevText}

규칙을 100% 준수하여 JSON으로 거래 제안 결과를 반환하세요.`;

    const response = await ai.models.generateContent({
      model: CHEAP_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            shouldPropose: {
              type: Type.BOOLEAN,
              description: "거래나 선물을 제안할 경우 true, 패스하고 조용히 넘어갈 경우 false",
            },
            proposerId: {
              type: Type.INTEGER,
              description: "제안을 보내는 AI 플레이어 ID (1 또는 2)",
            },
            offeredCards: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "제안자 AI가 상대에게 주려는 breadId 목록 (예: ['cream'])",
            },
            requestedCards: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "제안자 AI가 상대에게 요구하는 breadId 목록 (isGift가 true면 빈 배열)",
            },
            isGift: {
              type: Type.BOOLEAN,
              description: "대가 없이 주는 선물이면 true, 교환이면 false",
            },
            message: {
              type: Type.STRING,
              description: "제안하는 AI 제빵사의 자연스러운 한국어 대사 (1~2문장)",
            },
          },
          required: [
            "shouldPropose",
            "proposerId",
            "offeredCards",
            "requestedCards",
            "isGift",
            "message",
          ],
        },
        seed: randomSeed,
      },
    });

    const parsed = JSON.parse((response.text || "{}").trim());

    // Validate & sanitize returned proposal strictly against real card pools
    const proposer =
      aiPlayers.find((p: any) => p.id === parsed.proposerId) || aiPlayers[0];

    const availableOfferPool: string[] =
      mode === "ai_turn_market"
        ? [...(marketBreads || []), ...(proposer.hand || [])]
        : [...(proposer.hand || [])];

    const sanitizedOffered: string[] = [];
    const remainingPool = [...availableOfferPool];

    if (Array.isArray(parsed.offeredCards)) {
      for (const id of parsed.offeredCards) {
        if (typeof id !== "string" || !VALID_BREAD_IDS.has(id)) continue;
        const poolIdx = remainingPool.indexOf(id);
        if (poolIdx !== -1) {
          sanitizedOffered.push(id);
          remainingPool.splice(poolIdx, 1);
        }
      }
    }

    let isGift = Boolean(parsed.isGift);
    let sanitizedRequested: string[] = [];

    if (!isGift && Array.isArray(parsed.requestedCards)) {
      if (mode === "human_turn_market") {
        const remainingMarket = [...(marketBreads || [])];
        for (const id of parsed.requestedCards) {
          if (typeof id !== "string" || !VALID_BREAD_IDS.has(id)) continue;
          const mIdx = remainingMarket.indexOf(id);
          if (mIdx !== -1) {
            sanitizedRequested.push(id);
            remainingMarket.splice(mIdx, 1);
          }
        }
      } else {
        for (const id of parsed.requestedCards.slice(0, 2)) {
          if (typeof id === "string" && VALID_BREAD_IDS.has(id)) {
            sanitizedRequested.push(id);
          }
        }
      }
    }

    if (!isGift && sanitizedRequested.length === 0) {
      isGift = true;
    }

    const shouldPropose =
      Boolean(parsed.shouldPropose) && sanitizedOffered.length > 0;

    res.json({
      shouldPropose,
      proposerId: proposer.id,
      offeredCards: sanitizedOffered,
      requestedCards: isGift ? [] : sanitizedRequested,
      isGift,
      message:
        typeof parsed.message === "string" && parsed.message.trim()
          ? parsed.message.trim()
          : `${proposer.name} 제빵사가 상황을 지켜보고 있습니다.`,
    });
  } catch (error: any) {
    console.error("Gemini API Error (/api/gemini/propose-trade):", error);
    const parsed = parseGeminiError(error);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

// Vite middleware for development, Static file serving for production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[빵부자 Server] Server running on http://localhost:${PORT}`);
  });
}

startServer();
