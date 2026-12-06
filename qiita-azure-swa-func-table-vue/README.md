# Webアプリでデータ永続且つユーザー識別したいケースの実装メモ（Azure SWAとFunctions、Tableでほぼ無料の範囲で実現）

以下で公開済み。

* https://qiita.com/hoshimado/items/7e12c84486f0e55f6c89


## 概要

個人開発のWebアプリにおいて、次のような要件を満たすためのアーキテクチャと実装方法を検討する。

- フロントエンドはVue.jsなどで実装する。
- データはクラウド側に永続保存する。
- 利用者ごとにデータを管理し、本人のデータだけにアクセスできるようにする。
    - Google IDやMicrosoft IDなど、既存のアカウントを利用して認証する。
    - アプリケーション独自のユーザー管理は行わない。
- 個人利用の軽量なアプリを想定し、無料または低コストで運用する。
- 基本的にローカル環境で開発・デバッグできるようにする。
    - Azure側の環境構築や設定は必要最小限にしたい。
    - アプリケーションの更新は、GitHub Actionsによる自動デプロイを基本とする。

上記を満たす1つの方法として、次のAzureサービスを組み合わせた構成を採用する。

- Azure Static Web Apps（以下、SWA）
    - Freeプランを利用する。
- SWAに統合されたAzure Functions（Managed Functions）
- SWAが提供する認証機能
    - Freeプランで利用可能なMicrosoft Entra ID連携を利用する。
- Azure Table Storage
- GitHub Actions
    - ビルドやデプロイなどのワークフローを実行する。

また題材として、「複数のメモをリストに保存し、個々のメモを編集（CRUD）できるWebアプリ」を扱う。
なお、今回の実装例では、認証にMicrosoft Entra IDを利用する。


### もう少し詳しい前提（要求の観点）

* コスト：個人利用を前提とし、無料または極力低コストで運用できること。
* 認証：Google IDやMicrosoft ID（Microsoft Entra ID）など、既存の外部アカウントと連携して利用者を認証できること。
    * アプリケーション独自のユーザー管理は行わない。
    * 利用者を識別し、利用者本人のデータだけにアクセスできるようにすることを目的とする。
* データのCRUD：データIDや利用者IDを使った取得・更新が中心。必要に応じて、限定的な条件での検索も行う。
    * 全文検索や複雑な集計は想定しない。
    * これらが必要になった場合は、Azure SQL Databaseなど、要求に適したストレージの採用を検討する。
* 可用性：個人利用のため、冗長化や高可用性は求めない。
* 開発環境：エミュレーターなどを利用し、基本的にローカル環境で開発・デバッグできること。
    * WebアプリのUI実装やAPIの動作確認は、できるだけローカル環境で完結させたい。
    * ただし、Azure固有の機能やサービス間連携については、クラウド上での動作確認も行う。
* デプロイ：GitHub Actionsなどを利用してCI/CDを実現できること。
    * アプリケーションの更新時に、都度手動でデプロイする必要がないこと。
* 運用：初回の環境構築や設定を除き、Azure側での追加調整が極力不要であること。
    * Azureの各サービスについて詳細な知識がなくても、必要な初期設定を済ませれば、継続的にアプリケーションを開発・デプロイできること。
    * フロントエンドとAPIを同一ドメイン（同一オリジン）で扱い、CORS（クロスオリジン）の設定などが不要であること。

### サンプルコード

https://github.com/hoshimado/qiita-notes/tree/main/qiita-azure-swa-func-table-vue



---

## スタート地点と必要なことの整理

まず、Vue.js（以降、フロントエンドの実装にはVue.jsを使用するものとする）でWebアプリを作成する。
データの保存先をLocalStorageなどにすれば、ブラウザ内にデータを永続化することは容易にできる。しかし、LocalStorageに保存したデータは、そのブラウザの環境に閉じてしまう。別のブラウザや端末から同じデータを利用することはできない。

* 複数のブラウザや端末から同じデータにアクセスできるようにするにはどうすればよいか？
  * → データをクラウド側のストレージに保存し、各ブラウザから共通のAPIを通じてアクセスすればよい。

