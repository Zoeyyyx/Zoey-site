import { published } from "../js/services/published.js";
import { listPublishedNotes } from "../js/services/notes-service.js";
import { mountTimeline } from "../js/pages/notes.js";

export function mountNotes(signal) {
  return mountTimeline(signal, () => published(listPublishedNotes));
}
