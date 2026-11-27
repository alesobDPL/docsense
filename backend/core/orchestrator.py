# backend/core/orchestrator.py
import os, time, numpy as np
from typing import List, Dict, Any, Callable, Literal

from backend.core.marcadores import process_markers
from backend.core.rag import SYS_ANSWER

Intent = Literal["answer", "summarize", "compare", "classify"]


def detect_intent(q: str) -> Intent:
    ql = (q or "").lower()
    if any(k in ql for k in ["resumen", "summary", "sintetiza"]):
        return "summarize"
    if any(k in ql for k in ["compara", "versus", "diferenc"]):
        return "compare"
    if any(k in ql for k in ["tema", "tópico", "clasific"]):
        return "classify"
    return "answer"


def _envfloat(k: str, d: float) -> float:
    try:
        return float(os.getenv(k, d))
    except:
        return d


def _envi(k: str, d: int) -> int:
    try:
        return int(os.getenv(k, d))
    except:
        return d


def build_retrieval_plan(intent: Intent, q: str) -> Dict[str, Any]:
    """
    Defaults deliberadamente permisivos. Puedes endurecerlos por .env:
      MIN_SCORE, MIN_MEAN_TOP, MIN_COVERAGE, MIN_DIVERSITY, RAG_TOPK, RERANK_TOPK, MAX_CTX_CHARS
    """
    return {
        "k": _envi("RAG_TOPK", 12),
        "rerank_top_k": _envi("RERANK_TOPK", 6),
        "min_score": _envfloat("MIN_SCORE", -1.0),
        "min_mean_top": _envfloat("MIN_MEAN_TOP", -1.0),
        "min_coverage": _envi("MIN_COVERAGE", 1),
        "min_diversity": _envi("MIN_DIVERSITY", 2),
        "max_ctx_chars": _envi("MAX_CTX_CHARS", 9000),
        "allow_weak_fallback": os.getenv("ALLOW_WEAK_FALLBACK", "1") == "1",
    }
    


def rerank(cands: List[Dict[str, Any]], top_k: int) -> List[Dict[str, Any]]:
    return sorted(cands, key=lambda x: x.get("score", 0.0), reverse=True)[
        : max(1, top_k)
    ]


def _confidence(scores: List[float], min_score: float) -> Dict[str, Any]:
    if not scores:
        return {"mean_top": 0.0, "coverage": 0, "gap": 0.0}
    s = sorted(scores, reverse=True)
    mean_top = np.mean(s[:3]) if len(s) >= 3 else np.mean(s)
    gap = (s[0] - s[3]) if len(s) >= 4 else (s[0] - s[-1])
    coverage = sum(1 for x in s if x >= min_score)
    return {"mean_top": float(mean_top), "coverage": int(coverage), "gap": float(gap)}


def guardrails(
    q: str, intent: Intent, top: List[Dict[str, Any]], plan: Dict[str, Any]
) -> Dict[str, Any]:
    scores = [c.get("score", 0.0) for c in top]
    conf = _confidence(scores, plan["min_score"])  # ← usa plan, NO env
    diversity = len(set((c.get("meta", {}) or {}).get("doc_title") for c in top))
    need_diversity = (
        ("compara" in q.lower()) or ("versus" in q.lower()) or intent == "compare"
    )
    ok = (
        conf["mean_top"] >= plan["min_mean_top"]
        and conf["coverage"] >= plan["min_coverage"]
        and (diversity >= plan["min_diversity"] if need_diversity else True)
    )
    return {
        "ok": bool(ok),
        "confidence": conf,
        "diversity": diversity,
        "need_diversity": need_diversity,
    }


def _format_evidence(evidence: List[Dict[str, Any]]) -> str:
    lines = []
    for number, c in enumerate(evidence, start=1):
        meta = c.get("meta", {}) or {}
        doc = " ".join((meta.get("doc_title") or "Documento sin título").splitlines())
        page = meta.get("page") or 0
        text = " ".join((c.get("text") or "").strip().splitlines())
        snippet = text[:220] + ("..." if len(text) > 220 else "")
        lines.append(f"[{number}] ({doc}, pág {page}) {snippet}")
    return "\n".join(lines)


