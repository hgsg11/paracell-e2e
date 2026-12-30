# paracell-e2e

paracell-factory で開発するプロダクトの受け入れテスト(E2E)を Playwright で書くための雛形です。このリポジトリはそのまま使わず、フォークして自分のプロダクトのテストを書きます。

## 使い始める

1. このリポジトリをフォークする。
2. フォークしたリポジトリで、テストするプロダクトに合わせて `playwright.config.ts` を直す(接続先の URL、ブラウザなど)。
3. チケットごとに `tests/<ticket-id>/` を作り、受け入れテストを書く。

## 置き場所

```
tests/
  <ticket-id>/
    <テストケース>.ts     ← そのチケットの受け入れテスト
    evidence/            ← テストが残す証跡(スクリーンショットなど)
```

- `<ticket-id>` は paracell のチケット ID(paracell-factory では、ボードの issue の `fullDatabaseId`)です。
- 証跡は、テストの中で `tests/<ticket-id>/evidence/` に書き出し、コミットします。
- Playwright 自身の実行結果(`test-results/`、`playwright-report/`)はコミットしません。

## 動かす

```sh
npm ci
npx playwright install
npm test
```
