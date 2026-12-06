// Excerpt from the private Mirai codebase. Only the import path and links to private docs were changed. See the README.
// The chat contract: the request body and every NDJSON event.
// Pure and browser-safe: the route validates with it, and so does the client reader.
import { z } from "zod";
import { ErrorCode } from "./errors";

/** Emotions a performance tag may name. */
export const Emotion = z.enum([
  "neutral",
  "happy",
  "laugh",
  "tease",
  "shy",
  "flustered",
  "surprised",
  "sad",
  "pout",
  "thinking",
  "warm",
]);
export type Emotion = z.infer<typeof Emotion>;

export const VoiceCue = z.enum(["soft", "bright", "whisper", "sigh", "firm"]);
export type VoiceCue = z.infer<typeof VoiceCue>;

/** How one sentence is performed: face, body, voice and an optional non-verbal clip. */
export const Performance = z.object({
  emotion: Emotion,
  intensity: z.number().min(0.1).max(1),
  gesture: z.string().optional(),
  cue: VoiceCue.optional(),
  nv: z.string().optional(),
});
export type Performance = z.infer<typeof Performance>;

/** What a sentence gets until performance tags are parsed (phase 6). */
export const NEUTRAL_PERFORMANCE: Performance = { emotion: "neutral", intensity: 0.5 };

export const MAX_MESSAGE_LENGTH = 500;

export const ChatRequest = z.object({
  characterId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase kebab id"),
  conversationId: z.uuid().optional(),
  /** Client-made id for this turn; a retry resends the same one. */
  clientTurnId: z.uuid(),
  // Control characters (newlines included) become spaces before the length check.
  text: z
    .string()
    .transform((value) => value.replace(/\p{Cc}+/gu, " ").trim())
    .pipe(z.string().min(1).max(MAX_MESSAGE_LENGTH)),
});
export type ChatRequest = z.infer<typeof ChatRequest>;

export const Mode = z.enum(["live", "text", "demo"]);
export type Mode = z.infer<typeof Mode>;

export const ChatEvent = z.discriminatedUnion("t", [
  // conversationId comes first so the client keeps the thread even if the turn is stopped.
  z.object({
    t: z.literal("ack"),
    turnId: z.uuid(),
    conversationId: z.uuid(),
    mode: Mode,
    voicedLeft: z.number().int(),
  }),
  z.object({
    t: z.literal("sentence"),
    i: z.number().int().min(0),
    text: z.string(),
    perf: Performance,
  }),
  z.object({
    t: z.literal("audio"),
    i: z.number().int().min(0),
    seq: z.number().int().min(0),
    pcm: z.base64(),
    rate: z.literal(24_000),
  }),
  z.object({
    t: z.literal("align"),
    i: z.number().int().min(0),
    chars: z.array(z.string()),
    startMs: z.array(z.number()),
    durMs: z.array(z.number()),
  }),
  z.object({ t: z.literal("sentence-end"), i: z.number().int().min(0) }),
  z.object({ t: z.literal("done"), turnId: z.uuid(), messageId: z.uuid() }),
  z.object({
    t: z.literal("error"),
    code: ErrorCode,
    message: z.string(),
    requestId: z.string(),
    retryable: z.boolean(),
  }),
]);
export type ChatEvent = z.infer<typeof ChatEvent>;

export const MessageStatus = z.enum(["complete", "stopped", "failed", "blocked"]);
export type MessageStatus = z.infer<typeof MessageStatus>;

/** A JSON error envelope, as the client reads it. */
export const ErrorEnvelope = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string(),
  }),
});
export type ErrorEnvelope = z.infer<typeof ErrorEnvelope>;
