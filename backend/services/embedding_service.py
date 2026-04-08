import numpy as np
import os
import pickle
from typing import List, Tuple
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import config

_model = None
_index = None
_bug_ids: List[str] = []


def get_model():
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer
        print(f"Loading embedding model: {config.EMBEDDING_MODEL}")
        _model = SentenceTransformer(config.EMBEDDING_MODEL)
        print("Embedding model loaded.")
    return _model


def encode_text(text: str) -> np.ndarray:
    model = get_model()
    return model.encode([text], normalize_embeddings=True)[0]


def build_index(bugs: List[dict]) -> int:
    """Build a FAISS index from a list of bug dicts. Returns count indexed."""
    global _index, _bug_ids
    import faiss

    if not bugs:
        print("No bugs to index.")
        return 0

    texts = []
    _bug_ids = []
    for bug in bugs:
        text = (
            f"{bug.get('title', '')} "
            f"{bug.get('description', '')} "
            f"{' '.join(bug.get('tags', []))}"
        )
        texts.append(text)
        _bug_ids.append(bug.get("id"))

    model = get_model()
    embeddings = model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
    embeddings = embeddings.astype(np.float32)

    dim = embeddings.shape[1]
    _index = faiss.IndexFlatIP(dim)  # cosine similarity via inner product on normalized vecs
    _index.add(embeddings)

    # Persist
    os.makedirs(config.DATA_DIR, exist_ok=True)
    faiss.write_index(_index, config.FAISS_INDEX_PATH)
    ids_path = config.FAISS_INDEX_PATH + ".ids"
    with open(ids_path, "wb") as f:
        pickle.dump(_bug_ids, f)

    print(f"FAISS index built: {len(bugs)} vectors, dim={dim}")
    return len(bugs)


def load_index():
    global _index, _bug_ids
    import faiss

    if os.path.exists(config.FAISS_INDEX_PATH):
        _index = faiss.read_index(config.FAISS_INDEX_PATH)
        ids_path = config.FAISS_INDEX_PATH + ".ids"
        if os.path.exists(ids_path):
            with open(ids_path, "rb") as f:
                _bug_ids = pickle.load(f)
        print(f"FAISS index loaded: {_index.ntotal} vectors")
    else:
        print("No FAISS index found on disk.")


def search_similar(
    query_text: str, k: int = 5, exclude_id: str = None
) -> List[Tuple[str, float]]:
    global _index, _bug_ids
    import faiss

    if _index is None:
        load_index()

    if _index is None or _index.ntotal == 0:
        return []

    query_vec = encode_text(query_text).astype(np.float32).reshape(1, -1)
    k_search = min(k + 2, _index.ntotal)
    scores, indices = _index.search(query_vec, k_search)

    results = []
    for score, idx in zip(scores[0], indices[0]):
        if idx < 0 or idx >= len(_bug_ids):
            continue
        bug_id = _bug_ids[idx]
        if bug_id == exclude_id:
            continue
        results.append((bug_id, float(score)))
        if len(results) >= k:
            break

    return results


def get_index_stats() -> dict:
    global _index, _bug_ids
    if _index is None:
        load_index()
    return {
        "total_vectors": _index.ntotal if _index else 0,
        "indexed_bug_ids": len(_bug_ids),
        "index_exists": _index is not None,
    }
