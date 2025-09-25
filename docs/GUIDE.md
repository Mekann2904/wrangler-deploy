# ゼロから始めるAstro + Cloudflareデプロイ完全ガイド

このドキュメントは、Astroプロジェクトを新規作成し、Cloudflare PagesまたはWorkersへ`wrangler`でデプロイするまでを、省略せずに手順化します。静的サイトとSSR（サーバーサイドレンダリング）双方に対応します。

Cloudflareは新規のSSR/ハイブリッド案件にWorkersを推奨しているため、本ガイドでもその構成を主軸に解説します。

## 用語の定義

- **Astro**: フロントエンドとSSRを統合できるWebフレームワーク。
- **Cloudflare Pages**: 静的配信とFunctions（サーバー機能）を提供するプラットフォーム。
- **Cloudflare Workers**: グローバルに分散されたエッジ実行環境。
- **wrangler**: Cloudflareを操作するための公式CLIツール。
- **アダプター (`@astrojs/cloudflare`)**: Astroの出力をCloudflareのランタイムに最適化するプラグイン。

## 進め方の全体像

目的に応じて、デプロイ先を選択します。

| 目的 | 推奨プラットフォーム | デプロイCLI | 必要アダプター | 備考 |
| :--- | :--- | :--- | :--- | :--- |
| **完全静的サイト** | Pages | `wrangler pages deploy` | 不要 | Astro標準のビルド成果物`dist`をそのまま配信。 |
| **SSR/ハイブリッド** | **Workers (推奨)** | `wrangler deploy` | `@astrojs/cloudflare` | APIルートや動的レンダリングが必要な場合。 |

---

## ステップ1: 開発環境の準備

Node.js LTSを導入し、パッケージマネージャー（ここではpnpm）を用意します。

```bash
# Node.jsとnpmのバージョン確認
node -v
npm -v

# pnpmのインストール
npm install -g pnpm
pnpm -v
```

Cloudflareアカウントを作成し、`wrangler`をプロジェクトの開発依存に追加してログインします。

```bash
# プロジェクト内へのwranglerインストール
pnpm add -D wrangler

# Cloudflareアカウントへのログイン
npx wrangler login

# ログイン状態の確認
npx wrangler whoami
```

Workers向けの型定義ファイルを追加すると、エディタでの開発体験が向上します。

```bash
pnpm add -D @cloudflare/workers-types
```

## ステップ2: Astroプロジェクトの新規作成

```bash
# Astroプロジェクトを作成
pnpm create astro@latest

# 作成されたディレクトリに移動
cd my-astro-project

# 開発サーバーを起動
pnpm run dev
```

ブラウザでローカルURL（例: `http://localhost:4321`）にアクセスし、初期ページを確認します。

## ステップ3: SSR/ハイブリッド対応（アダプターの導入）

SSR、APIルート、認証など、サーバーサイドの処理が必要な場合は、Cloudflareアダプターを導入します。静的サイトの場合はこの手順は不要です。

```bash
pnpm astro add cloudflare
```

このコマンドにより、`astro.config.mjs`が自動的に更新され、`output: 'server'`と`adapter: cloudflare()`が設定されます。

### 参考: 典型的な`astro.config.mjs`

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  output: 'server',
  adapter: cloudflare({
    // オプション: 'directory' | 'advanced'
    // 'advanced'モードでは、_worker.jsの代わりにカスタムWorkerを記述できる
    mode: 'directory' 
  }),
});
```

**Prerendering**: 特定のページだけを静的ファイルとしてビルド時に生成したい場合は、そのページのファイルで`export const prerender = true;`を記述します。

---

## ステップ4: デプロイ先ごとの手順

### 4A. Cloudflare Workersへデプロイ (SSR/ハイブリッド)

#### 4A-1. `wrangler.jsonc`の作成

プロジェクトのルートに`wrangler.jsonc`を作成します。

```jsonc
// wrangler.jsonc
{
  "$schema": "https://schema.cloudflare.com/wrangler-version-3.json",
  "name": "my-astro-app",
  "main": "dist/_worker.js/index.js",
  "compatibility_date": "2024-04-05", // プロジェクト作成日の日付を推奨
  "compatibility_flags": ["nodejs_compat"],
  "site": {
    "bucket": "./dist"
  },
  "build": {
    "command": "pnpm run build"
  }
}
```
- **`main`**: Astroが出力するWorkerのエントリーポイントです。
- **`site.bucket`**: 静的アセット（CSS, JS, 画像）が格納されるディレクトリを指定します。`wrangler`はここに置かれたファイルを自動でアップロードし、Workerから配信できるようにします。
- **`build.command`**: `wrangler deploy`実行時に、デプロイ前に実行されるビルドコマンドです。

#### 4A-2. ビルドとローカル確認

`wrangler dev`コマンドは、ローカルでMiniflare（Workersのシミュレーター）を起動し、Cloudflareの環境を再現します。

```bash
# 初回、またはコード変更後にビルド
pnpm run build

