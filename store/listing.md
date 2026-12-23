# Chrome Web Store listing

Copy these into the [developer dashboard](https://chrome.google.com/webstore/devconsole).

## Store listing tab

**Title and summary:** taken from `extension/manifest.json`.

**Description:**

> Fall asleep to a show without waking up five episodes later.
>
> Streaming Bedtime pauses Netflix, Disney+ and Prime Video after the time you choose. It can also skip intros and recaps for you.
>
> SLEEP TIMER
> • Pick 15, 30, 45 or 60 minutes, or type any number up to 600
> • A message warns you before the end, so you can add 15 minutes or turn the timer off
> • The next episode is kept from starting by itself for a minute after the timer stops
>
> SKIPPING
> • Skip intros, recaps, or both. Both are off until you turn them on
> • Rewind into something that was skipped and it plays
>
> PRIVATE
> • No account, tracking or ads
> • Your settings stay on your device
> • Works only on the three streaming sites
>
> GOOD TO KNOW
> • If a site keeps restarting the video after the timer ends, the extension opens ecosia.org in that tab as a last resort. We earn nothing from this
> • Prime Video works on primevideo.com, not on Amazon's shopping sites
> • On Disney+ and Prime Video, skipping works in English, Italian and French
>
> Free and open source: https://github.com/rcocetta/chrome-video-streaming-manager
>
> This is an independent project. It is not affiliated with or endorsed by Netflix, Disney, Amazon or Ecosia. Their names are trademarks of their owners and only describe where the extension works.

**Category:** Entertainment, or the closest one offered

**Language:** English

**Store icon:** `extension/icons/128.png`

**Screenshots:** `screenshot-1.png`, `screenshot-2.png`, `screenshot-3.png`

**Small promo tile:** `promo-440x280.png`

**Homepage URL:** https://github.com/rcocetta/chrome-video-streaming-manager

**Support URL:** https://github.com/rcocetta/chrome-video-streaming-manager/issues

## Privacy tab

**Single purpose:**

> Controls playback on Netflix, Disney+ and Prime Video for bedtime viewing: it pauses the video when a sleep timer ends and, if chosen, presses the site's own skip intro and skip recap buttons.

**storage:**

> Remembers the user's timer length, skip choices and the running timer on their device.

**alarms:**

> Ends the sleep timer on time and updates the minutes shown on the icon, even when the popup is closed.

**scripting:**

> Connects the extension's own packaged script to streaming tabs that were already open when it was installed or updated, so the timer can pause them too.

**Host permissions:**

> Needed on netflix.com, disneyplus.com and primevideo.com to find the video player, pause it, show the timer's warning and press the site's skip buttons. No other site is accessed.

**Remote code:** No. All code is in the package.

**Data usage:** Nothing leaves the device, so no data type is collected. Read the wording beside the boxes before leaving them empty, then tick the certifications if you agree with them.

**Privacy policy URL:** https://github.com/rcocetta/chrome-video-streaming-manager/blob/main/PRIVACY.md

## Notes for the reviewer

> The timer can be tried with any free video or trailer playing on one of the three sites, if available: click the icon, enter 1 minute and start. A warning appears after 30 seconds and the video pauses at the end. Skipping needs an episode where the site itself shows a skip button.
