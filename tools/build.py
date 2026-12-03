# Builds static language pages (ru/, th/, zh/) + SEO tags for Phuket Elite Care site.
# Usage: python -I build.py <site_dir>
import json, re, sys, os, datetime
from bs4 import BeautifulSoup

SITE = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = "https://elitecare.co.th"
LANGS = ["en", "ru", "th", "zh"]
HREFLANG = {"en": "en", "ru": "ru", "th": "th", "zh": "zh-Hans"}
HTMLLANG = {"en": "en", "ru": "ru", "th": "th", "zh": "zh-CN"}
OGLOC = {"en": "en_US", "ru": "ru_RU", "th": "th_TH", "zh": "zh_CN"}
WA = "https://wa.me/66660748105"
D = json.load(open(os.path.join(HERE, "dicts.json"), encoding="utf8"))

RENO_DESC = {
    "en": None,  # keep the hand-written EN description in the page
    "ru": "Ремонт и реновация вилл на Пхукете своими бригадами под контролем инженера. Бесплатный выезд, письменная смета, 3D-модель при необходимости, фотоотчёт на каждом этапе.",
    "th": "รับรีโนเวทและซ่อมแซมวิลล่าในภูเก็ต โดยทีมช่างของเราภายใต้การดูแลของวิศวกร สำรวจหน้างานฟรี ใบเสนอราคาเป็นลายลักษณ์อักษร มีรายงานภาพถ่ายทุกขั้นตอน",
    "zh": "普吉岛别墅翻新与维修，由自有施工团队在工程师监督下完成。免费上门勘察，书面报价，必要时提供3D模型，每个阶段都有照片报告。",
}
RENO_OG = {
    "ru": ("Ремонт вилл на Пхукете под контролем инженера", "Свои бригады, инженер на каждом объекте, письменная смета до начала работ."),
    "th": ("รีโนเวทวิลล่าในภูเก็ต ดูแลโดยวิศวกร", "ทีมช่างของเราเอง วิศวกรดูแลทุกงาน ใบเสนอราคาก่อนเริ่มงาน"),
    "zh": ("普吉岛别墅翻新，工程师全程把控", "自有团队，每个项目都有工程师，开工前提供书面报价。"),
}

PAGES = [("index.html", "index", ""), ("renovation.html", "reno", "renovation.html")]


def url_for(lang, path):
    return BASE + "/" + ("" if lang == "en" else lang + "/") + path


def fix_path(v):
    if not v or re.match(r"^(https?:|mailto:|tel:|data:|#|/|\.\./)", v):
        return v
    core = v.split("?")[0].split("#")[0]
    if core in ("", "./", "index.html", "renovation.html"):
        return v
    return "../" + v  # assets, css, js, privacy.html


def localize_paths(soup):
    for tag in soup.find_all(True):
        for a in ("src", "href"):
            if tag.has_attr(a):
                tag[a] = fix_path(tag[a])
        if tag.has_attr("srcset"):
            tag["srcset"] = ", ".join(
                " ".join([fix_path(p.strip().split(" ")[0])] + p.strip().split(" ")[1:])
                for p in tag["srcset"].split(","))
        if tag.has_attr("style"):
            tag["style"] = re.sub(r"url\((?!['\"]?(?:https?:|data:|/|\.\./))(['\"]?)", r"url(\1../", tag["style"])
    for st in soup.find_all("style"):
        if st.string:
            st.string = re.sub(r"url\((?!['\"]?(?:https?:|data:|/|\.\./))(['\"]?)", r"url(\1../", st.string)


def translate_index(soup, L):
    d, en = D["index"][L], D["index"]["en"]
    t = lambda k: d.get(k) or en.get(k) or k
    for el in soup.select("[data-i18n]"):
        el.string = t(el["data-i18n"])
    for el in soup.select("[data-i18n-attr]"):
        for pair in el["data-i18n-attr"].split(","):
            a, k = [x.strip() for x in pair.split(":")]
            el[a] = t(k)
    from urllib.parse import quote
    for cid, key in (("pkg-cta", "wa.package"), ("reno-cta", "wa.portfolio")):
        el = soup.find(id=cid)
        if el:
            el["href"] = WA + "?text=" + quote(t(key))
    return t("meta.title"), t("meta.description")


def translate_reno(soup, L):
    d, en = D["reno"][L], D["reno"]["en"]
    from urllib.parse import quote
    for el in soup.select("[data-t]"):
        if d.get(el["data-t"]):
            el.string = d[el["data-t"]]
    for el in soup.select("[data-t-html]"):
        k = el["data-t-html"]
        if d.get(k):
            el.clear()
            el.append(BeautifulSoup(d[k], "html.parser"))
    for a in soup.select("a.wa"):
        a["href"] = WA + "?text=" + quote(d.get("wa") or en["wa"])
    for b in soup.select(".langs button"):
        b["aria-pressed"] = "true" if b.get("data-lang") == L else "false"
    title = d.get("title") or en["title"]
    md = soup.find("meta", attrs={"name": "description"})
    if RENO_DESC.get(L) and md:
        md["content"] = RENO_DESC[L]
    if L in RENO_OG:
        for p, v in zip(("og:title", "og:description"), RENO_OG[L]):
            m = soup.find("meta", attrs={"property": p})
            if m:
                m["content"] = v
    return title, (md["content"] if md else "")


