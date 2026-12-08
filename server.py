import concurrent.futures
import http.server
import json
import os
import re
import socketserver
import urllib.parse
import urllib.request
from datetime import datetime

PORT = 3000
ROOT = os.path.dirname(os.path.abspath(__file__))

PERIOD_MAP = {
    "today": "today",
    "week": "weekly",
    "weekly": "weekly",
    "month": "monthly",
    "monthly": "monthly",
    "yearly": "yearly",
    "total": "total",
}


def fetch_illusia_ranking(period="today", query="A Eternidade de Ana"):
    period = PERIOD_MAP.get(period, "today")
    month = datetime.now().strftime("%Y-%m")
    url = f"https://illusia.com.br/rankings/?type=originals&per_page=20&period={period}&month={month}&_={int(datetime.now().timestamp() * 1000)}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Cache-Control": "no-cache", "Pragma": "no-cache"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        html = resp.read().decode("utf-8", "ignore")

    items = []
    chunks = html.split('data-rank-position="')[1:]
    for chunk in chunks[:60]:
        pos_m = re.match(r'(\d+)"', chunk)
        if not pos_m:
            continue
        card_html = chunk[:5000]
        title_m = re.search(r'<a[^>]*href="([^"]+)"[^>]*class="[^"]*illusia-card__title-link[^"]*"[^>]*>\s*(.*?)\s*</a>', card_html, re.S)
        if not title_m:
            title_m = re.search(r'class="[^"]*illusia-card__title-link[^"]*"[^>]*href="([^"]+)"[^>]*>\s*(.*?)\s*</a>', card_html, re.S)
        if not title_m:
            continue
        score_m = re.search(r'class="illusia-card__score-ribbon"[^>]*>.*?</i>\s*([^<\s]+)', card_html, re.S)
        views_m = re.search(r'illusia-meta-item--rank-views"[^>]*>.*?</i>\s*(.*?)\s*</span>', card_html, re.S)
        views = re.sub(r"[\s\u200a]+", " ", views_m.group(1)).strip() if views_m else ""
        items.append({
            "rank": int(pos_m.group(1)),
            "title": re.sub(r"\s+", " ", title_m.group(2)).strip(),
            "url": title_m.group(1).strip(),
            "score": score_m.group(1).strip() if score_m else "",
            "views": views,
        })

    q_low = (query or "A Eternidade de Ana").strip().lower()
    idx = next((i for i, it in enumerate(items) if q_low in it["title"].lower()), None)
    match = items[idx] if idx is not None else None
    above = items[idx - 1] if (idx is not None and idx > 0) else None
    above3 = items[max(0, idx - 3):idx] if (idx is not None and idx > 0) else []
    below = items[idx + 1] if (idx is not None and idx + 1 < len(items)) else None
    return {
        "ok": True,
        "period": period,
        "sourceUrl": f"https://illusia.com.br/rankings/?type=originals&month={month}&per_page=20&period={period}",
        "query": query,
        "match": match,
        "above": above,
        "above3": above3,
        "below": below,
        "total": len(items),
        "fetchedAt": datetime.now().isoformat(timespec="seconds"),
    }


class AtelieHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/illusia-ranking":
            qs = urllib.parse.parse_qs(parsed.query)
            period = qs.get("period", ["today"])[0]
            query = qs.get("q", ["A Eternidade de Ana"])[0]
            try:
                if period == "all3":
                    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
                        futs = {p: ex.submit(fetch_illusia_ranking, p, query) for p in ("today", "monthly", "yearly")}
                        res = {p: f.result() for p, f in futs.items()}
                    data = {"ok": True, "periods": res}
                else:
                    data = fetch_illusia_ranking(period, query)
                body = json.dumps(data, ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
            except Exception as exc:
                body = json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False).encode("utf-8")
                self.send_response(502)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(body)
            return
        super().do_GET()


if __name__ == "__main__":
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("", PORT), AtelieHandler) as httpd:
        print(f"Serving Taverna on http://localhost:{PORT}")
        httpd.serve_forever()
