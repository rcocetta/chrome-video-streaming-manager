# Streaming Bedtime

<img src="extension/icons/128.png" alt="" width="64">

A small Chrome extension for Netflix, Disney+ and Prime Video. It stops the video after the time you choose, and can skip intros and recaps for you.

It has no account, server or tracking. Your settings stay in your browser. See the [privacy policy](PRIVACY.md).

This is an independent project. It is not affiliated with or endorsed by Netflix, Disney, Amazon or Ecosia.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder.
4. Pin the moon icon to the toolbar so it's easy to reach.

**Microsoft Edge** works too: follow the same steps, but open `edge://extensions`. The automated tests pass in Edge 159 on Linux. It hasn't been tried there on the real streaming sites yet.

To update, pull the latest code and click the reload icon on the extension's card in `chrome://extensions`.

## Use

Click the moon icon.

**Sleep timer:** pick 15, 30, 45 or 60 minutes, or type any number up to 600, then click **Start timer**. The icon shows the minutes left.

- The timer runs on clock time, so it keeps counting while the video is paused.
- A warning appears over the video five minutes before the end, and again for the last minute. From there you can add 15 minutes, turn the timer off, or close the message. Timers under 10 minutes warn you halfway through.
- When time is up, the video pauses in every open Netflix, Disney+ and Prime Video tab. Click **Keep watching** or press play to carry on.
- For a minute after stopping, the next episode is kept from starting by itself.

**Skip intros** and **Skip recaps:** tick the ones you want. Both are off at first. If you rewind into something that was skipped, it plays.

## How it works

| File in `extension/` | What it does |
|---|---|
| `popup.*` | The menu behind the moon icon |
| `background.js` | Keeps the timer with Chrome's alarms and tells the tabs to stop |
| `content.js` | Runs on the streaming page: skips, pauses and resumes |
| `sites.js` | Knows where each site keeps its skip and pause buttons |
| `notice.js` | The message shown over the video |

Skipping presses the site's own skip button, so nothing is skipped if the site doesn't offer one.

If a site restarts the video after the timer ends, the extension keeps pausing it and also tries the site's own pause button. After 15 seconds without success it opens [Ecosia](https://www.ecosia.org) in that tab instead. It also does this if a tab is playing sound and can't be controlled. The menu then says why.

### Permissions

- **The three streaming sites:** to find the video and its buttons. It can't see any other site.
- **Storage:** to remember your settings and the timer.
- **Alarms:** to stop on time.
- **Scripting:** to connect to streaming tabs that were already open when the extension was installed or updated.

## Limits

- Prime Video works on `primevideo.com`, not on Amazon's shopping sites.
- On Disney+ and Prime Video, skipping depends on the button's wording. English, Italian and French are included.
- The timer can't wake a sleeping computer. If it ends during sleep, the video is paused once the computer wakes.

| Tried by hand, December 2026 | Result |
|---|---|
| Netflix | Works |
| Disney+ | Works |
| Prime Video, in English | Works |
| Italian and French buttons on Disney+ and Prime Video | Only tested on imitation pages |

## When something breaks

Streaming sites change their players now and then.

- **Skipping stopped working:** right-click the skip button, choose **Inspect**, and compare it with the names and wording in `extension/sites.js`. That is usually the only file to change.
- **Ecosia opened instead of pausing:** open the menu within 24 hours to see the reason.
- **Nothing happens at all:** reload the extension in `chrome://extensions`, then refresh the streaming tab.

## Development

There is no build step. The tests need Node.js 22 or later:

```sh
npm install
npx playwright install chromium
npm test
```

`npm run package` writes a zip of the extension to `dist/` (it needs Python 3).

The tests run the real extension in Chromium against imitation players and take about 30 seconds. Because they never contact the real sites, they can't tell you when one has changed. Set `CHROMIUM_PATH` to use a Chromium you already have.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

## Credits

The button names were worked out with help from other open-source extensions, mainly [AutoSkip](https://github.com/BBQWarrior/streaming-autoskip) (MIT). Its notice is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
