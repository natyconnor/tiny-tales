import { useCallback, useRef, useState } from "react";
import { getFallbackPromptIdea } from "../constants/story";

const RECENT_LIMIT = 8;

export function usePromptIdea(
  maxLetters: number,
  onTopicChange: (value: string) => void
) {
  const [ideaLoading, setIdeaLoading] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const recentRef = useRef<string[]>([]);

  const remember = useCallback((idea: string) => {
    recentRef.current = [...recentRef.current, idea].slice(-RECENT_LIMIT);
  }, []);

  const generateIdea = useCallback(async () => {
    if (ideaLoading) return;
    setIdeaLoading(true);

    try {
      const response = await fetch("/api/idea", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          maxLetters,
          recent: recentRef.current,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        idea?: unknown;
      };
      const generated =
        response.ok && typeof data.idea === "string" ? data.idea.trim() : "";
      const idea =
        generated || getFallbackPromptIdea(maxLetters, recentRef.current);

      remember(idea);
      onTopicChange(idea);
      setShowHint(true);
    } catch {
      const idea = getFallbackPromptIdea(maxLetters, recentRef.current);
      remember(idea);
      onTopicChange(idea);
      setShowHint(true);
    } finally {
      setIdeaLoading(false);
    }
  }, [ideaLoading, maxLetters, onTopicChange, remember]);

  // True when replacing `topic` would lose something the user wrote or edited.
  const wouldReplaceUserText = useCallback(
    (topic: string) =>
      topic.trim() !== "" && !recentRef.current.includes(topic),
    []
  );

  return { ideaLoading, showHint, generateIdea, wouldReplaceUserText };
}
