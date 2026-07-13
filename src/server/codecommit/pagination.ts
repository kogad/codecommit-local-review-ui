export type Page<TItem, TToken> = {
  items: TItem[];
  nextToken: TToken | undefined;
};

export async function paginate<TItem, TToken>(
  fetchPage: (token: TToken | undefined) => Promise<Page<TItem, TToken>>,
): Promise<TItem[]> {
  const all: TItem[] = [];
  let token: TToken | undefined = undefined;
  do {
    const page = await fetchPage(token);
    all.push(...page.items);
    token = page.nextToken;
  } while (token !== undefined);
  return all;
}