* では、クラウド側のストレージにデータを保存し、読み書きするにはどうすればよいか？
  * → バックエンドAPIを用意し、フロントエンドからAPIを呼び出してデータの取得・登録・更新・削除（CRUD）を行えばよい。

* さらに、利用者ごとにデータを分離し、本人のデータだけを利用できるようにしたい。どうすればよいか？
  * → 利用者を**認証**し、バックエンドAPI側で利用者を識別したうえで、本人のデータだけを操作できるように**認可**すればよい。

* では、利用者を認証・識別するにはどうすればよいか？
  * → Google IDやMicrosoft IDなどの外部アカウントと連携し、認証された利用者を一意に識別できるIDを取得すればよい。アプリケーション独自のユーザー管理は行わない。

ここまでの要件を実現するには、どのようなサービスを組み合わせればよいか？

→ 今回は、Azureの以下のサービスを組み合わせることで実現する。

* Azure Table Storage
    - NoSQL型のテーブルストレージ。利用者IDやデータIDを使ったデータの取得・更新など、今回のような比較的シンプルなデータ管理に利用する。
    - Azuriteというローカルエミュレーターが提供されており、ローカル環境でデータアクセスの開発・テストが可能。
* Azure Functions
    - Web API（HTTP API）を実装し、Azure Storage SDKなどを利用してTable Storageへのデータアクセス処理を記述できる。
    - 「SWAに統合されたManaged Functions」を利用することで、独立したFunctionsアプリを用意せずにAPIを提供できる。
        - クロスオリジンの考慮も不要（同一ドメインで提供が可能）
    - SWAの認証機能と連携し、**認証**済み利用者のIDに基づく**認可**処理を実装できる。
    - Functions Core Toolsを利用して、ローカル環境でAPIを実行・デバッグできる。
* Azure Static Web Apps（SWA）のFreeプラン
    - Vue.jsで作成したフロントエンドをホスティングできる。
    - Microsoft Entra IDによる利用者認証を標準機能として利用できる。
    - SWA CLIを利用して、フロントエンドとAPIを連携させたローカル開発環境を構築できる。
    - GitHub Actionsと連携し、ビルドやデプロイなどのCI/CDを実現できる。

以降、それぞれのサービスの役割や利用方法、具体的な実装方法を順番に説明、、、と言うかメモする（あくまで「メモ」の粒度）。
なお、Azureの各サービスのインスタンスの作成手順などは省略（メモのレベルを超える量になるので）[^1]。