def synthesize(
    intent: Intent,
    q: str,
    ctxs: List[Dict[str, Any]],
    llm_complete: Callable[[str, str], str],
    plan: Dict[str, Any],
) -> tuple[str, List[Dict[str, Any]], bool]:
    lines = []
    used = 0
    for line in _format_evidence(ctxs).splitlines():
        used += len(line)
        if used + len(lines) > plan["max_ctx_chars"]:
            break
        lines.append(line)
    evidence = ctxs[:len(lines)]
    context = "\n".join(lines)
    user = f"[INTENT:{intent}]\nPregunta: {q}\n\nEVIDENCIA:\n{context}\n\nResponde claro y con citas."

    out = (llm_complete(SYS_ANSWER, user) or "").strip()
    _, markers = process_markers(out, len(evidence))
    if not markers:
        user += "\n\nIncluye al menos una cita [n] con un número de la evidencia."
        out = (llm_complete(SYS_ANSWER, user) or "").strip()
        _, markers = process_markers(out, len(evidence))
    return out, evidence, not markers


def run_chat(
    q: str,
    collection: str,
    retrieve_fn: Callable[[str, str, int], List[Dict[str, Any]]],
    llm_complete: Callable[[str, str], str],
) -> Dict[str, Any]:
    t0 = time.time()
    intent = detect_intent(q)
    plan = build_retrieval_plan(intent, q)

    # 1) retrieve
    t1 = time.time()
    cands = retrieve_fn(collection, q, plan["k"]) or []
    t2 = time.time()

    # 2) rerank
    top = rerank(cands, plan["rerank_top_k"])
    t3 = time.time()

    # 3) guardrails
    gr = guardrails(q, intent, top, plan)
    if not gr["ok"] and not (plan["allow_weak_fallback"] and top):
        return {
            "answer": "No encuentro evidencia suficiente en los PDFs para responder con certeza. "
            "¿Puedes precisar la pregunta o subir documentos más relevantes?",
            "intent": intent,
            "abstained": True,
            "evidence": [],
            "chunks_used": [],
            "metrics": {
                "t_retrieve_ms": int((t2 - t1) * 1000),
                "t_rerank_ms": int((t3 - t2) * 1000),
                "t_total_ms": int((time.time() - t0) * 1000),
                "citations_missing": False,
                **gr,
                "plan": {
                    k: plan[k]
                    for k in [
                        "min_score",
                        "min_mean_top",
                        "min_coverage",
                        "min_diversity",
                    ]
                },
            },
        }

    # 4) síntesis
    ans, evidence, citations_missing = synthesize(intent, q, top, llm_complete, plan)
    t4 = time.time()
    chunks_used = []
    for item in evidence:
        meta = item.get("meta") or {}
        chunk_id = meta.get("chunk_id") or item.get("id") or ""
        doc_id = meta.get("doc_id") or chunk_id.split("|", 1)[0]
        chunks_used.append({
            "doc": meta.get("doc_title") or "Documento sin título",
            "doc_id": doc_id if isinstance(doc_id, str) else "",
            "page": meta.get("page") or 0,
            "chunk_id": chunk_id,
            "score": round(float(item.get("score", 0.0)), 4),
        })
    return {
        "answer": ans,
        "intent": intent,
        "abstained": False,
        "evidence": evidence,
        "chunks_used": chunks_used,
        "metrics": {
            "t_retrieve_ms": int((t2 - t1) * 1000),
            "t_rerank_ms": int((t3 - t2) * 1000),
            "t_llm_ms": int((t4 - t3) * 1000),
            "t_total_ms": int((t4 - t0) * 1000),
            "citations_missing": citations_missing,
            **gr,
        },
    }
