# Doorbell Camera Card by Lutarym

[English](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/README.md) | [Deutsch](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.de.md) | [Français](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.fr.md) | [Español](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.es.md) | **日本語**

バージョン: 1.3.0

![Doorbell Camera Card by Lutarym](Doorbell.png)

ドアベルが鳴った日時を、訪問ごとのカメラ画像とともに、昔の卓上電話帳のような 3D の回転式カードファイルで表示する Home Assistant 用の Lovelace カードです。誰かがベルを鳴らすと、カメラのライブ映像を全画面で開きます。

## 機能

- 直近 30 回の訪問を、水平の軸に取り付けたインデックスカードとして本物の 3D で表示。最新の訪問が手前に来ます
- カードは上下にめくれます：指のスワイプ、マウスのドラッグ、マウスホイール、矢印ボタン、矢印キーで操作できます。手前のカードが下に倒れ、次のカードが現れます
- 各カードには時刻のタブが付いています。タブをタップすると、そのカードまで直接めくれます
- 手前のカードをタップすると画像が全画面で開きます。もう一度タップするか、X または Esc キーで閉じます
- 全画面で左右にスワイプすると、前後の訪問に移動します
- カードの幅と高さに合わせて表示を調整（セクションビューにも対応）
- 1 分間操作がないと、最新の訪問に戻ります
- 時計アイコンをタップすると、過去 1 日、1 週間、1 か月、1 年のすべての訪問の履歴が開きます
- ベルが鳴るとカメラのライブ映像を全画面で表示（表示時間は設定可能）
- 各訪問に時刻、日、保存されたカメラ画像を表示（画像には下記の統合が必要）
- すべての設定をビジュアルカードエディターで変更可能
- 独自のコードのみで構成：外部のライブラリ、フォント、ファイルは不使用

## 画像の保存

ドアベルが押されるたびにカメラ画像を保存するには、統合 [Event Snapshot Recorder by Lutarym](https://github.com/Lutarym/Event-Snapshot-Recorder-by-Lutarym) をインストールし、同じドアベルのエンティティを設定してください。カードが自動的に検出します。この統合を使うと、レコーダーの設定に関係なく、履歴も 1 年間保存されます。

## インストール

### HACS（カスタムリポジトリ）

1. Home Assistant で HACS を開きます。
2. 右上のメニュー（3 つの点）を開き、**Custom repositories** を選択します。
3. URL `https://github.com/Lutarym/Doorbell-Camera-by-Lutarym` を追加し、タイプに **Dashboard** を選択します。
4. **Doorbell Camera Card by Lutarym** を検索してダウンロードします。
5. ブラウザーを再読み込みします。

### 手動

1. `dist/doorbell-camera-card-by-lutarym.js` を `/config/www/` にコピーします。
2. **設定 > ダッシュボード > リソース** を開き、`/local/doorbell-camera-card-by-lutarym.js?v=1.3.0` を **JavaScript モジュール** として追加します。
3. ブラウザーを再読み込みします。

## アップデート

HACS の場合は、表示されたアップデートをインストールし、ブラウザーを再読み込みします。手動でインストールした場合は、ファイルを置き換え、リソースの `?v=` の後の番号を新しいバージョンに変更してください。これにより、ブラウザーが古いファイルを使い続けるのを防げます。

## 設定

ダッシュボードを編集し、**カードを追加** から **Doorbell Camera Card by Lutarym** を選択します。すべてのオプションはビジュアルエディターで設定できます。カードとエディターの表示はドイツ語のため、表にはドイツ語の項目名も記載しています。

| オプション | エディターの項目名 | 必須 | 初期値 | 説明 |
| --- | --- | --- | --- | --- |
| `name` | Name der Karte | いいえ | `Doorbell Camera Card by Lutarym` | 全画面と履歴に表示する名前。初期値の名前は表示されません |
| `entity` | Klingel Entität | はい |  | ドアベルのエンティティ（`binary_sensor` または `event`） |
| `camera_entity` | Kamera Entität | いいえ |  | 全画面で表示するカメラのエンティティ |
| `duration` | Anzeigedauer Kamerabild (Sekunden) | いいえ | `30` | カメラ映像の表示時間（秒、1～600） |

### YAML の例

```yaml
type: custom:doorbell-camera-card-by-lutarym
name: Doorbell Camera Card by Lutarym
entity: binary_sensor.doorbell
camera_entity: camera.front_door
duration: 30
```

## 注意事項

- `binary_sensor` などのエンティティでは、`on` への変化だけを 1 回として数えます。
- `event` エンティティでは、イベントの種類で判断します。ベルを示す種類（例：`ring`）がある場合は、それだけを数えます。ない場合は、ボタンを離したイベントや検知イベント（例：`released`、`motion`）を無視します。
- 全画面表示は、このカードを含むダッシュボードを開いている端末でのみ、押されてから 30 秒以内に限り表示されます。端末の時計が正確である必要があります。
- 端末がオフラインだった間や、別のビューを開いていた間の記録は、後から一覧に追加されます。
- カメラを利用できない場合は、映像の代わりにメッセージを表示します。
- 記録は Home Assistant の履歴から最大 365 日分を読み込みます。
- 統合を使わない場合、記録はレコーダーの履歴から取得されます。レコーダーは初期設定で 10 日分しか保存しません。1 か月分や 1 年分を表示するには、レコーダーの設定で `purge_keep_days` の値を増やしてください。
- 保存された画像がない訪問は、ベルのマーク、時刻、日のカードとして表示されます。カードファイルは立体のままです。
- カードの上でスワイプまたはホイールを使うとカードがめくれます。カードの横や、最初または最後のカードでは、同じ操作でダッシュボードがスクロールします。
- 端末で「視差効果を減らす」などの動きを減らす設定が有効な場合も、カードファイルは立体のままでめくれますが、アニメーションはありません。
- Home Assistant のテーマに関係なく、カードの背景は常に暗い色です。

## ライセンス

GNU General Public License v3.0（GPL-3.0）。詳細は [LICENSE](../LICENSE) を参照してください。
