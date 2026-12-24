// Names the server on the static loading landing before the bundle runs; no
// inline script or CSP exception needed. It is a classic script right after
// the landing's markup, not deferred, so it never waits behind the bundle.
// A bundle still loading after 8 s gets the same slow line as the app's
// landing. components/Landing.tsx takes over once the bundle runs.
// The landing speaks the language of the last load (src/i18n remembers it
// as nah:language), else the browser's. The markup says nothing before this
// script has chosen, so no other language shows first. The languages, their
// browser patterns and the texts match src/i18n/languages.ts and
// text/landing.ts and its locales; languages.test.tsx keeps them equal.
(() => {
  let language;
  try {
    language = localStorage.getItem("nah:language");
  } catch {
    /* Storage may be disabled. */
  }
  const english = {
    connecting: "Connecting to the server…",
    slow: "Connecting is taking longer than usual. Still waiting; you can leave the page open.",
  };
  const texts = {
    fi: {
      connecting: "Yhdistetään palvelimeen…",
      slow: "Yhdistäminen kestää tavallista pidempään. Odotetaan yhä; voit jättää sivun auki.",
    },
    "en-US": english,
    "en-GB": english,
    "zh-CN": {
      connecting: "正在连接服务器…",
      slow: "连接时间比平时长。仍在等待；你可以让此页面保持打开。",
    },
    "zh-TW": {
      connecting: "正在連線到伺服器…",
      slow: "連線時間比平常久。仍在等待中，你可以讓這個頁面保持開啟。",
    },
    ja: {
      connecting: "サーバーに接続しています…",
      slow: "接続に普段より時間がかかっています。引き続き待機しています。ページは開いたままで構いません。",
    },
  };
  if (language === "en") language = "en-GB";
  if (!Object.hasOwn(texts, language ?? "")) {
    const first = navigator.languages?.[0] || navigator.language || "";
    language = /^fi(-|$)/i.test(first)
      ? "fi"
      : /^en-GB(-|$)/i.test(first)
        ? "en-GB"
        : /^zh-(Hant|TW|HK|MO)(-|$)/i.test(first)
          ? "zh-TW"
          : /^zh(-|$)/i.test(first)
            ? "zh-CN"
            : /^ja(-|$)/i.test(first)
              ? "ja"
              : "en-US";
  }
  const text = texts[language];
  document.documentElement.lang = language;
  const say = document.querySelector(
    '.ah-landing[data-landing="static"] .ah-landing-say',
  );
  if (say) say.textContent = text.connecting;
  const server = document.getElementById("ah-landing-server");
  if (server) server.textContent = location.hostname;
  setTimeout(
    () => {
      const more = document.querySelector(
        '.ah-landing[data-landing="static"] .ah-landing-more',
      );
      if (!more?.isConnected || more.childElementCount) return;
      const line = document.createElement("p");
      line.textContent = text.slow;
      more.append(line);
    },
    Math.max(0, 8000 - performance.now()),
  );
})();
