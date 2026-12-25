import { galgameAssets, type GalgameAsset, type GalgameQuestionType } from "./quizData";

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctOption: number;
  imageSrc: string;
  imageAlt: string;
}

export const QUIZ_QUESTION_COUNT = 10;
export const QUIZ_PASSING_SCORE = 70;

const QUESTION_TYPES: readonly GalgameQuestionType[] = ["company", "character", "work"];

const PROMPTS: Record<GalgameQuestionType, string> = {
  company: "看图猜会社：这张图出自哪家会社？",
  character: "看图猜人物：图中角色是谁？",
  work: "看图猜作品：这张图出自哪部作品？",
};

function shuffle<T>(items: readonly T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const targetIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[targetIndex]] = [shuffled[targetIndex], shuffled[index]];
  }
  return shuffled;
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function getAnswer(asset: GalgameAsset, type: GalgameQuestionType): string {
  if (type === "company") return asset.company ?? "";
  if (type === "work") return asset.game;
  return asset.character;
}

function getAnswerPool(type: GalgameQuestionType): string[] {
  return unique(galgameAssets.map((asset) => getAnswer(asset, type)));
}

function getDistinctCharacterAssets(): GalgameAsset[] {
  const assetsByCharacter = new Map<string, GalgameAsset[]>();
  galgameAssets.forEach((asset) => {
    const variants = assetsByCharacter.get(asset.character) ?? [];
    variants.push(asset);
    assetsByCharacter.set(asset.character, variants);
  });

  return [...assetsByCharacter.values()].map((variants) => shuffle(variants)[0]);
}

function createBalancedTypeSchedule(): GalgameQuestionType[] {
  const extraTypes = shuffle(QUESTION_TYPES).slice(0, QUIZ_QUESTION_COUNT % QUESTION_TYPES.length);
  const schedule = QUESTION_TYPES.flatMap((type) => [
    ...Array(Math.floor(QUIZ_QUESTION_COUNT / QUESTION_TYPES.length)).fill(type),
    ...(extraTypes.includes(type) ? [type] : []),
  ]);

  return shuffle(schedule);
}

export function createQuizQuestions(): QuizQuestion[] {
  if (QUESTION_TYPES.some((type) => getAnswerPool(type).length < 4)) return [];

  const remainingAssets = getDistinctCharacterAssets();
  if (remainingAssets.length < QUIZ_QUESTION_COUNT) return [];

  const typeSchedule = createBalancedTypeSchedule();
  const allocationOrder = [...typeSchedule].sort(
    (left, right) =>
      remainingAssets.filter((asset) => getAnswer(asset, left)).length -
      remainingAssets.filter((asset) => getAnswer(asset, right)).length,
  );
  const allocatedQuestions: Array<{ asset: GalgameAsset; type: GalgameQuestionType }> = [];

  for (const type of allocationOrder) {
    const candidates = shuffle(remainingAssets).filter((asset) => getAnswer(asset, type));
    const asset = candidates[0];
    if (!asset) return [];

    allocatedQuestions.push({ asset, type });
    remainingAssets.splice(remainingAssets.indexOf(asset), 1);
  }

  return shuffle(allocatedQuestions).map(({ asset, type }) => {
    const answer = getAnswer(asset, type);
    const distractors = shuffle(
      getAnswerPool(type).filter((candidate) => candidate !== answer),
    ).slice(0, 3);
    const options = shuffle([answer, ...distractors]) as [string, string, string, string];

    return {
      id: `${asset.game}:${asset.character}:${type}`,
      prompt: PROMPTS[type],
      options,
      correctOption: options.indexOf(answer),
      imageSrc: asset.imageSrc,
      imageAlt: "Galgame 题目图片",
    };
  });
}
