#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Camões Conta: liga cada episódio ao seu Short no YouTube, sozinho.

Lê o feed público do canal, procura os Shorts novos e escreve o link de cada um em
assets/videos.js (o site lê esse ficheiro). Só mexe em assets/videos.js e em
.github/estado_youtube.json. Nunca apaga links já escritos.

Como associa um vídeo a um episódio:
  1. pelo título: o título tem de conter uma das palavras de .github/scripts/palavras_episodios.json
     (sem acentos, sem maiúsculas) e o vídeo tem de ter sido publicado perto da data de estreia;
  2. se nenhum título bater certo, só pelo horário: o episódio fica com o único vídeo publicado
     entre 1 h antes e 2 dias depois da estreia. Havendo dois ou mais, não adivinha e deixa pendente.

Para um episódio novo: acrescentar uma linha em palavras_episodios.json (ex.: "ep9": ["palavra"]).
"""
import argparse
import json
import os
import re
import sys
import time
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
INDEX = RAIZ / "index.html"
VIDEOS = RAIZ / "assets" / "videos.js"
ESTADO = RAIZ / ".github" / "estado_youtube.json"
PALAVRAS = Path(__file__).with_name("palavras_episodios.json")
CANAL = "UCIf4jN0K5nx-EvMvtNbHz3A"
FEED = "https://www.youtube.com/feeds/videos.xml?channel_id=" + CANAL
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
ID_OK = re.compile(r"^[A-Za-z0-9_-]{11}$")
CABECALHO = "/* Escrito pela automação semanal (.github/workflows/youtube-links.yml). Não editar à mão. */\n"

# janela larga para o caso de o título bater certo; janela estreita para o caso de só haver o horário
JAN_PALAVRA = (timedelta(days=-14), timedelta(days=45))
JAN_HORA = (timedelta(hours=-1), timedelta(days=2))


def norm(s):
    s = unicodedata.normalize("NFD", s or "")
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def data_iso(s):
    d = datetime.fromisoformat(s.strip().replace("Z", "+00:00"))
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def ler_episodios():
    """Episódios do array ALL do index.html (só leitura): id, n, data, link já escrito."""
    txt = INDEX.read_text(encoding="utf-8")
    m = re.search(r"var ALL=\[(.*?)\n\s*\];", txt, re.S)
    if not m:
        raise SystemExit("ERRO: não encontrei 'var ALL=[' no index.html")
    eps = []
    for linha in m.group(1).splitlines():
        i = re.search(r'id:"(ep\d+)"', linha)
        if not i:
            continue
        n = re.search(r"\bn:(\d+)", linha)
        d = re.search(r'date:"([^"]+)"', linha)
        y = re.search(r'yt:"([^"]*)"', linha)
        eps.append({
            "id": i.group(1),
            "n": int(n.group(1)) if n else 0,
            "data": data_iso(d.group(1)) if d else None,
            "yt": y.group(1) if y else "",
        })
    return eps


def ler_videos():
    if not VIDEOS.exists():
        return {}
    m = re.search(r"window\.CC_VIDEOS\s*=\s*(\{.*?\})\s*;", VIDEOS.read_text(encoding="utf-8"), re.S)
    if not m:
        return {}
    d = json.loads(m.group(1))
    return {k: v for k, v in d.items() if isinstance(k, str) and isinstance(v, str)}


def escrever_videos(d):
    corpo = json.dumps({k: d[k] for k in sorted(d, key=lambda x: int(re.sub(r"\D", "", x) or 0))},
                       ensure_ascii=False, indent=1)
    VIDEOS.write_text(CABECALHO + "window.CC_VIDEOS=" + corpo + ";\n", encoding="utf-8")


def buscar_feed(ficheiro=None):
    if ficheiro:
        return Path(ficheiro).read_text(encoding="utf-8")
    ultimo = None
    for espera in (0, 5, 20):
        if espera:
            time.sleep(espera)
        try:
            with urllib.request.urlopen(FEED, timeout=30) as r:
                return r.read().decode("utf-8")
        except Exception as e:  # rede, 404, 429...
            ultimo = e
            print("aviso: falha a ler o feed (%s)" % e)
    raise RuntimeError("feed indisponível: %s" % ultimo)


def ler_entradas(xml):
    raiz = ET.fromstring(xml)
    out = []
    for e in raiz.findall("a:entry", NS):
        vid = (e.findtext("yt:videoId", default="", namespaces=NS) or "").strip()
        tit = (e.findtext("a:title", default="", namespaces=NS) or "").strip()
        pub = (e.findtext("a:published", default="", namespaces=NS) or "").strip()
        if ID_OK.match(vid) and pub:
            out.append({"id": vid, "titulo": tit, "pub": data_iso(pub)})
    return out


def casar(eps, ja, entradas, palavras):
    """Devolve {ep_id: video_id} só para os episódios ainda sem link."""
    usados = set()
    for v in ja.values():
        m = re.search(r"([A-Za-z0-9_-]{11})(?:[?&#/].*)?$", v)
        if m:
            usados.add(m.group(1))
    for e in eps:
        m = re.search(r"([A-Za-z0-9_-]{11})(?:[?&#/].*)?$", e["yt"] or "")
        if m:
            usados.add(m.group(1))
    candidatos = [e for e in sorted(eps, key=lambda x: x["n"])
                  if e["data"] and not e["yt"] and e["id"] not in ja]
    novos = {}

    def bate(ent, ep_id):
        t = norm(ent["titulo"])
        return any(norm(p) in t for p in palavras.get(ep_id, []))

    # 1) pelo título
    for e in candidatos:
        lo, hi = e["data"] + JAN_PALAVRA[0], e["data"] + JAN_PALAVRA[1]
        opcoes = [x for x in entradas if x["id"] not in usados and lo <= x["pub"] <= hi and bate(x, e["id"])]
        if opcoes:
            esc = min(opcoes, key=lambda x: abs(x["pub"] - e["data"]))
            novos[e["id"]] = esc["id"]
            usados.add(esc["id"])
            print("%s <- %s (pelo título: %s)" % (e["id"], esc["id"], esc["titulo"]))

    # 2) só pelo horário, se for inequívoco
    for e in candidatos:
        if e["id"] in novos:
            continue
        lo, hi = e["data"] + JAN_HORA[0], e["data"] + JAN_HORA[1]
        opcoes = [x for x in entradas if x["id"] not in usados and lo <= x["pub"] <= hi
                  and not any(bate(x, k) for k in palavras)]
        if len(opcoes) == 1:
            novos[e["id"]] = opcoes[0]["id"]
            usados.add(opcoes[0]["id"])
            print("%s <- %s (só pelo horário, único vídeo na janela: %s)" % (e["id"], opcoes[0]["id"], opcoes[0]["titulo"]))
        elif len(opcoes) > 1:
            print("%s: %d vídeos possíveis na janela, não adivinho, fica pendente" % (e["id"], len(opcoes)))
    return novos


def escrever_estado(novo):
    antigo = None
    if ESTADO.exists():
        try:
            antigo = json.loads(ESTADO.read_text(encoding="utf-8"))
        except Exception:
            antigo = None
    if antigo != novo:
        ESTADO.write_text(json.dumps(novo, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        return True
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--feed", help="ficheiro XML em vez de ir ao YouTube (para testes)")
    ap.add_argument("--agora", help="data/hora ISO a usar como 'agora' (para testes)")
    a = ap.parse_args()
    estrito = os.environ.get("MODO_ESTRITO", "1") == "1"
    agora = data_iso(a.agora) if a.agora else datetime.now(timezone.utc)

    eps = ler_episodios()
    ja = ler_videos()
    palavras = json.loads(PALAVRAS.read_text(encoding="utf-8")) if PALAVRAS.exists() else {}

    try:
        entradas = ler_entradas(buscar_feed(a.feed))
    except Exception as e:
        print("ERRO: %s" % e)
        sys.exit(1 if estrito else 0)

    novos = casar(eps, ja, entradas, palavras)
    mudou = False
    if novos:
        ja.update({k: "https://www.youtube.com/shorts/" + v for k, v in novos.items()})
        escrever_videos(ja)
        mudou = True

    pendentes = [e["id"] for e in sorted(eps, key=lambda x: x["n"])
                 if e["data"] and e["data"] <= agora and not e["yt"] and e["id"] not in ja]
    recente = max(entradas, key=lambda x: x["pub"]) if entradas else None
    estado = {
        "feed_ok": True,
        "entradas": len(entradas),
        "video_mais_recente": recente["id"] if recente else "",
        "publicado_em": recente["pub"].isoformat() if recente else "",
        "pendentes": pendentes,
    }
    escrever_estado(estado)
    print("videos.js %s | pendentes: %s" % ("atualizado" if mudou else "sem alterações", pendentes or "nenhum"))

    saida = os.environ.get("GITHUB_OUTPUT")
    if saida:
        with open(saida, "a", encoding="utf-8") as f:
            f.write("videos_mudou=%s\n" % ("true" if mudou else "false"))


if __name__ == "__main__":
    main()
