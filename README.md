# paracell-e2e

paracell-factory で開発するプロダクトの受け入れテスト(E2E)を Playwright で書くための雛形です。このリポジトリはそのまま使わず、フォークして自分のプロダクトのテストを書きます。

## 使い始める

1. このリポジトリをフォークする。
2. フォークしたリポジトリで、テストするプロダクトに合わせて `playwright.config.ts` を直す(接続先の URL、ブラウザなど)。
3. チケットごとに `tests/<ticket-id>/` を作り、受け入れテストを書く。

## 置き場所

```
src/
  port.ts              ← e2e 用の interface(Page と Locator)
  expect.ts            ← Playwright と同じ名前の matcher を、port の Locator にも使えるようにする
  test.ts              ← テストが import する test と expect。アダプタは page と同じく fixture で受け取る
  adapters/
    docker.ts          ← 例: docker の CLI で読む
    cli.ts             ← 例: コマンドを実行して読む
tests/
  <ticket-id>/
    <テストケース>.ts     ← そのチケットの受け入れテスト
    evidence/            ← テストが残す証跡(スクリーンショットなど)
```

- `<ticket-id>` は paracell のチケット ID(paracell-factory では、ボードの issue の `fullDatabaseId`)です。
- 証跡は、テストの中で `tests/<ticket-id>/evidence/` に書き出し、コミットします。
- Playwright 自身の実行結果(`test-results/`、`playwright-report/`)はコミットしません。

## テストを書く

テストは `@playwright/test` ではなく `src/test.ts` から `test` と `expect` を import します。画面は Playwright の `page` で、画面以外(Docker のコンテナ、コマンドの出力など)はアダプタの fixture で確かめます。どちらにも、Playwright と同じ名前の matcher が使えます。

```ts
import { test, expect } from "../../src/test";

test("API のコンテナが起動している", async ({ page, docker }) => {
  await expect(docker.locator("api")).toBeVisible();
  await expect(docker.locator("api/logs")).toContainText("listening on 8080");
  await expect(page.getByText("ようこそ")).toBeVisible(); // Playwright の page はそのまま使える
});
```

- アダプタの `Locator` に使える matcher は `toBeVisible`、`toHaveText`、`toContainText` です。`.not` も、待ち時間の設定(`playwright.config.ts` の `expect.timeout` と、matcher の `timeout` オプション)も Playwright と同じです。
- matcher は、条件を満たすか期限が来るまで `Locator` を読み直します。期限切れでは、対象の名前(`describe()`)と最後に読んだ値を出して失敗します。
- Playwright の `page` と `locator` には、これまでどおり Playwright の matcher が動きます。

同梱のアダプタ:

| fixture | `locator(...)` | ある(`toBeVisible`) | 中身(`toHaveText`、`toContainText`) |
| --- | --- | --- | --- |
| `docker` | `"<コンテナ名>"` | コンテナが動いている | コンテナの状態(`running`、`exited` など) |
| `docker` | `"<コンテナ名>/logs"` | コンテナがある | コンテナのログ(標準出力と標準エラー) |
| `cli` | `"<コマンド>"` | `sh -c` で実行して終了コードが 0 | 標準出力 |

## アダプタを足す

1. `src/adapters/<名前>.ts` に、`src/port.ts` の `Page` と `Locator` を実装する。matcher が呼ぶのは `Locator` の 3 つだけです。
   - `describe()`: 失敗メッセージに出す名前
   - `found()`: あるか(`toBeVisible` が使う)
   - `text()`: 中身(`toHaveText`、`toContainText` が使う)

   matcher が何度も呼ぶので、`found()` と `text()` は呼ぶたびに読み直します。投げた例外は「ない」として扱われ、メッセージが最後の値として出ます。

   ```ts
   import type { Locator, Page } from "../port";

   export class HttpPage implements Page {
     constructor(private readonly baseUrl: string) {}

     locator(path: string): Locator {
       const url = new URL(path, this.baseUrl);
       return {
         describe: () => `http ${url}`,
         found: async () => (await fetch(url)).ok,
         text: async () => (await fetch(url)).text(),
       };
     }
   }
   ```

2. `src/test.ts` の `Adapters` と `base.extend` に fixture を足す。

   ```ts
   export type Adapters = {
     docker: Page;
     cli: Page;
     http: Page;
   };

   export const test = base.extend<Adapters>({
     // ...
     http: async ({}, use) => {
       await use(new HttpPage("http://localhost:8080"));
     },
   });
   ```

3. テストで `async ({ http }) => { await expect(http.locator("/health")).toHaveText("ok"); }` のように使う。

## 動かす

```sh
npm ci
npx playwright install
npm test
```

`tests/7380861699/` はこの層自身のテストです。docker アダプタのテストは `busybox` のコンテナを一時的に起動するので、Docker が動いていない環境では飛ばされます。
