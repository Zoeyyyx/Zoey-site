import { published } from "./published.js";
import { listPublishedNotes } from "../js/services/notes-service.js";
import { mountTimeline } from "../js/pages/notes.js";

export function mountNotes(signal) {
  mountTimeline(signal, () => published(listPublishedNotes));
}
