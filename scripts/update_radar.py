#!/usr/bin/env python3
"""Gera manchetes públicas curtas para o Radar do Life Planner."""
import datetime as dt
import json
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

TOPICS = {
    "financeiro": "gestão financeira empresas Brasil",
    "rh": "recursos humanos gestão pessoas Brasil",
    "marketing": "marketing digital empresas Brasil",
    "ia": "inteligência artificial negócios Brasil",
}
result = {"updated_at": dt.datetime.now(dt.timezone.utc).isoformat(), "topics": {}}
for key, query in TOPICS.items():
    url = "https://news.google.com/rss/search?" + urllib.parse.urlencode(
        {"q": query + " when:7d", "hl": "pt-BR", "gl": "BR", "ceid": "BR:pt-419"}
    )
    items = []
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; LifePlannerRadar/1.0)"})
        with urllib.request.urlopen(req, timeout=18) as response:
            root = ET.fromstring(response.read())
        for entry in root.findall("./channel/item")[:5]:
            title = (entry.findtext("title") or "").strip()
            link = (entry.findtext("link") or "").strip()
            source = (entry.findtext("source") or "").strip()
            published = (entry.findtext("pubDate") or "").strip()
            if title and link.startswith("https://"):
                items.append({"title": title[:170], "url": link, "source": source[:65], "published": published})
    except Exception as exc:
        print(f"Falha ao consultar {key}: {exc}")
    result["topics"][key] = items[:3]
if not any(result["topics"].values()):
    raise SystemExit("Nenhuma manchete retornada; preservando o arquivo existente.")
Path("radar-news.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Radar atualizado:", {k: len(v) for k, v in result["topics"].items()})
