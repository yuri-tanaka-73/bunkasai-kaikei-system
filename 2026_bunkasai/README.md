# 和カフェ レジアプリ 2026

文化祭で運営する和カフェ向けのレジアプリです。  
スマートフォンでの会計・おつり計算・売上集計をサポートし、複数端末でリアルタイムに同期します。

## 機能

**レジ**
- 商品選択・数量入力・合計金額の自動計算
- お預かり金額入力・おつり自動計算
- グループ管理（注文票1枚 = 1グループ）
- 会計番号の自動採番（例: No.001）
- グループ累計のリアルタイム表示（紙の注文票との照合用）
- 割引の複数適用
- 市販菓子セット販売（管理画面からON/OFF）

**管理画面**（4桁PINで保護）
- 売上・来客数・商品別販売数の集計
- 1日目 / 2日目の日付区分（日程は設定可能）
- 在庫管理・売り切れ設定
- 価格変更・割引設定
- 会計履歴の閲覧・取消
- CSVエクスポート
- テストモード（本番集計に含まれない練習用）

**同期**
- Firestore リアルタイム同期（複数端末対応）
- オフライン対応：接続断中も会計可能、復帰後に自動送信

## 技術構成

| カテゴリ | 採用技術 |
|---------|---------|
| フロントエンド | React 19 + TypeScript |
| スタイル | Tailwind CSS v4 |
| バックエンド | Firebase Firestore |
| ホスティング | Firebase Hosting |
| ビルドツール | Vite |

## セットアップ

### 1. 依存パッケージのインストール

```bash
npm install
```

### 2. Firebase プロジェクトの準備

[Firebase Console](https://console.firebase.google.com/) でプロジェクトを作成し、以下を有効化してください。

- Firestore Database
- Authentication（匿名認証）
- Hosting（デプロイする場合）

### 3. 環境変数の設定

`.env.example` をコピーして `.env.local` を作成し、Firebase コンソールの「プロジェクトの設定 > マイアプリ（ウェブ）」の値を入力してください。

```bash
cp .env.example .env.local
```

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

### 4. Firestore セキュリティルールのデプロイ

```bash
npx firebase deploy --only firestore:rules
```

### 5. 開発サーバーの起動

```bash
npm run dev
```

## デプロイ

ビルドと Firebase Hosting へのデプロイを一括実行します。

```bash
npm run deploy
```

## 管理画面について

レジ画面右上の「管理」から遷移します。初期PINは `2026` です。  
初回利用時は管理画面の「PIN変更」から変更してください。変更後の値は全端末に同期されます。

## Firestore データ構造

```
events/
  bunkasai2026/
    settings/
      app          # showKisho, discountEnabled, eventDates
      prices       # 商品別価格
      security     # 管理PIN
    counters/
      live         # 本番モードの採番カウンター
      test         # テストモードの採番カウンター
    discounts/     # 割引一覧
    inventory/     # 在庫・売り切れ状態
    groups/        # グループ一覧
    transactions/  # 会計履歴
```
