const DISPOSE_KEY = Symbol.for("seisho-study.design-inspector.dispose");

type GlobalWithInspector = typeof globalThis & {
  [DISPOSE_KEY]?: () => void;
};

type HotModule = {
  dispose: (cb: () => void) => void;
};

const getPageKey = () => {
  const ed = new URLSearchParams(window.location.search).get("ed");
  return ed === "meiji" || ed === "taisho"
    ? `${window.location.pathname}?ed=${ed}`
    : window.location.pathname;
};

const notifyRoute = () => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("design-inspector:route"));
};

if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
  const g = globalThis as GlobalWithInspector;
  g[DISPOSE_KEY]?.();

  let disposed = false;
  let teardown: (() => void) | null = null;
  let domReadyListener: (() => void) | null = null;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (domReadyListener) {
      document.removeEventListener("DOMContentLoaded", domReadyListener);
      domReadyListener = null;
    }
    teardown?.();
    teardown = null;
    if (g[DISPOSE_KEY] === dispose) {
      delete g[DISPOSE_KEY];
    }
  };

  g[DISPOSE_KEY] = dispose;

  const mount = () => {
    if (disposed) return;
    void import("./index.js").then(({ install }) => {
      if (disposed) return;
      teardown = install({
        project: "seisho-study",
        scss: false,
        page: getPageKey,
      });
    });
  };

  if (document.readyState === "loading") {
    domReadyListener = () => {
      domReadyListener = null;
      mount();
    };
    document.addEventListener("DOMContentLoaded", domReadyListener, {
      once: true,
    });
  } else {
    mount();
  }

  const hot = (import.meta as ImportMeta & { hot?: HotModule }).hot;
  hot?.dispose(dispose);
}

export function onRouterTransitionStart() {
  if (process.env.NODE_ENV !== "development" || typeof window === "undefined") {
    return;
  }
  notifyRoute();
  requestAnimationFrame(notifyRoute);
}
