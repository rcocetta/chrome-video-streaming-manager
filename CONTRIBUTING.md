# Contributing

## Reporting a problem

[Open an issue](https://github.com/rcocetta/chrome-video-streaming-manager/issues) with the streaming site, the language you use it in, your Chrome version, and what happened. If skipping stopped working, the HTML of the skip button helps most: right-click it, choose **Inspect**, then copy the element. Leave out anything personal.

## Changing the code

1. Follow the setup under **Development** in the [README](README.md).
2. Keep the extension free of dependencies, network requests and extra permissions.
3. Add or adjust a test, then run `npm test`.
4. If you changed `extension/sites.js`, try it on the real site and say so in the pull request. The tests only use imitation pages.

Contributions are released under the [MIT License](LICENSE).
