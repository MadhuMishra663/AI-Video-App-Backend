import { generateStoryFromKeyword } from "./ai";

/**
 * Smart input handler:
 * - If user gives keyword → AI story generate
 * - If user gives full story → pass as it is
 */
export async function generateInput(input: string) {
  const isSearch = input.trim().length < 30;

  if (isSearch) {
    return await generateStoryFromKeyword(input);
  }

  return input;
}