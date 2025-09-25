# Wrangler + Astro Integration Notes

このプロジェクトで Wrangler を Astro と組み合わせて動作させるために行った編集内容のまとめです。

## Miniflare の `youch` 読み込みエラー対応
- Miniflare 4.20250917.0 では Pretty Error を描画する際に CommonJS の `require('youch')` を使っていますが、`youch@4.1.0-beta.10` は ESM 専用のため `ERR_REQUIRE_ESM` が発生します。
- `scripts/postinstall-patch-miniflare.mjs` を追加し、`node_modules/.pnpm/miniflare@*/node_modules/miniflare/dist/src/index.js` 内の `const { Youch } = require("youch");` を `const { Youch } = await import("youch");` に書き換えるパッチを自動適用するようにしました。
- `package.json` の `postinstall` スクリプトに `node scripts/postinstall-patch-miniflare.mjs` を追加し、依存関係のインストール後に毎回パッチが走るようにしています。pnpm の再インストールや CI でも自動で修正されます。

## Wrangler 設定のアセットバインディング
- Astro Cloudflare アダプターの Worker では `env.ASSETS.fetch(...)` により静的ファイルへフォールバックするため、`wrangler.jsonc` に `assets` セクションを追加しました。
  - `binding: "ASSETS"` で Worker に `env.ASSETS` を提供。
  - `directory: "./dist"` で Astro のビルド成果物を指定。
  - `html_handling: "auto-trailing-slash"` で HTML パスの末尾スラッシュを Wrangler に任せています。
- `pnpm build` 後に `dist` ディレクトリが更新される前提のため、Wrangler を再起動する際はビルドを同期しておくとズレが生じません。

上記の修正により、`pnpm dev` または `wrangler dev` 実行時に `ERR_REQUIRE_ESM` が解消され、静的アセットのフォールバックも正しく機能します。
