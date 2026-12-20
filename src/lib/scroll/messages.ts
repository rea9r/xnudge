export type ScrollState =
  /** Not in use. */
  | "off"
  | "playing"
  /** Holding for a moment because the user is doing something on the page. */
  | "waiting"
  /** Paused until the user resumes. */
  | "paused";

/** What is asked of the page. Every request is answered with a `ScrollStatus`. */
export type ScrollRequest = "scroll:status" | "scroll:toggle";

export type ScrollStatus = { state: ScrollState };