# ローカルサーバーを起動
npx wrangler dev
```

#### 4A-3. 本番デプロイ

```bash
# wrangler deployはビルドコマンドを内包しているため、これだけでOK
npx wrangler deploy
```
デプロイ後、`*.workers.dev`で終わるプレビューURLが発行されます。

### 4B. Cloudflare Pagesへデプロイ (静的サイト)

#### 4B-1. ローカルプレビュー

```bash
pnpm run build
npx wrangler pages dev ./dist
```

#### 4B-2. デプロイ

```bash
pnpm run build
npx wrangler pages deploy ./dist
```
**Git連携**: PagesのダッシュボードからGitHubリポジトリを接続し、ビルド設定（`pnpm run build` / `dist`）を行うことで、pushをトリガーにした自動デプロイも可能です。

---

## ステップ5: 環境変数とバインディング

Cloudflareでは、環境変数や各種サービス（KV, D1, R2など）への接続情報を「バインディング」としてWorkerに渡します。

### 5.1. ローカル開発用の値

プロジェクト直下に`.dev.vars`ファイルを作成すると、`wrangler dev`実行時に自動で読み込まれます。

```ini
# .dev.vars
MY_VARIABLE="Hello from local"
```

### 5.2. 本番用の値

`wrangler.jsonc`に直接記述するか、`wrangler secret`コマンドで安全に登録します。

```jsonc
// wrangler.jsonc
{
  "vars": {
    "PUBLIC_API_BASE": "https://api.example.com"
  }
}
```
```bash
# 暗号化して保存されるため、APIキーなどの機密情報はこちらを使う
npx wrangler secret put STRIPE_SECRET_KEY
```

### 5.3. Astroからの参照

Astroのサーバーサイド（APIルート、ミドルウェア、動的ページ）では、`context.locals.runtime.env`オブジェクト経由でバインディングにアクセスします。

```ts
// src/pages/api/hello.ts
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
  // context.locals.runtime はアダプターによって注入される
  const { env } = context.locals.runtime;
  
  // .dev.varsやwrangler secretで設定した値を取得
  const myVar = env.MY_VARIABLE;

  // KVやD1などのサービスバインディングも同様にアクセス可能
  // const value = await env.MY_KV_NAMESPACE.get("some_key");

  return new Response(JSON.stringify({ message: myVar }));
}
```

### 5.4. サービスバインディングの例

`wrangler.jsonc`にD1（データベース）、KV（Key-Valueストア）、R2（オブジェクトストレージ）をバインドする例です。

```jsonc
// wrangler.jsonc
{
  // ...
  "d1_databases": [
    { "binding": "DB", "database_name": "my-database", "database_id": "xxxx" }
  ],
  "kv_namespaces": [
    { "binding": "CACHE", "id": "xxxx" }
  ],
  "r2_buckets": [
    { "binding": "BUCKET", "bucket_name": "my-bucket" }
  ]
}
```
これらのサービスは、`env.DB`、`env.CACHE`、`env.BUCKET`のようにアクセスできます。

---

## ステップ6: トラブルシューティング

1.  **クライアント側の表示崩れ（ハイドレーションエラー）**: Cloudflareの「Auto Minify」機能が原因の場合があります。ダッシュボードからHTML/CSS/JSのAuto Minifyを無効化してください。
2.  **Node.js API依存によるビルド失敗**: WorkersはNode.jsと完全互換ではありません。`wrangler.jsonc`に`compatibility_flags: ["nodejs_compat"]`を追加するか、依存ライブラリをWeb標準APIベースのものに切り替えることを検討してください。
3.  **ローカルでバインディングにアクセスできない**: `astro dev`はCloudflareの環境を再現しません。バインディングをテストするには、必ず`pnpm run build`の後に`npx wrangler dev`を使用してください。

---
**出典**
- [1] [Deploy your Astro Site to Cloudflare](https://docs.astro.build/en/guides/deploy/cloudflare/)
- [2] [Astro Cloudflare Integration](https://docs.astro.build/en/guides/integrations-guide/cloudflare/)
- [3] [Cloudflare Workers Documentation](https://developers.cloudflare.com/workers/)