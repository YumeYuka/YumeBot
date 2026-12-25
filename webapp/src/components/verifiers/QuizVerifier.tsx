import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createQuizQuestions, QUIZ_PASSING_SCORE } from "./quizQuestions";
import {
  getTelegramLaunchUser,
  getTelegramStartParam,
  sendTelegramVerification,
} from "../../services/telegramMiniApp";
import type { VerifierProps } from "./types";
import { useQuizStore } from "../../stores/quiz";

const POINTS_PER_QUESTION = 10;
const PASSING_CORRECT_COUNT = QUIZ_PASSING_SCORE / POINTS_PER_QUESTION;

function getScrollContainer(element: HTMLElement): HTMLElement | undefined {
  let parent = element.parentElement;
  while (parent) {
    const overflowY = window.getComputedStyle(parent).overflowY;
    if (/auto|scroll/.test(overflowY) && parent.scrollHeight > parent.clientHeight) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return undefined;
}

export default function QuizVerifier({
  onVerified,
  verified: isVerified,
  verifierSelector,
}: VerifierProps) {
  const { challenge, generateChallenge } = useQuizStore();
  const quizQuestions = useMemo(createQuizQuestions, []);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ score: number; passed: boolean }>();
  const advanceTimer = useRef<number | undefined>(undefined);
  const optionsRef = useRef<HTMLDivElement>(null);
  const optionAnchor = useRef<
    | {
        top: number;
        scrollContainer?: HTMLElement;
      }
    | undefined
  >(undefined);

  const currentQuestion = quizQuestions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === quizQuestions.length - 1;
  const answeredCount = Object.keys(answers).length;

  useEffect(() => {
    generateChallenge();
  }, [generateChallenge]);

  useEffect(
    () => () => {
      window.clearTimeout(advanceTimer.current);
    },
    [],
  );

  useLayoutEffect(() => {
    const anchor = optionAnchor.current;
    const options = optionsRef.current;
    if (!anchor || !options) return;

    const offset = options.getBoundingClientRect().top - anchor.top;
    if (anchor.scrollContainer?.isConnected) {
      anchor.scrollContainer.scrollTop += offset;
    } else {
      window.scrollTo(window.scrollX, window.scrollY + offset);
    }
    optionAnchor.current = undefined;
  }, [currentQuestionIndex]);

  if (!currentQuestion) {
    return (
      <section className="verify-form quiz-form" aria-labelledby="quiz-title">
        <div className="verifier-header">
          <h2 id="quiz-title" className="verifier-title">
            Galgame 成分验证
          </h2>
          <div className="verifier-header-selector">{verifierSelector}</div>
        </div>
        <p className="field-help">
          public/Gal 中至少需要 10 个不同人物，且题目类型需要至少 4 个不同答案。
        </p>
        <div className="verifier-mobile-selector">{verifierSelector}</div>
      </section>
    );
  }

  const submitQuiz = (submittedAnswers: Record<string, number>) => {
    const correctCount = quizQuestions.filter(
      (question) => submittedAnswers[question.id] === question.correctOption,
    ).length;
    const score = correctCount * POINTS_PER_QUESTION;
    const passed = correctCount >= PASSING_CORRECT_COUNT;
    setResult({ score, passed });

    if (!passed) return;

    const telegramUser = getTelegramLaunchUser();
    sendTelegramVerification({
      schemaVersion: 1,
      event: "quiz_verified",
      quizScore: score,
      challenge,
      verifiedAt: new Date().toISOString(),
      telegramStartParam: getTelegramStartParam(),
      telegramUserId: telegramUser ? String(telegramUser.id) : undefined,
    });
    onVerified();
  };

  const selectAnswer = (optionIndex: number) => {
    if (result) return;
    const nextAnswers = { ...answers, [currentQuestion.id]: optionIndex };
    setAnswers(nextAnswers);
    window.clearTimeout(advanceTimer.current);
    advanceTimer.current = window.setTimeout(() => {
      if (isLastQuestion) {
        submitQuiz(nextAnswers);
      } else {
        const options = optionsRef.current;
        if (options) {
          optionAnchor.current = {
            top: options.getBoundingClientRect().top,
            scrollContainer: getScrollContainer(options),
          };
        }
        setCurrentQuestionIndex((index) => index + 1);
      }
    }, 280);
  };

  return (
    <section className="verify-form quiz-form" aria-labelledby="quiz-title">
      <div className="verifier-header">
        <h2 id="quiz-title" className="verifier-title">
          Galgame 成分验证
        </h2>
        <div className="verifier-header-selector">{verifierSelector}</div>
      </div>
      <p className="field-help">共 10 题，每题 10 分；答对至少 7 题即可通过验证。</p>
      <div className="verifier-mobile-selector">{verifierSelector}</div>

      {result ? (
        <div className={`quiz-result ${result.passed ? "passed" : "failed"}`} role="status">
          <p className="quiz-result-label">
            {result.passed ? (isVerified ? "验证成功" : "验证通过") : "成分不够，请下次再来~"}
          </p>
          <p className="quiz-result-score">{result.score} 分</p>
          <p className="field-help">
            {result.passed
              ? "已达到及格分数，验证结果已提交。"
              : "再多补补 Galgame 成分，下次再来挑战吧~"}
          </p>
        </div>
      ) : (
        <>
          <div
            className="quiz-progress"
            aria-label={`已完成 ${answeredCount} / ${quizQuestions.length} 题`}
          >
            <span>
              第 {currentQuestionIndex + 1} 题，共 {quizQuestions.length} 题
            </span>
            <span>
              {answeredCount} / {quizQuestions.length}
            </span>
          </div>
          <div className="quiz-progress-track" aria-hidden="true">
            <span style={{ width: `${(answeredCount / quizQuestions.length) * 100}%` }} />
          </div>
          <fieldset key={currentQuestion.id} className="quiz-question">
            <legend>{currentQuestion.prompt}</legend>
            {currentQuestion.imageSrc && (
              <div className="quiz-question-media">
                <img
                  className="quiz-question-image"
                  src={currentQuestion.imageSrc}
                  alt={currentQuestion.imageAlt ?? "题目图片"}
                  width={16}
                  height={9}
                />
              </div>
            )}
            <div ref={optionsRef} className="quiz-options">
              {currentQuestion.options.map((option, optionIndex) => (
                <label
                  key={option}
                  className={`quiz-option ${answers[currentQuestion.id] === optionIndex ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name={currentQuestion.id}
                    checked={answers[currentQuestion.id] === optionIndex}
                    onChange={() => selectAnswer(optionIndex)}
                  />
                  <span className="quiz-option-marker">
                    {String.fromCharCode(65 + optionIndex)}
                  </span>
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
    </section>
  );
}
