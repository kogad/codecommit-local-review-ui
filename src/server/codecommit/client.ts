import { CodeCommitClient } from "@aws-sdk/client-codecommit";

let client: CodeCommitClient | undefined;

// 認証は Node のデフォルトクレデンシャルプロバイダーチェーンに委ねる
// （AWS_PROFILE=personal を .env.local で指定）。region はプロファイル or AWS_REGION から。
export function getCodeCommitClient(): CodeCommitClient {
  if (!client) {
    client = new CodeCommitClient({ region: process.env.AWS_REGION });
  }
  return client;
}

// 認証失効時に呼ぶ。メモ化を破棄し、次のリクエストで新しいクライアント
// （＝再ログイン後の新しいクレデンシャル）を作らせる。dev サーバ再起動を不要にする。
export function resetCodeCommitClient(): void {
  client?.destroy();
  client = undefined;
}