def local_business(L, desc):
    return {
        "@context": "https://schema.org",
        "@type": "HomeAndConstructionBusiness",
        "@id": BASE + "/#business",
        "name": "Phuket Elite Care",
        "legalName": "Phuket Elite Care Property Maintenance Co., Ltd.",
        "url": url_for(L, ""),
        "logo": BASE + "/assets/images/logo-sm.png",
        "image": BASE + "/assets/images/og-cover.jpg",
        "description": desc,
        "telephone": "+66654191993",
        "email": "service@elitecare.co.th",
        "address": {"@type": "PostalAddress", "streetAddress": "248/6 Moo 3, Srisoonthorn Rd",
                    "addressLocality": "Thalang", "addressRegion": "Phuket", "postalCode": "83110",
                    "addressCountry": "TH"},
        "areaServed": {"@type": "Place", "name": "Phuket"},
        "taxID": "0835567033331",
        "priceRange": "฿฿",
        "sameAs": ["https://instagram.com/elitecare_phuket1", "https://t.me/elitecare_phuket",
                   "https://maps.app.goo.gl/JwiWWraCebza6fqK9"],
    }


def seo_head(soup, L, path, kind, title, desc):
    head = soup.head
    for el in head.select("[data-seo]"):
        el.decompose()
    for el in head.find_all("link", rel=lambda r: r and ("canonical" in r or "alternate" in r)):
        el.decompose()
    for p in ("og:url", "og:locale"):
        for el in head.find_all("meta", attrs={"property": p}):
            el.decompose()
    for el in head.find_all("meta", attrs={"property": "og:image"}):
        el["content"] = BASE + "/assets/images/og-cover.jpg"
    if head.title:
        head.title.string = title
    new = []
    def add(tag, **attrs):
        t = soup.new_tag(tag, attrs={**attrs, "data-seo": "1"})
        new.append(t)
        return t
    add("link", rel="canonical", href=url_for(L, path))
    for x in LANGS:
        add("link", rel="alternate", hreflang=HREFLANG[x], href=url_for(x, path))
    add("link", rel="alternate", hreflang="x-default", href=url_for("en", path))
    add("meta", property="og:url", content=url_for(L, path))
    add("meta", property="og:locale", content=OGLOC[L])
    if kind == "index":
        s = add("script", type="application/ld+json")
        s.string = json.dumps(local_business(L, desc), ensure_ascii=False)
    anchor = head.find("meta", attrs={"name": "description"}) or head.title
    for t in reversed(new):
        anchor.insert_after(t)
        anchor.insert_after("\n")


def build():
    out = []
    for fname, kind, path in PAGES:
        src = open(os.path.join(SITE, fname), encoding="utf8").read()
        for L in LANGS:
            soup = BeautifulSoup(src, "html.parser")
            title, desc = (translate_index if kind == "index" else translate_reno)(soup, L)
            soup.html["lang"] = HTMLLANG[L]
            soup.html["data-page-lang"] = L
            if kind == "index":
                soup.html["data-lang"] = L
            seo_head(soup, L, path, kind, title, desc)
            if L != "en":
                localize_paths(soup)
                os.makedirs(os.path.join(SITE, L), exist_ok=True)
                dest = os.path.join(SITE, L, fname)
            else:
                dest = os.path.join(SITE, fname)
            open(dest, "w", encoding="utf8").write(str(soup))
            out.append(url_for(L, path))
    # privacy: canonical + description only
    p = os.path.join(SITE, "privacy.html")
    soup = BeautifulSoup(open(p, encoding="utf8").read(), "html.parser")
    for el in soup.head.select("[data-seo]"):
        el.decompose()
    for tag, attrs in (("link", {"rel": "canonical", "href": BASE + "/privacy.html"}),
                       ("meta", {"name": "description", "content": "Privacy policy of Phuket Elite Care Property Maintenance Co., Ltd. under Thailand's PDPA. English, Русский, ไทย, 中文."})):
        t = soup.new_tag(tag, attrs={**attrs, "data-seo": "1"})
        soup.head.title.insert_after(t)
    open(p, "w", encoding="utf8").write(str(soup))
    # sitemap, robots, CNAME
    today = datetime.date.today().isoformat()
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for fname, kind, path in PAGES:
        for L in LANGS:
            sm.append(f"  <url><loc>{url_for(L, path)}</loc><lastmod>{today}</lastmod>")
            for x in LANGS:
                sm.append(f'    <xhtml:link rel="alternate" hreflang="{HREFLANG[x]}" href="{url_for(x, path)}"/>')
            sm.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{url_for("en", path)}"/>')
            sm.append("  </url>")
    sm.append(f"  <url><loc>{BASE}/privacy.html</loc><lastmod>{today}</lastmod></url>")
    sm.append("</urlset>")
    open(os.path.join(SITE, "sitemap.xml"), "w", encoding="utf8").write("\n".join(sm) + "\n")
    open(os.path.join(SITE, "robots.txt"), "w", encoding="utf8").write(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}/sitemap.xml\n")
    open(os.path.join(SITE, "CNAME"), "w", encoding="utf8").write("elitecare.co.th\n")
    print("\n".join(out))


build()
