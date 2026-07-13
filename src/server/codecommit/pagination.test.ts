import { describe, it, expect } from "vitest";
import { paginate } from "./pagination";

describe("paginate", () => {
  it("単一ページの items を返す", async () => {
    const result = await paginate<number, string>(async () => ({
      items: [1, 2, 3],
      nextToken: undefined,
    }));
    expect(result).toEqual([1, 2, 3]);
  });

  it("nextToken が無くなるまで全ページを連結する", async () => {
    const pages: Array<{ items: number[]; nextToken: string | undefined }> = [
      { items: [1, 2], nextToken: "a" },
      { items: [3], nextToken: "b" },
      { items: [4, 5], nextToken: undefined },
    ];
    let call = 0;
    const result = await paginate<number, string>(async () => pages[call++]);
    expect(result).toEqual([1, 2, 3, 4, 5]);
  });

  it("前ページの nextToken を次の fetch に渡す", async () => {
    const seen: Array<string | undefined> = [];
    await paginate<number, string>(async (token) => {
      seen.push(token);
      if (token === undefined) return { items: [], nextToken: "p2" };
      return { items: [], nextToken: undefined };
    });
    expect(seen).toEqual([undefined, "p2"]);
  });
});
