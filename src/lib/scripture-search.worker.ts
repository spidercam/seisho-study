import { createSearchSession, type SearchRequest } from "./scripture-search";

const search = createSearchSession((response) => self.postMessage(response));
self.onmessage = ({ data }: MessageEvent<SearchRequest>) => search(data);
