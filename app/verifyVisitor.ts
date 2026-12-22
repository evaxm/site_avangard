type SmartCaptcha = {
  render: (element: HTMLElement, options: {
    sitekey: string;
    invisible: boolean;
    callback: (token: string) => void;
  }) => number;
  execute: (id: number) => void;
  destroy: (id: number) => void;
};

declare global {
  interface Window {
    smartCaptcha?: SmartCaptcha;
    onInquiryCaptchaLoad?: () => void;
  }
}

const verificationError = "Не удалось проверить отправку. Повторите попытку или позвоните нам.";

async function loadWidget(): Promise<SmartCaptcha> {
  if (window.smartCaptcha) return window.smartCaptcha;
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      script.remove();
      reject(new Error(verificationError));
    };
    const timeout = window.setTimeout(fail, 12000);
    window.onInquiryCaptchaLoad = () => {
      window.clearTimeout(timeout);
      if (window.smartCaptcha) resolve(window.smartCaptcha);
      else fail();
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      fail();
    };
    script.src = "https://smartcaptcha.cloud.yandex.ru/captcha.js?render=onload&onload=onInquiryCaptchaLoad";
    document.head.appendChild(script);
  });
}

export async function verifyVisitor(container: HTMLElement, sitekey: string) {
  const api = await loadWidget();
  let id: number | undefined;
  let timeout: number | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      timeout = window.setTimeout(() => reject(new Error(verificationError)), 120000);
      id = api.render(container, {
        sitekey,
        invisible: true,
        callback: token => token ? resolve(token) : reject(new Error(verificationError)),
      });
      api.execute(id);
    });
  } finally {
    window.clearTimeout(timeout);
    if (id !== undefined) api.destroy(id);
  }
}
