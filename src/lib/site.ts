export const SITE_URL = "https://www.seishostudy.org";
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function withBasePath(pathname: string): string {
  return `${BASE_PATH}${pathname}`;
}