[^1]: まぁ、Azure公式のガイドを見ればわかるかな、と。なお、AzureポータルでのUI操作や、各種エミュレーター環境の導入手順については、拙著『 [GitHub Copilot任せで作るAzure Functions × Static Web Apps入門](https://techbookfest.org/product/9Yvk13xaisSHpTXPAzf6ux) 』でも案内してたりします。今回とは目的や構成が一部異なるけど、Azureの各サービスの基本的な操作方法や、類似パターンでの実装を知る際の参考になるかと。


---

## Azure Table Storage：データの保存先

これは「データの保存先」となるデータベースの部分。
入れ物としてインスタンスを作るだけなので、記載省略。

ローカル環境では、Azure StorageのエミュレーターであるAzuriteを利用できる。
今回はDockerイメージを使用。

* Azure Blob Storage のドキュメント＞Azurite エミュレーターをインストールして実行する＞「Docker Hub」タブ
    * https://learn.microsoft.com/ja-jp/azure/storage/common/storage-install-azurite?tabs=docker-hub%2Cblob-storage

```
docker pull mcr.microsoft.com/azure-storage/azurite
```

Azuriteの起動方法は、サンプルコードの[docker-compose.yml](https://github.com/hoshimado/qiita-notes/tree/main/qiita-azure-swa-func-table-vue/docker/azurite/docker-compose.yml)を参照。
設定済みなので、通常の以下のcompose起動コマンドをたたくのみ。

```
docker compose up -d
```

終了はもちろん以下。

```
docker compose down
```

なお、Table Storageでは、データをPartitionKeyとRowKeyの組み合わせで識別する。今回は利用者ごとにデータを分離するため、PartitionKeyに利用者ID、RowKeyにメモのIDを設定する。これにより、利用者IDとデータIDを指定して、対象のデータを取得・更新・削除できる。



## Azure Functions：データを操作するAPI

ローカルでFunctionsを実行するためのツールとして、Azure Functions Core Toolsを利用する。
まずはFunctions Core Toolsをインストール。

* [Core Tools を使用してローカルでAzure Functionsを開発する : Microsoft Learn](https://learn.microsoft.com/ja-jp/azure/azure-functions/functions-run-local?tabs=windows%2Cisolated-process%2Cnode-v4%2Cpython-v2%2Chttp-trigger%2Ccontainer-apps&pivots=programming-language-javascript)

上記のページで取得できる`func-cli-x64.msi` が、Core Toolsのインストーラー。

インストールを終えたら、Core Toolsが提供するコマンドを用いてFunctionsのプロジェクトを作成する。

```
func init . --worker-runtime javascript --model V4
```

作成されたプロジェクトは、ローカル実行用のエミュレート機能**も**有する。
このプロジェクト内に、Core Toolsを用いて
「Azure Functionsを利用して、Table Storageへのデータアクセスを行うHTTP API」
を実装する。
実装には、次のライブラリを使用する。

* `@azure/functions`
    * Azure Functionsのアプリケーションを実装するために必要なライブラリ。
    * このライブラリが提供するAPIを使って、HTTPリクエストなどのトリガーと、それに対応する処理（ハンドラー）を登録する。
    * Azure Functions環境に配置すると、トリガーに応じてAzure Functionsランタイムが登録されたハンドラーを呼び出す（C言語で言うところの`main()`のようなイメージ。ただし、こちらはトリガーに応じて呼び出される）。
* `@azure/data-tables`
    * Azure Table Storageへのアクセスに使用するライブラリ。

このうち、前者の`@azure/functions`は、手動で導入するのではなく、Core Toolsを使って「HTTP APIの枠」を（Azure Functionsが呼び出せるハンドラーの形で）作成する。
具体的には、以下のコマンドを使用する。
`notes`は今回のAPIメソッド名。


```
func new --template "Http Trigger" --name notes --authlevel "anonymous"
```

「HTTP APIの枠」が作成されたら、続いて後者のライブラリを導入する。

`npm install @azure/data-tables`

これで、HTTP APIの実装とTable Storageへのアクセスが可能になる。
Table StorageへのCRUDを提供するAPIと、SWAでの認証を前提とした認可の実装例は、サンプルコードの `api\src\functions\notes.js` を参照。

なお、認証済み利用者の情報がSWAからAPIに渡されるので、API側ではその情報を取得し利用者IDに基づいて操作対象のデータを特定している。
詳細は、api側のサンプルコードを参照（[api](https://github.com/hoshimado/qiita-notes/tree/main/qiita-azure-swa-func-table-vue/api/)フォルダ配下）。

実装したAPIの動作確認は、次のようにする。

1. Azuriteを起動して、Table Storageのローカル・エミュレートを開始
2. Core Toolsを次のコマンドで起動して、Functionsのローカル・エミュレートを開始

```
func start
```

この状態で、次のHTTP APIリクエストに応答するになるので、動作確認をする。

```
curl http://localhost:7071/api/notes
```

Core Toolsの終了は「`Ctrl + C`」で実施。



## Azure Static Web Apps：フロントエンドのホスティングと認証

ローカルでAzure Static Web Appsを実行するためのツールとして、Azure Functions Core Toolsを利用する。

利用者を認証する仕組みと、認証に基づいてデータのCRUDをAPI経由でTable Storageに対して行うように実装する。
実装自体は通常のVue.jsの範囲で行うが、以下の部分のみは「SWAが提供する仕組みを前提とした実装」で行う。

* 利用者を認証する
* SWAに統合されたFunctionsのAPIを呼び出す

具体的な実装はサンプルコードを参照（[frontend](https://github.com/hoshimado/qiita-notes/tree/main/qiita-azure-swa-func-table-vue/frontend/)フォルダ配下）。

なお、今回は「先にVue.jsで土台となるWebアプリを作っておく」進め方とする。つまり上記の2つ部分を除いて（そこはスタブにしておく）、α版くらいまで実装する。理由としては、「ローカルのエミュレータ―をセットアップするときに、土台があればそれを前提に適切に設定してくれる」から。

さて。
「土台」を作ったら、次の公式ドキュメントを参照し、Azure Static Web Apps CLI（以下、「SWA CLI」と呼称）をインストールし、Azure Static Web Appsのローカルエミュレーター環境をセットアップ。

* Azure Static Web Apps のドキュメント＞ローカル開発
    * https://learn.microsoft.com/ja-jp/azure/static-web-apps/local-development

具体的には、「土台」を格納してある`frontend`フォルダ配下で次のコマンドを実行。初期化（`init`コマンド）時に質問される項目は、基本デフォルトで進める。

```
npm install -D @azure/static-web-apps-cli
npx @azure/static-web-apps-cli init
```

SWA CLIの導入を終えたら、先の2つの部分「認証、API呼び出し」を実装する（スタブにした部分を置き換える）。
Microsoft Entra IDと連携した「認証」については、だいぶ容易であり、以下の操作で「サインイン」と「サインアウト」を実現できる。

```
const signIn = () => {
  window.location.href = '/.auth/login/aad'
}

const signOut = () => {
  window.location.href = '/.auth/logout'
}
```

サインイン状態はAzure SWA側が管理してくれる。その状態を取得するには次の通り。
とりあえずは、画面ロード時（上記のサインイン／サインアウト操作の後もリダイレクトで必ず通るので）にチェックする形とする。

```
export const getCurrentUser = async () => {
  const payload = await requestJson('/.auth/me')
  const principal = resolveClientPrincipal(payload)

  if (!principal || !principal.userId) {
    return null
  }

  return {
    name: getClaimValue(principal, 'name') || principal.userDetails || '',
    user: principal.userDetails || '',
    userId: principal.userId
  }
}
```

「API呼び出し」は特に気にする必要は無い。
「SWAに統合されたFunctions」を用いる場合は、通常の「同一ドメインへのAPIリクエスト」をするだけで、認証情報を適宜付与してAPIリクエストしてくれる。
本サンプルコードだと、以下の通り。

```
export const getNotes = async () => {
  const payload = await requestJson('/api/notes')
  return Array.isArray(payload?.notes) ? payload.notes : []
}
```

「認証とAPIの呼び出し」を「SWAが提供する仕組みを前提とした実装」で行ったら、ローカルのエミュレータを起動して動作確認、、、する前に設定を変更。

と言うのは、この流れで進めてきた場合は、API側の設定までは自動認識しないため。
SWA CLI設定ファイル（`swa-cli.config.json`）に、次のキーと値を追加。追加後の想定はサンプルコードの [swa-cli.config.json](https://github.com/hoshimado/qiita-notes/tree/main/qiita-azure-swa-func-table-vue/frontend/swa-cli.config.json) の通り。

```
"apiLocation": "http://localhost:7071"
```

ここまでの設定を終えたら、次の順でローカルのエミュレータを起動。

1. Azuriteを起動して、Table Storageのローカル・エミュレートを開始
2. Core Toolsを（先ほどと同様に）起動して、Functionsのローカル・エミュレートを開始
3. SWF CLIを次のコマンドで起動して、SWAと統合されたFunctionsのローカル・エミュレートを開始

```
npx swa start
```

ブラウザーを開き、動作確認。「SWAによるフロントエンドと、FunctionsによるAPI（とその先のTable）」を接続された状態でローカルエミュレートされている状態になっている。
SWA CLIが認証のモックも提供してくれるので、それを用いて認証状態とそれを前提としたAPIの呼び出しの動作確認も可能。

```
http://localhost:4280
```

Core Toolsの終了は「`Ctrl + C`」で実施。



## Azureへのデプロイ：GitHub Actionsと初期設定

先のセクションまでで作成した`frontend`フォルダ配下と、`api`フォルダ配下は、そのまま「Azure SWA」と「SWAに統合されたFunctions」としてにDeployできる状態なので、これをリポジトリごとAzureのSWAに作成したインスタンスに紐づける。

・・・が冒頭で「Azureの各サービスのインスタンスの作成手順などは省略」の通りなので、ここでは割愛。

（余力があれば、後で追記するかも）

以上ー。

