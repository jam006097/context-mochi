# context-mochi 🍡

Claude Code のコンテキスト量を、プロンプトの上でぴょこぴょこ跳ねる「もち」で見せる mod です。
会話が長くなってコンテキストが埋まるほど、もちがわらわら増えていきます。
ほとんどは水色のもちですが、たまにきらっと光るレアな銀もち・金もちが混ざります。
`/clear` や自動圧縮でもちはいなくなります。

![もちが跳ねながら増えていくアニメ](docs/preview.gif)

ターミナルでは、点字の文字で描いた高さ2行の小さなもちが、ゆっくり数回跳ねては立ち止まって向きを変え、たまに長く進み続けます。Desktop アプリや VS Code では絵文字（🍡）で表示します。

右の数字の色は 50% 未満が緑、80% 未満が黄、それ以上が赤です。サブエージェントの分は数えません。

## 動く場所

Claude Code のターミナル版、Desktop アプリの Code タブ、VS Code 拡張（2.1.299 以降）。
Claude Code v2.1.287 以降が必要です。claude.ai のチャットやスマホの画面には出ません
（スマホから Remote Control で操作した場合は、Mac 側のターミナルに出ます）。

## インストール

Claude Code の中でこれを打ちます。

```
/plugin install context-mochi --marketplace jam006097/context-mochi
```

古い Claude Code では2回に分けます。

```
/plugin marketplace add jam006097/context-mochi
/plugin install context-mochi@context-mochi
```

入れたら `/reload-plugins` か、Claude Code を起動し直します。何か話しかけると、最初の返事のあとからもちが出ます。

設定を変えるときは `/plugin configure context-mochi@context-mochi`、消すときはこれです。

```
/plugin uninstall context-mochi@context-mochi
/plugin marketplace remove context-mochi
```

## 前の名前（context-zombies）から移るとき

前の名前で入れていた人は、古いほうを消してから入れ直します。

```
/plugin uninstall context-zombies@context-zombies
/plugin marketplace remove context-zombies
/plugin install context-mochi --marketplace jam006097/context-mochi
```

## 手元のコードで試す

```bash
git clone https://github.com/jam006097/context-mochi.git
claude --plugin-dir ./context-mochi
```

Claude Code なしで動きだけ見たいときは、truecolor 対応のターミナルでこれを動かします。

```bash
node scripts/preview.mjs        # 0% から 100% まで埋まっていく
node scripts/preview.mjs 0.6    # 60% のまま
```

## 設定

| 項目 | 既定値 | 意味 |
| :- | :- | :- |
| `full_at_tokens` | 0 | 100% とみなすトークン数。0 ならモデルのコンテキストの大きさ（200k や 1M）に合わせ、ステータスラインと同じ%になります |
| `max_mochi` | 12 | 100% のときのもちの数 |

## テスト

```bash
node --test tests/unit/*.spec.mjs   # 数やアニメの計算（どこでも動く）
claude plugin test                  # mod としての動き（mod が動く環境で）
claude plugin validate .
```

## ライセンス

MIT
