import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${pathname}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the home page with service and construction images", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Защита объектов от БПЛА и защитные сетки \| Авангард<\/title>/i);
  assert.match(html, /rel="canonical" href="https:\/\/bpla-zok\.ru\/"/i);
  assert.match(html, /rel="manifest" href="https:\/\/bpla-zok\.ru\/site\.webmanifest"/i);
  assert.match(html, /rel="icon" href="https:\/\/bpla-zok\.ru\/favicon\.svg" type="image\/svg\+xml"/i);
  assert.match(html, /rel="apple-touch-icon" href="https:\/\/bpla-zok\.ru\/apple-touch-icon\.png" sizes="180x180" type="image\/png"/i);
  assert.match(
    html,
    /property="og:image" content="https:\/\/bpla-zok\.ru\/hero-protected-facility-optimized\.jpg\?v=20260928"/i,
  );
  assert.match(html, /name="googlebot" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"/i);
  assert.match(html, /type="application\/ld\+json"/i);
  assert.match(html, /https:\/\/bpla-zok\.ru\/#organization/i);
  assert.match(html, /https:\/\/bpla-zok\.ru\/#anti-uav-protection-service/i);
  assert.match(html, /"@type":"FAQPage"/i);
  assert.match(html, /Вопросы о защитных сетках и ЗОК/);
  assert.match(html, /Что входит в систему защиты объекта от БПЛА/);
  assert.match(html, /Инженерная система <span>защиты объектов от БПЛА<\/span>/);
  assert.match(html, /src="\/brand-logo\.png"/);
  assert.match(html, /<a class="mail-pill" href="mailto:86\.avangard@bk\.ru">86\.avangard@bk\.ru<\/a>/);
  assert.doesNotMatch(html, /\/_vinext\/image/);
  assert.match(html, /<a class="contact-email" href="mailto:86\.avangard@bk\.ru">86\.avangard@bk\.ru<\/a>/);
  assert.match(html, /href="tel:\+79825582286">8 982 558 22 86<\/a>/);
  assert.doesNotMatch(html, /evaa86@list\.ru|\+7 \(995\) 493-37-70|79954933770/);
  assert.match(html, />Ханты-Мансийск<\/span><svg[^>]*class="arrow-up-right/);
  assert.match(html, /<form[^>]*class="proposal-form"[^>]*action="\/api\/inquiry\.php"/);
  assert.match(html, /name="Имя"/);
  assert.match(html, /name="Телефон"/);
  assert.match(html, /name="Почта"/);
  assert.match(html, /name="Город"/);
  assert.match(html, /<input(?=[^>]*type="checkbox")(?=[^>]*name="Согласие на обработку персональных данных")(?=[^>]*required)[^>]*>/);
  assert.match(html, /href="\/policy\/"/);
  assert.match(html, /Я ознакомлен\(а\) с/);
  assert.match(html, /Получить КП/);
  assert.match(html, /name="website"/);
  assert.match(html, /<select(?=[^>]*name="facility")(?=[^>]*required)[^>]*>/);
  assert.match(html, /Что нужно защитить от БПЛА/);
  const guard = await readFile(new URL("../server/inquiry-guard.php", import.meta.url), "utf8");
  for (const [, key, title] of html.matchAll(/<option value="([a-z]+)">([^<]+)<\/option>/g)) {
    assert.ok(guard.includes(`'${key}' => '${title}'`));
  }
  assert.match(html, /class="phone-input"[^>]*pattern=/);
  assert.match(html, /placeholder="\+7 \(___\) ___-__-__"/);
  assert.doesNotMatch(html, /Формат: \+7 900 000-00-00/);
  assert.doesNotMatch(html, /3d_pechat_86|Промышленная, 19|На связи · до 18:00/i);
  assert.match(html, /Обследование объекта/);
  assert.match(html, /Проектирование/);
  assert.match(html, /Изготовление и монтаж/);
  assert.match(html, /Сопровождение/);
  assert.match(html, /alt="Инженеры обследуют промышленный объект и изучают его документацию"/);
  assert.match(html, /alt="Проект защитной сетчатой конструкции для промышленного оборудования"/);
  assert.match(html, /alt="Монтаж защитной сетчатой конструкции на промышленном объекте"/);
  assert.match(html, /alt="Инженеры проверяют установленную защитную конструкцию на объекте"/);
  assert.match(html, /Конструкция системы защитной сетки/);
  assert.match(html, /alt="Схема основных элементов системы защитной сетки"/);
  assert.match(html, /alt="Схема размещения защитной сетки вокруг группы промышленных ёмкостей"/);
  assert.match(html, /alt="Промышленная площадка с резервуарами под защитной сетчатой конструкцией"/);
  assert.match(html, /alt="Установленная защитная сетчатая конструкция, второй ракурс"/);
  assert.match(html, /data-lightbox-src="\/construction\/system-overview-optimized\.jpg"/);
  assert.match(html, /data-lightbox-src="\/construction\/system-layout-optimized\.jpg"/);
  assert.match(html, /data-lightbox-src="\/construction\/net-view-01-optimized\.jpg"/);
  assert.match(html, /data-lightbox-src="\/construction\/net-view-02-optimized\.jpg"/);
  assert.doesNotMatch(html, /target="_blank"[^>]*href="\/construction\//);
  assert.match(html, /Анимация поэтапной сборки защитной конструкции вокруг объекта/);
  assert.match(html, /Фундаментные блоки/);
  assert.match(html, /Решётчатые опоры/);
  assert.match(html, /Силовые тросы/);
  assert.match(html, /Контур замкнут · объект защищён/);
  assert.match(html, /Анимация: БПЛА подлетает к защитной сетке и останавливается при касании/);
  assert.match(html, /Беспилотный аппарат/);
  assert.match(html, /Защищаемый объект/);
  assert.match(html, /БПЛА → касание сетки → остановка/);
  assert.match(html, /Объект успешно защищён/);
  assert.match(html, /class="machine" data-animate-on-view="true"/);
  assert.match(html, /class="assembly-demo" data-animate-on-view="true"/);
  assert.doesNotMatch(html, /Открыть крупнее/);
  assert.match(html, /href="\/solutions\/"[^>]*>Отраслевые решения/);
  assert.doesNotMatch(html, /<nav[^>]*>[\s\S]*?>Документы<\/a>[\s\S]*?<\/nav>/);
  assert.doesNotMatch(html, /<section class="object-scope"/);
  assert.doesNotMatch(html, /Компетенции на стыке инженерных дисциплин/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|Building your site/i);
});

test("serves industry solutions as a separate page", async () => {
  const response = await render("/solutions");
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(html, /<title>Отраслевые решения для защиты объектов от БПЛА \| Авангард<\/title>/i);
  assert.match(html, /rel="canonical" href="https:\/\/bpla-zok\.ru\/solutions\/"/i);
  assert.match(html, /href="\/solutions\/" aria-current="page">Отраслевые решения/);
  assert.doesNotMatch(html, /<nav[^>]*>[\s\S]*?>Документы<\/a>[\s\S]*?<\/nav>/);
  assert.match(html, /Защитные ограждающие конструкции \(ЗОК\) для промышленных и/);
  assert.match(html, /Объекты ТЭК/);
  assert.match(html, /Атомная энергетика/);
  assert.match(html, /Транспортная инфраструктура/);
  assert.match(html, /Инфраструктура жизнеобеспечения/);
  assert.match(html, /Газораспределительные станции \(ГРС\)/);
  assert.match(html, /alt="Резервуарный парк под защитной сетчатой конструкцией"/);
  assert.match(html, /alt="Электрическая подстанция под защитной сетчатой конструкцией"/);
  assert.match(html, /alt="Объект связи и обработки данных под защитной сетчатой конструкцией"/);
  assert.match(html, /alt="Промышленное оборудование под защитной сетчатой конструкцией"/);
  assert.match(html, /alt="Объект атомной энергетики под защитной сетчатой конструкцией"/);
  assert.match(html, /alt="Железнодорожная инфраструктура под защитной сетчатой конструкцией"/);
  assert.match(html, /alt="Объект государственной инфраструктуры под защитной сетчатой конструкцией"/);
  assert.match(html, /alt="Объект инфраструктуры жизнеобеспечения под защитной сетчатой конструкцией"/);
});

test("serves focused search landing pages with unique metadata and structured data", async () => {
  const pages = [
    {
      path: "/zok-ot-bpla",
      title: "ЗОК от БПЛА — защитные ограждающие конструкции",
      canonical: "zok-ot-bpla",
      heading: "Защитные ограждающие конструкции (ЗОК) от БПЛА",
    },
    {
      path: "/zashchitnye-setki-ot-bpla",
      title: "Защитные сетки от БПЛА и дронов для объектов",
      canonical: "zashchitnye-setki-ot-bpla",
      heading: "Защитные сетки от БПЛА и дронов для промышленных объектов",
    },
    {
      path: "/proektirovanie-zok",
      title: "Проектирование ЗОК от БПЛА — расчёты и документация",
      canonical: "proektirovanie-zok",
      heading: "Проектирование защитных конструкций от БПЛА",
    },
  ];

  for (const page of pages) {
    const response = await render(page.path);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, new RegExp(`<title>${page.title} \\| Авангард<\\/title>`, "i"));
    assert.match(html, new RegExp(`rel="canonical" href="https:\\/\\/bpla-zok\\.ru\\/${page.canonical}\\/"`, "i"));
    assert.ok(html.includes(page.heading));
    assert.match(html, /"@type":"BreadcrumbList"/);
    assert.match(html, /"@type":"Service"/);
    assert.match(html, /"@type":"FAQPage"/);
    const relatedPaths = [
      "/zok-ot-bpla/",
      "/zashchitnye-setki-ot-bpla/",
      "/proektirovanie-zok/",
    ].filter((path) => path !== `${page.path}/`);
    for (const path of relatedPaths) {
      assert.ok(html.includes(`href="${path}"`));
    }
  }
});

test("uses viewport-triggered technical animations on the protective-net and design landing pages", async () => {
  const nets = await (await render("/zashchitnye-setki-ot-bpla")).text();
  assert.match(nets, /class="seo-visual seo-visual-net" data-animate-on-view="true"/);
  assert.match(nets, /БПЛА/);
  assert.match(nets, /ЗАЩИТНАЯ СЕТКА/);
  assert.match(nets, /КОНТУР УДЕРЖИВАЕТ ВОЗДЕЙСТВИЕ/);
  assert.doesNotMatch(nets, /class="seo-hero-media"/);

  const design = await (await render("/proektirovanie-zok")).text();
  assert.match(design, /class="seo-visual seo-visual-blueprint" data-animate-on-view="true"/);
  assert.match(design, /ПРОЛЁТ \/ РАСЧЁТ/);
  assert.match(design, /РАБОЧАЯ МОДЕЛЬ ГОТОВА/);
  assert.doesNotMatch(design, /class="seo-hero-media"/);
});

test("uses vector arrows instead of platform emoji glyphs", async () => {
  const home = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const about = await readFile(new URL("../app/about/page.tsx", import.meta.url), "utf8");

  assert.match(home, /<ArrowUpRightIcon\s*\/>/);
  assert.match(about, /<ArrowUpRightIcon\s*\/>/);
  assert.doesNotMatch(home, /↗/);
  assert.doesNotMatch(about, /↗/);
});

test("serves the personal data policy for this site", async () => {
  const response = await render("/policy");
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(html, /Политика обработки персональных данных/);
  assert.match(html, /class="policy-content"/);
  assert.match(html, /Редакция от 28 сентября 2026 года/);
  assert.match(html, /Telegram в закрытый служебный чат Оператора/);
  assert.match(html, /86\.avangard@bk\.ru/);
  assert.match(html, /8 982 558 22 86/);
  assert.match(html, /name="robots" content="noindex, follow"/i);
  assert.doesNotMatch(html, /ab-guard\.ru/);
});

test("uses unique canonical metadata for the company page", async () => {
  const response = await render("/about");
  assert.equal(response.status, 200);

  const html = await response.text();
  assert.match(html, /<title>О компании \| Авангард<\/title>/i);
  assert.match(html, /rel="canonical" href="https:\/\/bpla-zok\.ru\/about\/"/i);
  assert.match(html, /Жилой комплекс из 5 домов — 54 тыс\. м² жилого фонда со встроенным детским садом в рамках КРТ/);
  assert.match(html, /Жилой дом с офисными помещениями на 8700 м²/);
  assert.match(html, /technology-center-01\.jpg/);
  assert.match(html, /technology-center-02\.jpg/);
  assert.match(html, /technology-center-03\.jpg/);
  assert.match(html, /Благоустройство микрорайона в рамках КРТ/);
  assert.match(html, /Отделка мест общего пользования/);
  assert.match(html, />Промышленный парк</);
  assert.doesNotMatch(html, /Северин|Долина ручьёв|Импульс/);
});

test("ships search-engine, favicon, and server support files", async () => {
  const [robots, sitemap, manifest, htaccess, missingPage] = await Promise.all([
    readFile(new URL("../public/robots.txt", import.meta.url), "utf8"),
    readFile(new URL("../public/sitemap.xml", import.meta.url), "utf8"),
    readFile(new URL("../public/site.webmanifest", import.meta.url), "utf8"),
    readFile(new URL("../public/.htaccess", import.meta.url), "utf8"),
    readFile(new URL("../public/404.html", import.meta.url), "utf8"),
  ]);

  assert.match(robots, /Sitemap: https:\/\/bpla-zok\.ru\/sitemap\.xml/);
  assert.match(sitemap, /<loc>https:\/\/bpla-zok\.ru\/solutions\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/bpla-zok\.ru\/zok-ot-bpla\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/bpla-zok\.ru\/zashchitnye-setki-ot-bpla\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/bpla-zok\.ru\/proektirovanie-zok\/<\/loc>/);
  assert.match(sitemap, /<lastmod>2026-10-05<\/lastmod>/);
  assert.doesNotMatch(sitemap, /\/policy/);
  assert.equal(JSON.parse(manifest).name, "Авангард — защита объектов от БПЛА");
  for (const icon of ["favicon.ico", "favicon-32x32.png", "favicon-48x48.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png"]) {
    await access(new URL(`../public/${icon}`, import.meta.url));
  }
  assert.match(htaccess, /ErrorDocument 404 \/404\.html/);
  assert.match(missingPage, /<meta name="robots" content="noindex, follow">/);
});

test("REG.RU deployment includes every indexable route", async () => {
  const script = await readFile(new URL("../scripts/prepare-reg-ru-deploy.mjs", import.meta.url), "utf8");

  for (const route of [
    "/about",
    "/solutions",
    "/zok-ot-bpla",
    "/zashchitnye-setki-ot-bpla",
    "/proektirovanie-zok",
  ]) {
    assert.ok(script.includes(`"${route}"`), `${route} is missing from the REG.RU deployment`);
  }
});

test("handles Telegram group migrations without exposing credentials", async () => {
  const handler = await readFile(new URL("../server/inquiry.php", import.meta.url), "utf8");

  assert.match(handler, /migrate_to_chat_id/);
  assert.match(handler, /persist_migrated_chat_id/);
  assert.doesNotMatch(handler, /8675090069:AA/);
});

test("includes the supplied image assets", async () => {
  const assets = [
    "public/services/audit-optimized.jpg",
    "public/services/project-optimized.jpg",
    "public/services/build-optimized.jpg",
    "public/services/service-optimized.jpg",
    "public/brand-logo.png",
    "public/og.jpg",
    "public/hero-protected-facility-optimized.jpg",
    "public/about-hero-optimized.jpg",
    "public/company/technology-center-01.jpg",
    "public/company/technology-center-02.jpg",
    "public/company/technology-center-03.jpg",
    "public/construction/system-overview-optimized.jpg",
    "public/construction/system-layout-optimized.jpg",
    "public/construction/net-view-01-optimized.jpg",
    "public/construction/net-view-02-optimized.jpg",
    "public/objects/tek-optimized.jpg",
    "public/objects/energy-optimized.jpg",
    "public/objects/communications-optimized.jpg",
    "public/objects/industrial-optimized.jpg",
    "public/objects/nuclear-optimized.jpg",
    "public/objects/transport-optimized.jpg",
    "public/objects/government-optimized.jpg",
    "public/objects/lifesupport-optimized.jpg",
  ];

  await Promise.all(
    assets.map((asset) =>
      access(new URL(`../${asset}`, import.meta.url)),
    ),
  );
});

test("uses the protected-facility hero for social link previews", async () => {
  const response = await render("/");
  const html = await response.text();

  assert.match(
    html,
    /property="og:image" content="https:\/\/bpla-zok\.ru\/hero-protected-facility-optimized\.jpg\?v=20260928"/,
  );
  assert.doesNotMatch(html, /property="og:image" content="[^"]*\/og\.jpg"/);
});

test("keeps the construction diagram at its content height", async () => {
  const css = await readFile(
    new URL("../app/globals.css", import.meta.url),
    "utf8",
  );

  assert.match(
    css,
    /\.construction-card\.diagram\s*\{[^}]*align-self:\s*start;/,
  );
});

test("keeps anchor navigation immediately scrollable", async () => {
  const css = await readFile(
    new URL("../app/globals.css", import.meta.url),
    "utf8",
  );

  assert.match(css, /html\s*\{[^}]*scroll-behavior:\s*auto;/);
  assert.match(css, /html\s*\{[^}]*overflow-y:\s*scroll;/);
  assert.match(css, /html\s*\{[^}]*min-height:\s*100%;/);
  assert.match(css, /body\s*\{[^}]*min-height:\s*100%;/);
  assert.doesNotMatch(css, /html\s*\{[^}]*scroll-behavior:\s*smooth;/);
  assert.doesNotMatch(css, /body\s*\{[^}]*overflow-x:/);
  assert.doesNotMatch(css, /main\s*\{[^}]*overflow-x:/);

  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const navigation = await readFile(
    new URL("../app/AnchorNavigation.tsx", import.meta.url),
    "utf8",
  );

  assert.match(page, /<AnchorNavigation\s*\/>/);
  assert.match(navigation, /event\.preventDefault\(\)/);
  assert.match(navigation, /history\.replaceState/);
  assert.match(navigation, /window\.scrollTo/);
  assert.doesNotMatch(navigation, /location\.hash\s*=/);
});
